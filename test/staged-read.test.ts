import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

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
  const disk=new Map([[path.join(root,'existing.md'),'original']]);
  const actions=[];
  const fs={
    existsSync:target=>disk.has(target),
    statSync:target=>({isFile:()=>disk.has(target),size:Buffer.byteLength(disk.get(target),'utf8')}),
    readFileSync:target=>disk.get(target),
  };
  const tracker={log:action=>actions.push(action)};
  const config={codebasePath:root,maxFileSizeToRead:16,excludePatterns:['.git'],tools:{allowFileCreation:true,allowFileModification:true}};
  const Executor=createExecutor({fs,path});
  return {executor:new Executor(tracker,config),disk,root,actions};
}

test('reads staged creates and modifications without altering the original filesystem',()=>{
  const {executor,disk,root,actions}=setup();
  assert.equal(executor.readFile('existing.md'),'original');
  executor.modifyFile('existing.md','updated');
  executor.createFile('new.md','draft');
  assert.equal(executor.readFile('existing.md'),'updated');
  assert.equal(executor.readFile('new.md'),'draft');
  assert.equal(disk.get(path.join(root,'existing.md')),'original');
  assert.equal(disk.has(path.join(root,'new.md')),false);
  assert.deepEqual(actions.filter(a=>a.status==='executed').map(a=>a.type),['code_analysis','code_analysis','code_analysis']);
});

test('staged deletes hide a physical file and clearing staging restores its original view',()=>{
  const {executor}=setup();
  executor.deleteFile('existing.md');
  assert.throws(()=>executor.readFile('existing.md'),/not found/);
  executor.clearStaging();
  assert.equal(executor.readFile('existing.md'),'original');
});

test('applies UTF-8 byte limits to staged files and preserves safe-path checks',()=>{
  const {executor}=setup();
  executor.createFile('large.md','漢'.repeat(6));
  assert.throws(()=>executor.readFile('large.md'),/too large/);
  assert.throws(()=>executor.readFile('../outside.md'),/escapes workspace/);
  assert.throws(()=>executor.readFile('.git/config'),/excluded/);
});
