'use client';

import React, { useState } from 'react';
import { IntelligentPlan, PlanStep } from '../../../types/planning';

interface PlanEditorProps {
  plan: IntelligentPlan;
  onUpdate: (plan: IntelligentPlan) => void;
  onExport: (format: string) => void;
}

export default function PlanEditor({ plan, onUpdate, onExport }: PlanEditorProps) {
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [showReasoning, setShowReasoning] = useState<{ [key: string]: boolean }>({});

  const updateStep = (stepId: string, updates: Partial<PlanStep>) => {
    const updatedPlan = {
      ...plan,
      steps: plan.steps.map(step => 
        step.id === stepId ? { ...step, ...updates } : step
      )
    };
    onUpdate(updatedPlan);
  };

  const removeStep = (stepId: string) => {
    const updatedPlan = {
      ...plan,
      steps: plan.steps.filter(step => step.id !== stepId)
    };
    onUpdate(updatedPlan);
  };

  const addStep = () => {
    const newStep: PlanStep = {
      id: `step-${Date.now()}`,
      title: 'New Step',
      description: 'Describe what needs to be done',
      type: 'modify',
      priority: 'medium',
      status: 'pending',
      files: [],
      dependencies: [],
      blocks: [],
      estimatedTime: 30,
      complexity: 5,
      riskLevel: 'medium',
      tags: [],
      reasoning: 'Added by user',
      alternatives: [],
      prerequisites: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const updatedPlan = {
      ...plan,
      steps: [...plan.steps, newStep]
    };
    onUpdate(updatedPlan);
  };

  const toggleReasoning = (stepId: string) => {
    setShowReasoning(prev => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  const getTypeIcon = (type: string) => {
    switch(type) {
      case 'create': return '🆕';
      case 'modify': return '✏️';
      case 'delete': return '🗑️';
      case 'refactor': return '🔧';
      case 'test': return '🧪';
      case 'document': return '📝';
      default: return '📋';
    }
  };

  const getRiskColor = (risk: string) => {
    switch(risk) {
      case 'critical': return 'text-red-400 bg-red-900/30 border border-red-700/50';
      case 'high': return 'text-orange-400 bg-orange-900/30 border border-orange-700/50';
      case 'medium': return 'text-yellow-400 bg-yellow-900/30 border border-yellow-700/50';
      case 'low': return 'text-emerald-400 bg-emerald-900/30 border border-emerald-700/50';
      default: return 'text-gray-400 bg-gray-800 border border-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Plan Header */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold mb-2 text-gray-100">{plan.title}</h2>
            <p className="text-gray-400">{plan.description}</p>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => onExport('cursor')}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
              title="Export for Cursor"
            >
              → Cursor
            </button>
            <button
              onClick={() => onExport('claude')}
              className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
              title="Export for Claude Code"
            >
              → Claude
            </button>
            <button
              onClick={() => onExport('markdown')}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
              title="Export as Markdown"
            >
              📄 MD
            </button>
          </div>
        </div>

        {/* Plan Metrics */}
        <div className="grid grid-cols-4 gap-4 mt-4">
          <div className="text-center p-3 bg-blue-900/30 border border-blue-700/50 rounded">
            <div className="text-2xl font-bold text-blue-400">{plan.steps.length}</div>
            <div className="text-sm text-gray-400">Steps</div>
          </div>
          <div className="text-center p-3 bg-green-900/30 border border-green-700/50 rounded">
            <div className="text-2xl font-bold text-green-400">{plan.estimatedTotalTime}</div>
            <div className="text-sm text-gray-400">Est. Time (min)</div>
          </div>
          <div className="text-center p-3 bg-yellow-900/30 border border-yellow-700/50 rounded">
            <div className="text-2xl font-bold text-yellow-400">{plan.totalComplexity.toFixed(1)}</div>
            <div className="text-sm text-gray-400">Complexity</div>
          </div>
          <div className={`text-center p-3 rounded ${getRiskColor(plan.overallRisk)}`}>
            <div className="text-2xl font-bold capitalize text-gray-100">
              {plan.overallRisk}
            </div>
            <div className="text-sm text-gray-400">Risk Level</div>
          </div>
        </div>
      </div>

      {/* Plan Phases */}
      {plan.phases && plan.phases.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-100">📊 Execution Phases</h3>
          <div className="space-y-2">
            {plan.phases.map((phase, index) => (
              <div key={index} className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-red-600 to-red-700 text-white rounded-full flex items-center justify-center font-bold">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <div className="font-medium text-gray-200">{phase.name}</div>
                  <div className="text-sm text-gray-400">{phase.description}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {phase.steps.length} steps
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Plan Steps */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-gray-100">📝 Implementation Steps</h3>
          <button
            onClick={addStep}
            className="px-3 py-1 bg-gradient-to-r from-green-600 to-green-700 text-white rounded hover:from-green-700 hover:to-green-800"
          >
            + Add Step
          </button>
        </div>

        {plan.steps.map((step, index) => (
          <div key={step.id} className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            {editingStepId === step.id ? (
              // Edit Mode
              <div className="space-y-4">
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => updateStep(step.id, { title: e.target.value })}
                  className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md font-medium focus:border-red-500 focus:outline-none"
                />
                <textarea
                  value={step.description}
                  onChange={(e) => updateStep(step.id, { description: e.target.value })}
                  className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md h-24 focus:border-red-500 focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-4">
                  <select
                    value={step.type}
                    onChange={(e) => updateStep(step.id, { type: e.target.value as PlanStep['type'] })}
                    className="p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded focus:border-red-500 focus:outline-none"
                  >
                    <option value="create">Create</option>
                    <option value="modify">Modify</option>
                    <option value="delete">Delete</option>
                    <option value="refactor">Refactor</option>
                    <option value="test">Test</option>
                    <option value="document">Document</option>
                  </select>
                  <select
                    value={step.priority}
                    onChange={(e) => updateStep(step.id, { priority: e.target.value as PlanStep['priority'] })}
                    className="p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded focus:border-red-500 focus:outline-none"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="critical">Critical</option>
                  </select>
                  <input
                    type="number"
                    value={step.estimatedTime}
                    onChange={(e) => updateStep(step.id, { estimatedTime: parseInt(e.target.value) })}
                    className="p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded focus:border-red-500 focus:outline-none"
                    placeholder="Est. Time (min)"
                  />
                </div>
                <textarea
                  value={step.reasoning}
                  onChange={(e) => updateStep(step.id, { reasoning: e.target.value })}
                  className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md h-20 focus:border-red-500 focus:outline-none placeholder-gray-500"
                  placeholder="Reasoning for this step..."
                />
                <div className="flex space-x-2">
                  <button
                    onClick={() => setEditingStepId(null)}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded hover:from-blue-700 hover:to-blue-800"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => removeStep(step.id)}
                    className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded hover:from-red-700 hover:to-red-800"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              // View Mode
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="text-2xl">{getTypeIcon(step.type)}</div>
                    <div>
                      <h4 className="font-medium text-lg text-gray-100">
                        Step {index + 1}: {step.title}
                      </h4>
                      <p className="text-gray-400 mt-1">{step.description}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setEditingStepId(step.id)}
                    className="p-2 text-gray-400 hover:text-red-400"
                  >
                    ✏️
                  </button>
                </div>

                {/* Step Metadata */}
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(step.riskLevel)}`}>
                    {step.riskLevel} risk
                  </span>
                  <span className="px-2 py-1 bg-blue-900/30 text-blue-400 border border-blue-700/50 rounded text-xs font-medium">
                    {step.estimatedTime} min
                  </span>
                  <span className="px-2 py-1 bg-purple-900/30 text-purple-400 border border-purple-700/50 rounded text-xs font-medium">
                    Complexity: {step.complexity}/10
                  </span>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    step.priority === 'critical' ? 'bg-red-900/30 text-red-400 border border-red-700/50' :
                    step.priority === 'high' ? 'bg-orange-900/30 text-orange-400 border border-orange-700/50' :
                    step.priority === 'medium' ? 'bg-yellow-900/30 text-yellow-400 border border-yellow-700/50' :
                    'bg-green-900/30 text-green-400 border border-green-700/50'
                  }`}>
                    {step.priority} priority
                  </span>
                </div>

                {/* Files to be affected */}
                {step.files && step.files.length > 0 && (
                  <div className="mb-3">
                    <div className="text-sm font-medium text-gray-300 mb-1">Files to modify:</div>
                    <div className="flex flex-wrap gap-2">
                      {step.files.map((file, idx) => (
                        <span key={idx} className="px-2 py-1 bg-gray-800 text-gray-300 border border-gray-700 rounded text-xs font-mono">
                          {file.operation === 'create' && '+'} 
                          {file.operation === 'delete' && '-'} 
                          {file.operation === 'modify' && '~'} 
                          {file.path}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dependencies */}
                {step.dependencies && step.dependencies.length > 0 && (
                  <div className="mb-3">
                    <div className="text-sm font-medium text-gray-300 mb-1">Dependencies:</div>
                    <div className="flex flex-wrap gap-2">
                      {step.dependencies.map((dep, idx) => (
                        <span key={idx} className="px-2 py-1 bg-blue-900/30 text-blue-400 border border-blue-700/50 rounded text-xs">
                          {dep}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reasoning Toggle */}
                <button
                  onClick={() => toggleReasoning(step.id)}
                  className="text-sm text-red-400 hover:text-red-300"
                >
                  {showReasoning[step.id] ? '▼ Hide' : '▶ Show'} Reasoning
                </button>
                
                {showReasoning[step.id] && (
                  <div className="mt-3 p-3 bg-gray-800 border border-gray-700 rounded text-sm text-gray-300">
                    <div className="font-medium mb-1 text-gray-200">Why this step?</div>
                    {step.reasoning}
                    
                    {step.alternatives && step.alternatives.length > 0 && (
                      <div className="mt-2">
                        <div className="font-medium mb-1 text-gray-200">Alternatives considered:</div>
                        <ul className="list-disc list-inside text-gray-400">
                          {step.alternatives.map((alt, idx) => (
                            <li key={idx}>{alt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}