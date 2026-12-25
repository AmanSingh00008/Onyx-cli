import test from 'node:test';
import assert from 'node:assert/strict';
import { runSelectedSteps } from '../modes/plan/run-selected-steps.ts';
const steps = ['a', 'b', 'c'].map(id => ({ id, title: id, description: id }));

test('a textual result is shown without skipping later selected steps', async () => {
  const events: string[] = [];
  await runSelectedSteps(steps, async step => {
    events.push('start:' + step.id);
    await Promise.resolve();
    events.push('end:' + step.id);
    return { text: step.id === 'b' ? '' : step.id + ' result' };
  }, output => events.push('show:' + output));
  events.push('next phase');
  assert.deepEqual(events, [
    'start:a', 'end:a', 'show:a result', 'start:b', 'end:b',
    'start:c', 'end:c', 'show:c result', 'next phase'
  ]);
});
test('empty selection runs nothing and whitespace-only result is not shown', async () => {
  await runSelectedSteps([], async () => assert.fail('unexpected step'), () => assert.fail('unexpected output'));
  await runSelectedSteps(steps, async () => ({ text: ' ' }), () => assert.fail('unexpected output'));
});
test('a failed step stops execution and propagates failure to the caller', async () => {
  const executed: string[] = [];
  await assert.rejects(runSelectedSteps(steps, async step => {
    executed.push(step.id);
    throw new Error('provider failed');
  }, () => assert.fail('unexpected output')), /provider failed/);
  assert.deepEqual(executed, ['a']);
});
