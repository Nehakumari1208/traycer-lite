// Risk Assessor Agent - Evaluates risks and suggests mitigation strategies
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from '../mastra/llmProvider';

export const riskAssessor = new Agent({
  name: 'riskAssessor',
  description: 'Evaluates technical and project risks, suggests mitigation strategies',
  instructions: `Identify and assess project risks efficiently.

QUICK MODE:
Skip - risk assessment not needed for quick plans.

STANDARD MODE:
Return top 3 risks:
{
  "risks": [
    {
      "title": "Risk name",
      "impact": "low/medium/high",
      "mitigation": "How to handle"
    }
  ],
  "overallRiskLevel": "low/medium/high"
}

COMPREHENSIVE MODE:
Full risk assessment with:
- All risk categories (technical, security, project, operational)
- Likelihood and impact scoring
- Detailed mitigation strategies
- Monitoring and contingency plans
- Risk prioritization matrix
- Accepted risks documentation

Focus on actionable risks. Return valid JSON only.`,
  
  model: getLocalModel(),
  
});