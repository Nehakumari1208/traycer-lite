// Test workflow execution
import { mastra } from './mastra/index';

async function testWorkflow() {
  console.log('Testing workflow...');
  
  try {
    const workflow = mastra.getWorkflow('planGenerationWorkflow');
    if (!workflow) {
      console.error('Workflow not found!');
      return;
    }
    
    console.log('Workflow found, creating run...');
    const run = await workflow.createRunAsync();
    
    console.log('Starting workflow...');
    const result = await run.start({
      inputData: {
        title: 'Test Project',
        description: 'A test project for debugging',
        context: 'test',
        existingFiles: [],
        requirements: [],
      },
    });
    
    console.log('Workflow result:', result);
  } catch (error) {
    console.error('Error:', error);
  }
}

testWorkflow();