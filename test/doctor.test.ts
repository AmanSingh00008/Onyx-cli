import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnosticSummary } from '../doctor.ts';
test('reports presence, never credential values',()=>{const text=diagnosticSummary({bunVersion:'1.3.0',stdinTTY:true,stdoutTTY:true,env:{OPENROUTER_API_KEY:'secret-key',FIRECRAWL_API_KEY:' '}}).join('\n');assert.match(text,/Bun 1.3.0/);assert.match(text,/Interactive terminal: yes/);assert.match(text,/OPENROUTER_API_KEY: configured/);assert.match(text,/FIRECRAWL_API_KEY: not configured/);assert.doesNotMatch(text,/secret-key/);});
test('works in noninteractive or unsupported runtime',()=>{assert.match(diagnosticSummary({env:{}}).join('\n'),/Not running in Bun/);});
