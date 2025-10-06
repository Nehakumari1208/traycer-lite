// Path validation utilities for local folder analysis

import fs from 'fs/promises';
import path from 'path';

export interface PathValidationResult {
  isValid: boolean;
  error?: string;
  exists?: boolean;
  isDirectory?: boolean;
  isReadable?: boolean;
  containsCode?: boolean;
  estimatedFileCount?: number;
  size?: number;
}

export class PathValidator {
  private readonly maxPathLength = 260; // Windows path limit
  private readonly dangerousPaths = [
    '/System',
    '/Library/Application Support/Apple',
    '/usr',
    '/bin',
    '/sbin',
    '/etc',
    'C:\\Windows',
    'C:\\System32',
    'C:\\Program Files'
  ];
  
  private readonly codeExtensions = new Set([
    '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.cpp', '.c', '.h',
    '.cs', '.php', '.rb', '.go', '.rs', '.swift', '.kt', '.scala',
    '.html', '.css', '.scss', '.less', '.json', '.xml', '.yaml', '.yml',
    '.md', '.txt', '.sh', '.bat', '.ps1'
  ]);

  async validatePath(inputPath: string): Promise<PathValidationResult> {
    // Basic validation
    if (!inputPath || inputPath.trim().length === 0) {
      return {
        isValid: false,
        error: 'Path is required'
      };
    }

    const normalizedPath = path.resolve(inputPath.trim());

    // Check path length
    if (normalizedPath.length > this.maxPathLength) {
      return {
        isValid: false,
        error: 'Path is too long'
      };
    }

    // Check for dangerous system paths
    if (this.isDangerousPath(normalizedPath)) {
      return {
        isValid: false,
        error: 'Cannot analyze system directories for security reasons'
      };
    }

    try {
      // Check if path exists
      const stats = await fs.stat(normalizedPath);
      
      if (!stats.isDirectory()) {
        return {
          isValid: false,
          error: 'Path must be a directory',
          exists: true,
          isDirectory: false
        };
      }

      // Check if readable
      try {
        await fs.access(normalizedPath, fs.constants.R_OK);
      } catch {
        return {
          isValid: false,
          error: 'Directory is not readable',
          exists: true,
          isDirectory: true,
          isReadable: false
        };
      }

      // Check if directory contains code files
      const { containsCode, estimatedFileCount, totalSize } = await this.analyzeDirectory(normalizedPath);
      
      if (!containsCode) {
        return {
          isValid: false,
          error: 'Directory does not contain recognizable code files',
          exists: true,
          isDirectory: true,
          isReadable: true,
          containsCode: false,
          estimatedFileCount
        };
      }

      return {
        isValid: true,
        exists: true,
        isDirectory: true,
        isReadable: true,
        containsCode: true,
        estimatedFileCount,
        size: totalSize
      };

    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('ENOENT')) {
          return {
            isValid: false,
            error: 'Path does not exist',
            exists: false
          };
        }
        if (error.message.includes('EACCES')) {
          return {
            isValid: false,
            error: 'Permission denied',
            exists: true,
            isReadable: false
          };
        }
      }
      
      return {
        isValid: false,
        error: 'Failed to access path'
      };
    }
  }

  private isDangerousPath(path: string): boolean {
    return this.dangerousPaths.some(dangerous => 
      path.startsWith(dangerous) || path.toLowerCase().startsWith(dangerous.toLowerCase())
    );
  }

  private async analyzeDirectory(dirPath: string, maxDepth = 3, currentDepth = 0): Promise<{
    containsCode: boolean;
    estimatedFileCount: number;
    totalSize: number;
  }> {
    if (currentDepth >= maxDepth) {
      return { containsCode: false, estimatedFileCount: 0, totalSize: 0 };
    }

    let containsCode = false;
    let fileCount = 0;
    let totalSize = 0;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        // Skip hidden files and common ignore patterns
        if (entry.name.startsWith('.') || this.shouldIgnoreEntry(entry.name)) {
          continue;
        }

        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          // Recursively analyze subdirectories
          const subResult = await this.analyzeDirectory(fullPath, maxDepth, currentDepth + 1);
          containsCode = containsCode || subResult.containsCode;
          fileCount += subResult.estimatedFileCount;
          totalSize += subResult.totalSize;
        } else if (entry.isFile()) {
          fileCount++;
          
          // Check if it's a code file
          const ext = path.extname(entry.name).toLowerCase();
          if (this.codeExtensions.has(ext)) {
            containsCode = true;
          }

          // Get file size
          try {
            const stats = await fs.stat(fullPath);
            totalSize += stats.size;
          } catch {
            // Ignore files we can't stat
          }
        }
      }
    } catch (error) {
      // Ignore directories we can't read
      console.warn(`Cannot analyze directory ${dirPath}:`, error);
    }

    return { containsCode, estimatedFileCount: fileCount, totalSize };
  }

  private shouldIgnoreEntry(name: string): boolean {
    const ignorePatterns = [
      'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'target',
      '.next', '.nuxt', '__pycache__', '.pytest_cache', 'venv', 'env',
      'coverage', '.nyc_output', 'tmp', 'temp', '.DS_Store', 'thumbs.db'
    ];
    
    return ignorePatterns.includes(name);
  }

  // Sanitize path for safe usage
  sanitizePath(inputPath: string): string {
    return path.resolve(inputPath.trim());
  }

  // Check if path is within allowed boundaries
  isPathAllowed(inputPath: string, allowedBasePaths?: string[]): boolean {
    if (!allowedBasePaths || allowedBasePaths.length === 0) {
      return !this.isDangerousPath(inputPath);
    }

    const normalizedPath = path.resolve(inputPath);
    return allowedBasePaths.some(basePath => 
      normalizedPath.startsWith(path.resolve(basePath))
    );
  }

  // Get directory size estimate (for UI display)
  formatSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  // Extract project name from path
  getProjectName(pathString: string): string {
    const normalized = path.resolve(pathString);
    return path.basename(normalized) || 'Unknown Project';
  }
}

// Export singleton instance
let pathValidator: PathValidator | null = null;

export function getPathValidator(): PathValidator {
  if (!pathValidator) {
    pathValidator = new PathValidator();
  }
  return pathValidator;
}

// Utility functions
export async function validateLocalPath(path: string): Promise<PathValidationResult> {
  const validator = getPathValidator();
  return validator.validatePath(path);
}

export function isValidPath(path: string): boolean {
  try {
    return path.trim().length > 0 && !getPathValidator()['isDangerousPath'](path);
  } catch {
    return false;
  }
}

export function sanitizePath(path: string): string {
  return getPathValidator().sanitizePath(path);
}