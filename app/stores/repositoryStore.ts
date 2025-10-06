// Zustand store for repository management and persistence

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface RepositoryInfo {
  id: string;
  type: 'github' | 'local';
  url?: string;
  path?: string;
  name: string;
  description?: string;
  stars?: number;
  language?: string;
  size?: number;
  lastAnalyzed?: Date;
  analysisStats?: {
    filesAnalyzed: number;
    nodesCreated: number;
    edgesCreated: number;
    embeddingsCreated: number;
  };
}

interface RepositoryHistory {
  repositories: RepositoryInfo[];
  currentRepository: RepositoryInfo | null;
}

interface RepositoryStore extends RepositoryHistory {
  // Actions
  setCurrentRepository: (repo: RepositoryInfo) => void;
  addToHistory: (repo: RepositoryInfo) => void;
  removeFromHistory: (id: string) => void;
  clearHistory: () => void;
  updateRepositoryStats: (id: string, stats: RepositoryInfo['analysisStats']) => void;
  getRecentRepositories: (limit?: number) => RepositoryInfo[];
  
  // Getters
  isRepositoryInHistory: (repo: RepositoryInfo) => boolean;
  getRepositoryById: (id: string) => RepositoryInfo | undefined;
}

// Helper function to generate repository ID
function generateRepositoryId(repo: Omit<RepositoryInfo, 'id'>): string {
  if (repo.type === 'github' && repo.url) {
    return `github_${repo.url.replace(/[^a-zA-Z0-9]/g, '_')}`;
  } else if (repo.type === 'local' && repo.path) {
    return `local_${repo.path.replace(/[^a-zA-Z0-9]/g, '_')}`;
  }
  return `${repo.type}_${Date.now()}`;
}

// Helper function to create repository info with ID
function createRepositoryInfo(repo: Omit<RepositoryInfo, 'id'>): RepositoryInfo {
  return {
    ...repo,
    id: generateRepositoryId(repo),
    lastAnalyzed: new Date()
  };
}

export const useRepositoryStore = create<RepositoryStore>()(
  persist(
    (set, get) => ({
      repositories: [],
      currentRepository: null,

      setCurrentRepository: (repo) => {
        // Validate repository before setting
        if (!repo || !repo.type || !['github', 'local'].includes(repo.type)) {
          console.error('❌ Invalid repository object passed to setCurrentRepository:', repo);
          set({ currentRepository: null });
          return;
        }
        
        const repoWithId = repo.id ? repo : createRepositoryInfo(repo);
        
        set({ currentRepository: repoWithId });
        
        // Also add to history if not already present
        const { addToHistory } = get();
        addToHistory(repoWithId);
      },

      addToHistory: (repo) => {
        const repoWithId = repo.id ? repo : createRepositoryInfo(repo);
        
        set((state) => {
          // Check if repository already exists
          const existingIndex = state.repositories.findIndex(r => r.id === repoWithId.id);
          
          if (existingIndex >= 0) {
            // Update existing repository
            const updatedRepositories = [...state.repositories];
            updatedRepositories[existingIndex] = {
              ...updatedRepositories[existingIndex],
              ...repoWithId,
              lastAnalyzed: new Date()
            };
            return { repositories: updatedRepositories };
          } else {
            // Add new repository to the beginning of the list
            return { 
              repositories: [repoWithId, ...state.repositories.slice(0, 19)] // Keep max 20 items
            };
          }
        });
      },

      removeFromHistory: (id) => {
        set((state) => ({
          repositories: state.repositories.filter(repo => repo.id !== id),
          currentRepository: state.currentRepository?.id === id ? null : state.currentRepository
        }));
      },

      clearHistory: () => {
        set({
          repositories: [],
          currentRepository: null
        });
      },

      updateRepositoryStats: (id, stats) => {
        set((state) => ({
          repositories: state.repositories.map(repo =>
            repo.id === id
              ? { ...repo, analysisStats: stats, lastAnalyzed: new Date() }
              : repo
          ),
          currentRepository: state.currentRepository?.id === id
            ? { ...state.currentRepository, analysisStats: stats, lastAnalyzed: new Date() }
            : state.currentRepository
        }));
      },

      getRecentRepositories: (limit = 10) => {
        const { repositories } = get();
        return repositories
          .sort((a, b) => 
            (b.lastAnalyzed?.getTime() || 0) - (a.lastAnalyzed?.getTime() || 0)
          )
          .slice(0, limit);
      },

      isRepositoryInHistory: (repo) => {
        const { repositories } = get();
        const repoId = repo.id || generateRepositoryId(repo);
        return repositories.some(r => r.id === repoId);
      },

      getRepositoryById: (id) => {
        const { repositories } = get();
        return repositories.find(repo => repo.id === id);
      }
    }),
    {
      name: 'traycer-repository-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        repositories: state.repositories,
        currentRepository: state.currentRepository
      }),
      // Custom serialization to handle Date objects
      serialize: (state) => {
        return JSON.stringify(state, (key, value) => {
          if (key === 'lastAnalyzed' && value instanceof Date) {
            return value.toISOString();
          }
          return value;
        });
      },
      deserialize: (str) => {
        const state = JSON.parse(str);
        
        // Convert lastAnalyzed strings back to Date objects
        if (state.repositories) {
          state.repositories = state.repositories.map((repo: any) => ({
            ...repo,
            lastAnalyzed: repo.lastAnalyzed ? new Date(repo.lastAnalyzed) : undefined
          }));
        }
        
        if (state.currentRepository?.lastAnalyzed) {
          state.currentRepository.lastAnalyzed = new Date(state.currentRepository.lastAnalyzed);
        }
        
        return state;
      }
    }
  )
);

// Utility hooks
export const useCurrentRepository = () => {
  return useRepositoryStore(state => state.currentRepository);
};

export const useRepositoryHistory = () => {
  return useRepositoryStore(state => state.repositories);
};

export const useRepositoryHistoryActions = () => {
  return useRepositoryStore(state => ({
    getRecentRepositories: state.getRecentRepositories,
    removeFromHistory: state.removeFromHistory,
    clearHistory: state.clearHistory
  }));
};

// Individual action hooks to avoid object recreation
export const useSetCurrentRepository = () => {
  return useRepositoryStore(state => state.setCurrentRepository);
};

export const useAddToHistory = () => {
  return useRepositoryStore(state => state.addToHistory);
};

export const useUpdateRepositoryStats = () => {
  return useRepositoryStore(state => state.updateRepositoryStats);
};