import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,fresh,classify} from '../backend/conversation.js';
test('four categories in English Hindi and Hinglish',()=>{
 for(const [text,key] of [['pothole','road'],['सड़क पर गड्ढा','road'],['road par gaddha','road'],['streetlight','light'],['बत्ती खराब','light'],['light kharab','light'],['garbage','garbage'],['कचरा','garbage'],['kachra','garbage'],['water supply','water'],['पानी नहीं','water'],['paani nahi','water']])assert.deepEqual(classify(text),[key]);
});
test('clarification, review, edit, explicit confirmation and cancellation',()=>{
 let s=fresh('mix');for(const text of ['road and water','road','Pune','Kothrud'])s=advance(s,text);
 assert.equal(s.step,'review');assert.equal(advance(s,'maybe').step,'review');
 for(const text of ['edit','city','Mumbai'])s=advance(s,text);
 assert.equal(s.draft.city,'Mumbai');assert.equal(s.step,'review');assert.equal(advance(s,'haan').step,'confirmed');assert.equal(advance(s,'cancel').step,'cancelled');
});
