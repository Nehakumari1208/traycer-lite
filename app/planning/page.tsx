'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import PlanEditor from '../components/planning/PlanEditor';
import { IntelligentPlan, PlanningRequest } from '../../types/planning';
import { exportPlan, copyToClipboard, downloadExport } from '../lib/planning/agentExport';
import { useCurrentRepository } from '../stores/repositoryStore';

export default function EnhancedPlanningPage() {
  const [currentPlan, setCurrentPlan] = useState<IntelligentPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [showWorkflow, setShowWorkflow] = useState(true);
  const currentRepository = useCurrentRepository();
  
  // Planning request form state
  const [requestType, setRequestType] = useState<PlanningRequest['type']>('feature');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [includeTests, setIncludeTests] = useState(true);
  const [includeDocumentation, setIncludeDocumentation] = useState(false);

  // Sample scenarios for demonstration
  const sampleScenarios = [
    {
      title: 'Add User Authentication',
      description: 'Implement JWT-based authentication with login, logout, and protected routes',
      type: 'feature' as const
    },
    {
      title: 'Fix Memory Leak in Dashboard',
      description: 'Identify and fix the memory leak causing performance degradation in the dashboard component',
      type: 'bugfix' as const
    },
    {
      title: 'Refactor Database Layer',
      description: 'Restructure the database access layer to use repository pattern for better maintainability',
      type: 'refactor' as const
    },
    {
      title: 'Optimize Bundle Size',
      description: 'Reduce the application bundle size by implementing code splitting and lazy loading',
      type: 'optimization' as const
    }
  ];

  const generatePlan = async () => {
    if (!title || !description) {
      alert('Please provide both title and description');
      return;
    }

    setIsGenerating(true);
    try {
      const planRequest: PlanningRequest = {
        type: requestType,
        description,
        context: {
          projectPath: currentRepository?.path || '/',
          requirements: [description],
          preferences: {
            framework: 'Next.js',
            pattern: 'component-based',
            style: 'TypeScript'
          }
        },
        options: {
          includeTests,
          includeDocumentation,
          preferenceForPatterns: ['hooks', 'composition'],
          riskTolerance: 'medium'
        }
      };

      const response = await fetch('/api/planning/direct-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...planRequest,
          title,
          existingFiles: currentRepository ? ['analyzed'] : [],
          context: currentRepository?.type || 'general',
          repository: currentRepository ? {
            type: currentRepository.type,
            url: currentRepository.url,
            path: currentRepository.path,
            name: currentRepository.name,
          } : undefined
        })
      });

      if (response.ok) {
        const plan: IntelligentPlan = await response.json();
        setCurrentPlan(plan);
        setShowWorkflow(false);
      } else {
        alert('Failed to generate plan. Please try again.');
      }
    } catch (error) {
      console.error('Plan generation error:', error);
      alert('An error occurred while generating the plan.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlanUpdate = (updatedPlan: IntelligentPlan) => {
    setCurrentPlan(updatedPlan);
  };

  const handleExport = async (format: string) => {
    if (!currentPlan) return;

    const exported = exportPlan(currentPlan, format);
    
    // Copy to clipboard
    const copied = await copyToClipboard(exported.content);
    if (copied) {
      setExportStatus(`✅ Copied ${format} export to clipboard!`);
      setTimeout(() => setExportStatus(''), 3000);
    }
    
    // Also download the file
    downloadExport(exported, `${currentPlan.title.replace(/\s+/g, '-')}-${format}`);
  };

  const loadScenario = (scenario: typeof sampleScenarios[0]) => {
    setTitle(scenario.title);
    setDescription(scenario.description);
    setRequestType(scenario.type);
  };

  const resetPlanning = () => {
    setCurrentPlan(null);
    setTitle('');
    setDescription('');
    setShowWorkflow(true);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-600">
                🎯 Planning Layer Demonstration
              </h1>
              <p className="text-gray-400 mt-1">
                Plan first, code second - The Traycer approach
              </p>
            </div>
            <div className="flex space-x-3">
              {currentPlan && (
                <button
                  onClick={resetPlanning}
                  className="px-4 py-2 text-red-400 border border-red-700 rounded-lg hover:bg-red-900/20 transition-all duration-200"
                >
                  🔄 New Plan
                </button>
              )}
              <Link
                href="/"
                className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 transition-all duration-200"
              >
                ← Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Workflow Visualization */}
      {showWorkflow && (
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-red-900/30 rounded-lg p-8 mb-8">
            <h2 className="text-2xl font-bold mb-6 text-center text-gray-100">The Planning-First Workflow</h2>
            <div className="flex items-center justify-center space-x-4">
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-full flex items-center justify-center text-2xl mb-2 shadow-lg">
                  💭
                </div>
                <div className="font-medium text-gray-200">Describe</div>
                <div className="text-sm text-gray-400">What to build</div>
              </div>
              <div className="text-2xl text-red-400">→</div>
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-600 to-purple-700 text-white rounded-full flex items-center justify-center text-2xl mb-2 shadow-lg">
                  🤖
                </div>
                <div className="font-medium text-gray-200">Generate</div>
                <div className="text-sm text-gray-400">AI creates plan</div>
              </div>
              <div className="text-2xl text-red-400">→</div>
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-green-600 to-green-700 text-white rounded-full flex items-center justify-center text-2xl mb-2 shadow-lg">
                  ✏️
                </div>
                <div className="font-medium text-gray-200">Refine</div>
                <div className="text-sm text-gray-400">Edit & improve</div>
              </div>
              <div className="text-2xl text-red-400">→</div>
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-orange-600 to-orange-700 text-white rounded-full flex items-center justify-center text-2xl mb-2 shadow-lg">
                  🚀
                </div>
                <div className="font-medium text-gray-200">Execute</div>
                <div className="text-sm text-gray-400">In your IDE</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {!currentPlan ? (
          // Planning Request Form
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Form */}
            <div className="lg:col-span-2">
              <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
                <h2 className="text-xl font-semibold mb-6 text-gray-100">📝 Create Your Plan</h2>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Request Type</label>
                    <select
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value as PlanningRequest['type'])}
                      className="w-full p-3 bg-gray-800 border border-gray-700 text-gray-100 rounded-lg focus:border-red-500 focus:outline-none"
                    >
                      <option value="feature">🆕 New Feature</option>
                      <option value="bugfix">🐛 Bug Fix</option>
                      <option value="refactor">🔧 Refactor</option>
                      <option value="optimization">⚡ Optimization</option>
                      <option value="testing">🧪 Testing</option>
                      <option value="documentation">📚 Documentation</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Add user authentication"
                      className="w-full p-3 bg-gray-800 border border-gray-700 text-gray-100 rounded-lg focus:border-red-500 focus:outline-none placeholder-gray-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what you want to build in detail..."
                      className="w-full p-3 bg-gray-800 border border-gray-700 text-gray-100 rounded-lg h-32 focus:border-red-500 focus:outline-none placeholder-gray-500"
                    />
                  </div>

                  <div className="flex space-x-4">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={includeTests}
                        onChange={(e) => setIncludeTests(e.target.checked)}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-300">Include Tests</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={includeDocumentation}
                        onChange={(e) => setIncludeDocumentation(e.target.checked)}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-300">Include Documentation</span>
                    </label>
                  </div>

                  <button
                    onClick={generatePlan}
                    disabled={isGenerating || !title || !description}
                    className="w-full py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all duration-200"
                  >
                    {isGenerating ? '🤖 Generating Plan...' : '🚀 Generate Intelligent Plan'}
                  </button>
                </div>
              </div>
            </div>

            {/* Sample Scenarios */}
            <div className="lg:col-span-1">
              <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
                <h3 className="text-lg font-semibold mb-4 text-gray-100">💡 Try These Examples</h3>
                <div className="space-y-3">
                  {sampleScenarios.map((scenario, index) => (
                    <button
                      key={index}
                      onClick={() => loadScenario(scenario)}
                      className="w-full text-left p-4 bg-gray-800 border border-gray-700 rounded-lg hover:bg-red-900/20 hover:border-red-700/50 transition-all duration-200"
                    >
                      <div className="font-medium text-sm text-gray-200">{scenario.title}</div>
                      <div className="text-xs text-gray-400 mt-1">{scenario.description}</div>
                      <div className="text-xs text-red-400 mt-2">Type: {scenario.type}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Value Proposition */}
              <div className="bg-gradient-to-br from-gray-800 to-gray-900 border border-red-900/30 rounded-lg p-6 mt-6">
                <h3 className="text-lg font-semibold mb-3 text-gray-100">🎯 Why Plan First?</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start">
                    <span className="text-emerald-400 mr-2">✓</span>
                    <span className="text-gray-300">5x faster implementation with clear roadmap</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-400 mr-2">✓</span>
                    <span className="text-gray-300">Fewer bugs from thoughtful design</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-400 mr-2">✓</span>
                    <span className="text-gray-300">Better code quality with structured approach</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-emerald-400 mr-2">✓</span>
                    <span className="text-gray-300">Works with your favorite coding tools</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        ) : (
          // Plan Editor
          <>
            {exportStatus && (
              <div className="mb-4 p-3 bg-emerald-900/20 text-emerald-400 border border-emerald-700/50 rounded-lg text-center">
                {exportStatus}
              </div>
            )}
            <PlanEditor
              plan={currentPlan}
              onUpdate={handlePlanUpdate}
              onExport={handleExport}
            />
          </>
        )}
      </div>

      {/* How It Works Section */}
      {!currentPlan && (
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-8">
            <h2 className="text-2xl font-bold mb-6 text-center text-gray-100">How Traycer Planning Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-4xl mb-4">🧠</div>
                <h3 className="font-semibold mb-2 text-gray-200">Intelligent Analysis</h3>
                <p className="text-sm text-gray-400">
                  Analyzes your codebase structure, patterns, and dependencies to create contextual plans
                </p>
              </div>
              <div className="text-center">
                <div className="text-4xl mb-4">📋</div>
                <h3 className="font-semibold mb-2 text-gray-200">Structured Planning</h3>
                <p className="text-sm text-gray-400">
                  Breaks down complex tasks into manageable steps with clear dependencies and priorities
                </p>
              </div>
              <div className="text-center">
                <div className="text-4xl mb-4">🔄</div>
                <h3 className="font-semibold mb-2 text-gray-200">Seamless Handoff</h3>
                <p className="text-sm text-gray-400">
                  Export plans to Cursor, Claude Code, or Windsurf for efficient implementation
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}