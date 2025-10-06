// Optimized Plan Generation Workflow with Parallel Execution
import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { processThinkingResponse } from '../mastra/llmProvider';
import { getCachedPlanningConfig } from '../config/llm.config';

// Define workflow input schema with planning mode
const inputSchema = z.object({
  title: z.string().describe('Project title'),
  description: z.string().describe('Project description'),
  context: z.string().optional().describe('Additional context'),
  existingFiles: z.array(z.string()).optional().describe('Existing codebase files'),
  requirements: z.array(z.string()).optional().describe('Specific requirements'),
  planningMode: z.enum(['quick', 'standard', 'comprehensive']).optional(),
});

// Optimized output schema
const outputSchema = z.object({
  plan: z.any(),
  metadata: z.object({
    generatedAt: z.string(),
    agents: z.array(z.string()),
    confidence: z.number(),
    executionTime: z.number(),
  }),
});

// Step 1: Quick Analysis (always runs)
const quickAnalysis = createStep({
  id: 'quick-analysis',
  description: 'Quick context analysis',
  inputSchema: inputSchema,
  outputSchema: z.object({
    context: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData }) => {
    console.log('⚡ Quick analysis starting...');
    const startTime = Date.now();
    
    // Minimal analysis for context
    const context = {
      title: inputData.title,
      description: inputData.description,
      mode: inputData.planningMode || 'standard',
      hasExistingFiles: (inputData.existingFiles?.length || 0) > 0,
      requirementCount: inputData.requirements?.length || 0,
    };
    
    console.log(`✅ Quick analysis done in ${Date.now() - startTime}ms`);
    return { context, inputData };
  },
});

// Step 2: Parallel Agent Execution (for standard/comprehensive modes)
const parallelAgentExecution = createStep({
  id: 'parallel-agents',
  description: 'Execute agents in parallel based on mode',
  inputSchema: z.object({
    context: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: z.object({
    agentResults: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData: stepInput }) => {
    const mode = stepInput.inputData.planningMode || 'standard';
    console.log(`🚀 Parallel agent execution for ${mode} mode`);
    const startTime = Date.now();
    
    const planningConfig = getCachedPlanningConfig();
    
    // Define which agents to run based on mode
    const agentsToRun = mode === 'comprehensive' 
      ? ['requirements', 'architecture', 'implementation', 'risk']
      : mode === 'standard'
      ? ['requirements', 'implementation'] 
      : [];
    
    if (agentsToRun.length === 0) {
      return { agentResults: {}, inputData: stepInput.inputData };
    }
    
    // Import agents
    const agents = await Promise.all([
      agentsToRun.includes('requirements') ? import('../agents/requirementsAnalyst') : null,
      agentsToRun.includes('architecture') ? import('../agents/architectureAgent') : null,
      agentsToRun.includes('implementation') ? import('../agents/implementationPlanner') : null,
      agentsToRun.includes('risk') ? import('../agents/riskAssessor') : null,
    ]);
    
    // Create concise prompts based on mode
    const createPrompt = (type: string) => {
      const baseInfo = `Title: ${stepInput.inputData.title}\nDescription: ${stepInput.inputData.description}`;
      
      if (mode === 'comprehensive') {
        return `${baseInfo}\n\nProvide detailed ${type} analysis with comprehensive coverage.`;
      } else {
        return `${baseInfo}\n\nProvide concise ${type} - focus on essentials only. Max 5 key points.`;
      }
    };
    
    // Execute agents in parallel
    const parallelPromises = [];
    
    if (agentsToRun.includes('requirements') && agents[0]) {
      parallelPromises.push(
        agents[0].requirementsAnalyst.generateVNext(createPrompt('requirements'))
          .then(r => ({ type: 'requirements', result: processThinkingResponse(r.text || r) }))
          .catch(e => ({ type: 'requirements', error: e.message }))
      );
    }
    
    if (agentsToRun.includes('architecture') && agents[1]) {
      parallelPromises.push(
        agents[1].architectureAgent.generateVNext(createPrompt('architecture'))
          .then(r => ({ type: 'architecture', result: processThinkingResponse(r.text || r) }))
          .catch(e => ({ type: 'architecture', error: e.message }))
      );
    }
    
    if (agentsToRun.includes('implementation') && agents[2]) {
      parallelPromises.push(
        agents[2].implementationPlanner.generateVNext(createPrompt('implementation plan'))
          .then(r => ({ type: 'implementation', result: processThinkingResponse(r.text || r) }))
          .catch(e => ({ type: 'implementation', error: e.message }))
      );
    }
    
    if (agentsToRun.includes('risk') && agents[3]) {
      parallelPromises.push(
        agents[3].riskAssessor.generateVNext(createPrompt('risk assessment'))
          .then(r => ({ type: 'risk', result: processThinkingResponse(r.text || r) }))
          .catch(e => ({ type: 'risk', error: e.message }))
      );
    }
    
    // Wait for all agents with timeout
    const timeout = mode === 'comprehensive' ? 120000 : 60000; // 2 min vs 1 min
    const results = await Promise.race([
      Promise.all(parallelPromises),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Agent timeout')), timeout)
      )
    ]) as any[];
    
    // Organize results
    const agentResults = {
      requirements: results.find(r => r.type === 'requirements')?.result || null,
      architecture: results.find(r => r.type === 'architecture')?.result || null,
      implementation: results.find(r => r.type === 'implementation')?.result || null,
      risk: results.find(r => r.type === 'risk')?.result || null,
    };
    
    console.log(`✅ Parallel execution completed in ${Date.now() - startTime}ms`);
    console.log(`   Successful agents: ${Object.values(agentResults).filter(v => v !== null).length}`);
    
    return { agentResults, inputData: stepInput.inputData };
  },
});

// Step 3: Compile Final Plan
const compilePlan = createStep({
  id: 'compile-plan',
  description: 'Compile results into final plan',
  inputSchema: z.object({
    agentResults: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: outputSchema,
  execute: async ({ inputData: stepInput }) => {
    console.log('📝 Compiling final plan...');
    const startTime = Date.now();
    
    const mode = stepInput.inputData.planningMode || 'standard';
    const agentResults = stepInput.agentResults;
    
    // Parse agent results
    let requirements = { functional: [], nonFunctional: [], constraints: [] };
    let architecture = { style: 'monolithic', components: [], patterns: [] };
    let implementationSteps = [];
    let risks = [];
    
    // Try to parse JSON from agent responses
    try {
      if (agentResults.requirements) {
        const parsed = JSON.parse(agentResults.requirements);
        requirements = {
          functional: parsed.functionalRequirements || [],
          nonFunctional: parsed.nonFunctionalRequirements || [],
          constraints: parsed.constraints || [],
        };
      }
    } catch (e) {
      // Fallback to basic requirements
      requirements.functional = [stepInput.inputData.description];
    }
    
    try {
      if (agentResults.implementation) {
        const parsed = JSON.parse(agentResults.implementation);
        implementationSteps = parsed.steps || parsed.phases?.flatMap((p: any) => p.steps) || [];
      }
    } catch (e) {
      // Create basic steps
      implementationSteps = [
        { title: 'Setup', description: 'Initial setup', type: 'create' },
        { title: 'Implementation', description: 'Main implementation', type: 'modify' },
        { title: 'Testing', description: 'Add tests', type: 'test' },
      ];
    }
    
    // Create plan steps
    const steps = implementationSteps.map((step: any, index: number) => ({
      id: `step-${Date.now()}-${index}`,
      title: step.title || `Step ${index + 1}`,
      description: step.description || '',
      type: step.type || 'modify',
      priority: index < 3 ? 'high' : 'medium',
      dependencies: index > 0 ? [`step-${Date.now()}-${index - 1}`] : [],
      estimatedTime: mode === 'quick' ? 30 : mode === 'standard' ? 60 : 120,
      complexity: mode === 'comprehensive' ? 7 : 5,
      riskLevel: 'medium',
    }));
    
    const plan = {
      id: `plan-${Date.now()}`,
      title: stepInput.inputData.title,
      description: stepInput.inputData.description,
      requirements,
      architecture,
      steps: steps.length > 0 ? steps : [
        {
          id: `step-${Date.now()}-1`,
          title: 'Implementation',
          description: 'Implement the feature',
          type: 'create',
          priority: 'high',
          dependencies: [],
          estimatedTime: 60,
          complexity: 5,
          riskLevel: 'medium',
        }
      ],
      risks,
      metrics: {
        totalTime: steps.reduce((sum: number, s: any) => sum + s.estimatedTime, 0),
        complexity: 5,
        riskLevel: 'medium',
        stepCount: steps.length,
      },
    };
    
    const metadata = {
      generatedAt: new Date().toISOString(),
      agents: Object.keys(agentResults).filter(k => agentResults[k] !== null),
      confidence: mode === 'comprehensive' ? 0.9 : mode === 'standard' ? 0.8 : 0.7,
      executionTime: Date.now() - startTime,
    };
    
    console.log(`✅ Plan compiled in ${Date.now() - startTime}ms`);
    return { plan, metadata };
  },
});

// Create optimized workflow with conditional execution
export const optimizedPlanGenerationWorkflow = createWorkflow({
  id: 'optimized-plan-generation',
  description: 'Optimized multi-agent workflow with parallel execution',
  inputSchema,
  outputSchema,
})
  .then(quickAnalysis)
  .then(parallelAgentExecution)
  .then(compilePlan)
  .commit();