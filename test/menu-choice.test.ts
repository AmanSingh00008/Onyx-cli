import test from 'node:test';
import assert from 'node:assert/strict';
import { runMenuChoice } from '../modes/menu-choice.ts';

test('runs only the selected mode and waits for it to finish', async () => {
  const events: string[] = [];
  const handlers = {
    ask: async () => { events.push('start'); await Promise.resolve(); events.push('finish'); },
    plan: async () => { events.push('unexpected'); },
  };
  await runMenuChoice('ask', handlers, message => events.push(message));
  assert.deepEqual(events, ['start','finish']);
});
test('reports failures without exposing raw provider messages', async () => {
  const messages: string[] = [];
  await runMenuChoice('ask', { ask: async () => { throw new Error('provider request details'); } }, message => messages.push(message));
  assert.equal(messages.length, 1);
  assert.match(messages[0], /Returned to the menu/);
  assert.doesNotMatch(messages[0], /provider request details/);
});
test('rejects unknown and inherited property names', async () => {
  const messages: string[] = [];
  const handlers = { ask: async () => { throw new Error('not selected'); } };
  for (const mode of ['none','constructor','toString']) await runMenuChoice(mode, handlers, message => messages.push(message));
  assert.deepEqual(messages, ['Invalid mode','Invalid mode','Invalid mode']);
});
