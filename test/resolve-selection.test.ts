import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlanSelection } from '../modes/plan/resolve-selection.ts';
const steps=['a','b','c'].map(id=>({id,title:id,description:id}));
test('keeps original order, ignores unknown IDs and does not repeat picks',()=>{
 assert.deepEqual(resolvePlanSelection(steps,['c','a','c','unknown']),[steps[0],steps[2]]);
 assert.deepEqual(resolvePlanSelection(steps,Symbol('cancel')),[]);
});
test('rejects ambiguous duplicated step IDs',()=>{
 assert.throws(()=>resolvePlanSelection([steps[0],steps[0]],['a']),/Duplicate/);
});
