const env=process.env
const url=env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL
const token=env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN
const key='barista:{board}:v1'
async function redis(...cmd){
 const res=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(cmd),signal:AbortSignal.timeout(6000)})
 const json=await res.json()
 if(!res.ok||json.error)throw Error('Storage unavailable')
 return json.result
}
const claim=`
redis.call('HSETNX',KEYS[1],ARGV[1],ARGV[2])
return redis.call('HGET',KEYS[1],ARGV[1])==ARGV[2] and 1 or 0`
const pointsList='Верхние Котлы|ЗИЛ|Апрелевка|Площадь Гагарина|Марьина Роща|Автозаводская|Хорошево|Балтийская|Реутов'.split('|')
const move=`
local old,new,owner=ARGV[1],ARGV[2],ARGV[3]
if redis.call('HGET',KEYS[1],old)~=owner then
 if redis.call('HGET',KEYS[1],new)==owner then return 1 end
 return 0
end
if redis.call('HEXISTS',KEYS[1],new)==1 or redis.call('HEXISTS',KEYS[2],new)==1 then return 0 end
local raw=redis.call('HGET',KEYS[2],old)
if raw then
 local row=cjson.decode(raw)
 row.point=ARGV[4]
 redis.call('HSET',KEYS[2],new,cjson.encode(row))
 redis.call('HDEL',KEYS[2],old)
end
redis.call('HSET',KEYS[1],new,owner)
redis.call('HDEL',KEYS[1],old)
return 1`
const save=`
if redis.call("HGET",KEYS[3],ARGV[1])~=ARGV[5] then return -1 end
if redis.call("EXISTS",KEYS[2])==1 then return 0 end
local row=redis.call("HGET",KEYS[1],ARGV[1])
local p=cjson.decode(row or ARGV[2])
p.points=p.points+tonumber(ARGV[3])
p.questions=p.questions+tonumber(ARGV[4])
p.rounds=p.rounds+1
p.days=p.days or {}
local day=p.days[ARGV[6]] or {points=0,questions=0,rounds=0}
day.points=day.points+tonumber(ARGV[3])
day.questions=day.questions+tonumber(ARGV[4])
day.rounds=day.rounds+1
p.days[ARGV[6]]=day
redis.call("HSET",KEYS[1],ARGV[1],cjson.encode(p))
redis.call("SET",KEYS[2],"1","EX",2592000)
return 1`
function validate(data){
 const clean=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/gu,' '):''
 const name=clean(data?.name),point=pointsList.find(x=>x.toLowerCase()===clean(data?.point).toLowerCase()),id=data?.id,scores=data?.scores
 if(!name||!point||name.length>40||point.length>60||/[<>\p{C}]/u.test(name+point))return
 if(typeof data.secret!=='string'||! /^[0-9a-f]{64}$/.test(data.secret))return
 const owner=require('node:crypto').createHash('sha256').update(data.secret).digest('hex')
 const person=JSON.stringify([name,point]).toLowerCase()
 if(data.action==='move'){
  const from=clean(data.from)
  if(!from||from.length>60||from.toLowerCase()===point.toLowerCase())return
  return {move:true,old:JSON.stringify([name,from]).toLowerCase(),person,owner,point}
 }
 if(data.action==='claim')return {claim:true,owner,person}
 if(typeof id!=='string' ||!/^[-a-f0-9]{32,40}$/.test(id))return
 if(!Array.isArray(scores)||scores.length<2||scores.length>20||!scores.every(s=>[0,.5,1].includes(s)))return
 return {id,owner,person,day:new Date(Date.now()+10800000).toISOString().slice(0,10),base:{name,point,points:0,rounds:0,questions:0},points:scores.reduce((a,b)=>a+b,0),questions:scores.length}
}
module.exports=async function board(req,res){
 const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
 try{
  if(!['GET','POST'].includes(req.method))return reply(405,{})
  let event
  if(req.method==='POST'){
   if(!req.headers['content-type']?.startsWith('application/json'))return reply(415,{})
   let data=req.body
   if(data===undefined){
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part;if(raw.length>2048)return reply(413,{})}
    data=JSON.parse(raw)
   }
   event=validate(data)
   if(!event)return reply(400,{})
  }
  if(url&&token){
   if(event){
    const {id,person,base,points,questions}=event
    const owners=key+':owners'
    if(event.move){
     const moved=await redis('EVAL',move,2,owners,key,event.old,person,event.owner,event.point)
     return moved===1?reply(200,{ok:true}):reply(409,{taken:true})
    }
    if(event.claim){
     const accepted=await redis('EVAL',claim,1,owners,person,event.owner)
     return accepted===1?reply(200,{ok:true}):reply(409,{taken:true})
    }
    const result=await redis('EVAL',save,3,key,key+':'+id,owners,person,JSON.stringify(base),points,questions,event.owner,event.day)
    if(result===-1)return reply(409,{taken:true})
    return reply(200,{ok:true})
   }
   const rows=(await redis('HVALS',key)).map(x=>JSON.parse(x))
   return reply(200,{rows})
  }
  if(!req.localBoard)return reply(503,{setup:true})
  const rows=req.localBoard(event)
  if(rows===false)return reply(409,{taken:true})
  reply(200,event?{ok:true}:{rows})
 }catch(err){reply(err instanceof SyntaxError?400:503,{})}
}
