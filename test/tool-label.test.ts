import test from 'node:test';
import assert from 'node:assert/strict';
import {safeToolLabel} from '../modes/agent/tool-label.ts';
test('retains recognizable names and strips unexpected terminal/control characters',()=>{assert.equal(safeToolLabel('read_file'),'read_file');for(const bad of ['','bad\u001b[0m','a b','x'.repeat(81),123])assert.equal(safeToolLabel(bad),'tool');});
