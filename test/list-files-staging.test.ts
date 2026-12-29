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
const {default:createExecutor} = await import('data:text/javascript;base64,'+
  Buffer.from(stripTypeScriptTypes(harness,{mode:'transform'})).toString('base64'));

function setup() {
  const root=path.resolve('virtual-workspace');
  const dir=path.join(root,'src');
  const secret=path.join(root,'.git');
  const dirs=new Set([root,dir,secret]);
  const files=new Map([
    [path.join(root,'notes.md'),'old'],
    [path.join(dir,'gone.ts'),'delete me'],
    [path.join(secret,'config'),'hidden'],
  ]);
  const fs={
    existsSync:target=>dirs.has(target)||files.has(target),
    statSync:target=>({isDirectory:()=>dirs.has(target),isFile:()=>files.has(target)}),
    readdirSync:target=>[...dirs,...files.keys()].filter(p=>p!==target&&path.dirname(p)===target)
      .map(p=>({name:path.basename(p),isDirectory:()=>dirs.has(p)})),
    readFileSync:target=>files.get(target),
  };
  const actions=[];
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:action=>actions.push(action)},{codebasePath:root,excludePatterns:['.git'],tools:{allowFileCreation:true,allowFileModification:true,allowFolderCreation:true}});
  return {executor,files,dirs,root,actions};
}
test('root and subdirectory lists merge staged paths, hide deleted paths and preserve nonrecursive depth',()=>{
  const {executor,files,root}=setup();
  executor.deleteFile('src/gone.ts');
  executor.createFile('src/new.ts','draft');
  executor.modifyFile('notes.md','changed');
  executor.createFile('virtual/sub/new.txt','draft');
  assert.equal(executor.listFiles('.',false),'notes.md\nsrc/\nvirtual/');
  assert.equal(executor.listFiles('.',true),'notes.md\nsrc/\nsrc/new.ts\nvirtual/\nvirtual/sub/\nvirtual/sub/new.txt');
  assert.equal(executor.listFiles('src',true),'new.ts');
  assert.equal(executor.listFiles('virtual',false),'sub/');
  assert.equal(executor.listFiles('virtual/sub',true),'new.txt');
  assert.equal(executor.listFiles('virtual/sub/new.txt',false),'virtual/sub/new.txt');
  assert.throws(()=>executor.listFiles('src/gone.ts',false),/not found/);
  assert.equal(files.get(path.join(root,'src/gone.ts')),'delete me');
  assert.equal(files.has(path.join(root,'src/new.ts')),false);
});
test('explicitly staged empty folders and ancestors appear until staging is cleared',()=>{
  const {executor,dirs,root}=setup();
  executor.createFolder('fresh/empty');
  assert.equal(executor.listFiles('fresh',true),'empty/');
  assert.equal(executor.listFiles('fresh/empty',true),'(empty)');
  assert.equal(executor.listFiles('.',true),'fresh/\nfresh/empty/\nnotes.md\nsrc/\nsrc/gone.ts');
  assert.equal(dirs.has(path.join(root,'fresh')),false);
  executor.clearStaging();
  assert.throws(()=>executor.listFiles('fresh',true),/not found/);
  assert.equal(executor.listFiles('.',true),'notes.md\nsrc/\nsrc/gone.ts');
});
test('create-then-delete disappears; deleted-then-recreate is visible and exclusions remain enforced',()=>{
  const {executor,actions}=setup();
  executor.createFile('transient/note.md','draft');
  executor.deleteFile('transient/note.md');
  assert.throws(()=>executor.listFiles('transient',true),/not found/);
  executor.deleteFile('notes.md');
  executor.createFile('notes.md','replacement');
  assert.equal(executor.listFiles('notes.md',false),'notes.md');
  assert.throws(()=>executor.listFiles('.git',true),/excluded/);
  assert.throws(()=>executor.createFolder('../outside'),/escapes workspace/);
  assert.throws(()=>executor.listFiles('../outside',true),/escapes workspace/);
  assert.equal(actions.find(a=>a.details.toolName==='list_files').type,'code_analysis');
});

test('codebase analysis counts effective files and folders including staged-only paths',()=>{
  const {executor,actions}=setup();
  executor.deleteFile('src/gone.ts');
  executor.createFile('src/new.ts','draft');
  executor.createFile('virtual/sub/new.txt','draft');
  executor.createFolder('empty/nested');
  assert.equal(executor.analyzeCodebase('.'),'Files: 3 | Directories: 5');
  assert.equal(executor.analyzeCodebase('virtual'),'Files: 1 | Directories: 1');
  assert.equal(executor.analyzeCodebase('empty/nested'),'Files: 0 | Directories: 0');
  assert.equal(executor.analyzeCodebase('src/new.ts'),'Files: 1 | Directories: 0');
  assert.throws(()=>executor.analyzeCodebase('src/gone.ts'),/not found/);
  assert.throws(()=>executor.analyzeCodebase('.git'),/excluded/);
  assert.equal(actions.filter(a=>a.details.toolName==='list_files').length,0);
  assert.equal(actions.filter(a=>a.details.toolName==='analyze_codebase').length,4);
  assert.equal(actions.find(a=>a.details.toolName==='analyze_codebase').type,'code_analysis');
  executor.clearStaging();
  assert.equal(executor.analyzeCodebase('.'),'Files: 2 | Directories: 1');
});
