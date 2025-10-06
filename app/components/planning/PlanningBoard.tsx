'use client';

import React, { useState, useCallback } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { PlanStep, IntelligentPlan, PlanTemplate } from '../../../types/planning';

interface PlanningBoardProps {
  onPlanGenerate?: (plan: IntelligentPlan) => void;
  onTemplateApply?: (template: PlanTemplate) => void;
}

// Draggable Plan Step Component
interface DraggableStepProps {
  step: PlanStep;
  onEdit: (step: PlanStep) => void;
  onDelete: (stepId: string) => void;
}

function DraggableStep({ step, onEdit, onDelete }: DraggableStepProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedStep, setEditedStep] = useState(step);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleSave = () => {
    onEdit(editedStep);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedStep(step);
    setIsEditing(false);
  };

  const getStatusColor = (status: PlanStep['status']) => {
    switch (status) {
      case 'pending': return 'bg-gray-800 border-gray-700';
      case 'in_progress': return 'bg-blue-900/20 border-blue-700/50';
      case 'completed': return 'bg-emerald-900/20 border-emerald-700/50';
      case 'blocked': return 'bg-red-900/20 border-red-700/50';
      default: return 'bg-gray-800 border-gray-700';
    }
  };

  const getPriorityColor = (priority: PlanStep['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-400 bg-red-900/30 border border-red-700/50';
      case 'medium': return 'text-orange-400 bg-orange-900/30 border border-orange-700/50';
      case 'low': return 'text-emerald-400 bg-emerald-900/30 border border-emerald-700/50';
      default: return 'text-gray-400 bg-gray-800 border border-gray-700';
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`
        p-4 rounded-lg border-2 shadow-sm transition-all
        ${getStatusColor(step.status)}
        ${isDragging ? 'shadow-xl shadow-red-900/20 opacity-50' : 'hover:shadow-lg hover:shadow-red-900/10'}
      `}
    >
      {/* Drag Handle */}
      <div
        {...listeners}
        className="flex items-center justify-between mb-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
          <span className={`px-2 py-1 text-xs rounded-full ${getPriorityColor(step.priority)}`}>
            {step.priority}
          </span>
        </div>
        <div className="flex space-x-1">
          <button
            onClick={() => setIsEditing(true)}
            className="p-1 text-gray-500 hover:text-red-400 transition-colors"
          >
            ✏️
          </button>
          <button
            onClick={() => onDelete(step.id)}
            className="p-1 text-gray-500 hover:text-red-400 transition-colors"
          >
            🗑️
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <input
            type="text"
            value={editedStep.title}
            onChange={(e) => setEditedStep({ ...editedStep, title: e.target.value })}
            className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:border-red-500 focus:outline-none"
            placeholder="Step title"
          />
          <textarea
            value={editedStep.description}
            onChange={(e) => setEditedStep({ ...editedStep, description: e.target.value })}
            className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md h-20 focus:border-red-500 focus:outline-none"
            placeholder="Step description"
          />
          <div className="flex space-x-2">
            <select
              value={editedStep.status}
              onChange={(e) => setEditedStep({ ...editedStep, status: e.target.value as PlanStep['status'] })}
              className="px-2 py-1 bg-gray-800 border border-gray-700 text-gray-100 rounded focus:border-red-500 focus:outline-none"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="blocked">Blocked</option>
            </select>
            <select
              value={editedStep.priority}
              onChange={(e) => setEditedStep({ ...editedStep, priority: e.target.value as PlanStep['priority'] })}
              className="px-2 py-1 bg-gray-800 border border-gray-700 text-gray-100 rounded focus:border-red-500 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={handleSave}
              className="px-3 py-1 bg-gradient-to-r from-red-600 to-red-700 text-white rounded hover:from-red-700 hover:to-red-800 transition-all duration-200"
            >
              Save
            </button>
            <button
              onClick={handleCancel}
              className="px-3 py-1 bg-gray-700 text-gray-300 border border-gray-600 rounded hover:bg-gray-600 transition-all duration-200"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h4 className="font-medium text-gray-100 mb-1">{step.title}</h4>
          <p className="text-sm text-gray-400 mb-2">{step.description}</p>
          
          {step.dependencies && step.dependencies.length > 0 && (
            <div className="mb-2">
              <span className="text-xs text-gray-500">Dependencies:</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {step.dependencies.map((dep, index) => (
                  <span key={index} className="px-2 py-1 text-xs bg-gray-700 text-gray-300 rounded border border-gray-600">
                    {dep}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {step.estimatedTime && (
            <div className="text-xs text-gray-400">
              Est. time: {step.estimatedTime}
            </div>
          )}
          
          <div className="flex justify-between items-center mt-2 text-xs text-gray-400">
            <span>Priority: {step.priority}</span>
            <span className="capitalize">{step.status.replace('_', ' ')}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// Plan Templates
const defaultTemplates: PlanTemplate[] = [
  {
    id: 'feature-development',
    name: 'Feature Development',
    description: 'Standard workflow for developing new features',
    category: 'feature',
    stepTemplates: [
      {
        title: 'Requirements Analysis',
        description: 'Analyze requirements and define acceptance criteria',
        type: 'document',
        estimatedTime: 240,
        complexity: 5,
        tags: ['analysis', 'requirements']
      },
      {
        title: 'Technical Design',
        description: 'Create technical design and architecture decisions',
        type: 'document',
        estimatedTime: 360,
        complexity: 7,
        tags: ['design', 'architecture']
      },
      {
        title: 'Implementation',
        description: 'Code the feature according to design specifications',
        type: 'create',
        estimatedTime: 1440,
        complexity: 8,
        tags: ['coding', 'development']
      },
      {
        title: 'Testing & QA',
        description: 'Write tests and perform quality assurance',
        type: 'test',
        estimatedTime: 480,
        complexity: 6,
        tags: ['testing', 'qa']
      },
      {
        title: 'Code Review',
        description: 'Peer review and feedback incorporation',
        type: 'document',
        estimatedTime: 240,
        complexity: 4,
        tags: ['review', 'feedback']
      }
    ],
    applicableFrameworks: ['all'],
    applicableProjectTypes: ['all'],
    minComplexity: 3,
    maxComplexity: 8,
    usageCount: 0,
    successRate: 0,
    averageTime: 2760,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 'bug-fix',
    name: 'Bug Fix',
    description: 'Workflow for investigating and fixing bugs',
    category: 'bugfix',
    stepTemplates: [
      {
        title: 'Bug Reproduction',
        description: 'Reproduce the bug and understand its scope',
        type: 'document',
        estimatedTime: 120,
        complexity: 4,
        tags: ['debugging', 'investigation']
      },
      {
        title: 'Root Cause Analysis',
        description: 'Identify the root cause of the issue',
        type: 'document',
        estimatedTime: 240,
        complexity: 7,
        tags: ['root-cause', 'analysis']
      },
      {
        title: 'Implement Fix',
        description: 'Code the fix for the identified issue',
        type: 'create',
        estimatedTime: 360,
        complexity: 6,
        tags: ['bugfix', 'implementation']
      },
      {
        title: 'Test Fix',
        description: 'Verify the fix works and doesn\'t introduce regressions',
        type: 'test',
        estimatedTime: 120,
        complexity: 5,
        tags: ['testing', 'verification']
      }
    ],
    applicableFrameworks: ['all'],
    applicableProjectTypes: ['all'],
    minComplexity: 3,
    maxComplexity: 8,
    usageCount: 0,
    successRate: 0,
    averageTime: 2760,
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

export default function PlanningBoard({ onPlanGenerate, onTemplateApply }: PlanningBoardProps) {
  const [planSteps, setPlanSteps] = useState<PlanStep[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setPlanSteps((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over?.id);

        const newItems = arrayMove(items, oldIndex, newIndex);
        
        // Simply return the reordered items
        return newItems;
      });
    }

    setActiveId(null);
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    // Handle drag over logic if needed
  }, []);

  const addNewStep = () => {
    const newStep: PlanStep = {
      id: `step-${Date.now()}`,
      title: 'New Step',
      description: 'Enter step description...',
      type: 'create',
      status: 'pending',
      priority: 'medium',
      estimatedTime: 90, // 1.5 hours in minutes
      complexity: 5,
      riskLevel: 'medium',
      reasoning: 'User-defined step',
      dependencies: [],
      files: [],
      blocks: [],
      tags: [],
      alternatives: [],
      prerequisites: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    setPlanSteps([...planSteps, newStep]);
  };

  const editStep = (updatedStep: PlanStep) => {
    setPlanSteps(planSteps.map(step => 
      step.id === updatedStep.id ? updatedStep : step
    ));
  };

  const deleteStep = (stepId: string) => {
    setPlanSteps(planSteps.filter(step => step.id !== stepId));
  };

  const applyTemplate = (template: PlanTemplate) => {
    // Convert template steps to PlanStep format
    const baseTime = Date.now();
    const steps: PlanStep[] = template.stepTemplates.map((stepTemplate, index) => ({
      id: `step-${baseTime}-${index}`,
      title: stepTemplate.title,
      description: stepTemplate.description,
      type: stepTemplate.type,
      status: 'pending',
      priority: stepTemplate.complexity >= 7 ? 'high' : stepTemplate.complexity >= 4 ? 'medium' : 'low',
      estimatedTime: stepTemplate.estimatedTime,
      complexity: stepTemplate.complexity,
      riskLevel: stepTemplate.complexity >= 7 ? 'high' : stepTemplate.complexity >= 4 ? 'medium' : 'low',
      reasoning: `Generated from ${template.name} template`,
      dependencies: index > 0 ? [`step-${baseTime}-${index - 1}`] : [],
      files: [],
      blocks: [],
      tags: stepTemplate.tags || [],
      alternatives: [],
      prerequisites: [],
      createdAt: new Date(),
      updatedAt: new Date()
    }));
    
    setPlanSteps(steps);
    setPlanTitle(template.name);
    setPlanDescription(template.description);
    if (onTemplateApply) {
      onTemplateApply(template);
    }
  };

  const generateAIPlan = async () => {
    if (!planTitle.trim()) return;
    
    setIsGenerating(true);
    try {
      // This would call the RAG system to generate an intelligent plan
      const response = await fetch('/api/planning/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: planTitle,
          description: planDescription,
          context: 'web-development' // This could be dynamic based on project analysis
        })
      });
      
      if (response.ok) {
        const generatedPlan: IntelligentPlan = await response.json();
        setPlanSteps(generatedPlan.steps);
        if (onPlanGenerate) {
          onPlanGenerate(generatedPlan);
        }
      }
    } catch (error) {
      console.error('Failed to generate AI plan:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const clearPlan = () => {
    setPlanSteps([]);
    setPlanTitle('');
    setPlanDescription('');
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Plan Configuration Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-100">📋 Plan Configuration</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Plan Title</label>
                <input
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder="Enter plan title..."
                  className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md focus:border-red-500 focus:outline-none placeholder-gray-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-300">Description</label>
                <textarea
                  value={planDescription}
                  onChange={(e) => setPlanDescription(e.target.value)}
                  placeholder="Describe what you want to build..."
                  className="w-full p-2 bg-gray-800 border border-gray-700 text-gray-100 rounded-md h-24 focus:border-red-500 focus:outline-none placeholder-gray-500"
                />
              </div>

              <div className="flex space-x-2">
                <button
                  onClick={generateAIPlan}
                  disabled={isGenerating || !planTitle.trim()}
                  className="flex-1 px-3 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded hover:from-red-700 hover:to-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isGenerating ? '🤖 Generating...' : '🤖 AI Plan'}
                </button>
                <button
                  onClick={addNewStep}
                  className="px-3 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 transition-all duration-200"
                >
                  ➕ Step
                </button>
              </div>

              <button
                onClick={clearPlan}
                className="w-full px-3 py-2 bg-red-900/20 text-red-400 border border-red-700/50 rounded hover:bg-red-900/30 transition-all duration-200"
              >
                🗑️ Clear All
              </button>
            </div>
          </div>

          {/* Templates Panel */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-100">📚 Templates</h3>
            <div className="space-y-2">
              {defaultTemplates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => applyTemplate(template)}
                  className="w-full p-3 text-left bg-gray-800 hover:bg-red-900/20 rounded-lg border border-gray-700 hover:border-red-700/50 transition-all duration-200"
                >
                  <div className="font-medium text-sm text-gray-200">{template.name}</div>
                  <div className="text-xs text-gray-400 mt-1">{template.description}</div>
                  <div className="text-xs text-red-400 mt-1">
                    {template.stepTemplates.length} steps
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Drag & Drop Planning Board */}
        <div className="lg:col-span-3">
          <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-100">🎯 Planning Board</h2>
                <p className="text-gray-400">Drag and drop to reorder plan steps</p>
              </div>
              <div className="text-sm text-gray-400">
                {planSteps.length} steps
              </div>
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={planSteps} strategy={verticalListSortingStrategy}>
                <div className="space-y-4">
                  {planSteps.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                      <div className="text-4xl mb-2">📋</div>
                      <p>No plan steps yet. Add a step or apply a template to get started!</p>
                    </div>
                  ) : (
                    planSteps.map((step) => (
                      <DraggableStep
                        key={step.id}
                        step={step}
                        onEdit={editStep}
                        onDelete={deleteStep}
                      />
                    ))
                  )}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        </div>
      </div>
    </div>
  );
}