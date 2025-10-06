// GitHub API Client for fetching repository contents

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  owner: {
    login: string;
    avatar_url: string;
  };
  html_url: string;
  clone_url: string;
  size: number;
  stargazers_count: number;
  language: string | null;
  default_branch: string;
  updated_at: string;
  created_at: string;
}

export interface GitHubContent {
  name: string;
  path: string;
  sha: string;
  size: number;
  type: 'file' | 'dir';
  download_url: string | null;
  content?: string;
  encoding?: string;
}

export class GitHubClient {
  private baseUrl = 'https://api.github.com';
  private token?: string;

  // Image and binary file extensions to exclude from processing
  private readonly imageExtensions = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.svg', '.bmp', '.webp', '.ico', '.tiff', '.tif'
  ]);

  // Other binary files to exclude
  private readonly binaryExtensions = new Set([
    '.zip', '.tar', '.gz', '.rar', '.7z', '.exe', '.dmg', '.pkg', '.deb', '.rpm',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'
  ]);

  constructor(token?: string) {
    this.token = token;
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'Traycer-AI-Lite'
    };
    
    if (this.token) {
      headers['Authorization'] = `token ${this.token}`;
    }
    
    return headers;
  }

  async getRepository(owner: string, repo: string): Promise<GitHubRepository> {
    const response = await fetch(`${this.baseUrl}/repos/${owner}/${repo}`, {
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch repository: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getRepositoryContents(
    owner: string, 
    repo: string, 
    path: string = '', 
    ref?: string
  ): Promise<GitHubContent[]> {
    const url = new URL(`${this.baseUrl}/repos/${owner}/${repo}/contents/${path}`);
    if (ref) {
      url.searchParams.append('ref', ref);
    }

    const response = await fetch(url.toString(), {
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch contents: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [data];
  }

  async getFileContent(owner: string, repo: string, path: string, ref?: string): Promise<string> {
    const contents = await this.getRepositoryContents(owner, repo, path, ref);
    const file = contents[0];
    
    if (file.type !== 'file' || !file.content) {
      throw new Error(`File ${path} not found or is not a file`);
    }

    // Decode base64 content
    if (file.encoding === 'base64') {
      return Buffer.from(file.content, 'base64').toString('utf-8');
    }
    
    return file.content;
  }

  async getAllFiles(
    owner: string, 
    repo: string, 
    path: string = '', 
    ref?: string,
    maxDepth: number = 10,
    currentDepth: number = 0
  ): Promise<GitHubContent[]> {
    if (currentDepth >= maxDepth) {
      console.warn(`Max depth ${maxDepth} reached for path: ${path}`);
      return [];
    }

    try {
      const contents = await this.getRepositoryContents(owner, repo, path, ref);
      const allFiles: GitHubContent[] = [];

      for (const item of contents) {
        if (item.type === 'file' && this.shouldProcessFile(item.name)) {
          allFiles.push(item);
        } else if (item.type === 'dir' && this.shouldProcessDirectory(item.name)) {
          // Recursively get files from subdirectories
          const subFiles = await this.getAllFiles(
            owner, 
            repo, 
            item.path, 
            ref, 
            maxDepth, 
            currentDepth + 1
          );
          allFiles.push(...subFiles);
        }
      }

      return allFiles;
    } catch (error) {
      console.error(`Failed to get files from ${path}:`, error);
      return [];
    }
  }

  private shouldProcessDirectory(dirName: string): boolean {
    const ignoreDirs = new Set([
      'node_modules', '.git', '.github', 'dist', 'build', 'coverage',
      '.next', '.nuxt', '.vscode', '.idea', 'tmp', 'temp', '.DS_Store',
      '__pycache__', '.pytest_cache', 'venv', 'env', '.env'
    ]);
    
    return !ignoreDirs.has(dirName) && !dirName.startsWith('.');
  }

  // Helper method to check if a file should be processed (not an image or binary)
  private shouldProcessFile(fileName: string): boolean {
    const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
    
    // Skip image files and other binary files
    if (this.imageExtensions.has(ext) || this.binaryExtensions.has(ext)) {
      return false;
    }
    
    return true;
  }

  async downloadRepositoryAsZip(owner: string, repo: string, ref?: string): Promise<ArrayBuffer> {
    const branch = ref || 'main';
    const response = await fetch(`${this.baseUrl}/repos/${owner}/${repo}/zipball/${branch}`, {
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to download repository: ${response.status} ${response.statusText}`);
    }

    return response.arrayBuffer();
  }

  async getBranches(owner: string, repo: string): Promise<Array<{ name: string; commit: { sha: string } }>> {
    const response = await fetch(`${this.baseUrl}/repos/${owner}/${repo}/branches`, {
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch branches: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getRateLimit(): Promise<{ remaining: number; limit: number; reset: number }> {
    const response = await fetch(`${this.baseUrl}/rate_limit`, {
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch rate limit: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.rate;
  }

  // Helper to parse GitHub URLs
  static parseGitHubUrl(url: string): { owner: string; repo: string } | null {
    const match = url.match(/github\.com\/([^\/]+)\/([^\/]+)/);
    if (!match) return null;
    
    const [, owner, repo] = match;
    return {
      owner,
      repo: repo.replace(/\.git$/, '') // Remove .git suffix if present
    };
  }

  // Check if a repository is accessible (for validation)
  async validateRepository(owner: string, repo: string): Promise<boolean> {
    try {
      await this.getRepository(owner, repo);
      return true;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
let githubClient: GitHubClient | null = null;

export function getGitHubClient(token?: string): GitHubClient {
  // Always use the token from environment if available, or the passed token
  const effectiveToken = process.env.GITHUB_TOKEN || token;
  
  if (!githubClient || (effectiveToken && githubClient['token'] !== effectiveToken)) {
    githubClient = new GitHubClient(effectiveToken);
  }
  return githubClient;
}

// Utility functions
export function isGitHubUrl(url: string): boolean {
  return /^https?:\/\/github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+\/?$/.test(url);
}

export function extractRepoInfo(url: string): { owner: string; repo: string } | null {
  return GitHubClient.parseGitHubUrl(url);
}