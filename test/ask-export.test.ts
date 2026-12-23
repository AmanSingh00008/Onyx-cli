import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownFilename } from '../modes/ask/export.ts';
test('normalizes names used by the save prompt',()=>{assert.equal(markdownFilename('  notes.md  '),'notes.md');assert.equal(markdownFilename('a.md'),'a.md');assert.equal(markdownFilename('A notes.md'),'A notes.md');assert.equal(markdownFilename('My notes.MD'),'My notes.MD');});
test('rejects path traversal, hidden names, controls and reserved devices',()=>{for(const bad of ['../readme.md','folder/readme.md','folder\\readme.md','a:b.md','CON.md','.md','a\n.md','notes.txt','x'.repeat(121)+'.md',''])assert.throws(()=>markdownFilename(bad));});
