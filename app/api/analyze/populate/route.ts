import { NextResponse } from 'next/server';
import { getFileScanner, createFileScanner } from '../../../lib/analysis/fileScanner';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';
import { getLanceDBClient } from '../../../lib/databases/lancedb';
import { getLLMClient } from '../../../lib/ai/llmClient';
import { getGitHubClient, extractRepoInfo } from '../../../lib/github/githubClient';
import { validateLocalPath } from '../../../lib/validation/pathValidator';
import { DependencyNode, DependencyEdge } from '../../../../types/database';
import { CodeFile } from '../../../../types/analysis';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

interface RepositoryInfo {
  type: 'github' | 'local';
  url?: string;
  path?: string;
  name?: string;
  description?: string;
  stars?: number;
  language?: string;
  size?: number;
}

export async function POST(request: Request) {
  try {
    console.log('🚀 Starting database population...');
    
    // Parse request body to check for options and repository info
    let options = { clearExisting: true };
    let repository: RepositoryInfo | null = null;
    
    try {
      const body = await request.json();
      console.log('📝 Request body:', JSON.stringify(body, null, 2));
      options = { ...options, ...body };
      repository = body.repository || null;
      
      if (repository) {
        console.log('📝 Repository info:', JSON.stringify(repository, null, 2));
      }
    } catch (error) {
      console.warn('⚠️ Failed to parse request body:', error);
      // Use defaults if no body provided
    }
    
    const kuzuClient = getKuzuDBClient();
    const lanceClient = getLanceDBClient();
    const llmClient = getLLMClient();
    
    // Initialize databases
    await kuzuClient.connect();
    await lanceClient.connect();
    
    // Clear existing data if requested
    if (options.clearExisting) {
      console.log('🧹 Clearing existing data...');
      try {
        await kuzuClient.clearAll();
        console.log('✅ KuzuDB cleared');
      } catch (error) {
        console.warn('⚠️ Failed to clear KuzuDB:', error);
      }
      
      try {
        await lanceClient.clearAll();
        console.log('✅ LanceDB cleared');
      } catch (error) {
        console.warn('⚠️ Failed to clear LanceDB:', error);
      }
    }
    
    // Determine source and get files
    let files: CodeFile[] = [];
    let projectPath: string;
    
    if (!repository) {
      // Default to current working directory if no repository specified
      projectPath = process.cwd();
      console.log(`📂 Analyzing current project: ${projectPath}`);
      const fileScanner = getFileScanner(projectPath);
      files = await fileScanner.scanProject();
    } else if (repository.type === 'local') {
      // Validate and analyze local path
      if (!repository.path) {
        throw new Error('Local repository path is required');
      }
      
      console.log(`📂 Validating local path: ${repository.path}`);
      const validation = await validateLocalPath(repository.path);
      
      if (!validation.isValid) {
        throw new Error(`Invalid local path: ${validation.error}`);
      }
      
      projectPath = repository.path;
      console.log(`📂 Analyzing local project: ${projectPath}`);
      const fileScanner = createFileScanner(projectPath);
      files = await fileScanner.scanProject();
      
    } else if (repository && repository.type === 'github') {
      // Handle GitHub repository
      if (!repository.url) {
        throw new Error('GitHub repository URL is required');
      }
      
      console.log(`🐙 Fetching GitHub repository: ${repository.url}`);
      const githubClient = getGitHubClient();
      
      // Parse GitHub URL using the utility function
      const repoInfo = extractRepoInfo(repository.url);
      if (!repoInfo) {
        throw new Error('Invalid GitHub URL format');
      }
      
      const { owner, repo } = repoInfo;
      
      // Create temporary directory for GitHub content
      const tempDir = path.join(os.tmpdir(), `traycer-github-${owner}-${repo}-${Date.now()}`);
      await fs.mkdir(tempDir, { recursive: true });
      
      try {
        // Get all files from GitHub repository
        const githubFiles = await githubClient.getAllFiles(owner, repo);
        console.log(`📥 Downloaded ${githubFiles.length} files from GitHub`);
        
        // Convert GitHub files to CodeFile format
        files = [];
        for (const githubFile of githubFiles) {
          if (githubFile.type === 'file' && githubFile.download_url) {
            const ext = path.extname(githubFile.name).toLowerCase();
            
            // Skip image and binary files - they should already be filtered by GitHubClient
            // but add extra safety check here
            const imageExtensions = new Set([
              '.png', '.jpg', '.jpeg', '.gif', '.svg', '.bmp', '.webp', '.ico', '.tiff', '.tif'
            ]);
            
            if (imageExtensions.has(ext)) {
              console.log(`⏭️ Skipping image file: ${githubFile.path}`);
              continue;
            }
            
            try {
              // Download file content
              const response = await fetch(githubFile.download_url);
              if (response.ok) {
                const content = await response.text();
                
                // Create CodeFile
                const codeFile: CodeFile = {
                  path: githubFile.path,
                  name: githubFile.name,
                  extension: ext,
                  size: githubFile.size,
                  content,
                  lastModified: new Date(), // GitHub API doesn't provide file timestamps
                  language: detectLanguage(ext, content)
                };
                
                files.push(codeFile);
              }
            } catch (error) {
              console.warn(`⚠️ Failed to download ${githubFile.path}:`, error);
            }
          }
        }
        
        projectPath = tempDir; // Use temp directory as project path
        
      } finally {
        // Clean up temporary directory
        try {
          await fs.rm(tempDir, { recursive: true, force: true });
        } catch (error) {
          console.warn(`⚠️ Failed to clean up temp directory:`, error);
        }
      }
    } else if (repository) {
      console.error('❌ Invalid repository object:', repository);
      throw new Error(`Unsupported repository type: ${repository.type}. Expected 'github' or 'local'.`);
    } else {
      throw new Error('Repository information is required but was not provided.');
    }
    
    console.log(`📄 Found ${files.length} files to analyze`);
    
    // Generate nodes and edges from files
    const nodes: DependencyNode[] = [];
    const edges: DependencyEdge[] = [];
    
    // Create file nodes
    for (const file of files) {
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
    
    // Use fast regex-based analysis first, then LLM only for enhancement if needed
    console.log('⚡ Fast regex-based dependency analysis...');
    
    for (const file of files) {
      if (file.language === 'typescript' || file.language === 'javascript' || 
          file.language === 'tsx' || file.language === 'jsx') {
        
        // Primary regex-based analysis (fast and reliable)
        const imports = extractImports(file.content);
        const exports = extractExports(file.content);
        const functions = extractFunctions(file.content);
        const classes = extractClasses(file.content);
        
        // Create import edges
        for (const importPath of imports) {
          const resolvedPath = resolveImportPath(importPath, file.path, files);
          if (resolvedPath) {
            edges.push({
              id: `${file.path}-imports-${resolvedPath}`,
              from: file.path,
              to: resolvedPath,
              type: 'imports',
              strength: 1.0,
              metadata: {
                context: 'module import'
              }
            });
          }
        }
        
        // Create function nodes
        for (const func of functions) {
          const funcNode: DependencyNode = {
            id: `${file.path}:${func.name}`,
            type: 'function',
            name: func.name,
            filePath: file.path,
            startLine: func.line,
            endLine: func.line,
            metadata: {
              exported: exports.includes(func.name),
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
        
        // Create class nodes
        for (const cls of classes) {
          const classNode: DependencyNode = {
            id: `${file.path}:${cls.name}`,
            type: 'class',
            name: cls.name,
            filePath: file.path,
            startLine: cls.line,
            endLine: cls.line,
            metadata: {
              exported: exports.includes(cls.name),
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
          
          // Create inheritance edge if extends is found
          if (cls.extends) {
            const baseClassId = `${file.path}:${cls.extends}`;
            edges.push({
              id: `${classNode.id}-extends-${baseClassId}`,
              from: classNode.id,
              to: baseClassId,
              type: 'extends',
              strength: 1.0,
              metadata: {
                context: 'class inheritance'
              }
            });
          }
        }
        
        // Extract function calls within the file for basic relationships
        const functionCalls = extractFunctionCalls(file.content);
        for (const call of functionCalls) {
          const fromId = `${file.path}:${call.caller}`;
          const toId = `${file.path}:${call.called}`;
          
          // Only create edge if both functions exist in our nodes
          if (nodes.find(n => n.id === fromId) && nodes.find(n => n.id === toId)) {
            edges.push({
              id: `${fromId}-calls-${toId}`,
              from: fromId,
              to: toId,
              type: 'calls',
              strength: 0.8,
              metadata: {
                context: 'function call',
                line: call.line
              }
            });
          }
        }
      }
    }
    
    // Optional: Use LLM for complex relationship detection only if needed
    // This is commented out for now to prioritize speed
    /*
    console.log('🤖 Optional LLM enhancement for complex relationships...');
    
    // Only use LLM for files with missing connections or complex patterns
    const filesNeedingEnhancement = files.filter(file => {
      const fileEdges = edges.filter(e => e.from === file.path || e.to === file.path);
      return fileEdges.length < 2; // Files with few connections might benefit from LLM
    }).slice(0, 3); // Limit to 3 files max
    
    for (const file of filesNeedingEnhancement) {
      try {
        const analysisResponse = await llmClient.analyzeDependencies(
          file.content.substring(0, 500), // Limit content for speed
          file.path, 
          files.map(f => f.path)
        );
        // Parse and enhance existing analysis...
      } catch (error) {
        console.warn(`⚠️ LLM enhancement failed for ${file.path}:`, error);
      }
    }
    */
    
    // Insert into KuzuDB
    console.log(`📥 Inserting ${nodes.length} nodes into graph database...`);
    await kuzuClient.insertNodes(nodes);
    
    console.log(`🔗 Inserting ${edges.length} edges into graph database...`);
    if (edges.length > 0) {
      console.log(`📋 Sample edges:`, edges.slice(0, 3).map(e => ({ id: e.id, from: e.from, to: e.to, type: e.type })));
      await kuzuClient.insertEdges(edges);
    } else {
      console.warn('⚠️ No edges were created during analysis');
    }
    
    // Generate embeddings and insert into LanceDB
    console.log('🧠 Generating code embeddings...');
    const embeddings = [];
    
    for (const file of files.slice(0, 20)) { // Limit to first 20 files for demo
      if (file.content.length > 50 && file.content.length < 5000) {
        // Create a simple embedding record (without actual vector for now)
        embeddings.push({
          id: file.path,
          filePath: file.path,
          functionName: undefined,
          className: undefined,
          codeSnippet: file.content.substring(0, 1000), // First 1000 chars
          embedding: new Array(384).fill(0).map(() => Math.random()), // Mock 384-dim vector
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
      try {
        await lanceClient.insertEmbeddings(embeddings);
        console.log(`📥 Inserted ${embeddings.length} embeddings`);
      } catch (error) {
        console.warn(`⚠️ Failed to insert embeddings:`, error);
      }
    }
    
    // Get final stats
    const kuzuStats = await kuzuClient.getStats();
    const lanceStats = await lanceClient.getStats();
    
    console.log(`✅ Database population complete!`);
    console.log(`   Graph DB: ${kuzuStats.nodeCount} nodes, ${kuzuStats.edgeCount} edges`);
    console.log(`   Vector DB: ${lanceStats.recordCount} embeddings`);
    
    return NextResponse.json({
      success: true,
      message: 'Databases populated successfully',
      stats: {
        filesAnalyzed: files.length,
        nodesCreated: nodes.length,
        edgesCreated: edges.length,
        embeddingsCreated: embeddings.length,
        graphDB: kuzuStats,
        vectorDB: lanceStats
      }
    });
    
  } catch (error) {
    console.error('❌ Database population failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Database population failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

function extractImports(content: string): string[] {
  const imports: string[] = [];
  
  // ES6 import statements
  const importRegex = /import\s+(?:(?:\{[^}]*\})|(?:[a-zA-Z_$][a-zA-Z0-9_$]*)|(?:\*\s+as\s+[a-zA-Z_$][a-zA-Z0-9_$]*)|(?:[a-zA-Z_$][a-zA-Z0-9_$]*\s*,\s*\{[^}]*\}))\s+from\s+['"](.*?)['"];?/g;
  let match;
  
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  
  // CommonJS require statements
  const requireRegex = /require\s*\(\s*['"](.*?)['"]\s*\)/g;
  while ((match = requireRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  
  // Dynamic imports
  const dynamicImportRegex = /import\s*\(\s*['"](.*?)['"]\s*\)/g;
  while ((match = dynamicImportRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  
  return imports;
}

function extractExports(content: string): string[] {
  const exports: string[] = [];
  
  // Export function/class/const/let/var declarations
  const exportRegex = /export\s+(?:function|class|const|let|var|interface|type|enum)\s+(\w+)/g;
  let match;
  
  while ((match = exportRegex.exec(content)) !== null) {
    exports.push(match[1]);
  }
  
  // Named exports: export { foo, bar }
  const namedExportRegex = /export\s*\{\s*([^}]+)\s*\}/g;
  while ((match = namedExportRegex.exec(content)) !== null) {
    const names = match[1].split(',').map(name => name.trim().split(' as ')[0].trim());
    exports.push(...names);
  }
  
  // Export default
  if (content.includes('export default')) {
    exports.push('default');
  }
  
  // Module.exports (CommonJS)
  const moduleExportRegex = /module\.exports\.(\w+)/g;
  while ((match = moduleExportRegex.exec(content)) !== null) {
    exports.push(match[1]);
  }
  
  return exports;
}

function extractFunctions(content: string): Array<{name: string, line: number, async: boolean}> {
  const functions: Array<{name: string, line: number, async: boolean}> = [];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Function declarations
    const funcMatch = line.match(/(async\s+)?function\s+(\w+)/);
    if (funcMatch) {
      functions.push({
        name: funcMatch[2],
        line: i + 1,
        async: !!funcMatch[1]
      });
    }
    
    // Arrow functions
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

function extractFunctionCalls(content: string): Array<{caller: string, called: string, line: number}> {
  const calls: Array<{caller: string, called: string, line: number}> = [];
  const lines = content.split('\n');
  
  // Extract function names defined in this file
  const definedFunctions = extractFunctions(content).map(f => f.name);
  
  if (definedFunctions.length === 0) return calls;
  
  let currentFunction = '';
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Track which function we're currently inside
    const funcMatch = line.match(/(?:function|const|let|var)\s+(\w+)/);
    if (funcMatch && definedFunctions.includes(funcMatch[1])) {
      currentFunction = funcMatch[1];
    }
    
    // Arrow function assignment
    const arrowMatch = line.match(/(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\(/);
    if (arrowMatch && definedFunctions.includes(arrowMatch[1])) {
      currentFunction = arrowMatch[1];
    }
    
    // Look for function calls within the current function
    if (currentFunction) {
      for (const funcName of definedFunctions) {
        if (funcName !== currentFunction) {
          // Simple function call pattern: functionName(
          const callPattern = new RegExp(`\\b${funcName}\\s*\\(`, 'g');
          if (callPattern.test(line)) {
            calls.push({
              caller: currentFunction,
              called: funcName,
              line: i + 1
            });
          }
        }
      }
    }
    
    // Reset current function at closing braces (simple heuristic)
    if (line === '}' || line === '};') {
      currentFunction = '';
    }
  }
  
  return calls;
}

function resolveImportPath(importPath: string, currentFile: string, allFiles: any[]): string | null {
  // Skip external packages (no relative paths)
  if (!importPath.startsWith('.')) {
    return null;
  }
  
  // Normalize currentFile path
  const currentDir = path.dirname(currentFile);
  
  try {
    // Resolve the import path relative to current file
    let resolvedPath = path.resolve(currentDir, importPath);
    
    // Remove leading slash for consistent comparison
    resolvedPath = resolvedPath.startsWith('/') ? resolvedPath.substring(1) : resolvedPath;
    
    // Try common extensions
    const extensions = ['.ts', '.tsx', '.js', '.jsx', '.json'];
    
    // First, try exact match with extension
    if (extensions.some(ext => resolvedPath.endsWith(ext))) {
      if (allFiles.find(f => f.path === resolvedPath)) {
        return resolvedPath;
      }
    }
    
    // Try adding extensions
    for (const ext of extensions) {
      const fullPath = resolvedPath + ext;
      if (allFiles.find(f => f.path === fullPath)) {
        return fullPath;
      }
    }
    
    // Try as directory with index file
    for (const ext of extensions) {
      const indexPath = `${resolvedPath}/index${ext}`;
      if (allFiles.find(f => f.path === indexPath)) {
        return indexPath;
      }
    }
    
    // Fallback: try simple path matching
    const simpleResolve = importPath.replace(/^\.\//, currentDir + '/').replace(/^\.\.\//, '');
    for (const ext of extensions) {
      const candidate = simpleResolve + ext;
      if (allFiles.find(f => f.path.includes(candidate) || f.path.endsWith(candidate))) {
        return allFiles.find(f => f.path.includes(candidate) || f.path.endsWith(candidate))?.path;
      }
    }
    
  } catch (error) {
    console.warn(`Failed to resolve import path: ${importPath} from ${currentFile}:`, error);
  }
  
  return null;
}

// Helper function to detect language from extension and content
function detectLanguage(extension: string, content: string): CodeFile['language'] {
  switch (extension) {
    case '.ts':
      return 'typescript';
    case '.tsx':
      return 'tsx';
    case '.js':
      return 'javascript';
    case '.jsx':
      return 'jsx';
    case '.json':
      return 'json';
    case '.md':
    case '.mdx':
      return 'md';
    default:
      // Try to detect from content
      if (content.includes('import') && content.includes('export')) {
        if (content.includes(': ') || content.includes('interface ') || content.includes('type ')) {
          return extension.includes('x') ? 'tsx' : 'typescript';
        }
        return extension.includes('x') ? 'jsx' : 'javascript';
      }
      return 'other';
  }
}