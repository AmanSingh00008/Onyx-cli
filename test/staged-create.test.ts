import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Test the real executor with an isolated fake filesystem. No shell, file
// mutation or provider is invoked by these tests.
const source = readFileSync(new URL('../modes/agent/tool-executor.ts', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export class ToolExecutor', 'class ToolExecutor');
const harness = `export default function({fs,path}) {
  const spawnSync=()=>{throw Error('Unexpected shell')};
  ${source}
  return ToolExecutor;
}`;
const {default: createExecutor} = await import('data:text/javascript;base64,'+
  Buffer.from(stripTypeScriptTypes(harness,{mode:'transform'})).toString('base64'));

function setup() {
  const root=path.resolve('virtual-workspace');
  const actions=[];
  const tracker={log:action=>actions.push(action),getActions:()=>actions};
  const fs={existsSync:()=>false};
  const config={codebasePath:root,maxFileSizeToRead:1000,excludePatterns:[],
    tools:{allowFileCreation:true,allowFileModification:true}};
  const Executor=createExecutor({fs,path});
  return {executor:new Executor(tracker,config),actions};
}

test('a second create cannot overwrite a staged file through an equivalent path',()=>{
  const {executor,actions}=setup();
  assert.equal(executor.createFile('src/new.txt','first'),'Staged new file: src/new.txt');
  assert.throws(()=>executor.createFile('./src/new.txt','second'),/already exists/);
  assert.equal(executor.readFile('src/new.txt'),'first');
  assert.equal(actions.filter(a=>a.type==='file_create').length,1);
});
test('a staged deletion allows explicitly creating the file again',()=>{
  const {executor,actions}=setup();
  executor.createFile('note.txt','first');
  executor.deleteFile('note.txt');
  executor.createFile('./note.txt','replacement');
  assert.equal(executor.readFile('note.txt'),'replacement');
  assert.equal(actions.filter(a=>a.type==='file_create').length,2);
});
