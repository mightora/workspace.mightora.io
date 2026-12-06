import test from 'node:test';
import assert from 'node:assert/strict';
import {validPath,readFile,writeFile,createDirectory} from '../src/linux-files.js';
test('accept ordinary nested relative file paths',()=>{
  for(const p of ['notes.txt','scripts/my script.sh','.profile','src/test-1.js','a+b@c'])assert.equal(validPath(p),true,p);
});
test('reject absolute, ambiguous, traversal and shell-special paths',()=>{
  for(const p of ['','/etc/passwd','..','a/../b','a//b','a/./b','a;id','a\\b','a\nb','a\0b','a%2fb','a'.repeat(241)])assert.equal(validPath(p),false,p);
});
test('reject invalid paths, file sizes and missing version before guest invocation',async()=>{
  const vm={exec(){throw Error('guest should not be called');}};
  await assert.rejects(readFile(vm,'../a'),/relative workspace path/);
  await assert.rejects(createDirectory(vm,'/data'),/relative workspace path/);
  await assert.rejects(writeFile(vm,'a','hello',null),/Open the file before saving/);
  await assert.rejects(writeFile(vm,'a','x'.repeat(1048577),'missing'),/1 MiB/);
  await assert.rejects(writeFile(vm,'a','x\0y','missing'),/UTF-8/);
});
