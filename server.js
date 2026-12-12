const fs=require('node:fs')
const board=require('./api/board')
const file=__dirname+'/scores.json'
function localBoard(event){
 const state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{players:{},seen:{}}
 state.owners??={}
 if(event?.move){
  const {old,person,owner,point}=event
  if(state.owners[old]!==owner)return state.owners[person]===owner
  if(state.owners[person]||state.players[person])return false
  state.owners[person]=owner
  delete state.owners[old]
  if(state.players[old]){
   state.players[person]={...state.players[old],point}
   delete state.players[old]
  }
 }else if(event?.claim){
  if(state.owners[event.person])return state.owners[event.person]===event.owner
  state.owners[event.person]=event.owner
 }else if(event){
  if(state.owners[event.person]!==event.owner)return false
  if(state.seen[event.id])return true
  const p=state.players[event.person]??=event.base
  p.points+=event.points;p.questions+=event.questions;p.rounds++
  p.days??={}
  const day=p.days[event.day]??={points:0,rounds:0,questions:0}
  day.points+=event.points;day.rounds++;day.questions+=event.questions
  state.seen[event.id]=true
 }
 if(event){
  fs.writeFileSync(file+'.tmp',JSON.stringify(state))
  fs.renameSync(file+'.tmp',file)
 }
 return Object.values(state.players)
}
require('node:http').createServer((req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/api/board'){req.localBoard=localBoard;return board(req,res)}
 const type={'/profile.js':'text/javascript','/':'text/html','/index.html':'text/html','/data.js':'text/javascript','/recipes.js':'text/javascript','/app.js':'text/javascript','/model.js':'text/javascript','/telegram.js':'text/javascript','/style.css':'text/css'}[path]
 if(!type){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',type+'; charset=utf-8')
 fs.createReadStream(__dirname+'/public'+(path==='/'?'/index.html':path)).pipe(res)
}).listen(process.env.PORT||3000,()=>console.log("Barista Lab  http://localhost:"+(process.env.PORT||3000)))
