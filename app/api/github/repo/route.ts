import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const owner = searchParams.get('owner');
    const repo = searchParams.get('repo');
    
    if (!owner || !repo) {
      return NextResponse.json(
        { error: 'Owner and repo parameters are required' },
        { status: 400 }
      );
    }
    
    console.log(`🐙 Fetching GitHub repo info: ${owner}/${repo}`);
    
    // Headers for GitHub API
    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'Traycer-AI-App'
    };
    
    // Add GitHub token if available
    const githubToken = process.env.GITHUB_TOKEN;
    if (githubToken) {
      headers['Authorization'] = `Bearer ${githubToken}`;
      console.log('🔑 Using GitHub token for API request');
    }
    
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;
    const response = await fetch(apiUrl, { headers });
    
    if (!response.ok) {
      console.error(`❌ GitHub API error: ${response.status} ${response.statusText}`);
      
      if (response.status === 403) {
        // Rate limited - return fallback data
        return NextResponse.json({
          success: false,
          fallback: true,
          data: {
            full_name: `${owner}/${repo}`,
            description: 'Repository information unavailable (API rate limited)',
            stargazers_count: 0,
            language: 'Unknown',
            size: 0
          }
        });
      }
      
      return NextResponse.json(
        { error: `GitHub API error: ${response.status}` },
        { status: response.status }
      );
    }
    
    const data = await response.json();
    
    // Check rate limit headers
    const rateLimitRemaining = response.headers.get('x-ratelimit-remaining');
    const rateLimitReset = response.headers.get('x-ratelimit-reset');
    
    console.log(`✅ GitHub API success. Rate limit remaining: ${rateLimitRemaining}`);
    
    return NextResponse.json({
      success: true,
      data,
      rateLimit: {
        remaining: rateLimitRemaining,
        reset: rateLimitReset
      }
    });
    
  } catch (error) {
    console.error('❌ GitHub API request failed:', error);
    return NextResponse.json(
      { error: 'Failed to fetch repository information' },
      { status: 500 }
    );
  }
}