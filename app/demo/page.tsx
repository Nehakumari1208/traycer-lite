'use client';

import { useState, useEffect } from 'react';
import DependencyGraph from '../components/graph/DependencyGraph';
import { useCurrentRepository } from '../stores/repositoryStore';

// Sample data to demonstrate the graph visualization
const sampleNodes = [
  { id: 'app/page.tsx', label: 'page.tsx', type: 'file' as const },
  { id: 'components/dashboard', label: 'ProjectOverview', type: 'file' as const },
  { id: 'lib/ai/llmClient', label: 'llmClient.ts', type: 'file' as const },
  { id: 'lib/databases/lancedb', label: 'lancedb.ts', type: 'file' as const },
  { id: 'lib/databases/kuzudb', label: 'kuzudb.ts', type: 'file' as const },
  { id: 'lib/ai/ragSystem', label: 'ragSystem.ts', type: 'file' as const },
  
  // Functions
  { id: 'func:getLLMClient', label: 'getLLMClient', type: 'function' as const },
  { id: 'func:getLanceDBClient', label: 'getLanceDBClient', type: 'function' as const },
  { id: 'func:getKuzuDBClient', label: 'getKuzuDBClient', type: 'function' as const },
  { id: 'func:getRAGSystem', label: 'getRAGSystem', type: 'function' as const },
  
  // Classes
  { id: 'class:LocalLLMClient', label: 'LocalLLMClient', type: 'class' as const },
  { id: 'class:LanceDBClient', label: 'LanceDBClient', type: 'class' as const },
  { id: 'class:KuzuDBClient', label: 'KuzuDBClient', type: 'class' as const },
  { id: 'class:RAGSystem', label: 'RAGSystem', type: 'class' as const }
];

const sampleEdges = [
  // File imports
  { id: 'e1', source: 'app/page.tsx', target: 'components/dashboard', type: 'imports' as const },
  { id: 'e2', source: 'components/dashboard', target: 'lib/ai/llmClient', type: 'imports' as const },
  { id: 'e3', source: 'lib/ai/ragSystem', target: 'lib/ai/llmClient', type: 'imports' as const },
  { id: 'e4', source: 'lib/ai/ragSystem', target: 'lib/databases/lancedb', type: 'imports' as const },
  { id: 'e5', source: 'lib/ai/ragSystem', target: 'lib/databases/kuzudb', type: 'imports' as const },
  
  // Function relationships
  { id: 'e6', source: 'lib/ai/llmClient', target: 'func:getLLMClient', type: 'exports' as const },
  { id: 'e7', source: 'lib/databases/lancedb', target: 'func:getLanceDBClient', type: 'exports' as const },
  { id: 'e8', source: 'lib/databases/kuzudb', target: 'func:getKuzuDBClient', type: 'exports' as const },
  { id: 'e9', source: 'lib/ai/ragSystem', target: 'func:getRAGSystem', type: 'exports' as const },
  
  // Class instantiation
  { id: 'e10', source: 'func:getLLMClient', target: 'class:LocalLLMClient', type: 'uses' as const },
  { id: 'e11', source: 'func:getLanceDBClient', target: 'class:LanceDBClient', type: 'uses' as const },
  { id: 'e12', source: 'func:getKuzuDBClient', target: 'class:KuzuDBClient', type: 'uses' as const },
  { id: 'e13', source: 'func:getRAGSystem', target: 'class:RAGSystem', type: 'uses' as const },
  
  // RAG system dependencies
  { id: 'e14', source: 'class:RAGSystem', target: 'class:LocalLLMClient', type: 'calls' as const },
  { id: 'e15', source: 'class:RAGSystem', target: 'class:LanceDBClient', type: 'calls' as const },
  { id: 'e16', source: 'class:RAGSystem', target: 'class:KuzuDBClient', type: 'calls' as const }
];

export default function DemoPage() {
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [selectedEdge, setSelectedEdge] = useState<any>(null);
  const [nodes, setNodes] = useState<any[]>([]);
  const [edges, setEdges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const currentRepository = useCurrentRepository();

  // Fetch real graph data from the API
  useEffect(() => {
    const fetchGraphData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        let response;
        
        if (currentRepository) {
          // Use POST with repository data
          response = await fetch('/api/graph/data', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ repository: currentRepository }),
          });
        } else {
          // Use GET for default data
          response = await fetch('/api/graph/data');
        }
        
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setNodes(data.nodes);
            setEdges(data.edges);
            console.log(`📊 Loaded graph data: ${data.nodes.length} nodes, ${data.edges.length} edges`);
          } else {
            // Fallback to sample data if no real data
            setNodes(sampleNodes);
            setEdges(sampleEdges);
            setError('No graph data available - showing sample data');
          }
        } else {
          // Fallback to sample data on error
          setNodes(sampleNodes);
          setEdges(sampleEdges);
          setError('Failed to load graph data - showing sample data');
        }
      } catch (err) {
        console.error('Failed to fetch graph data:', err);
        // Fallback to sample data
        setNodes(sampleNodes);
        setEdges(sampleEdges);
        setError('Failed to load graph data - showing sample data');
      } finally {
        setLoading(false);
      }
    };

    fetchGraphData();
  }, [currentRepository]);

  const handleNodeClick = (node: any) => {
    setSelectedNode(node);
    setSelectedEdge(null);
    console.log('Node clicked:', node);
  };

  const handleEdgeClick = (edge: any) => {
    setSelectedEdge(edge);
    setSelectedNode(null);
    console.log('Edge clicked:', edge);
  };

  const handleImpactAnalysis = (nodeId: string) => {
    console.log('Running impact analysis for node:', nodeId);
    // Navigate to impact analysis page with pre-filled node ID
    const params = new URLSearchParams({
      nodeId: nodeId,
      type: 'impact'
    });
    window.open(`/impact?${params.toString()}`, '_blank');
  };

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-600 mb-2">
            🎯 Traycer AI Lite - Demo
          </h1>
          <p className="text-gray-400">
            Interactive dependency graph visualization with Cytoscape.js
          </p>
        </div>

        {/* Graph Container */}
        <div className="mb-8">
          {loading ? (
            <div className="flex items-center justify-center h-96 bg-gray-900 border border-gray-800 rounded-lg shadow-xl">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500 mx-auto mb-4"></div>
                <p className="text-gray-400">Loading graph data...</p>
                {currentRepository && (
                  <p className="text-sm text-gray-500 mt-2">
                    Repository: {currentRepository.name}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 p-3 bg-orange-900/20 border border-orange-700/50 rounded-lg text-orange-400">
                  ⚠️ {error}
                </div>
              )}
              <DependencyGraph
                nodes={nodes}
                edges={edges}
                onNodeClick={handleNodeClick}
                onEdgeClick={handleEdgeClick}
                onImpactAnalysis={handleImpactAnalysis}
                height="700px"
              />
            </>
          )}
        </div>

        {/* Info Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Selected Item Info */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-100">🔍 Selection Details</h3>
            
            {selectedNode && (
              <div className="space-y-3">
                <h4 className="font-medium text-red-400">Selected Node</h4>
                <div className="bg-gray-800 border border-red-700/50 p-3 rounded">
                  <div className="text-gray-300"><strong className="text-red-400">Label:</strong> {selectedNode.label}</div>
                  <div className="text-gray-300"><strong className="text-red-400">Type:</strong> <span className="capitalize">{selectedNode.type}</span></div>
                  <div className="text-gray-300"><strong className="text-red-400">ID:</strong> <code className="text-sm text-gray-400">{selectedNode.id}</code></div>
                </div>
              </div>
            )}
            
            {selectedEdge && (
              <div className="space-y-3">
                <h4 className="font-medium text-emerald-400">Selected Edge</h4>
                <div className="bg-gray-800 border border-emerald-700/50 p-3 rounded">
                  <div className="text-gray-300"><strong className="text-emerald-400">Type:</strong> <span className="capitalize">{selectedEdge.type}</span></div>
                  <div className="text-gray-300"><strong className="text-emerald-400">From:</strong> <code className="text-sm text-gray-400">{selectedEdge.source}</code></div>
                  <div className="text-gray-300"><strong className="text-emerald-400">To:</strong> <code className="text-sm text-gray-400">{selectedEdge.target}</code></div>
                </div>
              </div>
            )}
            
            {!selectedNode && !selectedEdge && (
              <div className="text-gray-500 text-center py-8">
                Click on a node or edge to see details
              </div>
            )}
          </div>

          {/* Graph Statistics */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-100">📊 Graph Statistics</h3>
            
            <div className="space-y-4">
              <div className="flex justify-between text-gray-300">
                <span>Total Nodes:</span>
                <span className="font-medium text-red-400">{nodes.length}</span>
              </div>
              <div className="flex justify-between text-gray-300">
                <span>Total Edges:</span>
                <span className="font-medium text-red-400">{edges.length}</span>
              </div>
              
              <hr className="my-3 border-gray-700" />
              
              <div className="space-y-2">
                <h4 className="font-medium text-gray-200">Node Types:</h4>
                {['file', 'function', 'class', 'variable'].map(type => {
                  const count = nodes.filter(node => node.type === type).length;
                  return (
                    <div key={type} className="flex justify-between text-sm text-gray-400">
                      <span className="capitalize">{type}s:</span>
                      <span className="text-red-400">{count}</span>
                    </div>
                  );
                })}
              </div>
              
              <hr className="my-3" />
              
              <div className="space-y-2">
                <h4 className="font-medium">Edge Types:</h4>
                {['imports', 'exports', 'calls', 'uses'].map(type => {
                  const count = sampleEdges.filter(edge => edge.type === type).length;
                  return (
                    <div key={type} className="flex justify-between text-sm">
                      <span className="capitalize">{type}:</span>
                      <span>{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-800 mb-3">
            🎮 How to Use
          </h3>
          <ul className="text-blue-700 space-y-2">
            <li>• <strong>Click</strong> on nodes or edges to see their details</li>
            <li>• <strong>Drag</strong> to pan around the graph</li>
            <li>• <strong>Scroll</strong> to zoom in and out</li>
            <li>• Use the <strong>toolbar buttons</strong> to fit, center, or reset the view</li>
            <li>• Different <strong>shapes and colors</strong> represent different node types</li>
            <li>• Different <strong>line styles</strong> represent different relationship types</li>
          </ul>
        </div>

        {/* Back to Home */}
        <div className="mt-8 text-center">
          <a
            href="/"
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            ← Back to Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}