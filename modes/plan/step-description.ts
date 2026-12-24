import type { PlanStep } from './types.ts';

/** Keep each physical line separate so the preview can indent the whole block. */
function detailLines(value: string): string[] {
  const detail = value.trim();
  return detail ? detail.split(/\r\n|\r|\n/) : [];
}

export function describeStep(step: PlanStep): string[] {
  const desc = detailLines(step.description);
  const hints = (step.hints ?? []).flatMap(hint =>
    detailLines(hint).map((line, i) => i === 0 ? `Hint: ${line}` : `      ${line}`)
  );
  return [...desc, ...hints];
}
