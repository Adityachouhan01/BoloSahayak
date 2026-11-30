import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';
import { advance, fresh, prompt, languages } from './conversation.js';

export function createApp(databasePath=process.env.DATABASE_PATH || './data/bolosahayak.db') {
 if(databasePath!==':memory:') mkdirSync(dirname(resolve(databasePath)),{recursive:true});
 const db=new DatabaseSync(databasePath);
 db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY, state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS complaints(reference TEXT PRIMARY KEY, conversation_id TEXT UNIQUE NOT NULL,
 category TEXT NOT NULL, description TEXT NOT NULL, city TEXT NOT NULL, area TEXT NOT NULL,
 language TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Saved locally', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
 const columns=table=>db.prepare('PRAGMA table_info('+table+')').all().map(column=>column.name);
 if(!columns('conversations').includes('expires_at')){
   db.exec('ALTER TABLE conversations ADD COLUMN expires_at INTEGER');
 }
 if(!columns('complaints').includes('landmark')){
   db.exec('ALTER TABLE complaints ADD COLUMN landmark TEXT');
 }
 const expire=()=>Date.now()+60*60*1000;
 db.prepare('UPDATE conversations SET expires_at=? WHERE expires_at IS NULL').run(expire());
 const app=express();
 app.use('/api/conversation',(_req,_res,next)=>{
   db.prepare('DELETE FROM conversations WHERE expires_at<?').run(Date.now());next();
 }); app.use(express.json({limit:'12kb'}));
 const response=(id,state)=>({id,...state,message:prompt(state)});
 const save=db.prepare('UPDATE conversations SET state=?,expires_at=? WHERE id=?');
 app.get('/api/health',(_req,res)=>res.json({ok:true}));
 app.post('/api/conversation/reset',(req,res)=>{
   const parsed=z.object({id:z.string().uuid(),lang:z.enum(languages)}).safeParse(req.body);
   if(!parsed.success)return res.status(400).json({error:'Invalid session.'});
   const {id,lang}=parsed.data,state=fresh(lang),next=randomUUID();
   const changed=db.prepare('UPDATE conversations SET id=?,state=? WHERE id=?').run(next,JSON.stringify(state),id);
   if(!changed.changes)return res.status(404).json({error:'Session expired.'});
   res.json(response(next,state));
 });
 app.post('/api/conversation/start',(req,res)=>{
 const parsed=z.enum(languages).safeParse(req.body?.lang);if(!parsed.success)return res.status(400).json({error:'Choose a supported language.'});
 const id=randomUUID(),state=fresh(parsed.data);
 db.prepare('INSERT INTO conversations(id,state,expires_at) VALUES (?,?,?)').run(id,JSON.stringify(state),expire());
 res.json(response(id,state));
 });
 app.post(['/api/conversation/message','/api/complaints/confirm'],(req,res)=>{
 const parsed=z.object({id:z.string().uuid(),text:z.string().trim().min(1).max(500)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Invalid message.'});
 const {id,text}=parsed.data;
 db.exec('BEGIN IMMEDIATE');
 try {
 const row=db.prepare('SELECT state FROM conversations WHERE id=? AND expires_at>=?').get(id,Date.now());
 if(!row){db.exec('ROLLBACK');return res.status(404).json({error:'Conversation not found. Start again.'})}
 const previous=JSON.parse(row.state),state=advance(previous,text);
 if(req.path==='/api/complaints/confirm' && !['confirmed','done'].includes(state.step)){db.exec('ROLLBACK');return res.status(409).json({error:'Review and explicitly confirm first.'})}
 if(state.step==='confirmed'){
 const reference='BS-'+new Date().getUTCFullYear()+'-'+randomBytes(6).toString('hex').toUpperCase();
 const d=state.draft;
 db.prepare('INSERT INTO complaints(reference,conversation_id,category,description,city,area,language,landmark,status) VALUES (?,?,?,?,?,?,?,?,?)').run(reference,id,d.category,d.description,d.city,d.area,state.lang,d.landmark||null,'REGISTERED');
 state.step='done';state.reference=reference;
 }
 save.run(JSON.stringify(state),expire(),id);db.exec('COMMIT');
 res.json(response(id,state));
 }catch(err){db.exec('ROLLBACK');console.error(err);res.status(500).json({error:'Could not save. Please retry.'})}
 });
 app.get('/api/complaints/:reference',(req,res)=>{
 const row=db.prepare('SELECT reference,category,description,city,area,landmark,language,status,created_at FROM complaints WHERE reference=?').get(req.params.reference);
 if(!row)return res.status(404).json({error:'Reference not found.'});res.json(row);
 });
 app.use('/api',(_req,res)=>res.status(404).json({error:'Not found.'}));
 app.use(express.static(resolve('frontend/dist')));
 app.use((err,_req,res,_next)=>res.status(err.status||500).json({error:'Unable to process request.'}));
 return {app,db};
}


