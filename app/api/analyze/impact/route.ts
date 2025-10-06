import { NextResponse } from 'next/server';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nodeId, maxDepth = 3, type = 'impact' } = body;

    if (!nodeId) {
      return NextResponse.json(
        { error: 'nodeId is required' },
        { status: 400 }
      );
    }

    const kuzuClient = getKuzuDBClient();
    
    // Ensure database is connected
    if (!kuzuClient.isConnected()) {
      await kuzuClient.connect();
    }

    let result;
    const startTime = Date.now();

    switch (type) {
      case 'impact':
        // Find what would be affected by changes to this node
        result = await kuzuClient.impactAnalysis(nodeId, maxDepth);
        break;
      
      case 'dependencies':
        // Find what this node depends on
        result = await kuzuClient.findDependencies(nodeId, maxDepth);
        break;
      
      case 'shortest-path':
        const { targetId } = body;
        if (!targetId) {
          return NextResponse.json(
            { error: 'targetId is required for shortest-path analysis' },
            { status: 400 }
          );
        }
        result = await kuzuClient.findShortestPath(nodeId, targetId);
        break;
      
      default:
        return NextResponse.json(
          { error: 'Invalid analysis type. Use: impact, dependencies, or shortest-path' },
          { status: 400 }
        );
    }

    const analysisTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      type,
      nodeId,
      targetId: body.targetId,
      maxDepth,
      result,
      metadata: {
        analysisTime,
        timestamp: new Date().toISOString(),
        totalNodes: result.nodes?.length || 0,
        totalEdges: result.edges?.length || 0,
        paths: result.paths?.length || 0
      }
    });

  } catch (error) {
    console.error('❌ Impact analysis failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Impact analysis failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const nodeId = searchParams.get('nodeId');
    const maxDepth = parseInt(searchParams.get('maxDepth') || '3');
    const type = searchParams.get('type') || 'impact';

    if (!nodeId) {
      return NextResponse.json(
        { error: 'nodeId parameter is required' },
        { status: 400 }
      );
    }

    // Use the same logic as POST but with query params
    const kuzuClient = getKuzuDBClient();
    
    if (!kuzuClient.isConnected()) {
      await kuzuClient.connect();
    }

    let result;
    const startTime = Date.now();

    switch (type) {
      case 'impact':
        result = await kuzuClient.impactAnalysis(nodeId, maxDepth);
        break;
      case 'dependencies':
        result = await kuzuClient.findDependencies(nodeId, maxDepth);
        break;
      default:
        return NextResponse.json(
          { error: 'Invalid analysis type for GET. Use: impact or dependencies' },
          { status: 400 }
        );
    }

    const analysisTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      type,
      nodeId,
      maxDepth,
      result,
      metadata: {
        analysisTime,
        timestamp: new Date().toISOString(),
        totalNodes: result.nodes?.length || 0,
        totalEdges: result.edges?.length || 0
      }
    });

  } catch (error) {
    console.error('❌ Impact analysis failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Impact analysis failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}