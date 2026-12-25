import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPrompt} from '../modes/plan/step-prompt.ts';
test('includes descriptions, research hints and complexity',()=>{assert.equal(stepPrompt(' goal ',{id:'s1',title:'Read',description:'Inspect API',hints:['Keep tests local'],complexity:'low'}),'Goal: goal\nStep: Read\nInspect API\nHints:\n- Keep tests local\nEstimated complexity: low');});
test('omits absent optional sections',()=>{assert.equal(stepPrompt('g',{id:'1',title:'t',description:'d'}),'Goal: g\nStep: t\nd');});
test('normalizes whitespace and omits blank details as the preview does',()=>{assert.equal(stepPrompt(' goal ',{id:'s',title:' Read ',description:' ',hints:[' ',' Keep tests local ']}),'Goal: goal\nStep: Read\nHints:\n- Keep tests local');assert.equal(stepPrompt('g',{id:'s',title:'t',description:' ',hints:[' ']}),'Goal: g\nStep: t');});

test('multiline hints stay within their own bullet rather than appearing as new instructions', () => {
  const step = {id:'s', title:'Inspect', description:'Check logs', hints:['first\r\nthen verify', 'second\rline', 'third\nline']};
  assert.equal(stepPrompt('g', step), 'Goal: g\nStep: Inspect\nCheck logs\nHints:\n- first\n  then verify\n- second\n  line\n- third\n  line');
});
