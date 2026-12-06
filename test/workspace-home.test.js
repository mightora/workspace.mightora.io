import test from 'node:test';
import assert from 'node:assert/strict';
import {readRecent,recordRecent,CHOICES} from '../src/workspace-home.js';
const storage=()=>{let value;return {getItem:()=>value,setItem:(_k,v)=>{value=v;}};};
test('recent workspaces are deduplicated and preserve only supported IDs',()=>{const s=storage();recordRecent(s,'essential');recordRecent(s,'image-mightora-web');recordRecent(s,'essential');recordRecent(s,'unknown');assert.deepEqual(readRecent(s),['essential','image-mightora-web']);assert.equal(CHOICES.length,5);});
test('invalid or unavailable recent storage does not prevent launch',()=>{assert.deepEqual(readRecent({getItem:()=>'{bad'}),[]);assert.doesNotThrow(()=>recordRecent({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}},'essential'));});
