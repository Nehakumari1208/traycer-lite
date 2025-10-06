import { NextResponse } from 'next/server';
import { getLLMClient } from '../../../lib/ai/llmClient';
import { getRAGSystem } from '../../../lib/ai/ragSystem';
import { IntelligentPlan, PlanStep } from '../../../../types/planning';

interface PlanGenerationRequest {
  title: string;
  description: string;
  context?: string;
  existingFiles?: string[];
  requirements?: string[];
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
    const { title, description, context = 'general', existingFiles = [], requirements = [] } = body;

    if (!title || !description) {
      return NextResponse.json(
        { error: 'Title and description are required' },
        { status: 400 }
      );
    }

    console.log('🎯 Generating AI plan for:', title);

    // Get RAG system and LLM client
    const ragSystem = getRAGSystem();
    const llmClient = getLLMClient();

    try {
      // First try to use RAG system for context-aware planning
      const ragQuery = {
        type: 'planning' as const,
        query: `${title}: ${description}`,
        context: {
          requirement: `Project: ${title}\nContext: ${context}`,
          codeSnippet: existingFiles.join('\n')
        },
        options: {
          maxSimilarResults: 3,
          maxDependencyDepth: 2,
          includeImpactAnalysis: true,
          includePatterns: true
        }
      };
      
      const ragResponse = await ragSystem.generatePlan(ragQuery);
      const planSteps = parsePlanFromLLMResponse(ragResponse.content, title);
      
      const intelligentPlan = createIntelligentPlan(
        title,
        description,
        context,
        existingFiles,
        planSteps,
        'rag-system'
      );

      console.log('✅ Generated plan with', planSteps.length, 'steps');
      return NextResponse.json(intelligentPlan);

    } catch (ragError) {
      console.warn('⚠️ RAG system failed, falling back to direct LLM:', ragError);
      
      // Fallback to direct LLM call
      const llmResponse = await llmClient.generatePlan(
        `${title}: ${description}`,
        `${context} development project`,
        existingFiles.map(f => `Existing file: ${f}`),
        `Planning for ${context} project`
      );

      const planSteps = parsePlanFromLLMResponse(llmResponse.content, title);
      
      const intelligentPlan = createIntelligentPlan(
        title,
        description,
        context,
        existingFiles,
        planSteps,
        'llm-direct'
      );

      return NextResponse.json(intelligentPlan);
    }

  } catch (error) {
    console.error('❌ Plan generation failed:', error);
    
    // Return a fallback plan if AI generation fails
    const fallbackPlan = createFallbackPlan(
      body.title || 'Implementation Plan',
      body.description || 'Development task'
    );
    
    return NextResponse.json(fallbackPlan);
  }
}

function createIntelligentPlan(
  title: string,
  description: string,
  context: string,
  existingFiles: string[],
  planSteps: PlanStep[],
  generatedBy: string
): IntelligentPlan {
  return {
    id: `plan-${Date.now()}`,
    title,
    description,
    steps: planSteps,
    phases: organizePhasesFromSteps(planSteps),
    originalRequest: description,
    codebaseAnalysis: {
      projectType: context,
      frameworks: extractFrameworks(existingFiles),
      architecture: 'component-based',
      complexity: existingFiles.length > 50 ? 8 : 5,
      qualityScore: 7
    },
    impactAnalysis: {
      affectedFiles: existingFiles,
      riskLevel: assessRiskLevel(planSteps),
      testingRequired: true,
      deploymentImpact: false
    },
    estimatedTotalTime: calculateTotalTimeMinutes(planSteps),
    totalComplexity: assessComplexityScore(planSteps),
    overallRisk: assessRiskLevel(planSteps),
    aiContext: {
      model: generatedBy,
      temperature: 0.7,
      promptTokens: 500,
      completionTokens: 1500,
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

function parsePlanFromLLMResponse(llmResponse: string, title: string): PlanStep[] {
  const steps: PlanStep[] = [];
  
  try {
    // Remove <think> tags and their content if present (for thinking models)
    const cleanResponse = llmResponse.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    
    // Try to parse structured response
    const lines = cleanResponse.split('\n').filter(line => line.trim());
    let currentStep: Partial<PlanStep> | null = null;
    let stepCounter = 1;

    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (trimmedLine.match(/^\d+\.|^-\s+|^Step\s+\d+/i) || trimmedLine.includes('Title:')) {
        // Start of new step
        if (currentStep && currentStep.title) {
          steps.push(createPlanStep(currentStep, stepCounter++));
        }
        
        currentStep = {};
        
        // Extract title
        const titleMatch = trimmedLine.match(/(?:Title:\s*)?(.+)$/i);
        if (titleMatch) {
          currentStep.title = titleMatch[1].replace(/^[\d.-]+\s*/, '').trim();
        }
      } else if (trimmedLine.toLowerCase().startsWith('description:')) {
        if (currentStep) {
          currentStep.description = trimmedLine.replace(/^description:\s*/i, '');
        }
      } else if (trimmedLine.toLowerCase().startsWith('type:')) {
        if (currentStep) {
          const typeMatch = trimmedLine.match(/type:\s*(\w+)/i);
          if (typeMatch) {
            const type = typeMatch[1].toLowerCase();
            if (['create', 'modify', 'delete', 'refactor', 'test', 'document'].includes(type)) {
              currentStep.type = type as PlanStep['type'];
            }
          }
        }
      } else if (trimmedLine.toLowerCase().startsWith('priority:')) {
        if (currentStep) {
          const priorityMatch = trimmedLine.match(/priority:\s*(\w+)/i);
          if (priorityMatch) {
            const priority = priorityMatch[1].toLowerCase();
            if (['low', 'medium', 'high', 'critical'].includes(priority)) {
              currentStep.priority = priority as PlanStep['priority'];
            }
          }
        }
      } else if (trimmedLine.toLowerCase().startsWith('estimated time:') || trimmedLine.toLowerCase().startsWith('time:')) {
        if (currentStep) {
          const timeStr = trimmedLine.replace(/^(?:estimated\s+)?time:\s*/i, '');
          currentStep.estimatedTime = parseTimeToMinutes(timeStr);
        }
      } else if (trimmedLine.toLowerCase().startsWith('dependencies:')) {
        if (currentStep) {
          const depsText = trimmedLine.replace(/^dependencies:\s*/i, '');
          currentStep.dependencies = depsText.split(',').map(d => d.trim()).filter(d => d);
        }
      }
    }
    
    // Add the last step
    if (currentStep && currentStep.title) {
      steps.push(createPlanStep(currentStep, stepCounter));
    }
    
  } catch {
    console.warn('⚠️ Failed to parse LLM response, using fallback');
  }
  
  // If parsing failed or no steps found, create default steps
  if (steps.length === 0) {
    return createDefaultSteps(title);
  }
  
  return steps;
}

function createPlanStep(partial: Partial<PlanStep>, order: number): PlanStep {
  return {
    id: `step-${Date.now()}-${order}`,
    title: partial.title || 'Implementation step',
    description: partial.description || 'Development task',
    type: partial.type || 'modify',
    priority: partial.priority || 'medium',
    status: 'pending',
    files: [],
    dependencies: partial.dependencies || [],
    blocks: [],
    estimatedTime: partial.estimatedTime || 120,
    complexity: partial.type === 'create' ? 7 : partial.type === 'refactor' ? 8 : 5,
    riskLevel: partial.priority === 'critical' ? 'high' : partial.priority === 'high' ? 'medium' : 'low',
    tags: [partial.type || 'implementation'],
    reasoning: 'Generated from AI analysis',
    alternatives: [],
    prerequisites: partial.dependencies || [],
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

function createDefaultSteps(title: string): PlanStep[] {
  const now = Date.now();
  return [
    {
      id: `step-${now}-1`,
      title: 'Requirements Analysis',
      description: `Analyze requirements and define scope for: ${title}`,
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
      title: 'Design & Architecture',
      description: 'Create technical design and architecture decisions',
      type: 'document',
      status: 'pending',
      priority: 'high',
      files: [],
      dependencies: [`step-${now}-1`],
      blocks: [],
      estimatedTime: 180,
      complexity: 5,
      riskLevel: 'medium',
      tags: ['design'],
      reasoning: 'Good design prevents future issues',
      alternatives: [],
      prerequisites: ['Requirements Analysis'],
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: `step-${now}-3`,
      title: 'Implementation',
      description: 'Implement the core functionality',
      type: 'create',
      status: 'pending',
      priority: 'medium',
      files: [],
      dependencies: [`step-${now}-2`],
      blocks: [],
      estimatedTime: 480,
      complexity: 7,
      riskLevel: 'medium',
      tags: ['implementation'],
      reasoning: 'Core implementation phase',
      alternatives: [],
      prerequisites: ['Design & Architecture'],
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: `step-${now}-4`,
      title: 'Testing',
      description: 'Write tests and perform quality assurance',
      type: 'test',
      status: 'pending',
      priority: 'medium',
      files: [],
      dependencies: [`step-${now}-3`],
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
    },
    {
      id: `step-${now}-5`,
      title: 'Review & Documentation',
      description: 'Code review and documentation',
      type: 'document',
      status: 'pending',
      priority: 'low',
      files: [],
      dependencies: [`step-${now}-4`],
      blocks: [],
      estimatedTime: 120,
      complexity: 2,
      riskLevel: 'low',
      tags: ['documentation'],
      reasoning: 'Documentation helps future developers',
      alternatives: [],
      prerequisites: ['Testing'],
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];
}

function createFallbackPlan(title: string, description: string): IntelligentPlan {
  const steps = createDefaultSteps(title);
  
  return createIntelligentPlan(
    title,
    description,
    'general',
    [],
    steps,
    'fallback-system'
  );
}

function parseTimeToMinutes(timeStr: string): number {
  // Parse various time formats to minutes
  if (timeStr.includes('hour')) {
    const hours = parseInt(timeStr.match(/\d+/)?.[0] || '2');
    return hours * 60;
  }
  if (timeStr.includes('day')) {
    const days = parseInt(timeStr.match(/\d+/)?.[0] || '1');
    return days * 8 * 60; // 8 hours per day
  }
  if (timeStr.includes('week')) {
    const weeks = parseInt(timeStr.match(/\d+/)?.[0] || '1');
    return weeks * 5 * 8 * 60; // 5 days per week
  }
  return 120; // Default 2 hours
}

function calculateTotalTimeMinutes(steps: PlanStep[]): number {
  return steps.reduce((total, step) => total + step.estimatedTime, 0);
}

function assessComplexityScore(steps: PlanStep[]): number {
  const avgComplexity = steps.reduce((sum, step) => sum + step.complexity, 0) / steps.length;
  return Math.round(avgComplexity * 10) / 10;
}

function assessRiskLevel(steps: PlanStep[]): 'low' | 'medium' | 'high' | 'critical' {
  const riskLevels = { low: 1, medium: 2, high: 3, critical: 4 };
  const maxRisk = steps.reduce((max, step) => {
    return Math.max(max, riskLevels[step.riskLevel]);
  }, 1);
  
  const riskLabels: ('low' | 'medium' | 'high' | 'critical')[] = ['low', 'medium', 'high', 'critical'];
  return riskLabels[maxRisk - 1];
}

function extractFrameworks(files: string[]): string[] {
  const frameworks = [];
  const fileStr = files.join(' ').toLowerCase();
  
  if (fileStr.includes('next') || fileStr.includes('app')) frameworks.push('Next.js');
  if (fileStr.includes('react') || fileStr.includes('tsx')) frameworks.push('React');
  if (fileStr.includes('tailwind')) frameworks.push('Tailwind CSS');
  if (fileStr.includes('zustand')) frameworks.push('Zustand');
  
  return frameworks.length > 0 ? frameworks : ['TypeScript'];
}

function organizePhasesFromSteps(steps: PlanStep[]) {
  const phases = [];
  
  // Group steps by type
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