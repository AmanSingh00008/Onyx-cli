import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedExecution} from '../modes/plan/confirmation.ts';
test('execution starts only for literal affirmation',()=>{assert.equal(confirmedExecution(true),true);for(const value of [false,Symbol('cancel'),null,undefined,1,'yes'])assert.equal(confirmedExecution(value),false);});
