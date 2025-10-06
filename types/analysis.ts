// Analysis and codebase understanding type definitions

export interface CodeFile {
  path: string;
  name: string;
  extension: string;
  size: number;
  content: string;
  lastModified: Date;
  language: 'typescript' | 'javascript' | 'tsx' | 'jsx' | 'json' | 'md' | 'other';
}

export interface ParsedFunction {
  name: string;
  startLine: number;
  endLine: number;
  parameters: string[];
  returnType?: string;
  isAsync: boolean;
  isExported: boolean;
  complexity: number;
  dependencies: string[];
}

export interface ParsedClass {
  name: string;
  startLine: number;
  endLine: number;
  methods: ParsedFunction[];
  properties: string[];
  extends?: string;
  implements?: string[];
  isExported: boolean;
  complexity: number;
}

export interface ParsedImport {
  source: string;
  imports: {
    name: string;
    alias?: string;
    isDefault: boolean;
  }[];
  isTypeOnly: boolean;
  line: number;
}

export interface ParsedExport {
  name: string;
  type: 'function' | 'class' | 'variable' | 'type' | 'interface';
  isDefault: boolean;
  line: number;
}

export interface FileAnalysis {
  file: CodeFile;
  functions: ParsedFunction[];
  classes: ParsedClass[];
  imports: ParsedImport[];
  exports: ParsedExport[];
  variables: string[];
  types: string[];
  interfaces: string[];
  complexity: {
    cyclomatic: number;
    cognitive: number;
    lines: number;
  };
  quality: {
    maintainability: number;
    testability: number;
    documentation: number;
  };
  patterns: {
    designPatterns: string[];
    antiPatterns: string[];
    codeSmells: string[];
  };
}

export interface ProjectAnalysis {
  path: string;
  files: FileAnalysis[];
  dependencies: {
    internal: string[];
    external: string[];
    devDependencies: string[];
  };
  architecture: {
    type: 'monolith' | 'microservices' | 'microfrontend' | 'library';
    frameworks: string[];
    patterns: string[];
    layers: string[];
  };
  metrics: {
    totalFiles: number;
    totalLines: number;
    totalFunctions: number;
    totalClasses: number;
    averageComplexity: number;
    testCoverage?: number;
    technicalDebt: number;
  };
  health: {
    score: number;
    issues: {
      critical: string[];
      major: string[];
      minor: string[];
    };
    recommendations: string[];
  };
}

export interface ImpactAnalysis {
  targetFile: string;
  targetFunction?: string;
  targetClass?: string;
  impactedFiles: {
    file: string;
    impactType: 'direct' | 'indirect';
    impactLevel: 'low' | 'medium' | 'high' | 'critical';
    reason: string;
    affectedElements: string[];
  }[];
  rippleEffect: {
    depth: number;
    totalAffected: number;
    criticalPath: string[];
  };
  riskAssessment: {
    overall: 'low' | 'medium' | 'high' | 'critical';
    factors: {
      testCoverage: number;
      usage: number;
      complexity: number;
      lastModified: Date;
    };
  };
}

export interface SimilarityAnalysis {
  query: {
    type: 'function' | 'class' | 'file' | 'pattern';
    content: string;
  };
  results: {
    item: {
      file: string;
      name: string;
      type: string;
      content: string;
    };
    similarity: number;
    reasons: string[];
  }[];
}

export interface ArchitecturalPattern {
  name: string;
  type: 'design' | 'architectural' | 'creational' | 'behavioral' | 'structural';
  confidence: number;
  instances: {
    files: string[];
    elements: string[];
    relationships: string[];
  }[];
  description: string;
  benefits: string[];
  concerns: string[];
}