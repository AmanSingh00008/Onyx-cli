import type { PlanStep } from './types.ts';

/** Resolve selected step IDs in their original plan order. */
export function resolvePlanSelection(steps: readonly PlanStep[], picked: unknown): PlanStep[] {
  if (!Array.isArray(picked)) return [];
  const available = new Map<string,PlanStep>();
  for (const step of steps) {
    if (available.has(step.id)) throw new Error('Duplicate plan step identifier');
    available.set(step.id,step);
  }
  const ids=new Set(picked);
  return steps.filter(step=>ids.has(step.id));
}
