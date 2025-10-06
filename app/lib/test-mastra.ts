// Test Mastra initialization
import { Mastra } from '@mastra/core/mastra';
import { Agent } from '@mastra/core/agent';
import { createTool } from '@mastra/core/tools';
import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { getLocalModel } from './mastra/llmProvider';

// Create a simple test agent
const testAgent = new Agent({
  name: 'test-agent',
  description: 'A simple test agent',
  instructions: 'You are a test agent.',
  model: getLocalModel(),
});

// Create a simple test tool
const testTool = createTool({
  id: 'test-tool',
  description: 'A test tool',
  inputSchema: z.object({ input: z.string() }),
  outputSchema: z.object({ output: z.string() }),
  execute: async ({ context }) => {
    return { output: `Processed: ${context.input}` };
  },
});

// Create a simple test workflow
const testStep = createStep({
  id: 'test-step',
  description: 'A test step',
  inputSchema: z.object({ input: z.string() }),
  outputSchema: z.object({ output: z.string() }),
  execute: async ({ inputData }) => {
    return { output: `Step processed: ${inputData.input}` };
  },
});

const testWorkflow = createWorkflow({
  id: 'test-workflow',
  inputSchema: z.object({ input: z.string() }),
  outputSchema: z.object({ output: z.string() }),
})
  .then(testStep)
  .commit();

// Test Mastra initialization
console.log('Creating Mastra instance...');
const mastra = new Mastra({
  agents: {
    testAgent,
  },
  workflows: {
    testWorkflow,
  },
  tools: {
    testTool,
  },
});

console.log('Mastra created!');
console.log('Agents:', Object.keys(mastra.agents || {}));
console.log('Workflows:', Object.keys(mastra.workflows || {}));
console.log('Tools:', Object.keys(mastra.tools || {}));

// Try to get the workflow
try {
  const workflow = mastra.getWorkflow('testWorkflow');
  console.log('Got workflow:', workflow ? 'Success' : 'Failed');
} catch (error) {
  console.error('Error getting workflow:', error);
}

export { mastra };