// Test what methods are available on Agent
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from './mastra/llmProvider';

const testAgent = new Agent({
  name: 'test',
  description: 'test',
  instructions: 'test',
  model: getLocalModel(),
});

console.log('Agent methods:');
console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(testAgent)));

// Try to call with a simple string
async function test() {
  try {
    // Try different approaches
    console.log('\nTrying generate with string...');
    const result1 = await testAgent.generate('Hello');
    console.log('Success with generate(string):', result1);
  } catch (e: any) {
    console.log('Error with generate(string):', e.message);
  }

  try {
    console.log('\nTrying generate with array...');
    const result2 = await testAgent.generate([{ role: 'user', content: 'Hello' }]);
    console.log('Success with generate(array):', result2);
  } catch (e: any) {
    console.log('Error with generate(array):', e.message);
  }
}

test();