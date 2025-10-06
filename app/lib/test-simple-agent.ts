// Test simple agent call
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from './mastra/llmProvider';

async function test() {
  const agent = new Agent({
    name: 'testAgent',
    description: 'Test agent',
    instructions: 'You are a helpful assistant. Respond with a simple JSON object.',
    model: getLocalModel(),
  });

  console.log('Testing generateVNext...');
  
  try {
    const result = await agent.generateVNext('Give me a simple JSON object with one field called "status" set to "working"');
    console.log('Result:', result);
    console.log('Text:', result.text);
  } catch (error) {
    console.error('Error:', error);
  }
}

test();