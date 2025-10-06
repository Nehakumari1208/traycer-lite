// Centralized LLM Configuration
// Manages all LLM provider settings and environment variables

export type LLMProvider = 'local' | 'openai' | 'anthropic' | 'ollama' | 'custom';
export type PlanningMode = 'quick' | 'standard' | 'comprehensive';

export interface LLMConfig {
  provider: LLMProvider;
  baseUrl: string;
  model: string;
  apiKey?: string;
  temperature: number;
  maxTokens: number;
  timeout: number;
  maxRetries: number;
}

export interface PlanningConfig {
  mode: PlanningMode;
  enableParallelAgents: boolean;
  enableResponseCaching: boolean;
  cacheTTLMinutes: number;
  enableStreaming: boolean;
  maxPromptTokens: number;
  maxAgentIterations: number;
}

export interface DebugConfig {
  debugMode: boolean;
  logLLMRequests: boolean;
  logAgentDecisions: boolean;
}

// Get environment variable with fallback
function getEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

function getEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true';
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (!value) return defaultValue;
  const num = parseInt(value, 10);
  return isNaN(num) ? defaultValue : num;
}

// Get LLM configuration based on provider
export function getLLMConfig(): LLMConfig {
  const provider = (getEnv('LLM_PROVIDER', 'local') as LLMProvider);
  
  // Common settings
  const commonConfig = {
    temperature: parseFloat(getEnv('LLM_TEMPERATURE', '0.7')),
    maxTokens: getEnvNumber('LLM_MAX_TOKENS', 2000),
    timeout: getEnvNumber('LLM_TIMEOUT_MS', 120000),
    maxRetries: getEnvNumber('LLM_MAX_RETRIES', 2),
  };

  switch (provider) {
    case 'local':
      // Default: keeps your current local LLM setup
      return {
        provider: 'local',
        baseUrl: getEnv('LOCAL_LLM_URL', 'http://localhost:1234/v1'),
        model: getEnv('LOCAL_LLM_MODEL', 'qwen3-4b-thinking-2507-mlx'),
        ...commonConfig,
      };
    
    case 'openai':
      return {
        provider: 'openai',
        baseUrl: getEnv('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
        model: getEnv('OPENAI_MODEL', 'gpt-4o-mini'),
        apiKey: getEnv('OPENAI_API_KEY', ''),
        ...commonConfig,
      };
    
    case 'anthropic':
      return {
        provider: 'anthropic',
        baseUrl: 'https://api.anthropic.com/v1',
        model: getEnv('ANTHROPIC_MODEL', 'claude-3-haiku-20240307'),
        apiKey: getEnv('ANTHROPIC_API_KEY', ''),
        ...commonConfig,
      };
    
    case 'ollama':
      return {
        provider: 'ollama',
        baseUrl: getEnv('OLLAMA_BASE_URL', 'http://localhost:11434'),
        model: getEnv('OLLAMA_MODEL', 'llama3.2'),
        ...commonConfig,
      };
    
    case 'custom':
      return {
        provider: 'custom',
        baseUrl: getEnv('CUSTOM_LLM_BASE_URL', ''),
        model: getEnv('CUSTOM_LLM_MODEL', ''),
        apiKey: getEnv('CUSTOM_LLM_API_KEY', ''),
        ...commonConfig,
      };
    
    default:
      // Fallback to local if unknown provider
      console.warn(`Unknown LLM provider: ${provider}, falling back to local`);
      return {
        provider: 'local',
        baseUrl: 'http://localhost:1234/v1',
        model: 'qwen3-4b-thinking-2507-mlx',
        ...commonConfig,
      };
  }
}

// Get planning configuration
export function getPlanningConfig(): PlanningConfig {
  return {
    mode: (getEnv('PLANNING_MODE', 'standard') as PlanningMode),
    enableParallelAgents: getEnvBoolean('ENABLE_PARALLEL_AGENTS', true),
    enableResponseCaching: getEnvBoolean('ENABLE_RESPONSE_CACHING', true),
    cacheTTLMinutes: getEnvNumber('CACHE_TTL_MINUTES', 30),
    enableStreaming: getEnvBoolean('ENABLE_STREAMING', false),
    maxPromptTokens: getEnvNumber('MAX_PROMPT_TOKENS', 4000),
    maxAgentIterations: getEnvNumber('MAX_AGENT_ITERATIONS', 3),
  };
}

// Get debug configuration
export function getDebugConfig(): DebugConfig {
  return {
    debugMode: getEnvBoolean('LLM_DEBUG_MODE', false),
    logLLMRequests: getEnvBoolean('LOG_LLM_REQUESTS', false),
    logAgentDecisions: getEnvBoolean('LOG_AGENT_DECISIONS', false),
  };
}

// Get timeout based on planning mode
export function getTimeoutForMode(mode: PlanningMode): number {
  switch (mode) {
    case 'quick':
      return 30000; // 30 seconds
    case 'standard':
      return 120000; // 2 minutes
    case 'comprehensive':
      return 300000; // 5 minutes
    default:
      return 120000;
  }
}

// Get max tokens based on planning mode
export function getMaxTokensForMode(mode: PlanningMode): number {
  switch (mode) {
    case 'quick':
      return 500;
    case 'standard':
      return 2000;
    case 'comprehensive':
      return 4000;
    default:
      return 2000;
  }
}

// Check if provider requires API key
export function requiresApiKey(provider: LLMProvider): boolean {
  return ['openai', 'anthropic'].includes(provider);
}

// Validate configuration
export function validateLLMConfig(config: LLMConfig): { valid: boolean; error?: string } {
  if (!config.baseUrl) {
    return { valid: false, error: 'Base URL is required' };
  }
  
  if (!config.model) {
    return { valid: false, error: 'Model name is required' };
  }
  
  if (requiresApiKey(config.provider) && !config.apiKey) {
    return { valid: false, error: `API key is required for ${config.provider} provider` };
  }
  
  return { valid: true };
}

// Export singleton configs
let _llmConfig: LLMConfig | null = null;
let _planningConfig: PlanningConfig | null = null;
let _debugConfig: DebugConfig | null = null;

export function getCachedLLMConfig(): LLMConfig {
  if (!_llmConfig) {
    _llmConfig = getLLMConfig();
  }
  return _llmConfig;
}

export function getCachedPlanningConfig(): PlanningConfig {
  if (!_planningConfig) {
    _planningConfig = getPlanningConfig();
  }
  return _planningConfig;
}

export function getCachedDebugConfig(): DebugConfig {
  if (!_debugConfig) {
    _debugConfig = getDebugConfig();
  }
  return _debugConfig;
}

// Log configuration on initialization (only in debug mode)
if (getEnvBoolean('LLM_DEBUG_MODE', false)) {
  console.log('🔧 LLM Configuration:', getCachedLLMConfig());
  console.log('📋 Planning Configuration:', getCachedPlanningConfig());
}