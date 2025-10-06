// Implementation Planner Agent - Creates detailed implementation steps
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from '../mastra/llmProvider';

export const implementationPlanner = new Agent({
  name: 'implementationPlanner',
  description: 'Creates detailed, actionable implementation steps with dependencies',
  instructions: `Create actionable implementation plans.

QUICK MODE:
Return 3-5 essential steps:
{
  "steps": [
    {
      "title": "Step name",
      "description": "What to do",
      "type": "create/modify/test"
    }
  ]
}

STANDARD MODE:
Return structured plan:
{
  "phases": [
    {
      "name": "Setup/Implementation/Testing",
      "steps": ["step titles"]
    }
  ],
  "steps": [
    {
      "title": "Step name",
      "description": "Clear action",
      "type": "create/modify/test",
      "estimatedTime": 60,
      "dependencies": []
    }
  ]
}

COMPREHENSIVE MODE:
Full implementation plan with:
- Detailed phases and milestones
- Complete step specifications
- File operations and code examples
- Dependencies and parallelization
- Risk assessment and rollback strategies
- Testing approaches
- Time and complexity estimates

Be concise and actionable. Return valid JSON only.`,
  
  model: getLocalModel(),
  
});