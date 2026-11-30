import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createApp} from '../backend/app.js';
test('API persists only confirmed complaint, duplicate-safe across restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bolo-')),file=join(dir,'test.db');
 let service=createApp(file),server=service.app.listen(0);
 const base=()=> 'http://127.0.0.1:'+server.address().port+'/api/';
 const post=async(path,body)=>{const r=await fetch(base()+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,200);return r.json()};
 try{
 let s=await post('conversation/start',{lang:'hi'});
 for(const text of ['पानी नहीं आ रहा','Delhi','Rohini'])s=await post('conversation/message',{id:s.id,text});
 assert.equal(s.step,'review');assert.equal(service.db.prepare('SELECT count(*) n FROM complaints').get().n,0);
 s=await post('conversation/message',{id:s.id,text:'हाँ'});assert.equal(s.step,'done');const ref=s.reference;
 assert.equal((await post('conversation/message',{id:s.id,text:'confirm'})).reference,ref);
 let c=await post('conversation/start',{lang:'en'});c=await post('conversation/message',{id:c.id,text:'cancel'});assert.equal(c.step,'cancelled');
 assert.equal(service.db.prepare('SELECT count(*) n FROM complaints').get().n,1);
 await new Promise(r=>server.close(r));service.db.close();service=createApp(file);server=service.app.listen(0);
 const row=await (await fetch(base()+'complaints/'+ref)).json();assert.equal(row.reference,ref);assert.equal(row.city,'Delhi');
 }finally{await new Promise(r=>server.close(r));service.db.close();rmSync(dir,{recursive:true,force:true})}
});
test('blueprint API rejects early confirmation, rotates sessions and expires drafts',async()=>{
 const {app,db}=createApp(':memory:');
 const server=app.listen(0);
 const post=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 try{
   const initial=await (await post('conversation/start',{lang:'en'})).json();
   assert.equal((await post('complaints/confirm',{id:initial.id,text:'confirm'})).status,409);
   const next=await (await post('conversation/reset',{id:initial.id,lang:'hi'})).json();
   assert.notEqual(next.id,initial.id);
   assert.equal((await post('conversation/message',{id:initial.id,text:'water'})).status,404);
   db.prepare('UPDATE conversations SET expires_at=0 WHERE id=?').run(next.id);
   assert.equal((await post('conversation/message',{id:next.id,text:'water'})).status,404);
 }finally{await new Promise(resolve=>server.close(resolve));db.close()}
});
