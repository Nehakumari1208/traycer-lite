'use client';

import { create } from 'zustand';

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

interface DatabaseStats {
  vectorDB: { recordCount: number };
  graphDB: { nodeCount: number; edgeCount: number };
  lastUpdate: string | Date;
}

interface LLMStatus {
  status: 'healthy' | 'unhealthy' | 'checking';
  details: string;
  responseTime?: number;
}

interface SystemState {
  dbStats: DatabaseStats | null;
  llmStatus: LLMStatus;
  loading: boolean;
}

interface SystemActions {
  setDbStats: (stats: DatabaseStats) => void;
  setLlmStatus: (status: LLMStatus) => void;
  setLoading: (loading: boolean) => void;
  checkLLMHealth: () => Promise<void>;
  loadDatabaseStats: (repository?: RepositoryInfo | null) => Promise<void>;
}

type SystemStore = SystemState & SystemActions;

export const useSystemStore = create<SystemStore>()((set, get) => ({
  // Initial state
  dbStats: null,
  llmStatus: { status: 'checking', details: 'Checking...' },
  loading: true,

  // Actions
  setDbStats: (stats) => set({ dbStats: stats }),
  setLlmStatus: (status) => set({ llmStatus: status }),
  setLoading: (loading) => set({ loading }),

  checkLLMHealth: async () => {
    try {
      const response = await fetch('/api/llm/health');
      if (response.ok) {
        const health = await response.json();
        set({ llmStatus: health });
      } else {
        set({ llmStatus: { status: 'unhealthy', details: 'API unavailable' } });
      }
    } catch (error) {
      set({ llmStatus: { status: 'unhealthy', details: 'Connection failed' } });
    }
  },

  loadDatabaseStats: async (repository?: RepositoryInfo | null) => {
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
        set({ dbStats: stats.databases });
      } else {
        console.error('Failed to load database stats:', response.statusText);
      }
    } catch (error) {
      console.error('Failed to load database stats:', error);
    }
  },
}));