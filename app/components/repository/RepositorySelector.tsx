'use client';

import { useState, useRef } from 'react';
import { GitBranch, Folder, Github, Loader2, ExternalLink, FolderOpen } from 'lucide-react';
import type { RepositoryInfo } from '../../stores/repositoryStore';

interface RepositorySelectorProps {
  onRepositorySelect: (repo: RepositoryInfo) => void;
  loading?: boolean;
}

export default function RepositorySelector({ onRepositorySelect, loading = false }: RepositorySelectorProps) {
  const [selectedTab, setSelectedTab] = useState<'github' | 'local'>('github');
  const [githubUrl, setGithubUrl] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [validating, setValidating] = useState(false);
  const [repoInfo, setRepoInfo] = useState<RepositoryInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateGithubUrl = (url: string): boolean => {
    const githubRegex = /^https?:\/\/github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+\/?$/;
    return githubRegex.test(url);
  };

  const handleGithubUrlChange = async (url: string) => {
    console.log('🔍 GitHub URL change:', url);
    setGithubUrl(url);
    setRepoInfo(null);
    
    const isValid = validateGithubUrl(url);
    console.log('🔍 URL validation result:', isValid);
    
    if (isValid) {
      setValidating(true);
      try {
        // Extract owner/repo from URL
        const match = url.match(/github\.com\/([^\/]+)\/([^\/]+)/);
        console.log('🔍 URL regex match:', match);
        
        if (match) {
          const [, owner, repo] = match;
          const cleanRepo = repo.replace(/\.git$/, '');
          console.log('🔍 Extracted owner/repo:', owner, cleanRepo);
          
          // Fetch repository info through our API route (handles tokens server-side)
          const apiUrl = `/api/github/repo?owner=${owner}&repo=${cleanRepo}`;
          console.log('🔍 Fetching from GitHub API via server:', apiUrl);
          
          const response = await fetch(apiUrl);
          console.log('🔍 API response status:', response.status);
          
          if (response.ok) {
            const result = await response.json();
            console.log('🔍 API result:', result);
            
            if (result.success) {
              const data = result.data;
              const repoData: RepositoryInfo = {
                id: `github_${data.full_name.replace(/[^a-zA-Z0-9]/g, '_')}`,
                type: 'github' as const,
                url,
                name: data.full_name,
                description: data.description,
                stars: data.stargazers_count,
                language: data.language,
                size: data.size
              };
              
              console.log('🔍 Setting repoInfo:', repoData);
              setRepoInfo(repoData);
              
              // Log rate limit info
              if (result.rateLimit) {
                console.log(`📊 Rate limit remaining: ${result.rateLimit.remaining}`);
              }
            } else if (result.fallback) {
              // API returned fallback data due to rate limiting
              const data = result.data;
              const repoData: RepositoryInfo = {
                id: `github_${data.full_name.replace(/[^a-zA-Z0-9]/g, '_')}`,
                type: 'github' as const,
                url,
                name: data.full_name,
                description: data.description,
                stars: data.stargazers_count,
                language: data.language,
                size: data.size
              };
              
              console.log('🔍 Setting fallback repoInfo:', repoData);
              setRepoInfo(repoData);
            }
          } else {
            console.warn('⚠️ API request failed, using client-side fallback');
            
            // Create fallback repository info from URL
            const repoData: RepositoryInfo = {
              id: `github_${owner}_${cleanRepo}`.replace(/[^a-zA-Z0-9]/g, '_'),
              type: 'github' as const,
              url,
              name: `${owner}/${cleanRepo}`,
              description: 'Repository information unavailable',
              stars: 0,
              language: 'Unknown',
              size: 0
            };
            
            console.log('🔍 Setting client fallback repoInfo:', repoData);
            setRepoInfo(repoData);
          }
        }
      } catch (error) {
        console.error('❌ Failed to fetch repository info:', error);
      }
      setValidating(false);
    }
  };

  const handleLocalPathChange = async (path: string) => {
    setLocalPath(path);
    setRepoInfo(null);
    
    if (path.trim()) {
      setValidating(true);
      try {
        // Validate the local path
        const response = await fetch('/api/validate/path', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: path.trim() })
        });
        
        if (response.ok) {
          const validation = await response.json();
          if (validation.isValid) {
            setRepoInfo({
              id: `local_${path.trim().replace(/[^a-zA-Z0-9]/g, '_')}`,
              type: 'local',
              path: path.trim(),
              name: path.split('/').pop() || path.split('\\').pop() || 'Local Project',
              description: `${validation.estimatedFileCount} files, ${formatSize(validation.size || 0)}`,
              size: validation.size
            });
          }
        }
      } catch (error) {
        console.error('Failed to validate path:', error);
      }
      setValidating(false);
    }
  };
  
  const handleFolderSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };
  
  const handleFolderChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    console.log('📁 Folder selected, files:', files?.length);
    
    if (files && files.length > 0) {
      // In browser, we can't get actual filesystem paths due to security
      // Instead, we'll work with the file list and create a virtual path
      const file = files[0];
      const relativePath = (file as any).webkitRelativePath || file.name;
      console.log('📁 First file relative path:', relativePath);
      
      // Extract folder name from the relative path
      const folderName = relativePath.split('/')[0] || 'Selected Folder';
      console.log('📁 Extracted folder name:', folderName);
      
      // Count code files
      let codeFileCount = 0;
      let totalSize = 0;
      const codeExtensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.cpp', '.c', '.cs', '.php', '.rb', '.go', '.rs']);
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (codeExtensions.has(ext)) {
          codeFileCount++;
        }
        totalSize += file.size;
      }
      
      console.log(`📁 Analysis: ${codeFileCount} code files, ${totalSize} bytes total`);
      
      if (codeFileCount > 0) {
        // Create repository info for browser-selected folder
        const repoData: RepositoryInfo = {
          id: `browser_${folderName.replace(/[^a-zA-Z0-9]/g, '_')}`,
          type: 'local' as const,
          path: `browser://${folderName}`, // Virtual path for browser uploads
          name: folderName,
          description: `${codeFileCount} code files, ${formatSize(totalSize)} (browser upload)`,
          size: totalSize
        };
        
        console.log('📁 Setting browser folder repoInfo:', repoData);
        setRepoInfo(repoData);
        
        // Store the file list for later use in analysis
        (window as any).__selectedFiles = files;
      } else {
        alert('No code files found in the selected folder. Please select a folder containing source code files.');
      }
    }
  };
  
  const formatSize = (bytes: number): string => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  const handleAnalyze = (event: React.MouseEvent) => {
    event.preventDefault();
    console.log('🔍 Analyze button clicked, repoInfo:', repoInfo);
    
    if (repoInfo) {
      // Create a clean copy to avoid any React/DOM contamination
      const cleanRepo: RepositoryInfo = {
        id: `repo-${Date.now()}`,
        type: repoInfo.type,
        url: repoInfo.url,
        path: repoInfo.path,
        name: repoInfo.name,
        description: repoInfo.description,
        stars: repoInfo.stars,
        language: repoInfo.language,
        size: repoInfo.size,
      };
      
      console.log('🔍 Calling onRepositorySelect with clean repo:', cleanRepo);
      onRepositorySelect(cleanRepo);
    } else {
      console.error('❌ No repository info available to analyze');
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
      <h2 className="text-xl font-semibold text-gray-100 mb-6">
        Select Repository to Analyze
      </h2>

      {/* Tab Selection */}
      <div className="flex border-b border-gray-700 mb-6">
        <button
          onClick={() => setSelectedTab('github')}
          className={`flex items-center px-4 py-2 text-sm font-medium border-b-2 transition-all duration-200 ${
            selectedTab === 'github'
              ? 'border-red-500 text-red-400'
              : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-600'
          }`}
        >
          <Github className="h-4 w-4 mr-2" />
          GitHub Repository
        </button>
        <button
          onClick={() => setSelectedTab('local')}
          className={`flex items-center px-4 py-2 text-sm font-medium border-b-2 transition-all duration-200 ml-8 ${
            selectedTab === 'local'
              ? 'border-red-500 text-red-400'
              : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-600'
          }`}
        >
          <Folder className="h-4 w-4 mr-2" />
          Local Folder
        </button>
      </div>

      {/* GitHub Repository Input */}
      {selectedTab === 'github' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="github-url" className="block text-sm font-medium text-gray-300 mb-2">
              GitHub Repository URL
            </label>
            <div className="relative">
              <input
                id="github-url"
                type="url"
                placeholder="https://github.com/username/repository"
                value={githubUrl}
                onChange={(e) => handleGithubUrlChange(e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-500"
              />
              {validating && (
                <div className="absolute right-3 top-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                </div>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Enter the full GitHub URL (e.g., https://github.com/facebook/react)
            </p>
          </div>

          {/* Repository Info Preview */}
          {repoInfo && repoInfo.type === 'github' && (
            <div className="bg-gray-800 border border-gray-700 rounded-md p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-gray-200 flex items-center">
                    <Github className="h-4 w-4 mr-2" />
                    {repoInfo.name}
                    <a 
                      href={repoInfo.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="ml-2 text-gray-500 hover:text-red-400 transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </h3>
                  {repoInfo.description && (
                    <p className="text-sm text-gray-400 mt-1">{repoInfo.description}</p>
                  )}
                  <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                    {repoInfo.language && (
                      <span className="flex items-center">
                        <span className="w-2 h-2 rounded-full bg-red-500 mr-1"></span>
                        {repoInfo.language}
                      </span>
                    )}
                    {repoInfo.stars && (
                      <span>⭐ {repoInfo.stars.toLocaleString()}</span>
                    )}
                    {repoInfo.size && (
                      <span>📦 {(repoInfo.size / 1024).toFixed(1)} MB</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Local Folder Input */}
      {selectedTab === 'local' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="local-path" className="block text-sm font-medium text-gray-300 mb-2">
              Local Folder Path
            </label>
            <div className="flex space-x-2">
              <div className="flex-1 relative">
                <input
                  id="local-path"
                  type="text"
                  placeholder="/path/to/your/project or click Select Folder"
                  value={localPath}
                  onChange={(e) => handleLocalPathChange(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-500"
                />
                {validating && (
                  <div className="absolute right-3 top-2.5">
                    <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleFolderSelect}
                className="px-4 py-2 bg-gray-800 border border-gray-700 text-gray-300 rounded-md hover:bg-gray-700 hover:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all duration-200 flex items-center"
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                Select Folder
              </button>
            </div>
            
            {/* Hidden file input for directory selection */}
            <input
              ref={fileInputRef}
              type="file"
              {...({ webkitdirectory: '', directory: '' } as any)}
              multiple
              onChange={handleFolderChange}
              className="hidden"
            />
            
            <p className="mt-1 text-xs text-gray-400">
              Enter the absolute path manually or click "Select Folder" to browse
            </p>
          </div>

          {/* Local Path Preview */}
          {repoInfo && repoInfo.type === 'local' && (
            <div className="bg-gray-800 border border-gray-700 rounded-md p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center">
                    <Folder className="h-4 w-4 text-gray-400 mr-2" />
                    <span className="text-sm font-medium text-gray-200">{repoInfo.name}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{repoInfo.path}</p>
                  {repoInfo.description && (
                    <p className="text-xs text-gray-500 mt-1">{repoInfo.description}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Analyze Button */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={handleAnalyze}
          disabled={!repoInfo || loading}
          className={`flex items-center px-6 py-2 rounded-md font-medium transition-all duration-200 ${
            repoInfo && !loading
              ? 'bg-gradient-to-r from-red-600 to-red-700 text-white hover:from-red-700 hover:to-red-800 shadow-lg hover:shadow-red-900/50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-gray-900'
              : 'bg-gray-700 text-gray-500 cursor-not-allowed'
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <GitBranch className="h-4 w-4 mr-2" />
              Analyze Repository
            </>
          )}
        </button>
      </div>

      {/* Examples section */}
      <div className="mt-6 border-t border-gray-700 pt-6">
        {selectedTab === 'github' && (
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-3">Popular Repositories</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { url: 'https://github.com/vercel/next.js', name: 'Next.js' },
                { url: 'https://github.com/facebook/react', name: 'React' },
                { url: 'https://github.com/microsoft/vscode', name: 'VS Code' },
                { url: 'https://github.com/nodejs/node', name: 'Node.js' }
              ].map((example) => (
                <button
                  key={example.url}
                  onClick={() => handleGithubUrlChange(example.url)}
                  className="px-3 py-1 text-xs bg-gray-800 text-gray-300 border border-gray-700 rounded-md hover:bg-red-900/20 hover:border-red-700/50 hover:text-red-400 transition-all duration-200"
                >
                  {example.name}
                </button>
              ))}
            </div>
          </div>
        )}
        
        {selectedTab === 'local' && (
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-3">Tips for Local Folders</h3>
            <ul className="text-xs text-gray-400 space-y-1">
              <li>• Use the "Select Folder" button for easy browsing</li>
              <li>• Ensure the folder contains code files (JS, TS, Python, etc.)</li>
              <li>• Large folders may take longer to analyze</li>
              <li>• System folders are blocked for security</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}