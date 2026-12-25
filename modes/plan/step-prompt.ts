import type { PlanStep } from './types.ts';

export function stepPrompt(goal: string, step: PlanStep): string {
  const description = step.description.trim();
  const hints = (step.hints ?? []).map(hint => hint.trim()).filter(Boolean);
  return [
    `Goal: ${goal.trim()}`,
    `Step: ${step.title.trim()}`,
    ...(description ? [description] : []),
    ...(hints.length ? ['Hints:', ...hints.map(hint => '- ' + hint.split(/\r\n|\r|\n/).join('\n  '))] : []),
    ...(step.complexity ? [`Estimated complexity: ${step.complexity}`] : []),
  ].join('\n');
}
