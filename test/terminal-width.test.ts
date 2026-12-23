import test from 'node:test';
import assert from 'node:assert/strict';
import {terminalWidth} from '../tui/width.ts';
test('uses a bounded integer width and fallback for noninteractive output',()=>{for(const [value,expected] of [[undefined,80],[0,80],[-5,80],[NaN,80],[10,40],[81.9,81],[500,120]])assert.equal(terminalWidth(value),expected);});
