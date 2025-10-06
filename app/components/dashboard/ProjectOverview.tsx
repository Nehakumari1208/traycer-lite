'use client';

import { useEffect, useState } from 'react';
import { useSystemStore } from '../../stores/systemStore';
import { useProjectStore } from '../../stores/projectStore';
import { useSetCurrentRepository, useUpdateRepositoryStats, useCurrentRepository, type RepositoryInfo } from '../../stores/repositoryStore';
import RepositorySelector from '../repository/RepositorySelector';
import ProgressTracker, { ProgressStep } from '../analysis/ProgressTracker';
import ClearStorageButton from '../debug/ClearStorageButton';

export default function ProjectOverview() {
  const { dbStats, llmStatus, checkLLMHealth, loadDatabaseStats } = useSystemStore();
  const { projectStats, loading, populating, loadProjectStats, populateDatabases } = useProjectStore();
  const setCurrentRepository = useSetCurrentRepository();
  const updateRepositoryStats = useUpdateRepositoryStats();
  const currentRepository = useCurrentRepository();
  const [selectedRepository, setSelectedRepository] = useState<RepositoryInfo | null>(null);
  const [showRepositorySelector, setShowRepositorySelector] = useState(true);
  const [analysisProgress, setAnalysisProgress] = useState<ProgressStep[]>([]);
  const [showProgress, setShowProgress] = useState(false);

  useEffect(() => {
    // Debug the current repository from store
    console.log('🔍 Current repository from store:', currentRepository);
    if (currentRepository) {
      console.log('🔍 Current repository type:', currentRepository.type);
      console.log('🔍 Current repository object keys:', Object.keys(currentRepository));
      
      // Check for corrupted repository data
      if (!['github', 'local'].includes(currentRepository.type)) {
        console.error('❌ Corrupted repository data detected, clearing...');
        // The store handles null internally to clear the repository
        setCurrentRepository(null as any);
        return;
      }
    }
    
    // Load stats for current repository or default
    loadProjectStats(currentRepository);
    loadDatabaseStats(currentRepository);
    checkLLMHealth();
  }, [loadProjectStats, loadDatabaseStats, checkLLMHealth, currentRepository]);
  
  useEffect(() => {
    // Set UI state based on current repository from store
    if (currentRepository) {
      setSelectedRepository(currentRepository);
      setShowRepositorySelector(false);
    } else {
      setShowRepositorySelector(true);
    }
  }, [currentRepository]);


  const formatFileSize = (bytes: number): string => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'healthy': return 'text-emerald-400 bg-emerald-900/30 border border-emerald-700/50';
      case 'unhealthy': return 'text-red-400 bg-red-900/30 border border-red-700/50';
      case 'checking': return 'text-orange-400 bg-orange-900/30 border border-orange-700/50';
      default: return 'text-gray-400 bg-gray-800/50 border border-gray-700/50';
    }
  };

  const handleRepositorySelect = async (repo: RepositoryInfo) => {
    console.log('📥 Repository selected in ProjectOverview:', repo);
    console.log('📥 Repository type:', typeof repo, repo?.type);
    console.log('📥 Repository constructor:', repo?.constructor?.name);
    console.log('📥 Repository keys:', Object.keys(repo || {}));
    console.log('📥 Is repository an event?', repo instanceof Event);
    
    // Deep logging to debug the issue
    if (repo && typeof repo === 'object') {
      console.log('📥 Repository object analysis:');
      for (const [key, value] of Object.entries(repo)) {
        console.log(`  ${key}:`, typeof value, value);
      }
    }
    
    // Validate the repository object before proceeding
    if (!repo || !repo.type || (repo.type !== 'github' && repo.type !== 'local')) {
      console.error('❌ Invalid repository object received:', repo);
      console.error('❌ This might be a click event. Event check:', {
        isEvent: repo instanceof Event,
        hasTarget: 'target' in (repo || {}),
        hasType: 'type' in (repo || {}),
        typeValue: repo?.type
      });
      alert('Invalid repository information. Please try again.');
      return;
    }
    
    // Create a clean copy to avoid any potential issues
    const cleanRepo: RepositoryInfo = {
      id: repo.id || `repo-${Date.now()}`,
      type: repo.type,
      url: repo.url,
      path: repo.path,
      name: repo.name,
      description: repo.description,
      stars: repo.stars,
      language: repo.language,
      size: repo.size
    };
    
    console.log('📥 Clean repository object:', cleanRepo);
    
    setSelectedRepository(cleanRepo);
    setCurrentRepository(cleanRepo);
    setShowRepositorySelector(false);
    setShowProgress(true);
    
    // Initialize progress steps
    const steps: ProgressStep[] = [
      { id: 'validate', label: 'Validating repository', status: 'pending' },
      { id: 'scan', label: 'Scanning files', status: 'pending' },
      { id: 'analyze', label: 'Analyzing code structure', status: 'pending' },
      { id: 'graph', label: 'Building dependency graph', status: 'pending' },
      { id: 'embeddings', label: 'Generating embeddings', status: 'pending' },
      { id: 'complete', label: 'Finalizing analysis', status: 'pending' }
    ];
    setAnalysisProgress(steps);
    
    // Start analysis
    try {
      // Update progress step by step
      setAnalysisProgress(prev => prev.map(step => 
        step.id === 'validate' ? { ...step, status: 'in-progress' as const, startTime: new Date() } : step
      ));
      
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate validation
      
      setAnalysisProgress(prev => prev.map(step => 
        step.id === 'validate' 
          ? { ...step, status: 'completed' as const, endTime: new Date(), duration: 1000 }
          : step.id === 'scan'
          ? { ...step, status: 'in-progress' as const, startTime: new Date() }
          : step
      ));
      
      // Check if this is a browser file upload
      if (cleanRepo.path?.startsWith('browser://')) {
        console.log('📁 Processing browser file upload...');
        
        // Get the stored files from the window object
        const selectedFiles = (window as any).__selectedFiles as FileList;
        
        if (!selectedFiles) {
          throw new Error('No files found for browser upload');
        }
        
        // Create FormData with the files
        const formData = new FormData();
        for (let i = 0; i < selectedFiles.length; i++) {
          formData.append('files', selectedFiles[i]);
        }
        
        // Send files to browser-files API endpoint
        const response = await fetch('/api/analyze/browser-files', {
          method: 'POST',
          body: formData,
        });
        
        if (!response.ok) {
          throw new Error('Failed to analyze browser files');
        }
        
        const result = await response.json();
        console.log('✅ Browser files analysis result:', result);
        
        // Clean up stored files
        delete (window as any).__selectedFiles;
        
      } else {
        // Use the store's populateDatabases method for regular repositories
        console.log('📤 Calling populateDatabases with repo:', repo);
        console.log('📤 Repo type before populateDatabases:', repo?.type);
        await populateDatabases(cleanRepo); // Use cleanRepo instead of repo
      }
      
      // Update remaining steps as completed
      const completedSteps = steps.map(step => ({
        ...step,
        status: 'completed' as const,
        endTime: new Date(),
        duration: step.id === 'scan' ? 3000 : 1000
      }));
      
      setAnalysisProgress(completedSteps);
      
      // Hide progress after a delay
      setTimeout(() => setShowProgress(false), 2000);
    } catch (error) {
      console.error('Failed to analyze repository:', error);
      setAnalysisProgress(prev => prev.map(step => 
        step.status === 'in-progress' 
          ? { ...step, status: 'error' as const, details: 'Analysis failed' }
          : step
      ));
    }
  };

  const handleChangeRepository = () => {
    console.log('🔄 Changing repository - clearing current repository');
    setShowRepositorySelector(true);
    setSelectedRepository(null);
    setCurrentRepository(null as any); // Clear the persisted repository - store handles null internally
  };

  if (loading) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-800 rounded mb-4 w-1/3"></div>
          <div className="space-y-3">
            <div className="h-4 bg-gray-800 rounded w-full"></div>
            <div className="h-4 bg-gray-800 rounded w-2/3"></div>
            <div className="h-4 bg-gray-800 rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  // Show repository selector if no repository is selected
  if (showRepositorySelector) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-red-900/30 rounded-lg shadow-xl p-6 backdrop-blur-sm">
          <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-600 mb-2">
            🚀 Traycer AI Lite
          </h1>
          <p className="text-gray-400">
            Intelligent codebase analysis and planning with LanceDB, KuzuDB, and local LLM
          </p>
        </div>
        
        <RepositorySelector 
          onRepositorySelect={handleRepositorySelect} 
          loading={populating || showProgress}
        />
        
        {/* Debug utilities */}
        <div className="mt-4 flex justify-center">
          <ClearStorageButton />
        </div>
        
        {showProgress && (
          <div className="mt-6">
            <ProgressTracker 
              steps={analysisProgress}
              title="Repository Analysis"
              onComplete={() => console.log('Analysis completed!')}
              onError={(error) => console.error('Analysis error:', error)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Repository Info */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-red-900/30 rounded-lg shadow-xl p-6 backdrop-blur-sm">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-600 mb-2">
              🚀 Traycer AI Lite
            </h1>
            <p className="text-gray-400 mb-4">
              Analyzing: <span className="font-semibold text-red-400">{selectedRepository?.name}</span>
            </p>
            {selectedRepository?.description && (
              <p className="text-sm text-gray-500">{selectedRepository.description}</p>
            )}
          </div>
          <button
            onClick={handleChangeRepository}
            className="px-4 py-2 text-sm text-red-400 hover:text-red-300 border border-red-700/50 hover:bg-red-900/20 rounded-md transition-all duration-200"
          >
            Change Repository
          </button>
        </div>
        
        {/* Repository metadata */}
        {selectedRepository && (
          <div className="mt-4 flex items-center space-x-4 text-sm text-gray-400">
            <span className="flex items-center px-2 py-1 bg-gray-800/50 rounded border border-gray-700/50">
              {selectedRepository.type === 'github' ? '🌐' : '📁'} 
              {selectedRepository.type === 'github' ? 'GitHub' : 'Local'}
            </span>
            {selectedRepository.language && (
              <span className="px-2 py-1 bg-gray-800/50 rounded border border-gray-700/50">📝 {selectedRepository.language}</span>
            )}
            {selectedRepository.stars && (
              <span className="px-2 py-1 bg-gray-800/50 rounded border border-gray-700/50">⭐ {selectedRepository.stars.toLocaleString()}</span>
            )}
          </div>
        )}
      </div>

      {/* System Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* LLM Status */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6 hover:border-red-900/30 transition-all duration-200">
          <h3 className="text-lg font-semibold mb-3 text-gray-100">🤖 Local LLM</h3>
          <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(llmStatus.status)}`}>
            {llmStatus.status === 'checking' ? '⏳' : llmStatus.status === 'healthy' ? '✅' : '❌'}
            <span className="ml-2 capitalize">{llmStatus.status}</span>
          </div>
          <p className="text-sm text-gray-400 mt-2">{llmStatus.details}</p>
          {llmStatus.responseTime && (
            <p className="text-xs text-gray-500 mt-1">
              Response time: {llmStatus.responseTime}ms
            </p>
          )}
        </div>

        {/* Vector Database */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6 hover:border-red-900/30 transition-all duration-200">
          <h3 className="text-lg font-semibold mb-3 text-gray-100">🔍 Vector DB</h3>
          <div className="text-2xl font-bold text-red-500 mb-1">
            {dbStats?.vectorDB.recordCount || 0}
          </div>
          <p className="text-sm text-gray-400">Code embeddings</p>
          <p className="text-xs text-gray-500 mt-2">LanceDB</p>
        </div>

        {/* Graph Database */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6 hover:border-red-900/30 transition-all duration-200">
          <h3 className="text-lg font-semibold mb-3 text-gray-100">🕸️ Graph DB</h3>
          <div className="text-2xl font-bold text-red-400 mb-1">
            {dbStats?.graphDB.nodeCount || 0}
          </div>
          <p className="text-sm text-gray-400">
            {dbStats?.graphDB.edgeCount || 0} dependencies
          </p>
          <p className="text-xs text-gray-500 mt-2">KuzuDB</p>
        </div>
      </div>

      {/* Project Statistics */}
      {projectStats && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-100">📊 Project Statistics</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
              <div className="text-2xl font-bold text-red-400">{projectStats.totalFiles}</div>
              <div className="text-sm text-gray-400">Files</div>
            </div>
            <div className="text-center p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
              <div className="text-2xl font-bold text-red-400">{formatFileSize(projectStats.totalSize)}</div>
              <div className="text-sm text-gray-400">Total Size</div>
            </div>
            <div className="text-center p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
              <div className="text-2xl font-bold text-red-400">{projectStats.health.score}</div>
              <div className="text-sm text-gray-400">Health Score</div>
            </div>
            <div className="text-center p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
              <div className="text-2xl font-bold text-red-400">
                {Object.keys(projectStats.languageBreakdown).length}
              </div>
              <div className="text-sm text-gray-400">Languages</div>
            </div>
          </div>

          {/* Language Breakdown */}
          <div>
            <h4 className="font-medium mb-3 text-gray-200">Language Breakdown</h4>
            <div className="space-y-2">
              {Object.entries(projectStats.languageBreakdown).map(([language, count]) => (
                <div key={language} className="flex justify-between items-center p-2 bg-gray-800/30 rounded border border-gray-700/50">
                  <span className="text-sm text-gray-300 capitalize">{language}</span>
                  <span className="text-sm font-medium text-red-400">{count} files</span>
                </div>
              ))}
            </div>
          </div>

          {/* Health Issues */}
          {projectStats.health.issues.length > 0 && (
            <div className="mt-6 p-4 bg-orange-900/20 border border-orange-700/50 rounded-lg">
              <h4 className="font-medium text-orange-400 mb-2">⚠️ Health Issues</h4>
              <ul className="text-sm text-orange-300 space-y-1">
                {projectStats.health.issues.map((issue, index) => (
                  <li key={index}>• {issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-100">🎯 Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <a href="/demo" className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 transition-all duration-200 group">
            <div className="text-lg mb-2">📊</div>
            <div className="text-sm font-medium text-gray-300 group-hover:text-red-400">Dependency Graph</div>
          </a>
          <a href="/planning" className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 transition-all duration-200 group">
            <div className="text-lg mb-2">🎯</div>
            <div className="text-sm font-medium text-gray-300 group-hover:text-red-400">AI Planning</div>
          </a>
          <button className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 transition-all duration-200 group">
            <div className="text-lg mb-2">🔍</div>
            <div className="text-sm font-medium text-gray-300 group-hover:text-red-400">Impact Analysis</div>
          </button>
        </div>
        
        {/* Database Population Button */}
        {(!dbStats || (dbStats.vectorDB.recordCount === 0 && dbStats.graphDB.nodeCount === 0)) && (
          <div className="mt-4 p-4 bg-orange-900/20 border border-orange-700/50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium text-orange-400">Databases are empty</h4>
                <p className="text-sm text-orange-300">Populate databases with codebase analysis to enable AI features</p>
              </div>
              <button
                type="button"
                onClick={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (selectedRepository && !populating) {
                    try {
                      await populateDatabases(selectedRepository);
                    } catch (error) {
                      console.error('Population failed:', error);
                    }
                  }
                }}
                disabled={populating}
                className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                  populating 
                    ? 'bg-gray-700 text-gray-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-red-600 to-red-700 text-white hover:from-red-700 hover:to-red-800 shadow-lg hover:shadow-red-900/50'
                }`}
              >
                {populating ? '🔄 Analyzing...' : '🚀 Populate Databases'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Feature Navigation */}
      {dbStats && dbStats.graphDB.nodeCount > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-100">🎯 Analysis Tools</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <a
              href="/impact"
              className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 hover:shadow-lg hover:shadow-red-900/20 transition-all duration-200 group"
            >
              <div className="text-2xl mb-2">🔍</div>
              <h4 className="font-medium text-gray-200 group-hover:text-red-400">Impact Analysis</h4>
              <p className="text-sm text-gray-400 mt-1">Analyze component dependencies and impact</p>
            </a>
            
            <a
              href="/planning"
              className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 hover:shadow-lg hover:shadow-red-900/20 transition-all duration-200 group"
            >
              <div className="text-2xl mb-2">🎯</div>
              <h4 className="font-medium text-gray-200 group-hover:text-red-400">AI Planning</h4>
              <p className="text-sm text-gray-400 mt-1">Generate intelligent implementation plans</p>
            </a>
            
            <a
              href="/demo"
              className="p-4 bg-gray-800/50 border border-gray-700/50 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 hover:shadow-lg hover:shadow-red-900/20 transition-all duration-200 group"
            >
              <div className="text-2xl mb-2">🚀</div>
              <h4 className="font-medium text-gray-200 group-hover:text-red-400">Demo</h4>
              <p className="text-sm text-gray-400 mt-1">Interactive feature demonstrations</p>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}