'use client';

import React, { useState } from 'react';
import { Search, Target, GitBranch, Clock, AlertTriangle, CheckCircle, ArrowRight, FileText, Code, Database } from 'lucide-react';

interface ImpactNode {
  id: string;
  type: string;
  name: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
  metadata?: any;
}

interface ImpactEdge {
  id: string;
  from: string;
  to: string;
  type: string;
  strength: number;
  metadata?: any;
}

interface ImpactResult {
  nodes: ImpactNode[];
  edges: ImpactEdge[];
  paths?: ImpactNode[][];
  metadata: {
    queryTime: number;
    resultCount: number;
  };
}

interface ImpactAnalysisResponse {
  success: boolean;
  type: string;
  nodeId: string;
  targetId?: string;
  maxDepth: number;
  result: ImpactResult;
  metadata: {
    analysisTime: number;
    timestamp: string;
    totalNodes: number;
    totalEdges: number;
    paths?: number;
  };
}

interface ImpactAnalysisProps {
  initialNodeId?: string;
  initialAnalysisType?: string;
}

const ImpactAnalysis: React.FC<ImpactAnalysisProps> = ({ 
  initialNodeId = '', 
  initialAnalysisType = 'impact' 
}) => {
  const [nodeId, setNodeId] = useState(initialNodeId);
  const [targetId, setTargetId] = useState('');
  const [analysisType, setAnalysisType] = useState<'impact' | 'dependencies' | 'shortest-path'>(
    initialAnalysisType as 'impact' | 'dependencies' | 'shortest-path' || 'impact'
  );
  const [maxDepth, setMaxDepth] = useState(3);
  const [result, setResult] = useState<ImpactAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update form when initial values change
  React.useEffect(() => {
    if (initialNodeId && initialNodeId !== nodeId) {
      setNodeId(initialNodeId);
    }
    if (initialAnalysisType && initialAnalysisType !== analysisType) {
      setAnalysisType(initialAnalysisType as 'impact' | 'dependencies' | 'shortest-path');
    }
  }, [initialNodeId, initialAnalysisType]);

  const runAnalysis = async () => {
    if (!nodeId.trim()) {
      setError('Please enter a node ID');
      return;
    }

    if (analysisType === 'shortest-path' && !targetId.trim()) {
      setError('Please enter a target node ID for path analysis');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze/impact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nodeId: nodeId.trim(),
          targetId: targetId.trim() || undefined,
          type: analysisType,
          maxDepth
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Analysis failed');
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'file': return <FileText className="w-4 h-4" />;
      case 'function': return <Code className="w-4 h-4" />;
      case 'class': return <Database className="w-4 h-4" />;
      default: return <Target className="w-4 h-4" />;
    }
  };

  const getNodeColor = (type: string) => {
    switch (type) {
      case 'file': return 'bg-blue-900/20 text-blue-400 border-blue-700/50';
      case 'function': return 'bg-emerald-900/20 text-emerald-400 border-emerald-700/50';
      case 'class': return 'bg-purple-900/20 text-purple-400 border-purple-700/50';
      default: return 'bg-gray-800 text-gray-400 border-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gray-900 rounded-lg border border-gray-800 shadow-xl p-6">
        <div className="flex items-center space-x-3 mb-4">
          <GitBranch className="w-6 h-6 text-red-500" />
          <h2 className="text-xl font-semibold text-gray-100">Impact Analysis</h2>
        </div>
        <p className="text-gray-400 mb-4">
          Analyze dependencies and impact relationships between code components. 
          Find what depends on a component, what it depends on, or the shortest path between components.
        </p>

        {/* Input Form */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Node ID
            </label>
            <input
              type="text"
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              placeholder="e.g., app/page.tsx or file.ts:functionName"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Analysis Type
            </label>
            <select
              value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value as any)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
            >
              <option value="impact">Impact Analysis</option>
              <option value="dependencies">Dependencies</option>
              <option value="shortest-path">Shortest Path</option>
            </select>
          </div>

          {analysisType === 'shortest-path' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Target Node ID
              </label>
              <input
                type="text"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="Target node for path analysis"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Max Depth
            </label>
            <input
              type="number"
              value={maxDepth}
              onChange={(e) => setMaxDepth(parseInt(e.target.value) || 3)}
              min="1"
              max="10"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
          </div>
        </div>

        <div className="mt-4">
          <button
            onClick={runAnalysis}
            disabled={loading}
            className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-md hover:from-red-700 hover:to-red-800 disabled:opacity-50 transition-all duration-200"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Run Analysis</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-900/20 border border-red-700/50 rounded-md flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="text-red-400">{error}</span>
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-gray-900 rounded-lg border border-gray-800 shadow-xl p-6">
            <div className="flex items-center space-x-2 mb-4">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-medium text-gray-100">Analysis Results</h3>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-blue-900/20 border border-blue-700/50 rounded-md">
                <div className="text-2xl font-bold text-blue-400">{result.metadata.totalNodes}</div>
                <div className="text-sm text-blue-300">Nodes</div>
              </div>
              <div className="text-center p-3 bg-emerald-900/20 border border-emerald-700/50 rounded-md">
                <div className="text-2xl font-bold text-emerald-400">{result.metadata.totalEdges}</div>
                <div className="text-sm text-emerald-300">Edges</div>
              </div>
              <div className="text-center p-3 bg-purple-900/20 border border-purple-700/50 rounded-md">
                <div className="text-2xl font-bold text-purple-400">{result.metadata.analysisTime}ms</div>
                <div className="text-sm text-purple-300">Query Time</div>
              </div>
              {result.metadata.paths !== undefined && (
                <div className="text-center p-3 bg-orange-900/20 border border-orange-700/50 rounded-md">
                  <div className="text-2xl font-bold text-orange-400">{result.metadata.paths}</div>
                  <div className="text-sm text-orange-300">Paths</div>
                </div>
              )}
            </div>
          </div>

          {/* Nodes List */}
          {result.result.nodes && result.result.nodes.length > 0 && (
            <div className="bg-gray-900 rounded-lg border border-gray-800 shadow-xl p-6">
              <h3 className="text-lg font-medium text-gray-100 mb-4">
                {result.type === 'impact' ? 'Impacted Components' : 
                 result.type === 'dependencies' ? 'Dependencies' : 'Path Components'}
              </h3>
              
              <div className="space-y-3">
                {result.result.nodes.map((node, index) => (
                  <div
                    key={node.id}
                    className={`flex items-center space-x-3 p-3 rounded-md border ${getNodeColor(node.type)}`}
                  >
                    {getNodeIcon(node.type)}
                    <div className="flex-1">
                      <div className="font-medium">{node.name}</div>
                      <div className="text-sm opacity-75">{node.filePath}</div>
                      {node.startLine && (
                        <div className="text-xs opacity-60">Lines {node.startLine}-{node.endLine}</div>
                      )}
                    </div>
                    <div className="text-xs font-medium px-2 py-1 bg-gray-800 bg-opacity-50 rounded">
                      {node.type}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paths (for shortest-path analysis) */}
          {result.result.paths && result.result.paths.length > 0 && (
            <div className="bg-gray-900 rounded-lg border border-gray-800 shadow-xl p-6">
              <h3 className="text-lg font-medium text-gray-100 mb-4">Dependency Paths</h3>
              
              <div className="space-y-4">
                {result.result.paths.map((path, pathIndex) => (
                  <div key={pathIndex} className="p-4 bg-gray-800 rounded-md border border-gray-700">
                    <div className="text-sm font-medium text-gray-400 mb-2">Path {pathIndex + 1}</div>
                    <div className="flex items-center space-x-2 overflow-x-auto">
                      {path.map((node, nodeIndex) => (
                        <React.Fragment key={node.id}>
                          <div className={`flex items-center space-x-2 px-3 py-2 rounded border ${getNodeColor(node.type)} whitespace-nowrap`}>
                            {getNodeIcon(node.type)}
                            <div>
                              <div className="font-medium text-sm">{node.name}</div>
                              <div className="text-xs opacity-75">{node.filePath}</div>
                            </div>
                          </div>
                          {nodeIndex < path.length - 1 && (
                            <ArrowRight className="w-4 h-4 text-red-400 flex-shrink-0" />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty Results */}
          {result.result.nodes.length === 0 && (
            <div className="bg-gray-900 rounded-lg border border-gray-800 shadow-xl p-6 text-center">
              <Target className="w-12 h-12 text-gray-500 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-gray-100 mb-2">No Results Found</h3>
              <p className="text-gray-400">
                No {result.type === 'impact' ? 'impacted components' : 'dependencies'} found for the specified node.
                Try checking the node ID or increasing the max depth.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ImpactAnalysis;