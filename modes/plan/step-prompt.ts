import type { PlanStep } from './types.ts';

export function stepPrompt(goal: string, step: PlanStep): string {
  return [
    `Goal: ${goal.trim()}`,
    `Step: ${step.title}`,
    step.description,
    ...(step.hints?.length ? ['Hints:', ...step.hints.map(hint => `- ${hint}`)] : []),
    ...(step.complexity ? [`Estimated complexity: ${step.complexity}`] : []),
  ].join('\n');
}
