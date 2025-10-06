import { NextResponse } from 'next/server';
import { getKuzuDBClient } from '../../../lib/databases/kuzudb';

export async function GET() {
  try {
    const kuzuDB = getKuzuDBClient();
    
    // Initialize connection
    await kuzuDB.connect();
    
    // Try to get stats
    const stats = await kuzuDB.getStats();
    
    return NextResponse.json({
      status: 'success',
      connected: kuzuDB.isConnected(),
      stats,
      message: 'KuzuDB WASM test successful'
    });
  } catch (error: any) {
    console.error('KuzuDB test error:', error);
    return NextResponse.json({
      status: 'error',
      error: error.message,
      stack: error.stack
    }, { status: 500 });
  }
}