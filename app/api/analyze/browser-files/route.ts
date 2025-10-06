import { NextResponse } from 'next/server';
import { DependencyNode, DependencyEdge } from '../../../../types/database';
import { CodeFile } from '../../../../types/analysis';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';
import { getLanceDBClient } from '../../../lib/databases/lancedb';

export async function POST(request: Request) {
  try {
    console.log('🚀 Starting browser files analysis...');
    
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    
    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }
    
    console.log(`📁 Processing ${files.length} uploaded files...`);
    
    const kuzuClient = getKuzuDBClient();
    const lanceClient = getLanceDBClient();
    
    // Initialize databases
    await kuzuClient.connect();
    await lanceClient.connect();
    
    // Clear existing data
    console.log('🧹 Clearing existing data...');
    await kuzuClient.clearAll();
    await lanceClient.clearAll();
    
    // Convert browser files to CodeFile format
    const codeFiles: CodeFile[] = [];
    const supportedExtensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.cpp', '.c', '.cs', '.php', '.rb', '.go', '.rs', '.json', '.md']);
    
    for (const file of files) {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      
      if (supportedExtensions.has(ext)) {
        try {
          const content = await file.text();
          const codeFile: CodeFile = {
            path: file.name, // Use just the filename since we don't have full paths
            name: file.name,
            extension: ext,
            size: file.size,
            content,
            lastModified: new Date(file.lastModified),
            language: detectLanguage(ext, content)
          };
          codeFiles.push(codeFile);
        } catch (error) {
          console.warn(`⚠️ Failed to read file ${file.name}:`, error);
        }
      }
    }
    
    console.log(`📄 Found ${codeFiles.length} code files to analyze`);
    
    // Generate nodes and edges from files
    const nodes: DependencyNode[] = [];
    const edges: DependencyEdge[] = [];
    
    // Create file nodes
    for (const file of codeFiles) {
      const fileNode: DependencyNode = {
        id: file.path,
        type: 'file',
        name: file.name,
        filePath: file.path,
        startLine: 1,
        endLine: file.content.split('\n').length,
        metadata: {
          size: file.size,
          language: file.language,
          extension: file.extension,
          lastModified: file.lastModified.toISOString()
        }
      };
      nodes.push(fileNode);
    }
    
    // Simple analysis for browser files (no complex dependency resolution)
    for (const file of codeFiles) {
      if (file.language === 'typescript' || file.language === 'javascript' || 
          file.language === 'tsx' || file.language === 'jsx') {
        
        const functions = extractFunctions(file.content);
        const classes = extractClasses(file.content);
        
        for (const func of functions) {
          const funcNode: DependencyNode = {
            id: `${file.path}:${func.name}`,
            type: 'function',
            name: func.name,
            filePath: file.path,
            startLine: func.line,
            endLine: func.line,
            metadata: {
              async: func.async
            }
          };
          nodes.push(funcNode);
          
          // Create edge from file to function
          edges.push({
            id: `${file.path}-contains-${func.name}`,
            from: file.path,
            to: funcNode.id,
            type: 'contains',
            strength: 1.0,
            metadata: {
              context: 'function definition'
            }
          });
        }
        
        for (const cls of classes) {
          const classNode: DependencyNode = {
            id: `${file.path}:${cls.name}`,
            type: 'class',
            name: cls.name,
            filePath: file.path,
            startLine: cls.line,
            endLine: cls.line,
            metadata: {
              extends: cls.extends
            }
          };
          nodes.push(classNode);
          
          // Create edge from file to class
          edges.push({
            id: `${file.path}-contains-${cls.name}`,
            from: file.path,
            to: classNode.id,
            type: 'contains',
            strength: 1.0,
            metadata: {
              context: 'class definition'
            }
          });
        }
      }
    }
    
    // Insert into KuzuDB
    console.log(`📥 Inserting ${nodes.length} nodes into graph database...`);
    await kuzuClient.insertNodes(nodes);
    
    console.log(`🔗 Inserting ${edges.length} edges into graph database...`);
    await kuzuClient.insertEdges(edges);
    
    // Generate embeddings for smaller files
    console.log('🧠 Generating code embeddings...');
    const embeddings = [];
    
    for (const file of codeFiles.slice(0, 20)) { // Limit to first 20 files
      if (file.content.length > 50 && file.content.length < 5000) {
        embeddings.push({
          id: file.path,
          filePath: file.path,
          functionName: undefined,
          className: undefined,
          codeSnippet: file.content.substring(0, 1000),
          embedding: new Array(384).fill(0).map(() => Math.random()), // Mock embedding
          semanticTags: [file.language, file.extension.replace('.', '')],
          complexity: Math.floor(file.content.length / 100),
          metadata: {
            fileName: file.name,
            language: file.language,
            size: file.size,
            lastModified: file.lastModified.toISOString()
          },
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    }
    
    if (embeddings.length > 0) {
      await lanceClient.insertEmbeddings(embeddings);
      console.log(`📥 Inserted ${embeddings.length} embeddings`);
    }
    
    // Get final stats
    const kuzuStats = await kuzuClient.getStats();
    const lanceStats = await lanceClient.getStats();
    
    console.log(`✅ Browser files analysis complete!`);
    console.log(`   Graph DB: ${kuzuStats.nodeCount} nodes, ${kuzuStats.edgeCount} edges`);
    console.log(`   Vector DB: ${lanceStats.recordCount} embeddings`);
    
    return NextResponse.json({
      success: true,
      message: 'Browser files analyzed successfully',
      stats: {
        filesAnalyzed: codeFiles.length,
        nodesCreated: nodes.length,
        edgesCreated: edges.length,
        embeddingsCreated: embeddings.length,
        graphDB: kuzuStats,
        vectorDB: lanceStats
      }
    });
    
  } catch (error) {
    console.error('❌ Browser files analysis failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Browser files analysis failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Helper functions
function detectLanguage(extension: string, content: string): CodeFile['language'] {
  switch (extension) {
    case '.ts': return 'typescript';
    case '.tsx': return 'tsx';
    case '.js': return 'javascript';
    case '.jsx': return 'jsx';
    case '.json': return 'json';
    case '.md': return 'md';
    // For other languages, return 'other' as that's what the type allows
    case '.py': 
    case '.java': 
    case '.cpp': 
    case '.cc': 
    case '.cxx': 
    case '.c': 
    case '.cs': 
    case '.php': 
    case '.rb': 
    case '.go': 
    case '.rs': 
    default: return 'other';
  }
}

function extractFunctions(content: string): Array<{name: string, line: number, async: boolean}> {
  const functions: Array<{name: string, line: number, async: boolean}> = [];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    const funcMatch = line.match(/(async\s+)?function\s+(\w+)/);
    if (funcMatch) {
      functions.push({
        name: funcMatch[2],
        line: i + 1,
        async: !!funcMatch[1]
      });
    }
    
    const arrowMatch = line.match(/(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(async\s+)?\(/);
    if (arrowMatch) {
      functions.push({
        name: arrowMatch[1],
        line: i + 1,
        async: !!arrowMatch[2]
      });
    }
  }
  
  return functions;
}

function extractClasses(content: string): Array<{name: string, line: number, extends?: string}> {
  const classes: Array<{name: string, line: number, extends?: string}> = [];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    const classMatch = line.match(/(?:export\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?/);
    if (classMatch) {
      classes.push({
        name: classMatch[1],
        line: i + 1,
        extends: classMatch[2]
      });
    }
  }
  
  return classes;
}