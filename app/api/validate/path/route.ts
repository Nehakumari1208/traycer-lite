import { NextResponse } from 'next/server';
import { validateLocalPath } from '../../../lib/validation/pathValidator';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { path } = body;
    
    if (!path) {
      return NextResponse.json(
        { isValid: false, error: 'Path is required' },
        { status: 400 }
      );
    }
    
    const validation = await validateLocalPath(path);
    
    return NextResponse.json(validation);
    
  } catch (error) {
    console.error('Path validation error:', error);
    return NextResponse.json(
      { 
        isValid: false, 
        error: 'Failed to validate path',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}