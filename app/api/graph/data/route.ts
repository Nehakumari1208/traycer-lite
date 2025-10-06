import { NextRequest, NextResponse } from 'next/server';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';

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

export async function GET(request: NextRequest) {
  try {
    const kuzuClient = getKuzuDBClient();
    await kuzuClient.connect();

    // Get all nodes and edges from the graph database
    const nodes = await kuzuClient.getAllNodes();
    const edges = await kuzuClient.getAllEdges();

    return NextResponse.json({
      success: true,
      nodes: nodes.map(node => ({
        id: node.id,
        label: node.name,
        type: node.type,
        filePath: node.filePath,
        metadata: node.metadata
      })),
      edges: edges.map(edge => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
        type: edge.type,
        strength: edge.strength,
        metadata: edge.metadata
      }))
    });
  } catch (error) {
    console.error('❌ Failed to get graph data:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get graph data',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const repository = body.repository as RepositoryInfo | undefined;

    const kuzuClient = getKuzuDBClient();
    await kuzuClient.connect();

    // Get all nodes and edges from the graph database
    const nodes = await kuzuClient.getAllNodes();
    const edges = await kuzuClient.getAllEdges();

    const repoInfo = repository ? `${repository.name} (${repository.type})` : 'current project';
    console.log(`📊 Graph data for ${repoInfo}: ${nodes.length} nodes, ${edges.length} edges`);

    return NextResponse.json({
      success: true,
      repository: repository,
      nodes: nodes.map(node => ({
        id: node.id,
        label: node.name,
        type: node.type,
        filePath: node.filePath,
        metadata: node.metadata
      })),
      edges: edges.map(edge => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
        type: edge.type,
        strength: edge.strength,
        metadata: edge.metadata
      }))
    });
  } catch (error) {
    console.error('❌ Failed to get graph data:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get graph data',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}