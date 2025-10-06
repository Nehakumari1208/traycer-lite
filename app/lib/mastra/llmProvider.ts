// Universal LLM Provider Configuration for Mastra
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { getCachedLLMConfig, getCachedPlanningConfig, validateLLMConfig } from '../config/llm.config';

/**
 * Creates an LLM provider based on environment configuration
 * Supports multiple providers: local, OpenAI, Anthropic, Ollama, custom
 */
export function createLLMProvider() {
  const config = getCachedLLMConfig();
  const validation = validateLLMConfig(config);
  
  if (!validation.valid) {
    console.error(`❌ Invalid LLM configuration: ${validation.error}`);
    console.log('🔄 Falling back to default local provider');
    // Fallback to local provider
    return createOpenAICompatible({
      name: 'local-llm',
      baseURL: 'http://localhost:1234/v1',
      headers: {
        'api-key': 'not-needed',
      },
    });
  }
  
  switch (config.provider) {
    case 'local':
      return createOpenAICompatible({
        name: 'local-llm',
        baseURL: config.baseUrl,
        headers: {
          'api-key': 'not-needed',
        },
      });
    
    case 'openai':
      return createOpenAI({
        apiKey: config.apiKey || '',
        baseURL: config.baseUrl,
      });
    
    case 'anthropic':
      return createAnthropic({
        apiKey: config.apiKey || '',
      });
    
    case 'ollama':
      return createOpenAICompatible({
        name: 'ollama',
        baseURL: config.baseUrl + '/v1',
        headers: {},
      });
    
    case 'custom':
      return createOpenAICompatible({
        name: 'custom-llm',
        baseURL: config.baseUrl,
        headers: config.apiKey ? {
          'Authorization': `Bearer ${config.apiKey}`,
        } : {},
      });
    
    default:
      // Default to local provider
      return createOpenAICompatible({
        name: 'local-llm',
        baseURL: config.baseUrl,
        headers: {
          'api-key': 'not-needed',
        },
      });
  }
}

/**
 * Get model configuration based on environment settings
 * Automatically selects provider and model from config
 */
export function getLocalModel(modelName?: string) {
  const config = getCachedLLMConfig();
  const planningConfig = getCachedPlanningConfig();
  const provider = createLLMProvider();
  const model = modelName || config.model;
  
  // Adjust settings based on planning mode
  const settings: any = {
    structuredOutputs: false, // Most local models don't support this
  };
  
  // Add temperature and max tokens from config
  if (config.temperature !== undefined) {
    settings.temperature = config.temperature;
  }
  
  if (config.maxTokens !== undefined) {
    settings.maxTokens = config.maxTokens;
  }
  
  // For Anthropic, we need to use a different method
  if (config.provider === 'anthropic') {
    return (provider as any).claude(model, settings);
  }
  
  return provider(model, settings);
}

/**
 * Process LLM response to handle thinking models
 * Removes <think> tags if present
 */
export function processThinkingResponse(content: string): string {
  // Remove think tags and their content
  if (content.includes('<think>')) {
    console.log('🧠 Processing thinking model response...');
    return content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }
  return content;
}