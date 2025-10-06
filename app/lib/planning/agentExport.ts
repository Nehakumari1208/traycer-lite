import { IntelligentPlan, PlanStep } from '../../../types/planning';

export interface AgentExport {
  format: 'cursor' | 'claude' | 'windsurf' | 'markdown' | 'json';
  content: string;
  metadata: {
    planId: string;
    exportedAt: Date;
    targetAgent: string;
    includesContext: boolean;
  };
}

/**
 * Export plan for Cursor IDE
 * Cursor expects structured comments with clear task breakdown
 */
export function exportForCursor(plan: IntelligentPlan): AgentExport {
  let content = `# Cursor Implementation Plan: ${plan.title}\n\n`;
  content += `## Overview\n${plan.description}\n\n`;
  content += `## Codebase Context\n`;
  content += `- Project Type: ${plan.codebaseAnalysis.projectType}\n`;
  content += `- Frameworks: ${plan.codebaseAnalysis.frameworks.join(', ')}\n`;
  content += `- Complexity: ${plan.codebaseAnalysis.complexity}/10\n\n`;
  
  content += `## Implementation Steps\n\n`;
  
  plan.steps.forEach((step, index) => {
    content += `### Step ${index + 1}: ${step.title}\n`;
    content += `**Type:** ${step.type} | **Priority:** ${step.priority} | **Risk:** ${step.riskLevel}\n\n`;
    content += `${step.description}\n\n`;
    
    if (step.files && step.files.length > 0) {
      content += `**Files to modify:**\n`;
      step.files.forEach(file => {
        content += `- ${file.operation}: ${file.path}\n`;
      });
      content += `\n`;
    }
    
    content += `**Reasoning:** ${step.reasoning}\n\n`;
    
    if (step.dependencies && step.dependencies.length > 0) {
      content += `**Dependencies:** ${step.dependencies.join(', ')}\n\n`;
    }
    
    content += `---\n\n`;
  });
  
  content += `## Cursor-Specific Instructions\n`;
  content += `1. Use Cmd+K to implement each step sequentially\n`;
  content += `2. Leverage Cursor's codebase indexing for context\n`;
  content += `3. Use the AI chat for clarifications on each step\n`;
  content += `4. Test after each major step completion\n`;
  
  return {
    format: 'cursor',
    content,
    metadata: {
      planId: plan.id,
      exportedAt: new Date(),
      targetAgent: 'Cursor IDE',
      includesContext: true
    }
  };
}

/**
 * Export plan for Claude Code (Anthropic's coding assistant)
 * Claude expects natural language with clear context and reasoning
 */
export function exportForClaude(plan: IntelligentPlan): AgentExport {
  let content = `I need help implementing the following plan: "${plan.title}"\n\n`;
  content += `Description: ${plan.description}\n\n`;
  content += `Project Context:\n`;
  content += `This is a ${plan.codebaseAnalysis.projectType} using ${plan.codebaseAnalysis.frameworks.join(', ')}.\n\n`;
  
  content += `Please help me implement these steps in order:\n\n`;
  
  plan.steps.forEach((step, index) => {
    content += `${index + 1}. ${step.title}\n`;
    content += `   ${step.description}\n`;
    content += `   Why: ${step.reasoning}\n`;
    
    if (step.files && step.files.length > 0) {
      content += `   Files involved: ${step.files.map(f => f.path).join(', ')}\n`;
    }
    
    content += `\n`;
  });
  
  content += `Important considerations:\n`;
  content += `- Total estimated time: ${plan.estimatedTotalTime} minutes\n`;
  content += `- Overall risk level: ${plan.overallRisk}\n`;
  content += `- Affected files: ${plan.impactAnalysis.affectedFiles.join(', ')}\n\n`;
  
  content += `Please implement each step carefully, maintaining consistency with the existing codebase patterns. `;
  content += `Ask for clarification if any step is unclear.`;
  
  return {
    format: 'claude',
    content,
    metadata: {
      planId: plan.id,
      exportedAt: new Date(),
      targetAgent: 'Claude Code',
      includesContext: true
    }
  };
}

/**
 * Export plan for Windsurf IDE
 * Windsurf prefers concise, actionable tasks
 */
export function exportForWindsurf(plan: IntelligentPlan): AgentExport {
  let content = `// Windsurf Task Plan: ${plan.title}\n`;
  content += `// ${plan.description}\n\n`;
  
  content += `/* PROJECT CONTEXT\n`;
  content += ` * Type: ${plan.codebaseAnalysis.projectType}\n`;
  content += ` * Stack: ${plan.codebaseAnalysis.frameworks.join(', ')}\n`;
  content += ` */\n\n`;
  
  content += `// TASK LIST\n`;
  
  plan.steps.forEach((step, index) => {
    content += `\n// Task ${index + 1}: ${step.title}\n`;
    content += `// Priority: ${step.priority} | Risk: ${step.riskLevel}\n`;
    content += `/* TODO:\n`;
    content += ` * ${step.description}\n`;
    
    if (step.files && step.files.length > 0) {
      content += ` * Files: ${step.files.map(f => `${f.operation} ${f.path}`).join(', ')}\n`;
    }
    
    content += ` * Estimated: ${step.estimatedTime} min\n`;
    content += ` */\n`;
  });
  
  content += `\n// Execute tasks sequentially for best results\n`;
  content += `// Use Windsurf's fast generation for each task\n`;
  
  return {
    format: 'windsurf',
    content,
    metadata: {
      planId: plan.id,
      exportedAt: new Date(),
      targetAgent: 'Windsurf IDE',
      includesContext: true
    }
  };
}

/**
 * Export plan as Markdown for documentation or manual implementation
 */
export function exportAsMarkdown(plan: IntelligentPlan): AgentExport {
  let content = `# ${plan.title}\n\n`;
  content += `> ${plan.description}\n\n`;
  
  content += `## Project Analysis\n\n`;
  content += `| Metric | Value |\n`;
  content += `|--------|-------|\n`;
  content += `| Project Type | ${plan.codebaseAnalysis.projectType} |\n`;
  content += `| Frameworks | ${plan.codebaseAnalysis.frameworks.join(', ')} |\n`;
  content += `| Complexity | ${plan.codebaseAnalysis.complexity}/10 |\n`;
  content += `| Quality Score | ${plan.codebaseAnalysis.qualityScore}/10 |\n`;
  content += `| Total Steps | ${plan.steps.length} |\n`;
  content += `| Estimated Time | ${plan.estimatedTotalTime} minutes |\n`;
  content += `| Risk Level | ${plan.overallRisk} |\n\n`;
  
  content += `## Implementation Phases\n\n`;
  
  if (plan.phases && plan.phases.length > 0) {
    plan.phases.forEach((phase, index) => {
      content += `### Phase ${index + 1}: ${phase.name}\n`;
      content += `${phase.description}\n\n`;
      content += `Steps in this phase: ${phase.steps.join(', ')}\n\n`;
    });
  }
  
  content += `## Detailed Steps\n\n`;
  
  plan.steps.forEach((step, index) => {
    content += `### ${index + 1}. ${step.title}\n\n`;
    content += `**Description:** ${step.description}\n\n`;
    content += `**Type:** \`${step.type}\` | **Priority:** \`${step.priority}\` | **Risk:** \`${step.riskLevel}\`\n\n`;
    
    if (step.files && step.files.length > 0) {
      content += `**Files:**\n`;
      step.files.forEach(file => {
        const icon = file.operation === 'create' ? '➕' : 
                    file.operation === 'modify' ? '✏️' : 
                    file.operation === 'delete' ? '🗑️' : '📄';
        content += `- ${icon} ${file.path}\n`;
      });
      content += `\n`;
    }
    
    content += `**Reasoning:** ${step.reasoning}\n\n`;
    
    if (step.dependencies && step.dependencies.length > 0) {
      content += `**Dependencies:** ${step.dependencies.map(d => `\`${d}\``).join(', ')}\n\n`;
    }
    
    if (step.prerequisites && step.prerequisites.length > 0) {
      content += `**Prerequisites:**\n`;
      step.prerequisites.forEach(prereq => {
        content += `- ${prereq}\n`;
      });
      content += `\n`;
    }
    
    content += `**Estimated Time:** ${step.estimatedTime} minutes | **Complexity:** ${step.complexity}/10\n\n`;
    content += `---\n\n`;
  });
  
  content += `## Impact Analysis\n\n`;
  content += `- **Affected Files:** ${plan.impactAnalysis.affectedFiles.length} files\n`;
  content += `- **Risk Level:** ${plan.impactAnalysis.riskLevel}\n`;
  content += `- **Testing Required:** ${plan.impactAnalysis.testingRequired ? 'Yes' : 'No'}\n`;
  content += `- **Deployment Impact:** ${plan.impactAnalysis.deploymentImpact ? 'Yes' : 'No'}\n\n`;
  
  content += `## Notes\n\n`;
  content += `- Generated by Traycer Planning Layer\n`;
  content += `- Plan ID: ${plan.id}\n`;
  content += `- Created: ${plan.createdAt}\n`;
  
  return {
    format: 'markdown',
    content,
    metadata: {
      planId: plan.id,
      exportedAt: new Date(),
      targetAgent: 'Markdown Documentation',
      includesContext: true
    }
  };
}

/**
 * Export plan as JSON for programmatic consumption
 */
export function exportAsJSON(plan: IntelligentPlan): AgentExport {
  const exportData = {
    plan: {
      id: plan.id,
      title: plan.title,
      description: plan.description,
      status: plan.status,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt
    },
    analysis: plan.codebaseAnalysis,
    impact: plan.impactAnalysis,
    metrics: {
      totalSteps: plan.steps.length,
      estimatedTime: plan.estimatedTotalTime,
      complexity: plan.totalComplexity,
      risk: plan.overallRisk
    },
    phases: plan.phases,
    steps: plan.steps.map(step => ({
      id: step.id,
      title: step.title,
      description: step.description,
      type: step.type,
      priority: step.priority,
      status: step.status,
      files: step.files,
      dependencies: step.dependencies,
      estimatedTime: step.estimatedTime,
      complexity: step.complexity,
      riskLevel: step.riskLevel,
      reasoning: step.reasoning,
      prerequisites: step.prerequisites,
      alternatives: step.alternatives
    })),
    exportInfo: {
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      generator: 'Traycer Planning Layer'
    }
  };
  
  return {
    format: 'json',
    content: JSON.stringify(exportData, null, 2),
    metadata: {
      planId: plan.id,
      exportedAt: new Date(),
      targetAgent: 'JSON Export',
      includesContext: true
    }
  };
}

/**
 * Main export function that routes to appropriate exporter
 */
export function exportPlan(plan: IntelligentPlan, format: string): AgentExport {
  switch (format) {
    case 'cursor':
      return exportForCursor(plan);
    case 'claude':
      return exportForClaude(plan);
    case 'windsurf':
      return exportForWindsurf(plan);
    case 'markdown':
      return exportAsMarkdown(plan);
    case 'json':
      return exportAsJSON(plan);
    default:
      return exportAsMarkdown(plan);
  }
}

/**
 * Copy export content to clipboard
 */
export async function copyToClipboard(content: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(content);
    return true;
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    return false;
  }
}

/**
 * Download export as file
 */
export function downloadExport(exportData: AgentExport, filename?: string): void {
  const extension = exportData.format === 'json' ? '.json' : '.md';
  const fileName = filename || `plan-export-${Date.now()}${extension}`;
  
  const blob = new Blob([exportData.content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}