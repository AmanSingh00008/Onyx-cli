import test from 'node:test';
import assert from 'node:assert/strict';
import {describeStep,planStepLabel} from '../modes/plan/step-description.ts';
test('preview contains description and nonblank hint details',()=>{assert.deepEqual(describeStep({id:'1',title:'t',description:' Read files ',hints:['',' Tests only ']}),['Read files','Hint: Tests only']);assert.deepEqual(describeStep({id:'1',title:'t',description:'  '}),[]);});

test('keeps multiline descriptions and hints aligned in the preview',()=>{assert.deepEqual(describeStep({id:'1',title:'t',description:'Read files\r\n\r\nCheck output',hints:['Inspect logs\rAvoid secrets',' Run tests\nReview output ']}),['Read files','','Check output','Hint: Inspect logs','      Avoid secrets','Hint: Run tests','      Review output']);});

test('uses a stable one-line label for multiline or empty generated titles', () => {
  assert.equal(planStepLabel({id:'step-1',title:'  Inspect\r\nfiles \t now ',description:''}), 'Inspect files now');
  assert.equal(planStepLabel({id:'step-2',title:'\u0000\n',description:''}), 'Untitled step (step-2)');
  assert.equal(planStepLabel({id:'step-3',title:'Read\u001b[2J file',description:''}), 'Read [2J file');
});
test('removes embedded terminal controls from preview details but preserves line structure', () => {
  assert.deepEqual(describeStep({id:'1',title:'t',description:'Read\u001b[2J\nVerify',hints:['\u0007Inspect']}), ['Read[2J','Verify','Hint: Inspect']);
});
