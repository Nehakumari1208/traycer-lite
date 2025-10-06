// Planning and AI-powered code generation type definitions

export interface PlanStep {
  id: string;
  title: string;
  description: string;
  type: 'create' | 'modify' | 'delete' | 'refactor' | 'test' | 'document';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'in_progress' | 'completed' | 'blocked' | 'skipped';
  
  // File operations
  files: {
    path: string;
    operation: 'create' | 'modify' | 'delete' | 'rename';
    content?: string;
    changes?: string[];
  }[];
  
  // Dependencies and relationships
  dependencies: string[]; // IDs of other steps
  blocks: string[]; // IDs of steps this blocks
  
  // Metadata
  estimatedTime: number; // minutes
  complexity: number; // 1-10 scale
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  tags: string[];
  
  // AI context
  reasoning: string;
  alternatives: string[];
  prerequisites: string[];
  
  // Execution details
  codeChanges?: {
    before?: string;
    after?: string;
    diff?: string;
  };
  
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface IntelligentPlan {
  id: string;
  title: string;
  description: string;
  
  // Plan structure
  steps: PlanStep[];
  phases: {
    name: string;
    description: string;
    steps: string[]; // step IDs
  }[];
  
  // Context and analysis
  originalRequest: string;
  codebaseAnalysis: {
    projectType: string;
    frameworks: string[];
    architecture: string;
    complexity: number;
    qualityScore: number;
  };
  
  // Impact and risk analysis
  impactAnalysis: {
    affectedFiles: string[];
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    testingRequired: boolean;
    deploymentImpact: boolean;
  };
  
  // Execution metadata
  estimatedTotalTime: number; // minutes
  totalComplexity: number;
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  
  // AI generation context
  aiContext: {
    model: string;
    temperature: number;
    promptTokens: number;
    completionTokens: number;
    generationTime: number;
  };
  
  // Export options
  exportFormats: {
    cursor: boolean;
    claudeCode: boolean;
    windsurf: boolean;
    markdown: boolean;
    json: boolean;
  };
  
  // Collaboration
  collaborators: string[];
  comments: PlanComment[];
  
  // Lifecycle
  status: 'draft' | 'review' | 'approved' | 'in_progress' | 'completed' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface PlanComment {
  id: string;
  stepId?: string; // if comment is on a specific step
  author: string;
  content: string;
  type: 'comment' | 'suggestion' | 'concern' | 'approval';
  resolved: boolean;
  createdAt: Date;
}

export interface PlanTemplate {
  id: string;
  name: string;
  description: string;
  category: 'feature' | 'refactor' | 'bugfix' | 'setup' | 'deployment' | 'testing';
  
  // Template structure
  stepTemplates: {
    title: string;
    description: string;
    type: PlanStep['type'];
    estimatedTime: number;
    complexity: number;
    tags: string[];
  }[];
  
  // Applicability
  applicableFrameworks: string[];
  applicableProjectTypes: string[];
  minComplexity: number;
  maxComplexity: number;
  
  // Usage
  usageCount: number;
  successRate: number;
  averageTime: number;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface PlanExecution {
  planId: string;
  stepId: string;
  
  // Execution details
  startedAt: Date;
  completedAt?: Date;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  
  // Results
  actualTime?: number;
  actualComplexity?: number;
  
  // Output
  generatedCode?: string;
  modifiedFiles?: string[];
  createdFiles?: string[];
  deletedFiles?: string[];
  
  // Errors and issues
  errors?: string[];
  warnings?: string[];
  
  // Metrics
  metricsImprovement?: {
    complexity: number;
    maintainability: number;
    testCoverage: number;
  };
}

export interface PlanningRequest {
  type: 'feature' | 'bugfix' | 'refactor' | 'optimization' | 'testing' | 'documentation';
  description: string;
  context: {
    projectPath: string;
    targetFiles?: string[];
    requirements?: string[];
    constraints?: string[];
    preferences?: {
      framework?: string;
      pattern?: string;
      style?: string;
    };
  };
  options: {
    includeTests: boolean;
    includeDocumentation: boolean;
    preferenceForPatterns: string[];
    riskTolerance: 'low' | 'medium' | 'high';
    timeConstraint?: number; // minutes
  };
}

export interface AIGenerationContext {
  codebaseEmbeddings: {
    similar: any[];
    patterns: any[];
    context: string[];
  };
  dependencyGraph: {
    impacted: string[];
    dependencies: string[];
    relationships: any[];
  };
  historicalPlans: {
    similar: IntelligentPlan[];
    successful: IntelligentPlan[];
    patterns: string[];
  };
  projectContext: {
    frameworks: string[];
    patterns: string[];
    conventions: string[];
    quality: number;
  };
}