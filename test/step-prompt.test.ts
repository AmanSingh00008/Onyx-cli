import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPrompt} from '../modes/plan/step-prompt.ts';
test('includes descriptions, research hints and complexity',()=>{assert.equal(stepPrompt(' goal ',{id:'s1',title:'Read',description:'Inspect API',hints:['Keep tests local'],complexity:'low'}),'Goal: goal\nStep: Read\nInspect API\nHints:\n- Keep tests local\nEstimated complexity: low');});
test('omits absent optional sections',()=>{assert.equal(stepPrompt('g',{id:'1',title:'t',description:'d'}),'Goal: g\nStep: t\nd');});
