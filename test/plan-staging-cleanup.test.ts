import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Isolate the real mode entrypoint with fake prompts, model and executor.
// No staged action is actually executed or sent to a provider.
const source = readFileSync(new URL('../modes/plan/orchestrator.ts', import.meta.url), 'utf8')
  .replace(/^import[\s\S]*?;\r?\n/gm, '')
  .replace('export async function runPlanMode()', 'async function runPlanMode()');
const prelude = `
const chalk = { bold: x=>x, red:x=>x, green:x=>x };
const text = async () => 'goal';
const confirm = async () => true;
const isCancel = () => false;
const generatePlan = async () => ({goal:'goal',steps:[{title:'first'},{title:'second'}]});
const printPlan = () => {};
const selectSteps = async plan => plan.steps;
const confirmedExecution = value => value;
const defaultAgentConfig = () => ({});
class ActionTracker {}
class ToolExecutor {
  applyApprovedFromTracker() { events.push('apply'); if(failure==='apply') throw Error('apply failed'); return {errors: []}; }
  clearStaging() { events.push('clear'); }
}
const createAgentTools = () => ({});
const createWebTools = () => ({});
const renderTerminalMarkdown = x => x;
const getAgentModel = () => ({});
const stepCountIs = () => ({});
const stepPrompt = (goal,step) => step.title;
const planStepLabel = step => step.title;
const runSelectedSteps = async (steps,run,show) => { for(const step of steps){ const result=await run(step); if(result.text)show(result.text); } };
class ToolLoopAgent {
  async generate({prompt}) { events.push('step:'+prompt); if(failure===prompt)throw Error('step failed'); return {text:prompt}; }
}
const runApprovalFlow = async () => {events.push('review'); if(failure==='review')throw Error('review failed'); return approve;};
const console = {log:()=>{}};
`;
async function run(failure, approve) {
  const harness = 'export default async function(failure,approve){const events=[];'+prelude+source+
    ';let error;try {await runPlanMode()}catch(e){error=e.message}return {events,error};}';
  const js=stripTypeScriptTypes(harness,{mode:'strip'});
  const {default:entry}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
  return entry(failure,approve);
}
test('a failure in a later step clears earlier staged work and skips approval', async () => {
  assert.deepEqual(await run('second',true),{events:['step:first','step:second','clear'],error:'step failed'});
});
test('approval exception discards staging without applying', async () => {
  assert.deepEqual(await run('review',true),{events:['step:first','step:second','review','clear'],error:'review failed'});
});
test('declined review clears staging exactly once', async () => {
  assert.deepEqual(await run('',false),{events:['step:first','step:second','review','clear'],error:undefined});
});
test('a successful or failing apply clears staging exactly once', async () => {
  const events=['step:first','step:second','review','apply','clear'];
  assert.deepEqual(await run('',true),{events,error:undefined});
  assert.deepEqual(await run('apply',true),{events,error:'apply failed'});
});
