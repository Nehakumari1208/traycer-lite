import { NextResponse } from 'next/server';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';

export async function GET(request: Request) {
  try {
    const kuzuClient = getKuzuDBClient();
    
    if (!kuzuClient.isConnected()) {
      await kuzuClient.connect();
    }

    // Get all nodes and edges for debugging
    const [nodes, edges, stats] = await Promise.all([
      kuzuClient.getAllNodes(),
      kuzuClient.getAllEdges(), 
      kuzuClient.getStats()
    ]);

    return NextResponse.json({
      success: true,
      stats,
      sampleNodes: nodes.slice(0, 20), // First 20 nodes for preview
      totalNodes: nodes.length,
      sampleEdges: edges.slice(0, 10), // First 10 edges for preview
      totalEdges: edges.length,
      nodeTypes: [...new Set(nodes.map(n => n.type))],
      nodeIds: nodes.slice(0, 50).map(n => ({ id: n.id, name: n.name, type: n.type }))
    });

  } catch (error) {
    console.error('❌ Debug nodes failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve debug information',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}