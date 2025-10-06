// API route for getting project and database statistics

import { NextRequest, NextResponse } from 'next/server';
import { getFileScanner, createFileScanner } from '../../../lib/analysis/fileScanner';
import { getRAGSystem } from '../../../lib/ai/ragSystem';
import { getGitHubClient, extractRepoInfo } from '../../../lib/github/githubClient';
import { validateLocalPath } from '../../../lib/validation/pathValidator';
import { CodeFile } from '../../../../types/analysis';
import * as pathLib from 'path';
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

export async function GET(request: NextRequest) {
  try {
    console.log('📊 Fetching project statistics...');
    
    const ragSystem = getRAGSystem();
    
    // Get repository info from query params or use current directory
    const url = new URL(request.url);
    const repositoryParam = url.searchParams.get('repository');
    
    let repository: RepositoryInfo | null = null;
    if (repositoryParam) {
      try {
        repository = JSON.parse(repositoryParam);
      } catch (error) {
        console.warn('Failed to parse repository parameter:', error);
      }
    }
    
    // Get project statistics based on repository type
    let projectStats: any;
    
    if (!repository) {
      // Default to current directory if no repository specified
      const fileScanner = getFileScanner();
      projectStats = await fileScanner.getProjectStats();
    } else if (repository.type === 'local') {
      if (!repository.path) {
        throw new Error('Local repository path is required');
      }
      
      const validation = await validateLocalPath(repository.path);
      if (!validation.isValid) {
        throw new Error(`Invalid local path: ${validation.error}`);
      }
      
      const fileScanner = createFileScanner(repository.path);
      projectStats = await fileScanner.getProjectStats();
      
    } else if (repository.type === 'github') {
      // For GitHub repositories, we need to fetch actual file count
      // repository.size is in KB, not file count
      try {
        const githubClient = getGitHubClient();
        const repoInfo = extractRepoInfo(repository.url || '');
        
        if (repoInfo) {
          console.log(`🐙 Fetching file list for ${repoInfo.owner}/${repoInfo.repo}...`);
          const allFiles = await githubClient.getAllFiles(repoInfo.owner, repoInfo.repo, '', undefined, 5); // Limit depth to 5
          
          // Count files by language
          const languageBreakdown: Record<string, number> = {};
          let totalSize = 0;
          
          for (const file of allFiles) {
            if (file.type === 'file') {
              const ext = pathLib.extname(file.name).toLowerCase();
              let language = 'other';
              
              // Map extensions to languages
              switch (ext) {
                case '.js': case '.jsx': language = 'javascript'; break;
                case '.ts': case '.tsx': language = 'typescript'; break;
                case '.py': language = 'python'; break;
                case '.java': language = 'java'; break;
                case '.cpp': case '.cc': case '.cxx': language = 'cpp'; break;
                case '.c': language = 'c'; break;
                case '.cs': language = 'csharp'; break;
                case '.php': language = 'php'; break;
                case '.rb': language = 'ruby'; break;
                case '.go': language = 'go'; break;
                case '.rs': language = 'rust'; break;
                case '.swift': language = 'swift'; break;
                case '.kt': language = 'kotlin'; break;
                case '.html': language = 'html'; break;
                case '.css': language = 'css'; break;
                case '.json': language = 'json'; break;
                case '.md': language = 'markdown'; break;
              }
              
              languageBreakdown[language] = (languageBreakdown[language] || 0) + 1;
              totalSize += file.size;
            }
          }
          
          projectStats = {
            totalFiles: allFiles.filter(f => f.type === 'file').length,
            totalSize,
            languageBreakdown,
            directoryStructure: null
          };
          
          console.log(`📊 GitHub repo stats: ${projectStats.totalFiles} files, ${Object.keys(languageBreakdown).length} languages`);
        } else {
          throw new Error('Invalid GitHub URL');
        }
      } catch (error) {
        console.warn('⚠️ Failed to fetch GitHub repo details, using fallback stats:', error);
        // Fallback to basic info from repository metadata
        projectStats = {
          totalFiles: 0, // We don't know the actual count
          totalSize: (repository.size || 0) * 1024, // Convert KB to bytes
          languageBreakdown: repository.language ? { [repository.language.toLowerCase()]: 1 } : {},
          directoryStructure: null
        };
      }
    } else {
      throw new Error(`Unsupported repository type: ${repository.type}`);
    }
    
    // Get database statistics
    let dbStats;
    try {
      await ragSystem.initialize();
      dbStats = await ragSystem.getRAGStats();
    } catch (error) {
      console.warn('⚠️ Could not get database stats:', error);
      dbStats = {
        vectorDB: { recordCount: 0 },
        graphDB: { nodeCount: 0, edgeCount: 0 },
        lastUpdate: new Date()
      };
    }
    
    // Calculate health score (simplified)
    const healthScore = Math.max(0, Math.min(100, 
      100 - (projectStats.totalFiles > 1000 ? 20 : 0) // Penalize very large projects
    ));
    
    const healthIssues = [];
    if (projectStats.totalFiles === 0) {
      healthIssues.push('No supported files found in project');
    }
    if (projectStats.totalFiles > 1000) {
      healthIssues.push('Large project - analysis may take longer');
    }
    if (Object.keys(projectStats.languageBreakdown).length === 0) {
      healthIssues.push('No recognized programming languages detected');
    }
    
    const response = {
      project: {
        totalFiles: projectStats.totalFiles,
        totalSize: projectStats.totalSize,
        languageBreakdown: projectStats.languageBreakdown,
        lastAnalyzed: new Date(),
        health: {
          score: healthScore,
          issues: healthIssues
        }
      },
      databases: dbStats,
      repository: repository // Include repository info in response
    };
    
    const repoInfo = repository ? `${repository.name} (${repository.type})` : 'current project';
    console.log(`✅ Project stats for ${repoInfo}: ${projectStats.totalFiles} files, ${Object.keys(projectStats.languageBreakdown).length} languages`);
    
    return NextResponse.json(response);
  } catch (error) {
    console.error('❌ Failed to get project statistics:', error);
    
    return NextResponse.json(
      {
        error: 'Failed to analyze project',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const repository: RepositoryInfo = body.repository;
    
    if (!repository) {
      return NextResponse.json(
        { error: 'Repository information is required' },
        { status: 400 }
      );
    }
    
    // Use the same logic as GET but with repository from body
    const ragSystem = getRAGSystem();
    
    // Get project statistics based on repository type
    let projectStats: any;
    
    if (repository.type === 'local') {
      if (!repository.path) {
        throw new Error('Local repository path is required');
      }
      
      const validation = await validateLocalPath(repository.path);
      if (!validation.isValid) {
        throw new Error(`Invalid local path: ${validation.error}`);
      }
      
      const fileScanner = createFileScanner(repository.path);
      projectStats = await fileScanner.getProjectStats();
      
    } else if (repository.type === 'github') {
      // For GitHub repositories, we need to fetch actual file count
      // repository.size is in KB, not file count
      try {
        const githubClient = getGitHubClient();
        const repoInfo = extractRepoInfo(repository.url || '');
        
        if (repoInfo) {
          console.log(`🐙 Fetching file list for ${repoInfo.owner}/${repoInfo.repo}...`);
          const allFiles = await githubClient.getAllFiles(repoInfo.owner, repoInfo.repo, '', undefined, 5); // Limit depth to 5
          
          // Count files by language
          const languageBreakdown: Record<string, number> = {};
          let totalSize = 0;
          
          for (const file of allFiles) {
            if (file.type === 'file') {
              const ext = pathLib.extname(file.name).toLowerCase();
              let language = 'other';
              
              // Map extensions to languages
              switch (ext) {
                case '.js': case '.jsx': language = 'javascript'; break;
                case '.ts': case '.tsx': language = 'typescript'; break;
                case '.py': language = 'python'; break;
                case '.java': language = 'java'; break;
                case '.cpp': case '.cc': case '.cxx': language = 'cpp'; break;
                case '.c': language = 'c'; break;
                case '.cs': language = 'csharp'; break;
                case '.php': language = 'php'; break;
                case '.rb': language = 'ruby'; break;
                case '.go': language = 'go'; break;
                case '.rs': language = 'rust'; break;
                case '.swift': language = 'swift'; break;
                case '.kt': language = 'kotlin'; break;
                case '.html': language = 'html'; break;
                case '.css': language = 'css'; break;
                case '.json': language = 'json'; break;
                case '.md': language = 'markdown'; break;
              }
              
              languageBreakdown[language] = (languageBreakdown[language] || 0) + 1;
              totalSize += file.size;
            }
          }
          
          projectStats = {
            totalFiles: allFiles.filter(f => f.type === 'file').length,
            totalSize,
            languageBreakdown,
            directoryStructure: null
          };
          
          console.log(`📊 GitHub repo stats: ${projectStats.totalFiles} files, ${Object.keys(languageBreakdown).length} languages`);
        } else {
          throw new Error('Invalid GitHub URL');
        }
      } catch (error) {
        console.warn('⚠️ Failed to fetch GitHub repo details, using fallback stats:', error);
        // Fallback to basic info from repository metadata
        projectStats = {
          totalFiles: 0, // We don't know the actual count
          totalSize: (repository.size || 0) * 1024, // Convert KB to bytes
          languageBreakdown: repository.language ? { [repository.language.toLowerCase()]: 1 } : {},
          directoryStructure: null
        };
      }
    } else {
      throw new Error(`Unsupported repository type: ${repository.type}`);
    }
    
    // Get database statistics
    let dbStats;
    try {
      await ragSystem.initialize();
      dbStats = await ragSystem.getRAGStats();
    } catch (error) {
      console.warn('⚠️ Could not get database stats:', error);
      dbStats = {
        vectorDB: { recordCount: 0 },
        graphDB: { nodeCount: 0, edgeCount: 0 },
        lastUpdate: new Date()
      };
    }
    
    // Calculate health score
    const healthScore = Math.max(0, Math.min(100, 
      100 - (projectStats.totalFiles > 1000 ? 20 : 0)
    ));
    
    const healthIssues = [];
    if (projectStats.totalFiles === 0) {
      healthIssues.push('No supported files found in repository');
    }
    if (projectStats.totalFiles > 1000) {
      healthIssues.push('Large repository - analysis may take longer');
    }
    if (Object.keys(projectStats.languageBreakdown).length === 0) {
      healthIssues.push('No recognized programming languages detected');
    }
    
    const response = {
      project: {
        totalFiles: projectStats.totalFiles,
        totalSize: projectStats.totalSize,
        languageBreakdown: projectStats.languageBreakdown,
        lastAnalyzed: new Date(),
        health: {
          score: healthScore,
          issues: healthIssues
        }
      },
      databases: dbStats,
      repository: repository
    };
    
    const repoInfo = `${repository.name} (${repository.type})`;
    console.log(`✅ Project stats for ${repoInfo}: ${projectStats.totalFiles} files, ${Object.keys(projectStats.languageBreakdown).length} languages`);
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error('❌ Failed to get project statistics:', error);
    
    return NextResponse.json(
      {
        error: 'Failed to analyze repository',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}