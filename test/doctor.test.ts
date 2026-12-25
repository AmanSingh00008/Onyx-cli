import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnosticSummary, interactiveTerminal } from '../doctor.ts';
test('reports presence, never credential values',()=>{const text=diagnosticSummary({bunVersion:'1.3.0',stdinTTY:true,stdoutTTY:true,env:{OPENROUTER_API_KEY:'secret-key',FIRECRAWL_API_KEY:' '}}).join('\n');assert.match(text,/Bun 1.3.0/);assert.match(text,/Interactive terminal: yes/);assert.match(text,/OPENROUTER_API_KEY: configured/);assert.match(text,/FIRECRAWL_API_KEY: not configured/);assert.doesNotMatch(text,/secret-key/);});
test('works in noninteractive or unsupported runtime',()=>{assert.match(diagnosticSummary({env:{}}).join('\n'),/Not running in Bun/);});

test('identifies which stream prevents interactive use',()=>{const output=diagnosticSummary({stdinTTY:true,stdoutTTY:false,env:{}});assert.ok(output.includes('Interactive terminal: no'));assert.ok(output.includes('Standard input: terminal'));assert.ok(output.includes('Standard output: redirected or unavailable'));const input=diagnosticSummary({stdinTTY:false,stdoutTTY:true,env:{}});assert.ok(input.includes('Standard input: redirected or unavailable'));assert.ok(input.includes('Standard output: terminal'));});


test('interactive menu requires both input and output terminals',()=>{
  assert.equal(interactiveTerminal(true,true),true);
  for(const [stdin,stdout] of [[false,true],[true,false],[undefined,true],[true,undefined],[undefined,undefined]]) {
    assert.equal(interactiveTerminal(stdin,stdout), false);
  }
});
