const pointsList='Верхние Котлы|ЗИЛ|Апрелевка|Площадь Гагарина|Марьина Роща|Автозаводская|Хорошево|Балтийская|Реутов'.split('|')
const clean=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/gu,' '):''
const person=(n,p)=>JSON.stringify([n,p]).toLowerCase()
const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const conflict=()=>reply(409,{taken:true})
const schema=[
 'CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, identity TEXT UNIQUE NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL, point TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS rounds (round_id TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id), day TEXT NOT NULL, points REAL NOT NULL, questions INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS daily (player INTEGER NOT NULL REFERENCES players(id), day TEXT NOT NULL, points REAL NOT NULL, questions INTEGER NOT NULL, rounds INTEGER NOT NULL, PRIMARY KEY(player,day))',
 `CREATE TRIGGER IF NOT EXISTS record_result AFTER INSERT ON rounds BEGIN
 INSERT INTO daily(player,day,points,questions,rounds) VALUES(NEW.player,NEW.day,NEW.points,NEW.questions,1)
 ON CONFLICT(player,day) DO UPDATE SET points=points+NEW.points,questions=questions+NEW.questions,rounds=rounds+1;
 END`
]
let initialized=false
async function handle(request,db){
 if(!db)return reply(503,{setup:true})
 if(!initialized){
  await db.batch(schema.map(sql=>db.prepare(sql)))
  initialized=true
 }
 if(request.method==='GET'){
  const {results}=await db.prepare(`SELECT p.id,p.name,p.point,d.day,d.points,d.questions,d.rounds FROM daily d JOIN players p ON p.id=d.player`).all()
  const rows=new Map()
  for(const {id,name,point,day,points,questions,rounds} of results){
   if(!rows.has(id))rows.set(id,{name,point,points:0,rounds:0,questions:0,days:{}})
   const p=rows.get(id)
   p.days[day]={points,questions,rounds}
   p.points+=points;p.questions+=questions;p.rounds+=rounds
  }
  return reply(200,{rows:[...rows.values()]})
 }
 if(request.method!=='POST')return reply(405)
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply(415)
 if(Number(request.headers.get('Content-Length'))>4096)return reply(413)
 const body=await request.text()
 if(body.length>2048)return reply(413)
 let data
 try{data=JSON.parse(body)}catch{return reply(400)}
 const name=clean(data?.name),point=pointsList.find(p=>p.toLowerCase()===clean(data?.point).toLowerCase())
 if(!name||name.length>40||/[<>\p{C}]/u.test(name)||!point||typeof data.secret!=='string'||!/^[a-f0-9]{64}$/.test(data.secret))return reply(400)
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.secret))
 const owner=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 const key=person(name,point)
 const check=db.prepare('SELECT id FROM players WHERE identity=? AND owner=?').bind(key,owner)
 if(data.action==='claim'){
  const [,found]=await db.batch([db.prepare('INSERT OR IGNORE INTO players(identity,owner,name,point) VALUES(?,?,?,?)').bind(key,owner,name,point),check])
  return found.results.length?reply(200,{ok:true}):conflict()
 }
 if(data.action==='move'){
  const from=clean(data.from)
  if(!from||from.length>60||person(name,from)===key)return reply(400)
  const old=person(name,from)
  const [changed,found,source]=await db.batch([
   db.prepare('UPDATE OR IGNORE players SET identity=?,point=? WHERE identity=? AND owner=?').bind(key,point,old,owner),check,
   db.prepare('SELECT id FROM players WHERE identity=? AND owner=?').bind(old,owner)])
  return changed.meta.changes||found.results.length&&!source.results.length?reply(200,{ok:true}):conflict()
 }
 const {id,scores}=data
 if(typeof id!=='string'||!/^[-a-f0-9]{32,40}$/.test(id)||!Array.isArray(scores)||scores.length<2||scores.length>20||!scores.every(s=>[0,.5,1].includes(s)))return reply(400)
 const day=new Date(Date.now()+10800000).toISOString().slice(0,10)
 const [found]=await db.batch([check,db.prepare('INSERT OR IGNORE INTO rounds(round_id,player,day,points,questions) SELECT ?,id,?,?,? FROM players WHERE identity=? AND owner=?').bind(id,day,scores.reduce((a,b)=>a+b,0),scores.length,key,owner)])
 return found.results.length?reply(200,{ok:true}):conflict()
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname
 if(!path.startsWith('/api/'))return env.ASSETS.fetch(request)
 if(path!=='/api/board')return reply(404)
 try{return await handle(request,env.BARISTA_DB)}catch(err){console.error(err.message);return reply(503)}
}}
