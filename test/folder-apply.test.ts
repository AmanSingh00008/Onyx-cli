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
  const created=[];
  const actions=[];
  const fs={mkdirSync:(target,options)=>{
    if(target===path.join(root,'denied')) throw Error('mkdir failed');
    created.push({target,options});
  }};
  const tracker={log:action=>actions.push(action),getActions:()=>actions};
  const config={codebasePath:root,excludePatterns:[],tools:{allowFolderCreation:true}};
  const Executor=createExecutor({fs,path});
  return {executor:new Executor(tracker,config),root,created,actions};
}

test('a folder-only approval creates the requested directory and nothing before approval',()=>{
  const {executor,root,created,actions}=setup();
  assert.equal(executor.createFolder('src/components'),'Staged folder: src/components');
  assert.deepEqual(created,[]);
  assert.equal(actions[0].type,'folder_create');
  assert.deepEqual(executor.applyApprovedFromTracker(),{errors:[]});
  assert.deepEqual(created,[]);
  actions[0].status='approved';
  assert.deepEqual(executor.applyApprovedFromTracker(),{errors:[]});
  assert.deepEqual(created,[{target:path.join(root,'src/components'),options:{recursive:true}}]);
});

test('rejected folder actions remain unapplied and a mkdir error is reported',()=>{
  const {executor,created,actions}=setup();
  executor.createFolder('rejected');
  executor.createFolder('denied');
  actions[0].status='rejected';
  actions[1].status='approved';
  const result=executor.applyApprovedFromTracker();
  assert.deepEqual(created,[]);
  assert.equal(result.errors.length,1);
  assert.match(result.errors[0],/mkdir failed/);
});
