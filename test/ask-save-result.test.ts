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
const confirm=async()=>{events.push(['confirm']);return true};
const defaultAgentConfig=()=>({tools:{}});
class ActionTracker {}
class ToolExecutor {
  createFile(filename, content){events.push(['stage',filename,content]); if(failure==='stage') throw Error('stage failed')}
  applyApprovedFromTracker(){events.push(['apply']); if(failure==='apply')throw Error('apply failed'); return {errors:saveErrors}}
  clearStaging(){events.push(['clear'])}
}
const getAgentModel=()=>({});
const createWebTools=()=>({});
const stepCountIs=()=>({});
const tool=x=>x;
const schema={describe:()=>schema,optional:()=>schema,default:()=>schema};
const z={object:()=>schema,string:()=>schema,boolean:()=>schema};
class ToolLoopAgent {async generate(){return {text:response}}}
const runApprovalFlow=async()=>{events.push(['review']);if(failure==='review')throw Error('review failed');return approve};
const markdownFilename=x=>x;
const formatAskMarkdown=(q,a)=>q+' '+a;
`;

async function run(errors, approved, failure = '', response = 'test answer') {
  // Each invocation has its own lexical stubs, without global console mutation.
  const harness = 'export default async function(saveErrors,approve,failure,response){const events=[];const logs=[];const console={log:x=>logs.push(x),error:x=>logs.push(x)};'+prelude+source.replace('export async function runAskMode()', 'async function runAskMode()')+';let error;try {await runAskMode()}catch(e){error=e.message}return {events,logs,error};}';
  const js=stripTypeScriptTypes(harness, {mode:'strip'});
  const {default:entry}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
  return entry(errors,approved,failure,response);
}

test('reports a successful approved save and clears staging', async () => {
  const {events,logs}=await run([],true);
  assert.deepEqual(events,[['confirm'],['stage','notes.md','test question test answer'],['review'],['apply'],['clear']]);
  assert.ok(logs.some(x=>x.includes('Answer saved to notes.md.')));
});

test('reports write errors without falsely claiming success or disclosing raw error details', async () => {
  const {events,logs}=await run(['permission denied: private path'],true);
  assert.deepEqual(events.map(x=>x[0]),['confirm','stage','review','apply','clear']);
  assert.ok(logs.some(x=>x.includes('Answer could not be saved')));
  assert.ok(!logs.some(x=>x.includes('Answer saved to')||x.includes('private path')));
});

test('an unapproved save never applies changes', async () => {
  const {events,logs}=await run([],false);
  assert.deepEqual(events.map(x=>x[0]),['confirm','stage','review','clear']);
  assert.ok(!logs.some(x=>x.includes('Answer saved to')));
});

test('failed staging clears staging before returning to the menu', async () => {
  const {events,logs,error}=await run([],true,'stage');
  assert.equal(error,'stage failed');
  assert.deepEqual(events.map(x=>x[0]),['confirm','stage','clear']);
  assert.ok(!logs.some(x=>x.includes('Answer saved to')));
});

test('failed review or apply clears staging exactly once', async () => {
  const review=await run([],true,'review');
  assert.equal(review.error,'review failed');
  assert.deepEqual(review.events.map(x=>x[0]),['confirm','stage','review','clear']);
  const apply=await run([],true,'apply');
  assert.equal(apply.error,'apply failed');
  assert.deepEqual(apply.events.map(x=>x[0]),['confirm','stage','review','apply','clear']);
  assert.ok(!apply.logs.some(x=>x.includes('Answer saved to')));
});

test('empty or whitespace-only model responses never open the save prompt', async () => {
  for (const response of ['', '  \n\t  ', null]) {
    const {events,logs,error}=await run([],true,'',response);
    assert.equal(error,undefined);
    assert.deepEqual(events,[]);
    assert.ok(logs.some(x=>x.includes('No answer was generated')));
    assert.ok(!logs.some(x=>x.includes('Answer saved to')));
  }
});
