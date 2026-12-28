import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Exercise the same before/after composer used by Review one by one.
// No terminal prompt or diff package is needed to test the snapshot logic.
const source = readFileSync(new URL('../modes/agent/diff-view.ts', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '');
const {composeBeforeAfter} = await import('data:text/javascript;base64,'+
  Buffer.from(stripTypeScriptTypes(source,{mode:'transform'})).toString('base64'));

const action = (type: string, before?: string, after?: string) => ({ type, details: {before, after} });

test('review shows the original contents when an edited file is then deleted',()=>{
  assert.deepEqual(composeBeforeAfter([
    action('file_modify','original','intermediate'),
    action('file_modify','intermediate','latest'),
    action('file_delete','latest'),
  ]),{before:'original',after:''});
});
test('review of a create then delete does not depict existing content removal',()=>{
  assert.deepEqual(composeBeforeAfter([
    action('file_create',undefined,'temporary'),
    action('file_delete','temporary'),
  ]),{before:'',after:''});
});
test('existing delete-then-recreate and ordinary update keep the original snapshot',()=>{
  assert.deepEqual(composeBeforeAfter([
    action('file_delete','old'), action('file_create',undefined,'new'),
  ]),{before:'old',after:'new'});
  assert.deepEqual(composeBeforeAfter([
    action('file_modify','old','next'),
  ]),{before:'old',after:'next'});
});
