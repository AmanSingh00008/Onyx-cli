import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { describeStep, planStepLabel } from '../modes/plan/step-description.ts';
import { resolvePlanSelection } from '../modes/plan/resolve-selection.ts';

// Exercise the real preview + selection entrypoints without terminal dependencies.
const source = readFileSync(new URL('../modes/plan/selection.ts', import.meta.url), 'utf8')
  .replace(/^import[\s\S]*?;\r?\n/gm, '')
  .replaceAll('export function ', 'function ')
  .replaceAll('export async function ', 'async function ');
const harness = `export default function(deps) {
  const { describeStep, planStepLabel, resolvePlanSelection, console, multiselect } = deps;
  const chalk = {green:x=>x, yellow:x=>x, red:x=>x, bold:x=>x, cyan:x=>x};
  const renderTerminalMarkdown = x=>x;
  const isCancel = x=>typeof x==='symbol';
  ${source}
  return {printPlan,selectSteps};
}`;
const {default:createSelection} = await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(harness,{mode:'strip'})).toString('base64'));

test('preview and picker display the same normalized labels without changing step identity', async () => {
  const lines: string[] = [];
  let options: Array<{value:string,label:string}> = [];
  const {printPlan,selectSteps} = createSelection({
    describeStep,planStepLabel,resolvePlanSelection,
    console:{log:(message:string)=>lines.push(message??'')},
    multiselect:async (input:{options:typeof options})=>{ options=input.options; return ['step-2']; },
  });
  const plan={goal:'test',steps:[{id:'step-1',title:' Read\r\nfiles ',description:'Inspect'},{id:'step-2',title:'  ',description:'Review'}]};
  printPlan(plan);
  assert.ok(lines.some(x=>x.includes('Read files')));
  assert.ok(lines.some(x=>x.includes('Untitled step (step-2)')));
  assert.deepEqual(await selectSteps(plan),[plan.steps[1]]);
  assert.deepEqual(options.map(({value,label})=>[value,label]),[['step-1','Read files'],['step-2','Untitled step (step-2)']]);
});
