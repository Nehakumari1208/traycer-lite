// API route for checking local LLM health

import { NextRequest, NextResponse } from 'next/server';
import { getLLMClient } from '../../../lib/ai/llmClient';

export async function GET(request: NextRequest) {
  try {
    console.log('🏥 Checking LLM health...');
    
    const llmClient = getLLMClient();
    const health = await llmClient.checkHealth();
    
    console.log(`✅ LLM health check: ${health.status}`);
    
    return NextResponse.json(health);
  } catch (error) {
    console.error('❌ LLM health check failed:', error);
    
    return NextResponse.json(
      {
        status: 'unhealthy',
        details: error instanceof Error ? error.message : 'Unknown error',
        responseTime: undefined
      },
      { status: 500 }
    );
  }
}