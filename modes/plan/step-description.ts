import type { PlanStep } from './types.ts';

export function describeStep(step: PlanStep): string[] {
  const desc = step.description.trim();
  const hints = (step.hints ?? []).map(hint => hint.trim()).filter(Boolean);
  return [...(desc ? [desc] : []), ...hints.map(hint => `Hint: ${hint}`)];
}
