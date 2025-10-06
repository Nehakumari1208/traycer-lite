import { NextResponse } from 'next/server';

export async function GET() {
  try {
    console.log('🧪 Testing Mastra workflow import...');
    
    // Try to import the workflow
    const { planGenerationWorkflow } = await import('../../../lib/workflows/planGenerationWorkflow');
    
    console.log('✅ Workflow imported successfully');
    console.log('📋 Workflow type:', typeof planGenerationWorkflow);
    console.log('📋 Workflow properties:', Object.keys(planGenerationWorkflow || {}));
    
    // Try to execute with minimal input
    const testInput = {
      title: 'Test Plan',
      description: 'Testing workflow execution',
      context: 'test',
      existingFiles: [],
      requirements: ['Basic test requirement'],
    };
    
    console.log('🚀 Attempting to execute workflow...');
    
    try {
      const result = await planGenerationWorkflow.execute(testInput);
      console.log('✅ Workflow executed successfully');
      return NextResponse.json({ 
        success: true, 
        message: 'Workflow executed',
        result: result ? 'Has result' : 'No result'
      });
    } catch (execError: any) {
      console.error('❌ Workflow execution error:', execError);
      return NextResponse.json({ 
        success: false, 
        message: 'Workflow execution failed',
        error: execError.message,
        stack: execError.stack
      });
    }
    
  } catch (error: any) {
    console.error('❌ Test failed:', error);
    return NextResponse.json({ 
      success: false, 
      error: error.message,
      stack: error.stack
    });
  }
}