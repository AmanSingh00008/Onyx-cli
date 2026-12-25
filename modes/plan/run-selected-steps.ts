import type { PlanStep } from './types.ts';

/** Run every chosen step in order. Text output is progress, not an early exit. */
export async function runSelectedSteps(
  steps: readonly PlanStep[],
  run: (step: PlanStep) => Promise<{ text?: string }>,
  show: (output: string) => void,
): Promise<void> {
  for (const step of steps) {
    const { text } = await run(step);
    if (text?.trim()) show(text);
  }
}
