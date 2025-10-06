// Requirements Analyst Agent - Extracts and analyzes user requirements
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from '../mastra/llmProvider';

export const requirementsAnalyst = new Agent({
  name: 'requirementsAnalyst',
  description: 'Analyzes user requirements and extracts key technical and business needs',
  instructions: `Extract and structure requirements efficiently.

QUICK MODE (if specified):
Return JSON with max 3 items per category:
{
  "functionalRequirements": ["..."],
  "nonFunctionalRequirements": ["..."],
  "constraints": ["..."]
}

STANDARD MODE:
Analyze requirements and return JSON:
{
  "functionalRequirements": [...],
  "nonFunctionalRequirements": [...],
  "constraints": [...],
  "assumptions": [...],
  "dependencies": [...]
}

COMPREHENSIVE MODE:
Full analysis with:
- Functional/Non-functional requirements
- Constraints and assumptions
- Dependencies and integrations
- Risk factors
- Success criteria
- Areas needing clarification

Be concise. Focus on actionable requirements. Return valid JSON only.`,
  
  model: getLocalModel(),
});