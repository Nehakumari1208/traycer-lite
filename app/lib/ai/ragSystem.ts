// RAG (Retrieval Augmented Generation) System for Context-Aware Planning

import { getLLMClient, LLMMessage, LLMResponse } from './llmClient';
import { getLanceDBClient } from '../databases/lancedb';
import { getKuzuDBClient } from '../databases/kuzudb';
import { CodeEmbedding, VectorSearchResult, GraphQueryResult } from '../../../types/database';
import { FileAnalysis } from '../../../types/analysis';
import { AIGenerationContext } from '../../../types/planning';

export interface RAGContext {
  similarCode: VectorSearchResult[];
  dependencies: GraphQueryResult;
  impactAnalysis: GraphQueryResult;
  projectContext: {
    frameworks: string[];
    patterns: string[];
    conventions: string[];
    architecture: string;
  };
  codeExamples: string[];
  relatedFunctions: string[];
}

export interface RAGQuery {
  type: 'planning' | 'analysis' | 'explanation' | 'improvement';
  query: string;
  context: {
    filePath?: string;
    functionName?: string;
    codeSnippet?: string;
    requirement?: string;
  };
  options: {
    maxSimilarResults?: number;
    maxDependencyDepth?: number;
    includeImpactAnalysis?: boolean;
    includePatterns?: boolean;
  };
}

export class RAGSystem {
  private llmClient = getLLMClient();
  private lanceDB = getLanceDBClient();
  private kuzuDB = getKuzuDBClient();

  async initialize(): Promise<void> {
    console.log('🧠 Initializing RAG system...');
    
    try {
      // Initialize database connections
      await this.lanceDB.connect();
      await this.kuzuDB.connect();
      
      console.log('✅ RAG system initialized');
    } catch (error) {
      console.warn('⚠️ RAG system initialization failed, using fallback mode:', error);
    }
  }

  async generatePlan(query: RAGQuery): Promise<LLMResponse> {
    console.log(`🔍 Generating plan with RAG context for: ${query.query}`);
    
    try {
      // Ensure databases are connected
      await this.initialize();
      
      // 1. Gather context from multiple sources
      const context = await this.gatherContext(query);
      
      // 2. Build enhanced prompt with context
      const enhancedPrompt = this.buildPlanningPrompt(query, context);
      
      // 3. Generate plan using LLM with rich context
      const response = await this.llmClient.chat(enhancedPrompt);
      
      console.log('✅ Plan generated with RAG enhancement');
      return response;
    } catch (error) {
      console.error('❌ RAG plan generation failed:', error);
      throw error;
    }
  }

  async analyzeWithContext(query: RAGQuery): Promise<LLMResponse> {
    console.log(`🔍 Analyzing with RAG context: ${query.query}`);
    
    try {
      const context = await this.gatherContext(query);
      const enhancedPrompt = this.buildAnalysisPrompt(query, context);
      const response = await this.llmClient.chat(enhancedPrompt);
      
      console.log('✅ Analysis completed with RAG enhancement');
      return response;
    } catch (error) {
      console.error('❌ RAG analysis failed:', error);
      throw error;
    }
  }

  async explainWithContext(query: RAGQuery): Promise<LLMResponse> {
    console.log(`💡 Explaining with RAG context: ${query.query}`);
    
    try {
      const context = await this.gatherContext(query);
      const enhancedPrompt = this.buildExplanationPrompt(query, context);
      const response = await this.llmClient.chat(enhancedPrompt);
      
      console.log('✅ Explanation generated with RAG enhancement');
      return response;
    } catch (error) {
      console.error('❌ RAG explanation failed:', error);
      throw error;
    }
  }

  private async gatherContext(query: RAGQuery): Promise<RAGContext> {
    const options = {
      maxSimilarResults: 5,
      maxDependencyDepth: 3,
      includeImpactAnalysis: true,
      includePatterns: true,
      ...query.options
    };

    // Initialize context
    const context: RAGContext = {
      similarCode: [],
      dependencies: { nodes: [], edges: [], metadata: { queryTime: 0, resultCount: 0 } },
      impactAnalysis: { nodes: [], edges: [], metadata: { queryTime: 0, resultCount: 0 } },
      projectContext: {
        frameworks: [],
        patterns: [],
        conventions: [],
        architecture: 'unknown'
      },
      codeExamples: [],
      relatedFunctions: []
    };

    try {
      // 1. Find similar code using vector search
      if (query.context.codeSnippet || query.query) {
        context.similarCode = await this.findSimilarCode(
          query.context.codeSnippet || query.query,
          options.maxSimilarResults
        );
      }

      // 2. Get dependency information
      if (query.context.filePath || query.context.functionName) {
        const nodeId = this.buildNodeId(query.context.filePath, query.context.functionName);
        if (nodeId) {
          context.dependencies = await this.kuzuDB.findDependencies(nodeId, options.maxDependencyDepth);
          
          if (options.includeImpactAnalysis) {
            context.impactAnalysis = await this.kuzuDB.impactAnalysis(nodeId, options.maxDependencyDepth);
          }
        }
      }

      // 3. Gather project context
      context.projectContext = await this.gatherProjectContext();

      // 4. Extract code examples and related functions
      context.codeExamples = this.extractCodeExamples(context.similarCode);
      context.relatedFunctions = this.extractRelatedFunctions(context.dependencies, context.impactAnalysis);

      return context;
    } catch (error) {
      console.error('❌ Failed to gather RAG context:', error);
      return context; // Return partial context
    }
  }

  private async findSimilarCode(query: string, limit: number): Promise<VectorSearchResult[]> {
    try {
      // For now, use text-based search as we haven't implemented embeddings generation yet
      return await this.lanceDB.searchByText(query, limit);
    } catch (error) {
      console.warn('⚠️ Vector search failed, using empty results:', error);
      return [];
    }
  }

  private buildNodeId(filePath?: string, functionName?: string): string | null {
    if (filePath && functionName) {
      return `${filePath}:${functionName}`;
    } else if (filePath) {
      return filePath;
    }
    return null;
  }

  private async gatherProjectContext(): Promise<RAGContext['projectContext']> {
    try {
      // Get basic project info from graph database
      const fileNodes = await this.kuzuDB.getNodesByType('file');
      const functionNodes = await this.kuzuDB.getNodesByType('function');
      
      // Analyze for common frameworks and patterns
      const frameworks = this.detectFrameworks(fileNodes);
      const patterns = this.detectPatterns(functionNodes);
      const conventions = this.detectConventions(fileNodes);
      const architecture = this.detectArchitecture(fileNodes);

      return { frameworks, patterns, conventions, architecture };
    } catch (error) {
      console.warn('⚠️ Failed to gather project context:', error);
      return { frameworks: [], patterns: [], conventions: [], architecture: 'unknown' };
    }
  }

  private detectFrameworks(fileNodes: any[]): string[] {
    const frameworks: string[] = [];
    const fileContents = fileNodes.map(node => node.name + ' ' + (node.metadata?.content || ''));
    const allContent = fileContents.join(' ').toLowerCase();

    if (allContent.includes('react') || allContent.includes('jsx') || allContent.includes('tsx')) {
      frameworks.push('React');
    }
    if (allContent.includes('next') || allContent.includes('next.js')) {
      frameworks.push('Next.js');
    }
    if (allContent.includes('typescript') || allContent.includes('.ts')) {
      frameworks.push('TypeScript');
    }
    if (allContent.includes('tailwind')) {
      frameworks.push('Tailwind CSS');
    }
    if (allContent.includes('prisma')) {
      frameworks.push('Prisma');
    }

    return frameworks;
  }

  private detectPatterns(functionNodes: any[]): string[] {
    const patterns: string[] = [];
    const functionNames = functionNodes.map(node => node.name.toLowerCase());

    if (functionNames.some(name => name.includes('factory') || name.includes('create'))) {
      patterns.push('Factory Pattern');
    }
    if (functionNames.some(name => name.includes('singleton') || name.includes('instance'))) {
      patterns.push('Singleton Pattern');
    }
    if (functionNames.some(name => name.includes('observer') || name.includes('subscribe'))) {
      patterns.push('Observer Pattern');
    }
    if (functionNames.some(name => name.includes('builder') || name.includes('build'))) {
      patterns.push('Builder Pattern');
    }

    return patterns;
  }

  private detectConventions(fileNodes: any[]): string[] {
    const conventions: string[] = [];
    const filePaths = fileNodes.map(node => node.filePath || node.name);

    if (filePaths.some(path => path.includes('components/'))) {
      conventions.push('Component-based architecture');
    }
    if (filePaths.some(path => path.includes('hooks/'))) {
      conventions.push('Custom hooks pattern');
    }
    if (filePaths.some(path => path.includes('utils/') || path.includes('lib/'))) {
      conventions.push('Utility/library organization');
    }
    if (filePaths.some(path => path.includes('types/'))) {
      conventions.push('Type definitions separation');
    }

    return conventions;
  }

  private detectArchitecture(fileNodes: any[]): string {
    const filePaths = fileNodes.map(node => node.filePath || node.name);

    if (filePaths.some(path => path.includes('app/') && path.includes('page.'))) {
      return 'Next.js App Router';
    }
    if (filePaths.some(path => path.includes('pages/'))) {
      return 'Next.js Pages Router';
    }
    if (filePaths.some(path => path.includes('src/components'))) {
      return 'React Component Architecture';
    }
    
    return 'Modular Architecture';
  }

  private extractCodeExamples(similarCode: VectorSearchResult[]): string[] {
    return similarCode
      .slice(0, 3) // Top 3 most similar
      .map(result => result.item.codeSnippet)
      .filter(code => code && code.length > 20); // Filter out very short snippets
  }

  private extractRelatedFunctions(dependencies: GraphQueryResult, impactAnalysis: GraphQueryResult): string[] {
    const functions = new Set<string>();
    
    // Extract from dependencies
    dependencies.nodes
      .filter(node => node.type === 'function')
      .forEach(node => functions.add(node.name));
    
    // Extract from impact analysis
    impactAnalysis.nodes
      .filter(node => node.type === 'function')
      .forEach(node => functions.add(node.name));
    
    return Array.from(functions).slice(0, 10); // Limit to 10 related functions
  }

  private buildPlanningPrompt(query: RAGQuery, context: RAGContext): LLMMessage[] {
    const systemPrompt = `You are an expert software architect with deep knowledge of the current codebase. 

CODEBASE CONTEXT:
- Architecture: ${context.projectContext.architecture}
- Frameworks: ${context.projectContext.frameworks.join(', ') || 'None detected'}
- Patterns: ${context.projectContext.patterns.join(', ') || 'None detected'}
- Conventions: ${context.projectContext.conventions.join(', ') || 'None detected'}

SIMILAR CODE EXAMPLES:
${context.codeExamples.length > 0 ? context.codeExamples.map((code, i) => `Example ${i + 1}:\n\`\`\`\n${code}\n\`\`\``).join('\n\n') : 'No similar code found'}

RELATED FUNCTIONS:
${context.relatedFunctions.length > 0 ? context.relatedFunctions.join(', ') : 'None found'}

DEPENDENCIES:
${context.dependencies.nodes.length > 0 ? context.dependencies.nodes.map(n => `- ${n.name} (${n.type})`).join('\n') : 'No dependencies found'}

Create a detailed, step-by-step implementation plan that:
1. Follows the existing codebase patterns and conventions
2. Considers the dependencies and impact on related code
3. Provides specific file names and function signatures
4. Includes testing and validation steps
5. Estimates complexity and risk levels`;

    const userPrompt = `Please create an implementation plan for: ${query.query}

${query.context.filePath ? `Target file: ${query.context.filePath}` : ''}
${query.context.functionName ? `Target function: ${query.context.functionName}` : ''}
${query.context.requirement ? `Requirement: ${query.context.requirement}` : ''}`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];
  }

  private buildAnalysisPrompt(query: RAGQuery, context: RAGContext): LLMMessage[] {
    const systemPrompt = `You are a code analysis expert with access to the full codebase context.

CODEBASE INFORMATION:
- Architecture: ${context.projectContext.architecture}
- Frameworks: ${context.projectContext.frameworks.join(', ') || 'None detected'}
- Detected Patterns: ${context.projectContext.patterns.join(', ') || 'None detected'}

SIMILAR CODE:
${context.similarCode.length > 0 ? `Found ${context.similarCode.length} similar code examples` : 'No similar code found'}

DEPENDENCIES & IMPACT:
- Direct dependencies: ${context.dependencies.nodes.length}
- Potential impact scope: ${context.impactAnalysis.nodes.length} components

Analyze the code considering:
1. How it fits within the existing architecture
2. Comparison with similar code patterns in the codebase
3. Potential impact on dependent components
4. Code quality and maintainability
5. Alignment with project conventions`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: query.query }
    ];
  }

  private buildExplanationPrompt(query: RAGQuery, context: RAGContext): LLMMessage[] {
    const systemPrompt = `You are a helpful code explainer with knowledge of the codebase structure.

CONTEXT:
- Project uses: ${context.projectContext.frameworks.join(', ') || 'Standard technologies'}
- Architecture pattern: ${context.projectContext.architecture}
- Related functions: ${context.relatedFunctions.slice(0, 5).join(', ') || 'None identified'}

SIMILAR EXAMPLES:
${context.codeExamples.length > 0 ? 'I can reference similar code patterns in this codebase for comparison.' : 'No similar patterns found.'}

Explain the code in the context of:
1. How it relates to the overall project structure
2. Its role in the application architecture
3. Connections to other parts of the codebase
4. Common patterns used in this project`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: query.query }
    ];
  }

  async getRAGStats(): Promise<{
    vectorDB: { recordCount: number };
    graphDB: { nodeCount: number; edgeCount: number };
    lastUpdate: Date;
  }> {
    try {
      const [vectorStats, graphStats] = await Promise.all([
        this.lanceDB.getStats(),
        this.kuzuDB.getStats()
      ]);

      return {
        vectorDB: { recordCount: vectorStats.recordCount },
        graphDB: { nodeCount: graphStats.nodeCount, edgeCount: graphStats.edgeCount },
        lastUpdate: new Date()
      };
    } catch (error) {
      console.error('❌ Failed to get RAG stats:', error);
      return {
        vectorDB: { recordCount: 0 },
        graphDB: { nodeCount: 0, edgeCount: 0 },
        lastUpdate: new Date()
      };
    }
  }
}

// Export singleton instance
let ragSystem: RAGSystem | null = null;

export function getRAGSystem(): RAGSystem {
  if (!ragSystem) {
    ragSystem = new RAGSystem();
  }
  return ragSystem;
}