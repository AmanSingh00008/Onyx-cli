import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownFilename, formatAskMarkdown } from '../modes/ask/export.ts';
test('normalizes names used by the save prompt',()=>{assert.equal(markdownFilename('  notes.md  '),'notes.md');assert.equal(markdownFilename('a.md'),'a.md');assert.equal(markdownFilename('A notes.md'),'A notes.md');assert.equal(markdownFilename('My notes.MD'),'My notes.MD');});
test('rejects path traversal, hidden names, controls and reserved devices',()=>{for(const bad of ['../readme.md','folder/readme.md','folder\\readme.md','a:b.md','CON.md','.md','a\n.md','notes.txt','x'.repeat(121)+'.md',''])assert.throws(()=>markdownFilename(bad));});
test('rejects invisible formatting characters and device-name variants',()=>{for(const bad of ['a\u007f.md','a\u202e.md','a\u200b.md','CON .md','COM¹.md','LPT².md'])assert.throws(()=>markdownFilename(bad));assert.equal(markdownFilename('नोट्स.md'),'नोट्स.md');});

test('quotes each line of a question while retaining fenced answer code',()=>{
 assert.equal(formatAskMarkdown('  # heading\r\n\r\nnext','\n```js\n1+1\n```\n'), '# Ask Mode\n\n## Question\n\n> # heading\n> \n> next\n\n## Answer\n\n```js\n1+1\n```\n');
});

test('rejects filenames that exceed a portable byte budget',()=>{
 assert.throws(()=>markdownFilename('漢'.repeat(80)+'.md'));
 assert.equal(markdownFilename('漢'.repeat(70)+'.md'),'漢'.repeat(70)+'.md');
});
test('quotes CR-only line breaks so the question remains a blockquote',()=>{
 assert.equal(formatAskMarkdown('one\rtwo','answer'),'# Ask Mode\n\n## Question\n\n> one\n> two\n\n## Answer\n\nanswer\n');
});
