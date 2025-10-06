// Central store exports and utilities
export { useSystemStore } from './systemStore';
export { useProjectStore } from './projectStore';

// Utility function to refresh all stores
export const refreshAllStores = async () => {
  const { useSystemStore } = await import('./systemStore');
  const { useProjectStore } = await import('./projectStore');
  const { useRepositoryStore } = await import('./repositoryStore');
  
  const systemStore = useSystemStore.getState();
  const projectStore = useProjectStore.getState();
  const repositoryStore = useRepositoryStore.getState();
  
  // Get the current repository to use for refreshing stats
  const currentRepository = repositoryStore.currentRepository;
  
  console.log('🔄 Refreshing all stores with repository:', currentRepository?.name || 'current project');

  await Promise.all([
    systemStore.loadDatabaseStats(currentRepository),
    systemStore.checkLLMHealth(),
    projectStore.loadProjectStats(currentRepository),
  ]);
};