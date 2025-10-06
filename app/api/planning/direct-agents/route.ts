import { NextResponse } from 'next/server';
import { IntelligentPlan, PlanStep } from '../../../../types/planning';
import { processThinkingResponse } from '../../../lib/mastra/llmProvider';

// Import agents and tools directly
import { requirementsAnalyst } from '../../../lib/agents/requirementsAnalyst';
import { architectureAgent } from '../../../lib/agents/architectureAgent';
import { implementationPlanner } from '../../../lib/agents/implementationPlanner';
import { riskAssessor } from '../../../lib/agents/riskAssessor';
import { codebaseAnalysisTool } from '../../../lib/tools/codebaseAnalysisTool';

interface PlanGenerationRequest {
  title: string;
  description: string;
  context?: string;
  existingFiles?: string[];
  requirements?: string[];
  repository?: {
    type: 'github' | 'local';
    url?: string;
    path?: string;
    name?: string;
  };
}

export async function POST(request: Request) {
  let body: PlanGenerationRequest;
  
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON in request body' },
      { status: 400 }
    );
  }

  try {
    const { title, description, context = 'general', existingFiles = [], requirements = [], repository } = body;

    if (!title || !description) {
      return NextResponse.json(
        { error: 'Title and description are required' },
        { status: 400 }
      );
    }

    console.log('🚀 Generating plan with direct agent orchestration for:', title);
    console.log('📂 Repository context:', repository);

    // Step 1: Analyze codebase
    console.log('📊 Step 1: Analyzing codebase...');
    let codebaseAnalysis;
    
    // Skip tool execution for now - database not populated
    // The tool execution requires a complex RuntimeContext that's not easily mocked
    codebaseAnalysis = {
      patterns: [],
      architecture: { style: 'unknown', layers: [], components: [], frameworks: [] },
      statistics: { totalFiles: 0, totalLines: 0, languages: {} },
    };
    console.log('✅ Using default codebase analysis');

    // Step 2: Extract requirements
    console.log('📋 Step 2: Extracting requirements...');
    const requirementsPrompt = `
Analyze the following project requirements:

Title: ${title}
Description: ${description}
Context: ${context || 'General web development'}
Existing Codebase: ${JSON.stringify(codebaseAnalysis.statistics)}

Additional Requirements:
${requirements?.join('\n') || 'None specified'}

Extract and return as JSON:
{
  "functionalRequirements": ["list of functional requirements"],
  "nonFunctionalRequirements": ["performance", "security", etc],
  "constraints": ["technical or business constraints"],
  "assumptions": ["project assumptions"]
}`;
    
    const requirementsResponse = await requirementsAnalyst.generateVNext(requirementsPrompt);
    let extractedRequirements;
    try {
      const responseText = processThinkingResponse(
        typeof requirementsResponse === 'string' 
          ? requirementsResponse 
          : (requirementsResponse.text || JSON.stringify(requirementsResponse))
      );
      extractedRequirements = JSON.parse(responseText);
    } catch {
      extractedRequirements = {
        functionalRequirements: [description],
        nonFunctionalRequirements: ['Performance', 'Security', 'Usability'],
        constraints: [],
        assumptions: [],
      };
    }
    console.log('✅ Requirements extracted');

    // Step 3: Design architecture
    console.log('🏗️ Step 3: Designing architecture...');
    const architecturePrompt = `
Design the architecture for this project:

Requirements: ${JSON.stringify(extractedRequirements)}
Existing Architecture: ${JSON.stringify(codebaseAnalysis.architecture)}

Return as JSON:
{
  "systemArchitecture": {
    "type": "monolithic/microservices/etc",
    "components": ["list of components"]
  },
  "designPatterns": ["patterns to use"],
  "technologyStack": {
    "frontend": ["technologies"],
    "backend": ["technologies"],
    "database": ["technologies"]
  }
}`;
    
    const architectureResponse = await architectureAgent.generateVNext(architecturePrompt);
    let designedArchitecture;
    try {
      const responseText = processThinkingResponse(architectureResponse.text || architectureResponse);
      designedArchitecture = JSON.parse(responseText);
    } catch {
      designedArchitecture = {
        systemArchitecture: { type: 'monolithic', components: ['Frontend', 'API', 'Database'] },
        designPatterns: ['MVC', 'Repository'],
        technologyStack: codebaseAnalysis.architecture,
      };
    }
    console.log('✅ Architecture designed');

    // Step 4: Create implementation plan
    console.log('📝 Step 4: Creating implementation plan...');
    const implementationPrompt = `
Create a detailed implementation plan:

Project: ${title}
Requirements: ${JSON.stringify(extractedRequirements)}
Architecture: ${JSON.stringify(designedArchitecture)}

Return as JSON:
{
  "steps": [
    {
      "id": "step-1",
      "title": "Step title",
      "description": "What to do",
      "type": "create/modify/refactor/test/document",
      "priority": "high/medium/low",
      "estimatedTime": 120,
      "complexity": 5,
      "dependencies": []
    }
  ]
}`;
    
    const implementationResponse = await implementationPlanner.generateVNext(implementationPrompt);
    let implementationSteps;
    try {
      const responseText = processThinkingResponse(implementationResponse.text || implementationResponse);
      const parsed = JSON.parse(responseText);
      implementationSteps = parsed.steps || [];
    } catch {
      implementationSteps = [];
    }
    console.log('✅ Implementation plan created');

    // Step 5: Assess risks
    console.log('⚠️ Step 5: Assessing risks...');
    const riskPrompt = `
Assess risks for this implementation:

Plan: ${JSON.stringify(implementationSteps)}
Architecture: ${JSON.stringify(designedArchitecture)}

Return as JSON:
{
  "risks": [
    {
      "title": "Risk title",
      "impact": "high/medium/low",
      "likelihood": "high/medium/low",
      "mitigation": "How to mitigate"
    }
  ],
  "overallRiskLevel": "low/medium/high"
}`;
    
    const riskResponse = await riskAssessor.generateVNext(riskPrompt);
    let riskAssessment;
    try {
      const responseText = processThinkingResponse(riskResponse.text || riskResponse);
      riskAssessment = JSON.parse(responseText);
    } catch {
      riskAssessment = {
        risks: [],
        overallRiskLevel: 'medium',
      };
    }
    console.log('✅ Risks assessed');

    // Create final plan
    const now = Date.now();
    const planSteps: PlanStep[] = implementationSteps.map((step: any, index: number) => ({
      id: step.id || `step-${now}-${index + 1}`,
      title: step.title || `Step ${index + 1}`,
      description: step.description || '',
      type: step.type || 'modify',
      status: 'pending',
      priority: step.priority || 'medium',
      files: [],
      dependencies: step.dependencies || [],
      blocks: [],
      estimatedTime: step.estimatedTime || 120,
      complexity: step.complexity || 5,
      riskLevel: step.riskLevel || 'medium',
      tags: [step.type || 'implementation'],
      reasoning: 'Generated by multi-agent system',
      alternatives: [],
      prerequisites: step.dependencies || [],
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    // Add default steps if none were generated
    if (planSteps.length === 0) {
      planSteps.push(
        {
          id: `step-${now}-1`,
          title: 'Requirements Analysis',
          description: `Analyze requirements for: ${title}`,
          type: 'document',
          status: 'pending',
          priority: 'high',
          files: [],
          dependencies: [],
          blocks: [],
          estimatedTime: 120,
          complexity: 3,
          riskLevel: 'low',
          tags: ['analysis'],
          reasoning: 'Understanding requirements is essential',
          alternatives: [],
          prerequisites: [],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: `step-${now}-2`,
          title: 'Implementation',
          description: 'Implement the core functionality',
          type: 'create',
          status: 'pending',
          priority: 'medium',
          files: [],
          dependencies: [`step-${now}-1`],
          blocks: [],
          estimatedTime: 480,
          complexity: 7,
          riskLevel: 'medium',
          tags: ['implementation'],
          reasoning: 'Core implementation phase',
          alternatives: [],
          prerequisites: ['Requirements Analysis'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: `step-${now}-3`,
          title: 'Testing',
          description: 'Write tests and validate',
          type: 'test',
          status: 'pending',
          priority: 'medium',
          files: [],
          dependencies: [`step-${now}-2`],
          blocks: [],
          estimatedTime: 240,
          complexity: 4,
          riskLevel: 'low',
          tags: ['testing'],
          reasoning: 'Testing ensures quality',
          alternatives: [],
          prerequisites: ['Implementation'],
          createdAt: new Date(),
          updatedAt: new Date()
        }
      );
    }

    const intelligentPlan: IntelligentPlan = {
      id: `plan-${now}`,
      title,
      description,
      steps: planSteps,
      phases: organizePhasesFromSteps(planSteps),
      originalRequest: description,
      codebaseAnalysis: {
        projectType: designedArchitecture.systemArchitecture?.type || 'component-based',
        frameworks: designedArchitecture.technologyStack?.frontend || codebaseAnalysis.architecture?.frameworks || ['Next.js', 'React'],
        architecture: designedArchitecture.systemArchitecture?.type || 'full-stack',
        complexity: codebaseAnalysis.statistics?.totalFiles > 50 ? 8 : 5,
        qualityScore: 8,
      },
      impactAnalysis: {
        affectedFiles: existingFiles,
        riskLevel: riskAssessment.overallRiskLevel || 'medium',
        testingRequired: true,
        deploymentImpact: false,
      },
      estimatedTotalTime: planSteps.reduce((sum, s) => sum + s.estimatedTime, 0),
      totalComplexity: planSteps.reduce((sum, s) => sum + s.complexity, 0) / planSteps.length,
      overallRisk: riskAssessment.overallRiskLevel || 'medium',
      aiContext: {
        model: 'multi-agent-direct',
        temperature: 0.7,
        promptTokens: 0,
        completionTokens: 0,
        generationTime: Date.now(),
      },
      exportFormats: {
        cursor: true,
        claudeCode: true,
        windsurf: true,
        markdown: true,
        json: true,
      },
      collaborators: [],
      comments: [],
      status: 'draft',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    console.log('✅ Generated multi-agent plan with', intelligentPlan.steps.length, 'steps');
    return NextResponse.json(intelligentPlan);

  } catch (error) {
    console.error('❌ Multi-agent plan generation failed:', error);
    
    // Return a basic fallback plan
    const fallbackPlan = createFallbackPlan(
      body.title || 'Implementation Plan',
      body.description || 'Development task'
    );
    
    return NextResponse.json(fallbackPlan);
  }
}

function organizePhasesFromSteps(steps: PlanStep[]) {
  const phases = [];
  
  const analysisSteps = steps.filter(s => s.type === 'document' && s.priority === 'high').map(s => s.id);
  const implementationSteps = steps.filter(s => ['create', 'modify', 'refactor'].includes(s.type)).map(s => s.id);
  const testingSteps = steps.filter(s => s.type === 'test').map(s => s.id);
  const documentationSteps = steps.filter(s => s.type === 'document' && s.priority !== 'high').map(s => s.id);
  
  if (analysisSteps.length > 0) {
    phases.push({
      name: 'Analysis & Planning',
      description: 'Understand requirements and plan approach',
      steps: analysisSteps
    });
  }
  
  if (implementationSteps.length > 0) {
    phases.push({
      name: 'Implementation',
      description: 'Core development work',
      steps: implementationSteps
    });
  }
  
  if (testingSteps.length > 0) {
    phases.push({
      name: 'Testing & Validation',
      description: 'Ensure quality and prevent regressions',
      steps: testingSteps
    });
  }
  
  if (documentationSteps.length > 0) {
    phases.push({
      name: 'Documentation',
      description: 'Document changes and decisions',
      steps: documentationSteps
    });
  }
  
  return phases;
}

function createFallbackPlan(title: string, description: string): IntelligentPlan {
  const now = Date.now();
  const steps: PlanStep[] = [
    {
      id: `step-${now}-1`,
      title: 'Requirements Analysis',
      description: `Analyze requirements for: ${title}`,
      type: 'document',
      status: 'pending',
      priority: 'high',
      files: [],
      dependencies: [],
      blocks: [],
      estimatedTime: 120,
      complexity: 3,
      riskLevel: 'low',
      tags: ['analysis'],
      reasoning: 'Understanding requirements is essential',
      alternatives: [],
      prerequisites: [],
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: `step-${now}-2`,
      title: 'Implementation',
      description: 'Implement the core functionality',
      type: 'create',
      status: 'pending',
      priority: 'medium',
      files: [],
      dependencies: [`step-${now}-1`],
      blocks: [],
      estimatedTime: 480,
      complexity: 7,
      riskLevel: 'medium',
      tags: ['implementation'],
      reasoning: 'Core implementation phase',
      alternatives: [],
      prerequisites: ['Requirements Analysis'],
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: `step-${now}-3`,
      title: 'Testing',
      description: 'Write tests and validate',
      type: 'test',
      status: 'pending',
      priority: 'medium',
      files: [],
      dependencies: [`step-${now}-2`],
      blocks: [],
      estimatedTime: 240,
      complexity: 4,
      riskLevel: 'low',
      tags: ['testing'],
      reasoning: 'Testing ensures quality',
      alternatives: [],
      prerequisites: ['Implementation'],
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];
  
  return {
    id: `plan-${now}`,
    title,
    description,
    steps,
    phases: organizePhasesFromSteps(steps),
    originalRequest: description,
    codebaseAnalysis: {
      projectType: 'general',
      frameworks: ['TypeScript'],
      architecture: 'component-based',
      complexity: 5,
      qualityScore: 7
    },
    impactAnalysis: {
      affectedFiles: [],
      riskLevel: 'medium',
      testingRequired: true,
      deploymentImpact: false
    },
    estimatedTotalTime: 840,
    totalComplexity: 5,
    overallRisk: 'medium',
    aiContext: {
      model: 'fallback-system',
      temperature: 0.7,
      promptTokens: 0,
      completionTokens: 0,
      generationTime: Date.now()
    },
    exportFormats: {
      cursor: true,
      claudeCode: true,
      windsurf: true,
      markdown: true,
      json: true
    },
    collaborators: [],
    comments: [],
    status: 'draft',
    createdAt: new Date(),
    updatedAt: new Date()
  };
}