// Plan Generation Workflow - Orchestrates agents to generate comprehensive plans
import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import { processThinkingResponse } from '../mastra/llmProvider';

// Define workflow input schema
const inputSchema = z.object({
  title: z.string().describe('Project title'),
  description: z.string().describe('Project description'),
  context: z.string().optional().describe('Additional context'),
  existingFiles: z.array(z.string()).optional().describe('Existing codebase files'),
  requirements: z.array(z.string()).optional().describe('Specific requirements'),
});

// Define workflow output schema - comprehensive plan
const outputSchema = z.object({
  plan: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    requirements: z.object({
      functional: z.array(z.string()),
      nonFunctional: z.array(z.string()),
      constraints: z.array(z.string()),
    }),
    architecture: z.object({
      style: z.string(),
      components: z.array(z.string()),
      patterns: z.array(z.string()),
      stack: z.record(z.array(z.string())),
    }),
    steps: z.array(z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      type: z.string(),
      priority: z.string(),
      dependencies: z.array(z.string()),
      estimatedTime: z.number(),
      complexity: z.number(),
      riskLevel: z.string(),
    })),
    risks: z.array(z.object({
      title: z.string(),
      impact: z.string(),
      likelihood: z.string(),
      mitigation: z.string(),
    })),
    metrics: z.object({
      totalTime: z.number(),
      complexity: z.number(),
      riskLevel: z.string(),
      stepCount: z.number(),
    }),
  }),
  metadata: z.object({
    generatedAt: z.string(),
    agents: z.array(z.string()),
    confidence: z.number(),
  }),
});

// Step 1: Analyze codebase context
const analyzeCodebase = createStep({
  id: 'analyze-codebase',
  description: 'Analyze existing codebase for context',
  inputSchema: inputSchema,
  outputSchema: z.object({
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData }) => {
    console.log('📊 Step 1: Analyzing codebase...');
    
    // Skip tool usage for now - database not populated
    // The tool requires a complex RuntimeContext that's not easily mocked
    let codebaseAnalysis = {
      patterns: [],
      architecture: { 
        style: 'unknown', 
        layers: [], 
        components: [], 
        frameworks: [] 
      },
      statistics: { 
        totalFiles: 0, 
        totalLines: 0, 
        languages: {} 
      },
    };
    console.log('✅ Using default codebase analysis');
    
    return {
      codebaseAnalysis,
      inputData,
    };
  },
});

// Step 2: Extract requirements using Requirements Analyst
const extractRequirements = createStep({
  id: 'extract-requirements',
  description: 'Extract and analyze requirements',
  inputSchema: z.object({
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: z.object({
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData: stepInput }) => {
    console.log('📋 Step 2: Extracting requirements...');
    
    // Import agent directly
    const { requirementsAnalyst } = await import('../agents/requirementsAnalyst');
    
    const prompt = `
Analyze the following project requirements:

Title: ${stepInput.inputData.title}
Description: ${stepInput.inputData.description}
Context: ${stepInput.inputData.context || 'General web development'}
Existing Codebase: ${JSON.stringify(stepInput.codebaseAnalysis.statistics)}

Additional Requirements:
${stepInput.inputData.requirements?.join('\n') || 'None specified'}

Extract functional requirements, non-functional requirements, constraints, and assumptions.
`;
    
    // Use generateVNext for V2 models
    const response = await requirementsAnalyst.generateVNext(prompt);
    
    // Parse requirements from response
    let requirements;
    try {
      const responseText = processThinkingResponse(response.text || response);
      requirements = JSON.parse(responseText);
    } catch {
      // Fallback if response isn't valid JSON
      requirements = {
        functionalRequirements: [stepInput.inputData.description],
        nonFunctionalRequirements: ['Performance', 'Security', 'Usability'],
        constraints: [],
        assumptions: [],
      };
    }
    
    return {
      requirements,
      codebaseAnalysis: stepInput.codebaseAnalysis,
      inputData: stepInput.inputData,
    };
  },
});

// Step 3: Design architecture using Architecture Agent
const designArchitecture = createStep({
  id: 'design-architecture',
  description: 'Design system architecture',
  inputSchema: z.object({
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: z.object({
    architecture: z.any(),
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData: stepInput }) => {
    console.log('🏗️ Step 3: Designing architecture...');
    
    // Import agent directly
    const { architectureAgent } = await import('../agents/architectureAgent');
    
    const prompt = `
Design the architecture for this project:

Requirements: ${JSON.stringify(stepInput.requirements)}
Existing Architecture: ${JSON.stringify(stepInput.codebaseAnalysis.architecture)}

Create a technical architecture that addresses all requirements while fitting with the existing codebase.
`;
    
    const response = await architectureAgent.generateVNext(prompt);
    
    // Parse architecture from response
    let architecture;
    try {
      const responseText = processThinkingResponse(response.text || response);
      architecture = JSON.parse(responseText);
    } catch {
      // Fallback architecture
      architecture = {
        systemArchitecture: {
          type: 'monolithic',
          components: ['Frontend', 'API', 'Database'],
        },
        designPatterns: ['MVC', 'Repository'],
        technologyStack: stepInput.codebaseAnalysis.architecture,
      };
    }
    
    return {
      architecture,
      requirements: stepInput.requirements,
      codebaseAnalysis: stepInput.codebaseAnalysis,
      inputData: stepInput.inputData,
    };
  },
});

// Step 4: Create implementation plan using Implementation Planner
const createImplementationPlan = createStep({
  id: 'create-implementation-plan',
  description: 'Create detailed implementation steps',
  inputSchema: z.object({
    architecture: z.any(),
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: z.object({
    implementationPlan: z.any(),
    architecture: z.any(),
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData: stepInput }) => {
    console.log('📝 Step 4: Creating implementation plan...');
    
    // Import agent directly
    const { implementationPlanner } = await import('../agents/implementationPlanner');
    
    const prompt = `
Create a detailed implementation plan:

Project: ${stepInput.inputData.title}
Requirements: ${JSON.stringify(stepInput.requirements)}
Architecture: ${JSON.stringify(stepInput.architecture)}

Break down the implementation into concrete, actionable steps with dependencies and time estimates.
`;
    
    const response = await implementationPlanner.generateVNext(prompt);
    
    // Parse implementation plan
    let implementationPlan;
    try {
      const responseText = processThinkingResponse(response.text || response);
      implementationPlan = JSON.parse(responseText);
    } catch {
      // Fallback plan
      implementationPlan = {
        phases: [
          { name: 'Setup', steps: [] },
          { name: 'Implementation', steps: [] },
          { name: 'Testing', steps: [] },
        ],
        steps: [],
      };
    }
    
    return {
      implementationPlan,
      architecture: stepInput.architecture,
      requirements: stepInput.requirements,
      codebaseAnalysis: stepInput.codebaseAnalysis,
      inputData: stepInput.inputData,
    };
  },
});

// Step 5: Assess risks using Risk Assessor
const assessRisks = createStep({
  id: 'assess-risks',
  description: 'Assess risks and suggest mitigations',
  inputSchema: z.object({
    implementationPlan: z.any(),
    architecture: z.any(),
    requirements: z.any(),
    codebaseAnalysis: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: z.object({
    riskAssessment: z.any(),
    implementationPlan: z.any(),
    architecture: z.any(),
    requirements: z.any(),
    inputData: inputSchema,
  }),
  execute: async ({ inputData: stepInput }) => {
    console.log('⚠️ Step 5: Assessing risks...');
    
    // Import agent directly
    const { riskAssessor } = await import('../agents/riskAssessor');
    
    const prompt = `
Assess risks for this implementation plan:

Plan: ${JSON.stringify(stepInput.implementationPlan)}
Architecture: ${JSON.stringify(stepInput.architecture)}

Identify technical, security, and project risks with mitigation strategies.
`;
    
    const response = await riskAssessor.generateVNext(prompt);
    
    // Parse risk assessment
    let riskAssessment;
    try {
      const responseText = processThinkingResponse(response.text || response);
      riskAssessment = JSON.parse(responseText);
    } catch {
      // Fallback assessment
      riskAssessment = {
        risks: [],
        overallRiskLevel: 'medium',
        mitigationPlan: {},
      };
    }
    
    return {
      riskAssessment,
      implementationPlan: stepInput.implementationPlan,
      architecture: stepInput.architecture,
      requirements: stepInput.requirements,
      inputData: stepInput.inputData,
    };
  },
});

// Step 6: Optimize with dependency mapping
const optimizePlan = createStep({
  id: 'optimize-plan',
  description: 'Optimize plan with dependency analysis',
  inputSchema: z.object({
    riskAssessment: z.any(),
    implementationPlan: z.any(),
    architecture: z.any(),
    requirements: z.any(),
    inputData: inputSchema,
  }),
  outputSchema: outputSchema,
  execute: async ({ inputData: stepInput }) => {
    console.log('🔧 Step 6: Optimizing plan...');
    
    // Skip tool for now, use mock optimization
    let optimization = {
      criticalPath: stepInput.implementationPlan.steps?.map((s: any) => s.id) || [],
      totalDuration: stepInput.implementationPlan.steps?.reduce((sum: number, s: any) => sum + (s.estimatedTime || 0), 0) || 0,
      parallelGroups: [],
      optimizationSuggestions: ['Consider parallel execution where possible', 'Focus on critical path items'],
    };
    
    // Compile final plan
    const plan = {
      id: `plan-${Date.now()}`,
      title: stepInput.inputData.title,
      description: stepInput.inputData.description,
      requirements: {
        functional: stepInput.requirements.functionalRequirements || [],
        nonFunctional: stepInput.requirements.nonFunctionalRequirements || [],
        constraints: stepInput.requirements.constraints || [],
      },
      architecture: {
        style: stepInput.architecture.systemArchitecture?.type || 'monolithic',
        components: stepInput.architecture.systemArchitecture?.components || [],
        patterns: stepInput.architecture.designPatterns || [],
        stack: stepInput.architecture.technologyStack || {},
      },
      steps: (stepInput.implementationPlan.steps || []).map((step: any) => ({
        id: step.id || `step-${Date.now()}-${Math.random()}`,
        title: step.title || 'Implementation step',
        description: step.description || '',
        type: step.type || 'modify',
        priority: step.priority || 'medium',
        dependencies: step.dependencies || [],
        estimatedTime: step.estimatedTime || 120,
        complexity: step.complexity || 5,
        riskLevel: step.riskLevel || 'medium',
      })),
      risks: (stepInput.riskAssessment.risks || []).map((risk: any) => ({
        title: risk.title || risk.description || 'Unknown risk',
        impact: risk.impact || 'medium',
        likelihood: risk.likelihood || 'medium',
        mitigation: risk.mitigation?.preventive?.[0] || 'Monitor closely',
      })),
      metrics: {
        totalTime: optimization.totalDuration || 0,
        complexity: stepInput.implementationPlan.steps?.length || 0,
        riskLevel: stepInput.riskAssessment.overallRiskLevel || 'medium',
        stepCount: stepInput.implementationPlan.steps?.length || 0,
      },
    };
    
    const metadata = {
      generatedAt: new Date().toISOString(),
      agents: [
        'requirementsAnalyst',
        'architectureAgent',
        'implementationPlanner',
        'riskAssessor',
      ],
      confidence: 0.85,
    };
    
    return { plan, metadata };
  },
});

// Create and export the workflow
export const planGenerationWorkflow = createWorkflow({
  id: 'plan-generation-workflow',
  description: 'Multi-agent workflow for comprehensive plan generation',
  inputSchema,
  outputSchema,
})
  .then(analyzeCodebase)
  .then(extractRequirements)
  .then(designArchitecture)
  .then(createImplementationPlan)
  .then(assessRisks)
  .then(optimizePlan)
  .commit();