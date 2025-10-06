'use client';

import { create } from 'zustand';
import { useCurrentRepository } from './repositoryStore';

interface RepositoryInfo {
  type: 'github' | 'local';
  url?: string;
  path?: string;
  name?: string;
  description?: string;
  stars?: number;
  language?: string;
  size?: number;
  id?: string;
}

interface ProjectStats {
  totalFiles: number;
  totalSize: number;
  languageBreakdown: Record<string, number>;
  lastAnalyzed?: Date;
  health: {
    score: number;
    issues: string[];
  };
}

interface ProjectState {
  projectStats: ProjectStats | null;
  loading: boolean;
  populating: boolean;
}

interface ProjectActions {
  setProjectStats: (stats: ProjectStats) => void;
  setLoading: (loading: boolean) => void;
  setPopulating: (populating: boolean) => void;
  loadProjectStats: (repository?: RepositoryInfo | null) => Promise<void>;
  populateDatabases: (repository?: RepositoryInfo | null) => Promise<void>;
}

type ProjectStore = ProjectState & ProjectActions;

export const useProjectStore = create<ProjectStore>()((set, get) => ({
  // Initial state
  projectStats: null,
  loading: true,
  populating: false,

  // Actions
  setProjectStats: (stats) => set({ projectStats: stats }),
  setLoading: (loading) => set({ loading }),
  setPopulating: (populating) => set({ populating }),

  loadProjectStats: async (repository?: RepositoryInfo | null) => {
    set({ loading: true });
    try {
      let response;
      
      if (repository) {
        // Clean the repository object to avoid circular references
        const cleanRepository: RepositoryInfo = {
          type: repository.type,
          url: repository.url,
          path: repository.path,
          name: repository.name,
          description: repository.description,
          stars: repository.stars,
          language: repository.language,
          size: repository.size,
          id: repository.id
        };
        
        // Use POST request with repository data
        response = await fetch('/api/analyze/stats', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ repository: cleanRepository }),
        });
      } else {
        // Use GET request for default (current directory)
        response = await fetch('/api/analyze/stats');
      }
      
      if (response.ok) {
        const stats = await response.json();
        set({ projectStats: stats.project });
      } else {
        console.error('Failed to load project stats:', response.statusText);
      }
    } catch (error) {
      console.error('Failed to load project stats:', error);
    } finally {
      set({ loading: false });
    }
  },

  populateDatabases: async (repository?: RepositoryInfo | null) => {
    console.log('🏪 populateDatabases called with:', repository);
    console.log('🏪 Repository type in store:', repository?.type);
    console.log('🏪 Repository constructor:', repository?.constructor?.name);
    console.log('🏪 Is repository an event?', repository instanceof Event);
    
    set({ populating: true });
    try {
      let requestBody = {};
      
      if (repository) {
        console.log('🏪 Processing repository in store...');
        
        // Validate before cleaning
        if (repository.type === 'click' || !['github', 'local'].includes(repository.type)) {
          console.error('🏪 ❌ Invalid repository type in store:', repository.type);
          throw new Error(`Invalid repository type in store: ${repository.type}`);
        }
        
        // Clean the repository object to avoid circular references
        const cleanRepository: RepositoryInfo = {
          type: repository.type,
          url: repository.url,
          path: repository.path,
          name: repository.name,
          description: repository.description,
          stars: repository.stars,
          language: repository.language,
          size: repository.size,
          id: repository.id
        };
        
        console.log('🏪 Clean repository for API:', cleanRepository);
        requestBody = { repository: cleanRepository };
      } else {
        console.log('🏪 No repository provided, using empty body');
      }
      
      const response = await fetch('/api/analyze/populate', { 
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Database population result:', result);
        
        // Add a small delay to ensure databases are fully committed
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Update repository store with stats and refresh other stores
        try {
          // First, update the repository store with the stats
          if (repository && result.stats) {
            const { useRepositoryStore } = await import('./repositoryStore');
            const repoStore = useRepositoryStore.getState();
            
            // Set as current repository
            repoStore.setCurrentRepository(repository);
            
            // Update repository stats
            if (repository.id) {
              repoStore.updateRepositoryStats(repository.id, {
                filesAnalyzed: result.stats.filesAnalyzed,
                nodesCreated: result.stats.nodesCreated,
                edgesCreated: result.stats.edgesCreated,
                embeddingsCreated: result.stats.embeddingsCreated,
              });
            }
          }
          
          // Then refresh other stores
          const { useSystemStore } = await import('./systemStore');
          const systemStore = useSystemStore.getState();
          await systemStore.loadDatabaseStats(repository);
          await get().loadProjectStats(repository);
          console.log('✅ Stores updated and UI refreshed');
        } catch (refreshError) {
          console.error('❌ Store update failed:', refreshError);
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('❌ Database population failed:', errorData.error || response.statusText);
        throw new Error(errorData.error || 'Database population failed');
      }
    } catch (error) {
      console.error('❌ Database population error:', error);
      // Don't re-throw to prevent unhandled promise rejection
    } finally {
      set({ populating: false });
    }
  },
}));