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
  const file=path.join(root,'notes.md');
  const binary=path.join(root,'photo.png');
  const disk=new Map([[file,'hello world'],[binary,'hello']]);
  const reads:string[]=[];
  const fs={
    existsSync:target=>target===root||disk.has(target),
    statSync:target=>({isDirectory:()=>target===root}),
    readdirSync:()=>[...disk.keys()].map(key=>({name:path.basename(key),isDirectory:()=>false})),
    readFileSync:target=>{reads.push(target); return disk.get(target);}
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,excludePatterns:['.git'],tools:{}});
  return {executor,reads,file,binary};
}

test('direct-file search applies both filename and content queries',()=>{
  const {executor,reads,file}=setup();
  assert.equal(executor.searchFiles('notes.md','*.ts','hello'),'(no matches)');
  assert.deepEqual(reads,[]);
  assert.equal(executor.searchFiles('notes.md','*.md','missing'),'(no matches)');
  assert.equal(executor.searchFiles('notes.md','*.md','hello'),'notes.md');
  assert.deepEqual(reads,[file,file]);
});

test('direct-file and directory queries have consistent filtering and avoid binary text reads',()=>{
  const {executor,reads,file}=setup();
  assert.equal(executor.searchFiles('photo.png','*','hello'),'(no matches)');
  assert.deepEqual(reads,[]);
  assert.equal(executor.searchFiles('.','*','hello'),'notes.md');
  assert.deepEqual(reads,[file]);
  assert.equal(executor.searchFiles('photo.png','*.png'),'photo.png');
});

test('globstar matches root files as well as nested files',()=>{
  const root=path.resolve('virtual-workspace');
  const nested=path.join(root,'src');
  const deeper=path.join(nested,'lib');
  const files=[path.join(root,'root.ts'),path.join(nested,'index.ts'),path.join(deeper,'util.ts')];
  const dirs=new Set([root,nested,deeper]);
  const fs={
    existsSync:target=>dirs.has(target)||files.includes(target),
    statSync:target=>({isDirectory:()=>dirs.has(target)}),
    readdirSync:dir=>[...dirs,...files].filter(p=>p!==dir&&path.dirname(p)===dir)
      .map(p=>({name:path.basename(p),isDirectory:()=>dirs.has(p)}))
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,excludePatterns:['.git'],tools:{}});
  assert.equal(executor.searchFiles('.','**/*.ts'),['root.ts','src/index.ts','src/lib/util.ts'].join('\n'));
  assert.equal(executor.searchFiles('.','src/**/*.ts'),['src/index.ts','src/lib/util.ts'].join('\n'));
  assert.equal(executor.searchFiles('.','src/*.ts'),'src/index.ts');
  assert.equal(executor.searchFiles('.','src?index.ts'),'(no matches)');
});
test('literal regex characters and wildcard marker text have no special meaning',()=>{
  const root=path.resolve('virtual-workspace');
  const files=['[draft].md','§§.md','not.md'].map(name=>path.join(root,name));
  const fs={existsSync:target=>target===root||files.includes(target),
    statSync:target=>({isDirectory:()=>target===root}),
    readdirSync:()=>files.map(p=>({name:path.basename(p),isDirectory:()=>false}))};
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,excludePatterns:[],tools:{}});
  assert.equal(executor.searchFiles('.','[draft].md'),'[draft].md');
  assert.equal(executor.searchFiles('.','§§.md'),'§§.md');
});
