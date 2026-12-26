import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Run the real Ask entry point with dependency-free fake prompts and executor.
// This isolates the post-approval save flow; no provider calls or file mutations.
const source = readFileSync(new URL('../modes/ask/orchestrator.ts', import.meta.url), 'utf8')
  .replace(/^import[\s\S]*?;\r?\n/gm, '');
const prelude = `
const chalk={bold:x=>x,red:x=>x,green:x=>x};
const renderTerminalMarkdown=x=>x;
const isCancel=()=>false;
let textCount=0;
const text=async()=>textCount++===0?'test question':'notes.md';
const confirm=async()=>true;
const defaultAgentConfig=()=>({tools:{}});
class ActionTracker {}
class ToolExecutor {
  createFile(filename, content){events.push(['stage',filename,content])}
  applyApprovedFromTracker(){events.push(['apply']); return {errors:saveErrors}}
  clearStaging(){events.push(['clear'])}
}
const getAgentModel=()=>({});
const createWebTools=()=>({});
const stepCountIs=()=>({});
const tool=x=>x;
const schema={describe:()=>schema,optional:()=>schema,default:()=>schema};
const z={object:()=>schema,string:()=>schema,boolean:()=>schema};
class ToolLoopAgent {async generate(){return {text:'test answer'}}}
const runApprovalFlow=async()=>{events.push(['review']);return approve};
const markdownFilename=x=>x;
const formatAskMarkdown=(q,a)=>q+' '+a;
`;

async function run(errors, approved) {
  // Each invocation has its own lexical stubs, without global console mutation.
  const harness = 'export default async function(saveErrors,approve){const events=[];const logs=[];const console={log:x=>logs.push(x),error:x=>logs.push(x)};'+prelude+source.replace('export async function runAskMode()', 'async function runAskMode()')+';await runAskMode();return {events,logs};}';
  const js=stripTypeScriptTypes(harness, {mode:'strip'});
  const {default:entry}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
  return entry(errors,approved);
}

test('reports a successful approved save and clears staging', async () => {
  const {events,logs}=await run([],true);
  assert.deepEqual(events,[['stage','notes.md','test question test answer'],['review'],['apply'],['clear']]);
  assert.ok(logs.some(x=>x.includes('Answer saved to notes.md.')));
});

test('reports write errors without falsely claiming success or disclosing raw error details', async () => {
  const {events,logs}=await run(['permission denied: private path'],true);
  assert.deepEqual(events.map(x=>x[0]),['stage','review','apply','clear']);
  assert.ok(logs.some(x=>x.includes('Answer could not be saved')));
  assert.ok(!logs.some(x=>x.includes('Answer saved to')||x.includes('private path')));
});

test('an unapproved save never applies changes', async () => {
  const {events,logs}=await run([],false);
  assert.deepEqual(events.map(x=>x[0]),['stage','review','clear']);
  assert.ok(!logs.some(x=>x.includes('Answer saved to')));
});
