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
    statSync:target=>({isDirectory:()=>target===root,isFile:()=>disk.has(target),size:Buffer.byteLength(disk.get(target) ?? "")}),
    readdirSync:()=>[...disk.keys()].map(key=>({name:path.basename(key),isDirectory:()=>false})),
    readFileSync:target=>{reads.push(target); return disk.get(target);}
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,maxFileSizeToRead:1024,excludePatterns:['.git'],tools:{}});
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

test('content search skips oversized and nonregular entries but still matches their names',()=>{
  const root=path.resolve('virtual-workspace');
  const files=new Map([
    [path.join(root,'small.txt'),{size:5,isFile:true}],
    [path.join(root,'large.txt'),{size:100,isFile:true}],
    [path.join(root,'pipe.txt'),{size:0,isFile:false}],
  ]);
  const reads:string[]=[];
  const fs={
    existsSync:target=>target===root||files.has(target),
    statSync:target=>({isDirectory:()=>target===root,isFile:()=>files.get(target)?.isFile??false,size:files.get(target)?.size??0}),
    readdirSync:()=>[...files.keys()].map(p=>({name:path.basename(p),isDirectory:()=>false})),
    readFileSync:target=>{reads.push(target);return 'hello';}
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,maxFileSizeToRead:5,excludePatterns:[],tools:{}});
  assert.equal(executor.searchFiles('.','*.txt','hello'),'small.txt');
  assert.equal(executor.searchFiles('large.txt','*.txt','hello'),'(no matches)');
  assert.equal(executor.searchFiles('pipe.txt','*.txt','hello'),'(no matches)');
  assert.deepEqual(reads,[path.join(root,'small.txt')]);
  assert.equal(executor.searchFiles('.','*.txt'),'large.txt\npipe.txt\nsmall.txt');
});

test('search reflects staged creations, edits and deletions without reading stale text',()=>{
  const root=path.resolve('virtual-workspace');
  const notes=path.join(root,'notes.md');
  const gone=path.join(root,'gone.md');
  const dir=path.join(root,'src');
  const disk=new Map([[notes,'old text'],[gone,'hello gone']]);
  const fs={
    existsSync:target=>target===root||target===dir||disk.has(target),
    statSync:target=>({isDirectory:()=>target===root||target===dir,isFile:()=>disk.has(target),size:Buffer.byteLength(disk.get(target)??'')}),
    readdirSync:target=>target===root?[...disk.keys(),dir].map(p=>({name:path.basename(p),isDirectory:()=>p===dir})):[],
    readFileSync:target=>disk.get(target)
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,maxFileSizeToRead:30,excludePatterns:['.git'],tools:{allowFileCreation:true,allowFileModification:true}});
  executor.modifyFile('notes.md','hello new');
  executor.deleteFile('gone.md');
  executor.createFile('src/new.md','hello staged');
  executor.createFile('src/big.md','hello '+ 'x'.repeat(30));
  executor.createFile('scratch/new.txt','hello virtual');
  assert.equal(executor.searchFiles('scratch','*.txt','hello'),'scratch/new.txt');
  assert.equal(executor.searchFiles('./','*.txt','hello'),'scratch/new.txt');
  assert.equal(executor.searchFiles('.','*.md','hello'),'notes.md\nsrc/new.md');
  assert.equal(executor.searchFiles('.','*.md','old text'),'(no matches)');
  assert.equal(executor.searchFiles('src','*.md','hello'),'src/new.md');
  assert.equal(executor.searchFiles('src/new.md','*.md','hello'),'src/new.md');
  assert.equal(executor.searchFiles('gone.md','*'),'(no matches)');
  assert.equal(executor.searchFiles('.','*.md'),'notes.md\nsrc/big.md\nsrc/new.md');
  executor.clearStaging();
  assert.equal(executor.searchFiles('.','*.md','hello'),'gone.md');
});

test('empty staged folders and their implicit parent paths are searchable before approval',()=>{
  const root=path.resolve('virtual-workspace');
  const reads:string[]=[];
  const fs={
    existsSync:target=>target===root,
    statSync:target=>({isDirectory:()=>target===root,isFile:()=>false}),
    readdirSync:()=>[],
    readFileSync:target=>{reads.push(target);throw Error('Unexpected read');}
  };
  const Executor=createExecutor({fs,path});
  const executor=new Executor({log:()=>{}},{codebasePath:root,maxFileSizeToRead:1024,excludePatterns:['.git'],
    tools:{allowFolderCreation:true,allowFileCreation:true}});
  assert.throws(()=>executor.searchFiles('draft','*.md'),/root not found/);
  executor.createFolder('draft/review');
  assert.equal(executor.searchFiles('draft','*.md'),'(no matches)');
  assert.equal(executor.searchFiles('draft/review','*','hello'),'(no matches)');
  executor.createFile('draft/review/notes.md','hello staged');
  assert.equal(executor.searchFiles('draft','*.md','hello'),'draft/review/notes.md');
  assert.equal(executor.searchFiles('draft/review','*.md'),'draft/review/notes.md');
  assert.deepEqual(reads,[]);
  executor.clearStaging();
  assert.throws(()=>executor.searchFiles('draft','*.md'),/root not found/);
});
