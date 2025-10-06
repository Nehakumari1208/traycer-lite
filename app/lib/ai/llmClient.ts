// Universal LLM Client with Multi-Provider Support

import { 
  getCachedLLMConfig, 
  getCachedDebugConfig,
  getCachedPlanningConfig,
  validateLLMConfig,
  type LLMConfig as ConfigLLMConfig 
} from '../config/llm.config';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  tokens: {
    prompt: number;
    completion: number;
    total: number;
  };
  model: string;
  timestamp: Date;
  duration: number; // milliseconds
}

export interface LLMConfig {
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeout: number; // milliseconds
}

export class LocalLLMClient {
  private config: LLMConfig;
  private apiKey?: string;
  private provider: string;
  private debugConfig = getCachedDebugConfig();
  private responseCache: Map<string, { response: LLMResponse; timestamp: number }> = new Map();
  private cacheTTL: number;

  constructor(config?: Partial<LLMConfig>) {
    // Get configuration from centralized config
    const llmConfig = getCachedLLMConfig();
    const planningConfig = getCachedPlanningConfig();
    
    // Validate configuration
    const validation = validateLLMConfig(llmConfig);
    if (!validation.valid) {
      console.error(`❌ Invalid LLM configuration: ${validation.error}`);
      console.log('🔄 Falling back to default local configuration');
      
      // Fallback to original defaults
      this.config = {
        baseUrl: 'http://localhost:1234/v1',
        model: 'qwen3-4b-thinking-2507-mlx',
        temperature: 0.7,
        maxTokens: 2000,
        timeout: 120000,
        ...config
      };
      this.provider = 'local';
    } else {
      // Use environment configuration
      this.config = {
        baseUrl: llmConfig.baseUrl,
        model: llmConfig.model,
        temperature: llmConfig.temperature,
        maxTokens: llmConfig.maxTokens,
        timeout: llmConfig.timeout,
        ...config
      };
      this.apiKey = llmConfig.apiKey;
      this.provider = llmConfig.provider;
    }
    
    // Set cache TTL from planning config
    this.cacheTTL = planningConfig.enableResponseCaching 
      ? planningConfig.cacheTTLMinutes * 60 * 1000 
      : 0;
    
    if (this.debugConfig.debugMode) {
      console.log(`🤖 LLM Client initialized with provider: ${this.provider}`);
      console.log(`📍 Base URL: ${this.config.baseUrl}`);
      console.log(`🎯 Model: ${this.config.model}`);
    }
  }

  private getCacheKey(messages: LLMMessage[]): string {
    return JSON.stringify({ messages, model: this.config.model });
  }

  private checkCache(key: string): LLMResponse | null {
    if (!this.cacheTTL) return null;
    
    const cached = this.responseCache.get(key);
    if (!cached) return null;
    
    const age = Date.now() - cached.timestamp;
    if (age > this.cacheTTL) {
      this.responseCache.delete(key);
      return null;
    }
    
    if (this.debugConfig.logLLMRequests) {
      console.log('📦 Cache hit! Returning cached response');
    }
    return cached.response;
  }

  private saveToCache(key: string, response: LLMResponse): void {
    if (!this.cacheTTL) return;
    
    this.responseCache.set(key, {
      response,
      timestamp: Date.now()
    });
    
    // Clean old entries
    if (this.responseCache.size > 100) {
      const entries = Array.from(this.responseCache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
      for (let i = 0; i < 50; i++) {
        this.responseCache.delete(entries[i][0]);
      }
    }
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };
    
    // Add API key for providers that need it
    if (this.provider === 'openai' && this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    } else if (this.provider === 'anthropic' && this.apiKey) {
      headers['x-api-key'] = this.apiKey;
      headers['anthropic-version'] = '2023-06-01';
    } else if (this.provider === 'custom' && this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }
    
    return headers;
  }

  private formatRequestBody(messages: LLMMessage[]): any {
    // Anthropic has a different format
    if (this.provider === 'anthropic') {
      const systemMessage = messages.find(m => m.role === 'system');
      const otherMessages = messages.filter(m => m.role !== 'system');
      
      return {
        model: this.config.model,
        messages: otherMessages,
        system: systemMessage?.content,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
      };
    }
    
    // OpenAI-compatible format (OpenAI, Local, Ollama, Custom)
    return {
      model: this.config.model,
      messages: messages,
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokens,
      stream: false
    };
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    const startTime = Date.now();
    
    // Check cache first
    const cacheKey = this.getCacheKey(messages);
    const cached = this.checkCache(cacheKey);
    if (cached) return cached;
    
    try {
      if (this.debugConfig.logLLMRequests) {
        console.log(`🤖 Sending request to ${this.provider} LLM: ${this.config.baseUrl}`);
        console.log(`📝 Messages: ${messages.length}, Model: ${this.config.model}`);
      }
      
      const endpoint = this.provider === 'anthropic' 
        ? `${this.config.baseUrl}/messages`
        : `${this.config.baseUrl}/chat/completions`;
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(this.formatRequestBody(messages)),
        signal: AbortSignal.timeout(this.config.timeout)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`LLM API error: ${response.status} ${response.statusText}\n${errorText}`);
      }

      const data = await response.json();
      const duration = Date.now() - startTime;
      
      if (this.debugConfig.logLLMRequests) {
        console.log(`✅ LLM response received in ${duration}ms`);
      }
      
      // Extract content based on provider format
      let content = '';
      if (this.provider === 'anthropic') {
        content = data.content?.[0]?.text || '';
      } else {
        content = data.choices?.[0]?.message?.content || '';
      }
      
      // Remove <think> tags if present (for thinking models)
      if (content.includes('<think>')) {
        if (this.debugConfig.debugMode) {
          console.log('🧠 Thinking tags detected in response, removing them...');
        }
        content = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      }
      
      const result: LLMResponse = {
        content,
        tokens: {
          prompt: data.usage?.prompt_tokens || 0,
          completion: data.usage?.completion_tokens || 0,
          total: data.usage?.total_tokens || 0
        },
        model: data.model || this.config.model,
        timestamp: new Date(),
        duration
      };
      
      // Save to cache
      this.saveToCache(cacheKey, result);
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('❌ LLM request failed:', error);
      
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`LLM request timeout after ${this.config.timeout}ms`);
      }
      
      throw new Error(`LLM request failed: ${error}`);
    }
  }

  async analyzeCode(code: string, context?: string): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `You are an expert code analyst. Analyze the provided code and provide insights about:
1. Code quality and maintainability
2. Potential issues or improvements
3. Design patterns used
4. Complexity assessment
5. Dependencies and relationships

Be concise but thorough in your analysis.`
      },
      {
        role: 'user',
        content: `${context ? `Context: ${context}\n\n` : ''}Please analyze this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async generatePlan(
    requirement: string, 
    codebaseContext: string,
    similarCode?: string[],
    architectureInfo?: string,
    mode?: 'quick' | 'standard' | 'comprehensive'
  ): Promise<LLMResponse> {
    const planningConfig = getCachedPlanningConfig();
    const planMode = mode || planningConfig.mode;
    
    // Truncate context based on mode
    const maxContextLength = planMode === 'quick' ? 500 : planMode === 'standard' ? 2000 : 5000;
    const truncatedContext = codebaseContext.length > maxContextLength 
      ? codebaseContext.substring(0, maxContextLength) + '...' 
      : codebaseContext;
    
    const contextParts = [
      `Requirement: ${requirement}`,
      `Context: ${truncatedContext}`
    ];

    // Only include extras for standard/comprehensive modes
    if (planMode !== 'quick') {
      if (similarCode && similarCode.length > 0) {
        const maxExamples = planMode === 'comprehensive' ? 3 : 1;
        contextParts.push(`Examples:\n${similarCode.slice(0, maxExamples).join('\n')}`);
      }
      if (architectureInfo && planMode === 'comprehensive') {
        contextParts.push(`Architecture: ${architectureInfo.substring(0, 1000)}`);
      }
    }

    const systemPrompt = planMode === 'quick' 
      ? `Create a concise implementation plan. List only essential steps (max 5) with file changes needed. Be brief.`
      : planMode === 'standard'
      ? `Create an implementation plan with:
1. Key steps (5-10)
2. Files to modify
3. Main risks
Format as a clear, actionable list.`
      : `You are an expert software architect and development planner. Create detailed, actionable implementation plans for code changes.

Your plan should include:
1. Step-by-step implementation approach
2. Files that need to be created or modified
3. Key functions/classes to implement
4. Dependencies and relationships
5. Risk assessment and potential issues
6. Testing considerations
7. Implementation order and dependencies

Format your response as a structured plan with clear steps.`;

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: contextParts.join('\n\n') }
    ];

    // Override timeout and tokens based on mode
    const originalTimeout = this.config.timeout;
    const originalMaxTokens = this.config.maxTokens;
    
    if (planMode === 'quick') {
      this.config.timeout = 30000; // 30 seconds
      this.config.maxTokens = 500;
    } else if (planMode === 'standard') {
      this.config.timeout = 120000; // 2 minutes
      this.config.maxTokens = 2000;
    }
    
    try {
      const response = await this.chat(messages);
      return response;
    } finally {
      // Restore original settings
      this.config.timeout = originalTimeout;
      this.config.maxTokens = originalMaxTokens;
    }
  }

  async explainCode(code: string, specific?: string): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: 'You are a helpful code explainer. Explain code in clear, easy-to-understand terms.'
      },
      {
        role: 'user',
        content: `${specific ? `Specifically explain: ${specific}\n\n` : ''}Please explain this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async suggestImprovements(code: string, context?: string): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `You are a code review expert. Suggest concrete improvements for the provided code including:
1. Performance optimizations
2. Readability improvements
3. Best practice recommendations
4. Security considerations
5. Maintainability enhancements

Provide specific, actionable suggestions.`
      },
      {
        role: 'user',
        content: `${context ? `Context: ${context}\n\n` : ''}Please review and suggest improvements for this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async identifyPatterns(code: string, codebaseContext?: string): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `You are a design pattern expert. Identify design patterns, architectural patterns, and anti-patterns in the provided code.

Look for:
1. Classical design patterns (Singleton, Factory, Observer, etc.)
2. Architectural patterns (MVC, MVVM, Repository, etc.)
3. Anti-patterns and code smells
4. Emerging patterns or custom patterns
5. Pattern compliance and implementation quality`
      },
      {
        role: 'user',
        content: `${codebaseContext ? `Codebase Context: ${codebaseContext}\n\n` : ''}Identify patterns in this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async generateTests(code: string, testFramework: string = 'jest'): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `You are a test-driven development expert. Generate comprehensive tests for the provided code.

Generate tests that cover:
1. Happy path scenarios
2. Edge cases and error conditions
3. Input validation
4. Mocking of dependencies
5. Integration scenarios where applicable

Use ${testFramework} as the testing framework.`
      },
      {
        role: 'user',
        content: `Generate tests for this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async generateDocumentation(code: string, format: 'jsdoc' | 'markdown' = 'jsdoc'): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `You are a technical documentation expert. Generate comprehensive documentation for the provided code.

Include:
1. Function/class descriptions
2. Parameter and return value documentation
3. Usage examples
4. Notes about complexity or special considerations
5. Links to related functionality

Use ${format} format.`
      },
      {
        role: 'user',
        content: `Generate documentation for this code:\n\n\`\`\`\n${code}\n\`\`\``
      }
    ];

    return this.chat(messages);
  }

  async analyzeDependencies(code: string, filePath: string, allFiles: string[]): Promise<LLMResponse> {
    const messages: LLMMessage[] = [
      {
        role: 'system',
        content: `Extract dependencies from code. Return ONLY valid JSON, no explanations.

Format:
{"imports": [{"path": "./utils", "items": ["helper"]}], "exports": [{"name": "MyFunc", "type": "function"}], "functions": [{"name": "MyFunc", "line": 1}], "classes": [], "relationships": []}

Rules:
- Only list actual import/export statements found
- Only list functions/classes defined in this file
- Keep it minimal and precise`
      },
      {
        role: 'user',
        content: `File: ${filePath}

Code:
\`\`\`
${code.length > 1000 ? code.substring(0, 1000) + '...' : code}
\`\`\`

Return JSON only:`
      }
    ];

    return this.chat(messages);
  }

  async checkHealth(): Promise<{ status: 'healthy' | 'unhealthy'; details: string; responseTime?: number }> {
    try {
      const startTime = Date.now();
      
      // Use /models endpoint as health check since /health doesn't exist
      const response = await fetch(`${this.config.baseUrl}/models`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000) // 5 second timeout for health check
      });

      const responseTime = Date.now() - startTime;

      if (response.ok) {
        return {
          status: 'healthy',
          details: 'LLM service is responsive',
          responseTime
        };
      } else {
        return {
          status: 'unhealthy',
          details: `HTTP ${response.status}: ${response.statusText}`,
          responseTime
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        details: `Connection failed: ${error}`
      };
    }
  }

  async getModelInfo(): Promise<any> {
    try {
      const response = await fetch(`${this.config.baseUrl}/models`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000)
      });

      if (response.ok) {
        return await response.json();
      } else {
        throw new Error(`Failed to get model info: ${response.status}`);
      }
    } catch (error) {
      console.error('❌ Failed to get model info:', error);
      return null;
    }
  }

  // Update configuration
  updateConfig(updates: Partial<LLMConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('🔧 LLM configuration updated');
  }

  // Get current configuration
  getConfig(): LLMConfig {
    return { ...this.config };
  }
}

// Export singleton instance
let llmClient: LocalLLMClient | null = null;

export function getLLMClient(config?: Partial<LLMConfig>): LocalLLMClient {
  if (!llmClient) {
    llmClient = new LocalLLMClient(config);
  }
  return llmClient;
}

// Utility function to create common prompts
export const PromptTemplates = {
  codeAnalysis: (code: string, focus?: string) => `
Analyze this code and provide insights about its quality, patterns, and potential improvements.
${focus ? `Focus on: ${focus}` : ''}

Code:
\`\`\`
${code}
\`\`\`
`,

  planGeneration: (requirement: string, context: string) => `
Create a detailed implementation plan for the following requirement:

Requirement: ${requirement}

Context: ${context}

Please provide:
1. Step-by-step implementation approach
2. Files to create/modify
3. Key components to implement
4. Dependencies and order
5. Testing strategy
6. Risk assessment
`,

  patternIdentification: (code: string) => `
Identify design patterns, architectural patterns, and potential anti-patterns in this code:

\`\`\`
${code}
\`\`\`

Please categorize findings as:
- Design Patterns (proven solutions)
- Architectural Patterns (high-level structure)
- Anti-Patterns (problematic approaches)
- Code Smells (potential issues)
`
};