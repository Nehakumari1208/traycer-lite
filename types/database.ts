// Core database type definitions for Traycer AI Lite

export interface CodeEmbedding {
  id: string;
  filePath: string;
  functionName?: string;
  className?: string;
  codeSnippet: string;
  embedding: number[];
  semanticTags: string[];
  complexity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DependencyNode {
  id: string;
  type: 'file' | 'function' | 'class' | 'variable' | 'module';
  name: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
  metadata: {
    size?: number;
    complexity?: number;
    imports?: string[];
    exports?: string[];
    [key: string]: any;
  };
}

export interface DependencyEdge {
  id: string;
  from: string;
  to: string;
  type: 'imports' | 'calls' | 'extends' | 'implements' | 'uses' | 'contains';
  strength: number;
  metadata: {
    lineNumber?: number;
    context?: string;
    [key: string]: any;
  };
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  metadata: {
    projectPath: string;
    totalFiles: number;
    totalNodes: number;
    totalEdges: number;
    lastUpdated: Date;
  };
}

// Vector database query interfaces
export interface VectorSearchQuery {
  query: string;
  embedding?: number[];
  limit?: number;
  threshold?: number;
  filters?: {
    filePath?: string;
    type?: string;
    tags?: string[];
  };
}

export interface VectorSearchResult {
  item: CodeEmbedding;
  score: number;
  distance: number;
}

// Graph database query interfaces
export interface GraphQuery {
  type: 'find_dependencies' | 'impact_analysis' | 'path_finding' | 'pattern_search';
  nodeId?: string;
  nodeType?: string;
  maxDepth?: number;
  filters?: Record<string, any>;
}

export interface GraphQueryResult {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  paths?: DependencyNode[][];
  metadata: {
    queryTime: number;
    resultCount: number;
  };
}

// Database connection interfaces
export interface DatabaseConfig {
  lancedb: {
    path: string;
    tableName: string;
  };
  kuzudb: {
    path: string;
    readOnly?: boolean;
  };
}

export interface DatabaseStatus {
  lancedb: {
    connected: boolean;
    tableCount: number;
    recordCount: number;
  };
  kuzudb: {
    connected: boolean;
    nodeCount: number;
    edgeCount: number;
  };
}