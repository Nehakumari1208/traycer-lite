// Dependency Mapper Tool - Maps and analyzes dependencies between plan steps
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const dependencyMapperTool = createTool({
  id: 'dependency-mapper',
  description: 'Maps dependencies between plan steps and identifies critical paths',
  
  inputSchema: z.object({
    steps: z.array(z.object({
      id: z.string(),
      title: z.string(),
      dependencies: z.array(z.string()).optional(),
      estimatedTime: z.number(), // in minutes
      priority: z.enum(['low', 'medium', 'high', 'critical']),
    })),
    analysisType: z.enum(['critical-path', 'parallel-opportunities', 'bottlenecks', 'all']).default('all'),
  }),
  
  outputSchema: z.object({
    criticalPath: z.array(z.string()).describe('Step IDs in the critical path'),
    totalDuration: z.number().describe('Total project duration in minutes'),
    parallelGroups: z.array(z.array(z.string())).describe('Groups of steps that can be done in parallel'),
    bottlenecks: z.array(z.object({
      stepId: z.string(),
      reason: z.string(),
      impact: z.enum(['low', 'medium', 'high']),
      suggestions: z.array(z.string()),
    })),
    dependencyGraph: z.object({
      nodes: z.array(z.object({
        id: z.string(),
        level: z.number(),
        earliestStart: z.number(),
        latestStart: z.number(),
        slack: z.number(),
      })),
      edges: z.array(z.object({
        from: z.string(),
        to: z.string(),
        type: z.enum(['blocks', 'requires', 'optional']),
      })),
    }),
    optimizationSuggestions: z.array(z.string()),
  }),
  
  execute: async ({ context }) => {
    const { steps, analysisType } = context;
    
    console.log(`🔗 Mapping dependencies for ${steps.length} steps`);
    
    // Build dependency graph
    const graph = buildDependencyGraph(steps);
    
    // Calculate critical path using CPM (Critical Path Method)
    const criticalPath = calculateCriticalPath(graph, steps);
    
    // Find parallel opportunities
    const parallelGroups = findParallelOpportunities(graph, steps);
    
    // Identify bottlenecks
    const bottlenecks = identifyBottlenecks(graph, steps);
    
    // Calculate total duration
    const totalDuration = calculateTotalDuration(criticalPath, steps);
    
    // Generate optimization suggestions
    const optimizationSuggestions = generateOptimizationSuggestions(
      criticalPath,
      parallelGroups,
      bottlenecks,
      steps
    );
    
    return {
      criticalPath: criticalPath.map(node => node.id),
      totalDuration,
      parallelGroups: parallelGroups.map(group => group.map(s => s.id)),
      bottlenecks,
      dependencyGraph: graph,
      optimizationSuggestions,
    };
  },
});

function buildDependencyGraph(steps: any[]) {
  const nodes: any[] = [];
  const edges: any[] = [];
  const levels = calculateLevels(steps);
  
  // Create nodes with timing information
  steps.forEach(step => {
    nodes.push({
      id: step.id,
      level: levels[step.id] || 0,
      earliestStart: 0, // Will be calculated
      latestStart: 0, // Will be calculated
      slack: 0, // Will be calculated
    });
    
    // Create edges for dependencies
    if (step.dependencies && step.dependencies.length > 0) {
      step.dependencies.forEach((depId: string) => {
        edges.push({
          from: depId,
          to: step.id,
          type: 'requires',
        });
      });
    }
  });
  
  // Calculate timing for each node
  calculateNodeTiming(nodes, edges, steps);
  
  return { nodes, edges };
}

function calculateLevels(steps: any[]) {
  const levels: Record<string, number> = {};
  const visited = new Set<string>();
  
  function calculateLevel(stepId: string): number {
    if (visited.has(stepId)) return levels[stepId] || 0;
    visited.add(stepId);
    
    const step = steps.find(s => s.id === stepId);
    if (!step) return 0;
    
    if (!step.dependencies || step.dependencies.length === 0) {
      levels[stepId] = 0;
      return 0;
    }
    
    const maxDepLevel = Math.max(
      ...step.dependencies.map((depId: string) => calculateLevel(depId))
    );
    
    levels[stepId] = maxDepLevel + 1;
    return levels[stepId];
  }
  
  steps.forEach(step => calculateLevel(step.id));
  return levels;
}

function calculateNodeTiming(nodes: any[], edges: any[], steps: any[]) {
  const stepMap = new Map(steps.map(s => [s.id, s]));
  
  // Forward pass - calculate earliest start times
  const sortedNodes = [...nodes].sort((a, b) => a.level - b.level);
  
  sortedNodes.forEach(node => {
    const incomingEdges = edges.filter(e => e.to === node.id);
    if (incomingEdges.length === 0) {
      node.earliestStart = 0;
    } else {
      node.earliestStart = Math.max(
        ...incomingEdges.map(edge => {
          const fromNode = nodes.find(n => n.id === edge.from);
          const fromStep = stepMap.get(edge.from);
          return (fromNode?.earliestStart || 0) + (fromStep?.estimatedTime || 0);
        })
      );
    }
  });
  
  // Calculate project end time
  const projectEndTime = Math.max(
    ...nodes.map(node => {
      const step = stepMap.get(node.id);
      return node.earliestStart + (step?.estimatedTime || 0);
    })
  );
  
  // Backward pass - calculate latest start times
  const reversedNodes = [...nodes].sort((a, b) => b.level - a.level);
  
  reversedNodes.forEach(node => {
    const outgoingEdges = edges.filter(e => e.from === node.id);
    const step = stepMap.get(node.id);
    
    if (outgoingEdges.length === 0) {
      node.latestStart = projectEndTime - (step?.estimatedTime || 0);
    } else {
      node.latestStart = Math.min(
        ...outgoingEdges.map(edge => {
          const toNode = nodes.find(n => n.id === edge.to);
          return (toNode?.latestStart || projectEndTime);
        })
      ) - (step?.estimatedTime || 0);
    }
    
    // Calculate slack (float)
    node.slack = node.latestStart - node.earliestStart;
  });
}

function calculateCriticalPath(graph: any, steps: any[]) {
  // Critical path consists of nodes with zero slack
  const criticalNodes = graph.nodes
    .filter((node: any) => node.slack === 0)
    .sort((a: any, b: any) => a.earliestStart - b.earliestStart);
  
  return criticalNodes;
}

function findParallelOpportunities(graph: any, steps: any[]) {
  const parallelGroups: any[][] = [];
  const levels = new Map<number, any[]>();
  
  // Group nodes by level
  graph.nodes.forEach((node: any) => {
    const level = node.level;
    if (!levels.has(level)) {
      levels.set(level, []);
    }
    levels.get(level)!.push(
      steps.find(s => s.id === node.id)
    );
  });
  
  // Each level represents potential parallel work
  levels.forEach((levelSteps, level) => {
    if (levelSteps.length > 1) {
      parallelGroups.push(levelSteps);
    }
  });
  
  return parallelGroups;
}

function identifyBottlenecks(graph: any, steps: any[]) {
  const bottlenecks: any[] = [];
  
  // Find steps that block many others
  graph.nodes.forEach((node: any) => {
    const outgoingEdges = graph.edges.filter((e: any) => e.from === node.id);
    const step = steps.find(s => s.id === node.id);
    
    if (outgoingEdges.length >= 3) {
      bottlenecks.push({
        stepId: node.id,
        reason: `Blocks ${outgoingEdges.length} other steps`,
        impact: outgoingEdges.length >= 5 ? 'high' : 'medium',
        suggestions: [
          'Consider breaking this step into smaller pieces',
          'Look for ways to decouple dependencies',
          'Prioritize completing this step early',
        ],
      });
    }
    
    // Check for long-duration critical path steps
    if (node.slack === 0 && step && step.estimatedTime > 480) { // More than 8 hours
      bottlenecks.push({
        stepId: node.id,
        reason: 'Long duration on critical path',
        impact: 'high',
        suggestions: [
          'Break into smaller, parallel tasks',
          'Assign multiple resources',
          'Consider reducing scope',
        ],
      });
    }
  });
  
  return bottlenecks;
}

function calculateTotalDuration(criticalPath: any[], steps: any[]) {
  if (criticalPath.length === 0) return 0;
  
  const lastNode = criticalPath[criticalPath.length - 1];
  const lastStep = steps.find(s => s.id === lastNode.id);
  
  return lastNode.earliestStart + (lastStep?.estimatedTime || 0);
}

function generateOptimizationSuggestions(
  criticalPath: any[],
  parallelGroups: any[][],
  bottlenecks: any[],
  steps: any[]
) {
  const suggestions: string[] = [];
  
  // Suggest parallelization
  if (parallelGroups.length > 0) {
    const totalParallel = parallelGroups.reduce((sum, group) => sum + group.length, 0);
    suggestions.push(
      `${totalParallel} steps can be executed in parallel across ${parallelGroups.length} groups`
    );
  }
  
  // Suggest focusing on critical path
  if (criticalPath.length > 0) {
    suggestions.push(
      `Focus resources on the ${criticalPath.length} critical path steps to avoid delays`
    );
  }
  
  // Suggest addressing bottlenecks
  if (bottlenecks.length > 0) {
    const highImpact = bottlenecks.filter(b => b.impact === 'high');
    if (highImpact.length > 0) {
      suggestions.push(
        `Address ${highImpact.length} high-impact bottlenecks to improve flow`
      );
    }
  }
  
  // Suggest quick wins
  const nonCriticalQuickWins = steps.filter(
    s => !criticalPath.find(cp => cp.id === s.id) && s.estimatedTime <= 60
  );
  if (nonCriticalQuickWins.length > 0) {
    suggestions.push(
      `Complete ${nonCriticalQuickWins.length} quick tasks (≤1 hour) to build momentum`
    );
  }
  
  return suggestions;
}