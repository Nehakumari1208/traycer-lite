'use client';

import { useEffect, useRef, useState } from 'react';
import type cytoscape from 'cytoscape';

interface GraphNode {
  id: string;
  label: string;
  type: 'file' | 'function' | 'class' | 'variable';
  metadata?: Record<string, any>;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'imports' | 'calls' | 'extends' | 'uses';
  strength?: number;
}

interface DependencyGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  onNodeClick?: (node: GraphNode) => void;
  onEdgeClick?: (edge: GraphEdge) => void;
  onImpactAnalysis?: (nodeId: string) => void;
  height?: string;
}

export default function DependencyGraph({ 
  nodes, 
  edges, 
  onNodeClick, 
  onEdgeClick,
  onImpactAnalysis,
  height = '600px' 
}: DependencyGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    show: boolean;
    x: number;
    y: number;
    nodeId: string;
    nodeName: string;
  } | null>(null);

  // Handle component mounting
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    // Only run on client side after mounting
    if (!mounted || typeof window === 'undefined') return;

    let timeoutId: NodeJS.Timeout;
    let isCancelled = false;

    // Cleanup any existing cytoscape instance
    if (cyRef.current) {
      try {
        cyRef.current.destroy();
        cyRef.current = null;
      } catch (error) {
        console.warn('Error cleaning up previous cytoscape instance:', error);
      }
    }

    setLoading(true);
    setError(null);

    // Initialize cytoscape with dynamic import and delay
    const initCytoscape = async () => {
      try {
        // Wait for container to be ready
        if (!containerRef.current) {
          throw new Error('Container not available');
        }

        // Dynamic import to ensure client-side loading
        const cytoscapeModule = await import('cytoscape');
        const cytoscape = cytoscapeModule.default;

        if (isCancelled) return;

        // Create cytoscape instance
        const cy = cytoscape({
          container: containerRef.current,
          
          elements: [
            // Nodes
            ...nodes.map(node => ({
              data: {
                id: node.id,
                label: node.label,
                type: node.type,
                ...node.metadata
              }
            })),
            // Edges
            ...edges.map(edge => ({
              data: {
                id: edge.id,
                source: edge.source,
                target: edge.target,
                type: edge.type,
                strength: edge.strength || 1
              }
            }))
          ],

      style: [
        // Node styles
        {
          selector: 'node',
          style: {
            'background-color': '#666',
            'label': 'data(label)',
            'color': '#fff',
            'text-outline-width': 2,
            'text-outline-color': '#333',
            'font-size': 12,
            'text-valign': 'center',
            'text-halign': 'center',
            'width': 40,
            'height': 40
          }
        },
        
        // Node type specific styles
        {
          selector: 'node[type="file"]',
          style: {
            'background-color': '#dc2626', // red
            'shape': 'round-rectangle'
          }
        },
        {
          selector: 'node[type="function"]',
          style: {
            'background-color': '#10b981', // green
            'shape': 'ellipse'
          }
        },
        {
          selector: 'node[type="class"]',
          style: {
            'background-color': '#8b5cf6', // purple
            'shape': 'round-rectangle'
          }
        },
        {
          selector: 'node[type="variable"]',
          style: {
            'background-color': '#f59e0b', // amber
            'shape': 'triangle'
          }
        },

        // Edge styles
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#ccc',
            'target-arrow-color': '#ccc',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier'
          }
        },
        
        // Edge type specific styles
        {
          selector: 'edge[type="imports"]',
          style: {
            'line-color': '#3b82f6',
            'target-arrow-color': '#3b82f6',
            'line-style': 'solid'
          }
        },
        {
          selector: 'edge[type="calls"]',
          style: {
            'line-color': '#10b981',
            'target-arrow-color': '#10b981',
            'line-style': 'dashed'
          }
        },
        {
          selector: 'edge[type="extends"]',
          style: {
            'line-color': '#8b5cf6',
            'target-arrow-color': '#8b5cf6',
            'line-style': 'dotted'
          }
        },

        // Hover and selection styles
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#ff0000'
          }
        },
        {
          selector: 'node:hover',
          style: {
            'border-width': 2,
            'border-color': '#000'
          }
        }
      ],

      layout: {
        name: 'cose',
        idealEdgeLength: 100,
        nodeOverlap: 20,
        refresh: 20,
        fit: true,
        padding: 30,
        randomize: false,
        componentSpacing: 100,
        nodeRepulsion: 400000,
        edgeElasticity: 100,
        nestingFactor: 5,
        gravity: 80,
        numIter: 1000,
        initialTemp: 200,
        coolingFactor: 0.95,
        minTemp: 1.0
      }
    });

    // Event handlers
    cy.on('tap', 'node', (event) => {
      const node = event.target;
      const nodeData = node.data();
      
      const graphNode: GraphNode = {
        id: nodeData.id,
        label: nodeData.label,
        type: nodeData.type,
        metadata: nodeData
      };
      
      setSelectedNode(graphNode);
      setContextMenu(null); // Hide context menu on regular click
      onNodeClick?.(graphNode);
    });

    // Right-click context menu for nodes
    cy.on('cxttap', 'node', (event) => {
      event.preventDefault();
      const node = event.target;
      const nodeData = node.data();
      const renderedPosition = event.renderedPosition;
      
      setContextMenu({
        show: true,
        x: renderedPosition.x,
        y: renderedPosition.y,
        nodeId: nodeData.id,
        nodeName: nodeData.label
      });
    });

    cy.on('tap', 'edge', (event) => {
      const edge = event.target;
      const edgeData = edge.data();
      
      const graphEdge: GraphEdge = {
        id: edgeData.id,
        source: edgeData.source,
        target: edgeData.target,
        type: edgeData.type,
        strength: edgeData.strength
      };
      
      setContextMenu(null); // Hide context menu on edge click
      onEdgeClick?.(graphEdge);
    });

    // Hide context menu on canvas click
    cy.on('tap', (event) => {
      if (event.target === cy) {
        setContextMenu(null);
      }
    });

        if (isCancelled) return;

        // Store reference
        cyRef.current = cy;
        setLoading(false);

      } catch (error) {
        if (!isCancelled) {
          console.error('Error creating cytoscape instance:', error);
          setError(error instanceof Error ? error.message : 'Failed to initialize graph');
          setLoading(false);
        }
      }
    };

    // Add delay to ensure DOM is ready
    timeoutId = setTimeout(() => {
      initCytoscape();
    }, 200);

    // Cleanup function
    return () => {
      isCancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (cyRef.current) {
        try {
          cyRef.current.destroy();
          cyRef.current = null;
        } catch (error) {
          console.warn('Error destroying cytoscape instance:', error);
        }
      }
    };
  }, [mounted, nodes, edges, onNodeClick, onEdgeClick]);

  const fitGraph = () => {
    if (cyRef.current) {
      cyRef.current.fit();
    }
  };

  const centerGraph = () => {
    if (cyRef.current) {
      cyRef.current.center();
    }
  };

  const resetZoom = () => {
    if (cyRef.current) {
      cyRef.current.zoom(1);
      cyRef.current.center();
    }
  };

  // Don't render anything until mounted (prevents SSR issues)
  if (!mounted) {
    return (
      <div className="relative bg-gray-900 border border-gray-800 rounded-lg shadow-xl" style={{ height, width: '100%' }}>
        <div className="absolute inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-2"></div>
            <div className="text-sm text-gray-400">Initializing...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-gray-900 border border-gray-800 rounded-lg shadow-xl">
      {/* Controls */}
      <div className="absolute top-4 right-4 z-10 flex space-x-2">
        <button
          onClick={fitGraph}
          className="px-3 py-1 bg-gray-800 border border-gray-700 text-gray-300 rounded text-sm hover:bg-gray-700 transition-all duration-200"
          title="Fit to view"
        >
          📏
        </button>
        <button
          onClick={centerGraph}
          className="px-3 py-1 bg-gray-800 border border-gray-700 text-gray-300 rounded text-sm hover:bg-gray-700 transition-all duration-200"
          title="Center graph"
        >
          🎯
        </button>
        <button
          onClick={resetZoom}
          className="px-3 py-1 bg-gray-800 border border-gray-700 text-gray-300 rounded text-sm hover:bg-gray-700 transition-all duration-200"
          title="Reset zoom"
        >
          🔍
        </button>
      </div>

      {/* Legend */}
      <div className="absolute top-4 left-4 z-10 bg-gray-800 border border-gray-700 rounded p-3 text-xs">
        <div className="font-semibold mb-2 text-gray-200">Legend</div>
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded bg-red-500"></div>
            <span className="text-gray-300">Files</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span className="text-gray-300">Functions</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded bg-purple-500"></div>
            <span className="text-gray-300">Classes</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-amber-500" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}></div>
            <span className="text-gray-300">Variables</span>
          </div>
        </div>
      </div>

      {/* Graph container */}
      <div 
        ref={containerRef} 
        style={{ height, width: '100%', backgroundColor: '#1a1a1a' }}
        className="rounded-lg"
      />

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-2"></div>
            <div className="text-sm text-gray-400">Loading graph...</div>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex items-center justify-center rounded-lg">
          <div className="text-center p-6">
            <div className="text-red-500 text-4xl mb-4">⚠️</div>
            <div className="text-lg font-semibold text-red-400 mb-2">Graph Loading Error</div>
            <div className="text-sm text-gray-400 mb-4">{error}</div>
            <button 
              onClick={() => {
                setError(null);
                setLoading(true);
                // Trigger re-render
                window.location.reload();
              }}
              className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded hover:from-red-700 hover:to-red-800 transition-all duration-200"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Selected node info */}
      {selectedNode && (
        <div className="absolute bottom-4 left-4 z-10 bg-gray-800 border border-gray-700 rounded p-3 max-w-xs">
          <div className="font-semibold mb-1 text-gray-200">{selectedNode.label}</div>
          <div className="text-sm text-gray-400 mb-2 capitalize">{selectedNode.type}</div>
          {selectedNode.metadata && Object.keys(selectedNode.metadata).length > 0 && (
            <div className="text-xs text-gray-500">
              <div>ID: {selectedNode.id}</div>
              {selectedNode.metadata.filePath && (
                <div>Path: {selectedNode.metadata.filePath}</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Context Menu */}
      {contextMenu?.show && (
        <div 
          className="absolute z-20 bg-gray-800 border border-gray-700 rounded shadow-lg py-1 min-w-48"
          style={{ 
            left: contextMenu.x, 
            top: contextMenu.y,
            transform: 'translate(-50%, -100%)'
          }}
        >
          <div className="px-3 py-2 border-b border-gray-700 text-sm font-medium text-gray-300">
            {contextMenu.nodeName}
          </div>
          <button
            onClick={() => {
              if (onImpactAnalysis) {
                onImpactAnalysis(contextMenu.nodeId);
              }
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:bg-red-900/20 hover:text-red-400 flex items-center space-x-2 transition-all duration-200"
          >
            <span>🔍</span>
            <span>Run Impact Analysis</span>
          </button>
          <button
            onClick={() => {
              // Copy node ID to clipboard
              navigator.clipboard.writeText(contextMenu.nodeId);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-2 text-sm text-gray-300 hover:bg-gray-700 flex items-center space-x-2 transition-all duration-200"
          >
            <span>📋</span>
            <span>Copy Node ID</span>
          </button>
          <button
            onClick={() => setContextMenu(null)}
            className="w-full text-left px-3 py-2 text-sm text-gray-500 hover:bg-gray-700 border-t border-gray-700 transition-all duration-200"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="absolute bottom-4 right-4 z-10 bg-gray-800 border border-gray-700 rounded p-2 text-xs text-gray-400">
        {nodes.length} nodes, {edges.length} edges
      </div>
    </div>
  );
}