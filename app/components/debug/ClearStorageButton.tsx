'use client';

import { useRepositoryStore } from '../../stores/repositoryStore';

export default function ClearStorageButton() {
  const clearStorage = () => {
    // Clear localStorage
    localStorage.removeItem('traycer-repository-store');
    
    // Clear Zustand store
    const store = useRepositoryStore.getState();
    store.clearHistory();
    
    // Force page reload to ensure clean state
    window.location.reload();
  };

  return (
    <button
      onClick={clearStorage}
      className="px-3 py-1 text-xs bg-red-100 text-red-600 rounded hover:bg-red-200 transition-colors"
      title="Clear corrupted repository data"
    >
      🗑️ Clear Storage
    </button>
  );
}