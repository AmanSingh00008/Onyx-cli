import type { PlanStep } from './types.ts';

/** Keep each physical line separate so the preview can indent the whole block. */
function detailLines(value: string): string[] {
  const detail = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, '').trim();
  return detail ? detail.split(/\r\n|\r|\n/) : [];
}

export function describeStep(step: PlanStep): string[] {
  const desc = detailLines(step.description);
  const hints = (step.hints ?? []).flatMap(hint =>
    detailLines(hint).map((line, i) => i === 0 ? `Hint: ${line}` : `      ${line}`)
  );
  return [...desc, ...hints];
}

/** Keep one readable label in both the preview and step picker. */
export function planStepLabel(step: PlanStep): string {
  const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean(step.title) || `Untitled step (${clean(step.id) || 'unknown'})`;
}
