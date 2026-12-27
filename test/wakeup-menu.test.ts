import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';

const source = readFileSync(new URL('../tui/wakeup.ts', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export async function', 'async function');
const script = `export default function({select,isCancel,runcliMode,console,process}) {
  ${source}
  return runwakeup;
}`;
const {default:createWakeup} = await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(script,{mode:'strip'})).toString('base64'));

test('explicit exit and cancellation return control without a forced process exit', async () => {
  for (const pick of ['exit', Symbol('cancel')]) {
    const messages=[];
    let calls=0;
    const run = createWakeup({
      select: async()=>{calls++; if(calls>1) throw Error('unexpected reprompt'); return pick;},
      isCancel: value=>typeof value==='symbol',
      console:{log:s=>messages.push(s)},
      runcliMode:async()=>{throw Error('unexpected CLI')},
      process:{exit:()=>{throw Error('forced exit')}},
    });
    await run();
    assert.equal(calls,1);
    assert.equal(messages.at(-1),'Exiting...');
  }
});
test('returns to menu after CLI and truthfully describes unimplemented Telegram option', async () => {
  const picks=['telegram','cli','exit'];
  const messages=[];
  let cliCalls=0;
  const run = createWakeup({
    select:async()=>picks.shift(),
    isCancel:()=>false,
    console:{log:s=>messages.push(s)},
    runcliMode:async()=>{cliCalls++},
    process:{exit:()=>{throw Error('forced exit')}},
  });
  await run();
  assert.equal(cliCalls,1);
  assert.equal(picks.length,0);
  assert.ok(messages.some(s=>s.includes('not implemented yet')));
  assert.equal(messages.at(-1),'Exiting...');
});
