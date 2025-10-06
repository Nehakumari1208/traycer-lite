// Main Mastra Configuration - Orchestrates agents, workflows, and tools
import { Mastra } from '@mastra/core/mastra';

// Import agents
import { planningOrchestrator } from '../agents/planningOrchestrator';
import { requirementsAnalyst } from '../agents/requirementsAnalyst';
import { architectureAgent } from '../agents/architectureAgent';
import { implementationPlanner } from '../agents/implementationPlanner';
import { riskAssessor } from '../agents/riskAssessor';

// Import workflows
import { planGenerationWorkflow } from '../workflows/planGenerationWorkflow';
import { optimizedPlanGenerationWorkflow } from '../workflows/planGenerationWorkflowOptimized';

// Import tools
import { codebaseAnalysisTool } from '../tools/codebaseAnalysisTool';
import { dependencyMapperTool } from '../tools/dependencyMapperTool';

// Create the main Mastra instance
export const mastra = new Mastra({
  // Register all agents
  agents: {
    planningOrchestrator,
    requirementsAnalyst,
    architectureAgent,
    implementationPlanner,
    riskAssessor,
  },
  
  // Register workflows
  workflows: {
    planGenerationWorkflow,
    optimizedPlanGenerationWorkflow, // New optimized workflow
  },
  
  // Register tools
  tools: {
    codebaseAnalysisTool,
    dependencyMapperTool,
  },
});

// Export convenience functions for accessing agents and workflows
export function getAgent(agentName: string) {
  return mastra.getAgent(agentName);
}

export function getWorkflow(workflowName: string) {
  return mastra.getWorkflow(workflowName);
}

export function getTool(toolName: string) {
  return mastra.getTool(toolName);
}

// Initialize Mastra on module load
console.log('🚀 Mastra initialized with:');
console.log(`   - ${Object.keys(mastra.agents || {}).length} agents`);
console.log(`   - ${Object.keys(mastra.workflows || {}).length} workflows`);
console.log(`   - ${Object.keys(mastra.tools || {}).length} tools`);