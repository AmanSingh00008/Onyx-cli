import test from 'node:test';
import assert from 'node:assert/strict';
import {describeStep} from '../modes/plan/step-description.ts';
test('preview contains description and nonblank hint details',()=>{assert.deepEqual(describeStep({id:'1',title:'t',description:' Read files ',hints:['',' Tests only ']}),['Read files','Hint: Tests only']);assert.deepEqual(describeStep({id:'1',title:'t',description:'  '}),[]);});

test('keeps multiline descriptions and hints aligned in the preview',()=>{assert.deepEqual(describeStep({id:'1',title:'t',description:'Read files\r\n\r\nCheck output',hints:['Inspect logs\rAvoid secrets',' Run tests\nReview output ']}),['Read files','','Check output','Hint: Inspect logs','      Avoid secrets','Hint: Run tests','      Review output']);});
