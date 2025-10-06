// File System Scanner for Project Analysis

import fs from 'fs/promises';
import path from 'path';
import chokidar, { FSWatcher } from 'chokidar';
import { CodeFile } from '../../../types/analysis';

export class FileScanner {
  private watchers: Map<string, FSWatcher> = new Map();
  private rootPath: string;
  
  constructor(rootPath?: string) {
    this.rootPath = rootPath || process.cwd();
  }
  
  // Set a new root path for analysis
  setRootPath(newRootPath: string): void {
    this.rootPath = path.resolve(newRootPath);
    console.log(`📂 Scanner root path updated to: ${this.rootPath}`);
  }
  
  // Get current root path
  getRootPath(): string {
    return this.rootPath;
  }
  
  // File extensions we're interested in analyzing
  private readonly supportedExtensions = new Set([
    '.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.mdx'
  ]);

  // Image and binary file extensions to explicitly ignore
  private readonly imageExtensions = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.svg', '.bmp', '.webp', '.ico', '.tiff', '.tif'
  ]);

  // Directories to ignore
  private readonly ignoreDirs = new Set([
    'node_modules', '.git', '.next', 'dist', 'build', 'coverage',
    '.nyc_output', '.vscode', '.idea', 'tmp', 'temp'
  ]);

  // Files to ignore
  private readonly ignoreFiles = new Set([
    '.DS_Store', 'thumbs.db', '.gitignore', '.gitkeep',
    'package-lock.json', 'yarn.lock', 'bun.lockb'
  ]);

  async scanDirectory(): Promise<string[]> {
    console.log(`🔍 Scanning directory: ${this.rootPath}`);
    const files: string[] = [];
    
    try {
      await this.collectFiles(this.rootPath, this.rootPath, files);
      console.log(`✅ Found ${files.length} files`);
      return files;
    } catch (error) {
      console.error(`❌ Failed to scan directory ${this.rootPath}:`, error);
      throw error;
    }
  }

  async scanProject(projectPath?: string): Promise<CodeFile[]> {
    const targetPath = projectPath || this.rootPath;
    console.log(`🔍 Scanning project: ${targetPath}`);
    const files: CodeFile[] = [];
    
    try {
      await this.scanDirectoryDetailed(targetPath, targetPath, files);
      console.log(`✅ Found ${files.length} files to analyze`);
      return files;
    } catch (error) {
      console.error('❌ Project scan failed:', error);
      throw error;
    }
  }

  private async collectFiles(dirPath: string, rootPath: string, files: string[]): Promise<void> {
    try {
      // Security check: don't scan system directories
      const forbiddenPaths = ['/System', '/Library/Application Support/Apple', '/usr', '/bin', '/sbin', '/etc'];
      if (forbiddenPaths.some(forbidden => dirPath.startsWith(forbidden))) {
        console.warn(`⚠️ Skipping protected system directory: ${dirPath}`);
        return;
      }

      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        const relativePath = path.relative(rootPath, fullPath);
        
        if (entry.isDirectory()) {
          // Skip ignored directories
          if (this.ignoreDirs.has(entry.name) || entry.name.startsWith('.')) {
            continue;
          }
          
          // Skip system directories
          if (['Library', 'System', 'Applications'].includes(entry.name)) {
            continue;
          }
          
          // Recursively scan subdirectories
          await this.collectFiles(fullPath, rootPath, files);
        } else if (entry.isFile()) {
          // Skip ignored files
          if (this.ignoreFiles.has(entry.name)) {
            continue;
          }
          
          // Check if file extension is supported and not an image
          const ext = path.extname(entry.name).toLowerCase();
          if (this.supportedExtensions.has(ext) && !this.imageExtensions.has(ext)) {
            files.push(fullPath);
          }
        }
      }
    } catch (error) {
      // Only log permission denied errors as warnings, not full errors
      if (error instanceof Error && error.message.includes('EACCES')) {
        console.warn(`⚠️ Permission denied for directory: ${dirPath}`);
        return; // Skip this directory instead of crashing
      }
      console.error(`❌ Error scanning directory ${dirPath}:`, error);
      throw error;
    }
  }

  private async scanDirectoryDetailed(dirPath: string, rootPath: string, files: CodeFile[]): Promise<void> {
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        const relativePath = path.relative(rootPath, fullPath);
        
        if (entry.isDirectory()) {
          // Skip ignored directories
          if (this.ignoreDirs.has(entry.name) || entry.name.startsWith('.')) {
            continue;
          }
          
          // Recursively scan subdirectories
          await this.scanDirectoryDetailed(fullPath, rootPath, files);
        } else if (entry.isFile()) {
          // Skip ignored files
          if (this.ignoreFiles.has(entry.name)) {
            continue;
          }
          
          const ext = path.extname(entry.name).toLowerCase();
          
          // Only process supported file types and skip images
          if (this.supportedExtensions.has(ext) && !this.imageExtensions.has(ext)) {
            try {
              const file = await this.analyzeFile(fullPath, relativePath);
              files.push(file);
            } catch (error) {
              console.warn(`⚠️ Failed to analyze file ${relativePath}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error(`❌ Failed to scan directory ${dirPath}:`, error);
    }
  }

  private async analyzeFile(fullPath: string, relativePath: string): Promise<CodeFile> {
    const stats = await fs.stat(fullPath);
    const content = await fs.readFile(fullPath, 'utf-8');
    const ext = path.extname(relativePath).toLowerCase();
    
    return {
      path: relativePath,
      name: path.basename(relativePath),
      extension: ext,
      size: stats.size,
      content,
      lastModified: stats.mtime,
      language: this.detectLanguage(ext, content)
    };
  }

  private detectLanguage(extension: string, content: string): CodeFile['language'] {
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

  async watchProject(
    projectPath: string | undefined, 
    onChange: (event: 'add' | 'change' | 'unlink', file: CodeFile) => void
  ): Promise<string> {
    const targetPath = projectPath || this.rootPath;
    const watcherId = `watch_${Date.now()}`;
    
    console.log(`👁️ Starting file watcher for: ${targetPath}`);
    
    const watcher = chokidar.watch(targetPath, {
      persistent: true,
      ignored: [
        '**/node_modules/**',
        '**/.git/**',
        '**/.next/**',
        '**/dist/**',
        '**/build/**',
        '**/coverage/**',
        '**/.DS_Store',
        '**/thumbs.db'
      ],
      ignoreInitial: true,
      depth: 10, // Limit recursion depth
    });

    watcher
      .on('add', async (filePath) => {
        if (this.shouldProcessFile(filePath)) {
          try {
            const relativePath = path.relative(targetPath, filePath);
            const file = await this.analyzeFile(filePath, relativePath);
            onChange('add', file);
          } catch (error) {
            console.warn(`⚠️ Failed to process added file ${filePath}:`, error);
          }
        }
      })
      .on('change', async (filePath) => {
        if (this.shouldProcessFile(filePath)) {
          try {
            const relativePath = path.relative(targetPath, filePath);
            const file = await this.analyzeFile(filePath, relativePath);
            onChange('change', file);
          } catch (error) {
            console.warn(`⚠️ Failed to process changed file ${filePath}:`, error);
          }
        }
      })
      .on('unlink', (filePath) => {
        if (this.shouldProcessFile(filePath)) {
          const relativePath = path.relative(targetPath, filePath);
          // Create a minimal file object for deletion
          const file: CodeFile = {
            path: relativePath,
            name: path.basename(relativePath),
            extension: path.extname(relativePath),
            size: 0,
            content: '',
            lastModified: new Date(),
            language: 'other'
          };
          onChange('unlink', file);
        }
      })
      .on('error', (error) => {
        console.error('❌ File watcher error:', error);
      })
      .on('ready', () => {
        console.log('✅ File watcher ready');
      });

    this.watchers.set(watcherId, watcher);
    return watcherId;
  }

  private shouldProcessFile(filePath: string): boolean {
    const ext = path.extname(filePath).toLowerCase();
    const name = path.basename(filePath);
    
    // Skip image files explicitly
    if (this.imageExtensions.has(ext)) {
      return false;
    }
    
    return this.supportedExtensions.has(ext) && !this.ignoreFiles.has(name);
  }

  // Helper method to check if a file is an image
  isImageFile(filePath: string): boolean {
    const ext = path.extname(filePath).toLowerCase();
    return this.imageExtensions.has(ext);
  }

  async stopWatcher(watcherId: string): Promise<void> {
    const watcher = this.watchers.get(watcherId);
    if (watcher) {
      await watcher.close();
      this.watchers.delete(watcherId);
      console.log(`🛑 Stopped file watcher: ${watcherId}`);
    }
  }

  async stopAllWatchers(): Promise<void> {
    const promises = Array.from(this.watchers.entries()).map(([id, watcher]) => 
      watcher.close().then(() => console.log(`🛑 Stopped watcher: ${id}`))
    );
    
    await Promise.all(promises);
    this.watchers.clear();
    console.log('🛑 All file watchers stopped');
  }

  getWatcherStatus(): { total: number; active: string[] } {
    return {
      total: this.watchers.size,
      active: Array.from(this.watchers.keys())
    };
  }

  async getProjectStats(projectPath?: string): Promise<{
    totalFiles: number;
    totalSize: number;
    languageBreakdown: Record<string, number>;
    directoryStructure: any;
  }> {
    const targetPath = projectPath || this.rootPath;
    const files = await this.scanProject(targetPath);
    
    const languageBreakdown: Record<string, number> = {};
    let totalSize = 0;
    
    for (const file of files) {
      totalSize += file.size;
      languageBreakdown[file.language] = (languageBreakdown[file.language] || 0) + 1;
    }
    
    return {
      totalFiles: files.length,
      totalSize,
      languageBreakdown,
      directoryStructure: await this.buildDirectoryTree(targetPath)
    };
  }

  private async buildDirectoryTree(dirPath: string): Promise<any> {
    const tree: any = {
      name: path.basename(dirPath),
      type: 'directory',
      children: []
    };
    
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        if (this.ignoreDirs.has(entry.name) || entry.name.startsWith('.')) {
          continue;
        }
        
        const fullPath = path.join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          const subtree = await this.buildDirectoryTree(fullPath);
          tree.children.push(subtree);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (this.supportedExtensions.has(ext) && !this.imageExtensions.has(ext)) {
            tree.children.push({
              name: entry.name,
              type: 'file',
              extension: ext
            });
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️ Failed to build directory tree for ${dirPath}:`, error);
    }
    
    return tree;
  }
}

// Export singleton instance
let fileScanner: FileScanner | null = null;

export function getFileScanner(rootPath?: string): FileScanner {
  if (!fileScanner) {
    fileScanner = new FileScanner(rootPath);
  } else if (rootPath && fileScanner.getRootPath() !== rootPath) {
    // Update root path if different
    fileScanner.setRootPath(rootPath);
  }
  return fileScanner;
}

// Create a new scanner instance for a specific path
export function createFileScanner(rootPath: string): FileScanner {
  return new FileScanner(rootPath);
}

// Reset the singleton (useful for testing or changing projects)
export function resetFileScanner(): void {
  if (fileScanner) {
    fileScanner.stopAllWatchers();
    fileScanner = null;
  }
}