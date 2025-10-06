'use client';

import { useState, useEffect } from 'react';
import { CheckCircle, Circle, Loader2, AlertCircle, Clock } from 'lucide-react';

export interface ProgressStep {
  id: string;
  label: string;
  status: 'pending' | 'in-progress' | 'completed' | 'error';
  details?: string;
  duration?: number;
  startTime?: Date;
  endTime?: Date;
}

interface ProgressTrackerProps {
  steps: ProgressStep[];
  title?: string;
  onComplete?: () => void;
  onError?: (error: string) => void;
}

export default function ProgressTracker({ 
  steps, 
  title = "Analysis Progress",
  onComplete,
  onError 
}: ProgressTrackerProps) {
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);

  useEffect(() => {
    // Find the current step (first in-progress step)
    const inProgressStep = steps.find(step => step.status === 'in-progress');
    if (inProgressStep) {
      setCurrentStep(inProgressStep.id);
      if (!startTime) {
        setStartTime(new Date());
      }
    }

    // Check if all steps are completed
    const allCompleted = steps.every(step => step.status === 'completed');
    const hasError = steps.some(step => step.status === 'error');

    if (allCompleted && onComplete) {
      onComplete();
    } else if (hasError && onError) {
      const errorStep = steps.find(step => step.status === 'error');
      onError(errorStep?.details || 'Unknown error occurred');
    }
  }, [steps, onComplete, onError, startTime]);

  const getStepIcon = (step: ProgressStep) => {
    switch (step.status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-400" />;
      case 'in-progress':
        return <Loader2 className="h-5 w-5 text-red-400 animate-spin" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Circle className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStepColor = (step: ProgressStep) => {
    switch (step.status) {
      case 'completed':
        return 'text-green-400 bg-green-900/30 border-green-700/50';
      case 'in-progress':
        return 'text-red-400 bg-red-900/30 border-red-700/50';
      case 'error':
        return 'text-red-500 bg-red-900/30 border-red-700';
      default:
        return 'text-gray-400 bg-gray-800 border-gray-700';
    }
  };

  const getProgressPercentage = () => {
    const completedSteps = steps.filter(step => step.status === 'completed').length;
    return Math.round((completedSteps / steps.length) * 100);
  };

  const getEstimatedTimeRemaining = () => {
    if (!startTime) return null;
    
    const completedSteps = steps.filter(step => step.status === 'completed').length;
    const totalSteps = steps.length;
    const elapsedTime = Date.now() - startTime.getTime();
    
    if (completedSteps === 0) return null;
    
    const averageTimePerStep = elapsedTime / completedSteps;
    const remainingSteps = totalSteps - completedSteps;
    const estimatedRemaining = remainingSteps * averageTimePerStep;
    
    return Math.round(estimatedRemaining / 1000); // Convert to seconds
  };

  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const totalDuration = steps.reduce((total, step) => total + (step.duration || 0), 0);
  const estimatedTime = getEstimatedTimeRemaining();

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg shadow-xl p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-100 mb-2">{title}</h3>
        
        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-400 mb-2">
            <span>{getProgressPercentage()}% complete</span>
            {estimatedTime && estimatedTime > 0 && (
              <span className="flex items-center">
                <Clock className="h-3 w-3 mr-1" />
                ~{formatTime(estimatedTime)} remaining
              </span>
            )}
          </div>
          <div className="w-full bg-gray-700 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-red-600 to-red-700 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>
        </div>
      </div>

      {/* Steps List */}
      <div className="space-y-3">
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={`flex items-start p-3 rounded-lg border transition-colors ${getStepColor(step)}`}
          >
            <div className="flex-shrink-0 mr-3 mt-0.5">
              {getStepIcon(step)}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-200">
                  {step.label}
                </p>
                <div className="flex items-center text-xs text-gray-400">
                  {step.duration && (
                    <span className="ml-2">
                      {formatTime(Math.round(step.duration / 1000))}
                    </span>
                  )}
                  {step.status === 'in-progress' && step.startTime && (
                    <span className="ml-2">
                      {formatTime(Math.round((Date.now() - step.startTime.getTime()) / 1000))}
                    </span>
                  )}
                </div>
              </div>
              
              {step.details && (
                <p className={`text-xs mt-1 ${
                  step.status === 'error' ? 'text-red-400' : 'text-gray-400'
                }`}>
                  {step.details}
                </p>
              )}
              
              {/* Progress indicator for current step */}
              {step.status === 'in-progress' && (
                <div className="mt-2">
                  <div className="w-full bg-gray-700 rounded-full h-1">
                    <div className="bg-gradient-to-r from-red-600 to-red-700 h-1 rounded-full animate-pulse w-1/3" />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-6 pt-4 border-t border-gray-700">
        <div className="flex items-center justify-between text-sm text-gray-400">
          <span>
            {steps.filter(s => s.status === 'completed').length} of {steps.length} steps completed
          </span>
          {totalDuration > 0 && (
            <span>Total time: {formatTime(Math.round(totalDuration / 1000))}</span>
          )}
        </div>
      </div>
    </div>
  );
}