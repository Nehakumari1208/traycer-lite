// Architecture Agent - Designs technical architecture and approach
import { Agent } from '@mastra/core/agent';
import { getLocalModel } from '../mastra/llmProvider';

export const architectureAgent = new Agent({
  name: 'architectureAgent',
  description: 'Designs system architecture and technical approach based on requirements',
  instructions: `Design efficient technical architectures.

QUICK MODE:
Skip - architecture not needed for quick plans.

STANDARD MODE:
Return concise JSON:
{
  "systemArchitecture": {
    "type": "monolithic/microservices/etc",
    "components": ["max 5 main components"]
  },
  "designPatterns": ["2-3 key patterns"],
  "technologyStack": ["main technologies"]
}

COMPREHENSIVE MODE:
Full architecture with:
- System design and components
- Design patterns and principles
- Technology stack details
- Data and security architecture
- Integration points
- Scalability considerations
- Architectural trade-offs

Focus on practical, implementable designs. Return valid JSON only.`,
  
  model: getLocalModel(),
  
});