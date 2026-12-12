;(()=>{
const el=id=>document.getElementById(id)
const clean=s=>s.normalize('NFKC').trim().replace(/\s+/gu,' ')
const norm=s=>clean(s).toLowerCase()
const same=(a,b)=>a&&b&&norm(a.name)===norm(b.name)&&norm(a.point)===norm(b.point)
const login=el('login'),leaders=el('leaders'),user=el('player'),place=el('locationName')
function load(k,fallback){try{return JSON.parse(localStorage.getItem('bl:'+k))??fallback}catch{return fallback}}
function store(k,v){try{localStorage.setItem('bl:'+k,JSON.stringify(v))}catch{}}
let player=load('player',null),pending=load('queue',[]),mine=false,rows=[],busy
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
const error=el('claimError'),submit=el('identity').querySelector('.primary')
let editing=false,period=0
function identify(switching=false){
 editing=!!player&&!switching
 user.readOnly=editing
 el('identity').querySelector('h2').textContent=editing?'Мой профиль':'Как тебя зовут?'
 submit.textContent=editing?'Сохранить точку':'Начать тренировку'
 el('switchPlayer').hidden=!editing

 error.textContent=''
 user.value=editing?player.name:''
 place.value=editing?([...place.options].find(o=>norm(o.value)===norm(player.point))?.value||''):''
 el('cancelLogin').hidden=!player
 if(!login.open)login.showModal()
}
function badge(){el('profile').textContent=player.name+' · '+player.point+'  ✎'}
login.oncancel=e=>{if(!player||submit.disabled||el('cancelLogin').hidden)e.preventDefault()}
el('cancelLogin').onclick=()=>login.close()
el('profile').onclick=()=>identify()
el('switchPlayer').onclick=()=>identify(true)
for(const input of [user,place])input.oninput=()=>{input.setCustomValidity('');error.textContent=''}
el('identity').onsubmit=async e=>{
 e.preventDefault()
 for(const input of [user,place]){
  const value=clean(input.value)
  if(!value||value.length>(input.maxLength||60)||/[<>\p{C}]/u.test(value)){
   input.setCustomValidity('Проверь поле и убери специальные символы')
   input.reportValidity();return
  }
 }
 const next={name:clean(user.value),point:clean(place.value)}
 if(submit.disabled)return
 const slot='key:'+JSON.stringify([norm(next.name),norm(next.point)])
 const moving=editing&&!same(player,next)
 if(editing&&!moving){login.close();return}
 next.secret=moving?player.secret:load(slot,null)||randomKey()
 if(!moving){
  store(slot,next.secret)
  if(load(slot,null)!==next.secret){error.textContent='Разреши сохранение данных в браузере для входа.';return}
 }
 submit.disabled=true;submit.textContent='Проверяем…'
 el('switchPlayer').disabled=el('cancelLogin').disabled=user.disabled=place.disabled=true
 try{
  if(moving){
   await flush()
   await api({...next,action:'move',from:player.point})
   store(slot,next.secret)
   pending=pending.map(item=>same(item,player)?{...item,...next}:item)
  }else await api({...next,action:'claim'})
 }catch(e){
  error.textContent=e.taken?'Эти инициалы уже заняты. Для этой точки укажи другое имя или добавь фамилию.':e.message.includes('Redis')?e.message:'Не удалось проверить профиль. Повтори попытку.'
  return
 }finally{
  submit.disabled=el('switchPlayer').disabled=el('cancelLogin').disabled=user.disabled=place.disabled=false
  submit.textContent=editing?'Сохранить точку':'Начать тренировку'
 }
 if(!login.open)return
 pending=pending.map(item=>!item.secret&&same(item,next)?{...item,secret:next.secret}:item)
 store('queue',pending);flush()
 const changed=player&&!same(player,next)
 player=next;store('player',player);badge();login.close()
 if(changed&&!moving)window.resetTraining?.()
}
login.onclose=leaders.onclose=()=>window.resumeTraining?.()
if(player?.secret){
 badge()
 if(![...place.options].some(o=>norm(o.value)===norm(player.point))){
  identify()
  error.textContent='Выбери точку из нового списка. Баллы сохранятся.'
  el('cancelLogin').hidden=true
 }
}
else{const old=player;player=null;identify();if(old){user.value=old.name;place.value=old.point}}
const message=el('sync')
async function api(event){
 const response=await fetch('/api/board',event?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event)}:{cache:'no-store'})
 const data=await response.json()
 if(response.status===409)throw Object.assign(Error('Профиль занят'),{taken:true})
 if(!response.ok)throw Error(data.setup?'Для общего рейтинга подключи Redis в Vercel.':'Рейтинг временно недоступен.')
 return data
}
function flush(){
 if(busy)return busy
 busy=(async()=>{
  while(pending.some(item=>item.secret)){
   const item=pending.find(item=>item.secret)
   await api(item)
   pending=pending.filter(x=>x.id!==item.id);store('queue',pending)
  }
  message.textContent=''
 })().catch(e=>{message.textContent=(e.message.includes('Redis')?e.message:'Нет связи с рейтингом.')+' В очереди: '+pending.length}).finally(()=>{busy=null})
 return busy
}
window.recordRound=scores=>{
 if(!player)return
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
 pending.push({...player,id,scores:[...scores]})
 store('queue',pending);flush()
}
window.addEventListener('online',flush)
if(pending.length)flush()
const fmt=n=>n.toLocaleString('ru-RU')
function standings(source,now,previous){
 const today=now.toISOString().slice(0,10)
 const begin=new Date(now)
 if(period===1)begin.setUTCDate(1)
 if(period===2)begin.setUTCDate(begin.getUTCDate()-(begin.getUTCDay()+6)%7)
 const start=begin.toISOString().slice(0,10)
 const result=[]
 for(const p of source){
  if(mine&&norm(p.point)!==norm(player.point))continue
  const row={...p}
  for(const field of ['rounds','questions','points']){
   if(period===0)row[field]=p[field]-(previous?(p.days?.[today]?.[field]||0):0)
   else row[field]=Object.entries(p.days||{}).reduce((sum,[date,stats])=>date>=start&&date<=today&&(!previous||date!==today)?sum+stats[field]:sum,0)
  }
  if(row.rounds)result.push(row)
 }
 return result.sort((a,b)=>b.points-a.points||b.points/b.questions-a.points/a.questions||a.name.localeCompare(b.name,'ru')||a.point.localeCompare(b.point,'ru'))
}
function render(){
 const list=el('standings'),podium=el('podium')
 list.replaceChildren();podium.replaceChildren()
 const now=new Date(Date.now()+10800000)
 const visible=standings(rows,now,false)
 const before=standings(rows,now,true)
 const key=p=>JSON.stringify([norm(p.name),norm(p.point)])
 const ranks=new Map(before.map((p,i)=>[key(p),i+1]))
 let rank=0
 el('summary').textContent=visible.length?'Заверши раунд, чтобы войти в рейтинг':'Пока нет завершённых раундов'
 visible.forEach((p,i)=>{
  rank=i+1
  const active=same(p,player),row=document.createElement('div')
  row.className='result'+(active?' self':'')
  const percent=Math.round(100*p.points/p.questions)
  const detail=p.rounds+' раунд'+(p.rounds%100>=11&&p.rounds%100<=14?'ов':p.rounds%10===1?'':p.rounds%10>=2&&p.rounds%10<=4?'а':'ов')+' · '+percent+'%'
  const badge=document.createElement('div')
  badge.className='award '+(['gold','silver','bronze'][i]||'bolt')
  badge.setAttribute('aria-label','Место '+rank)
  const shape=rank<=3
   ? '<path d="M10 6h20v7c0 8-4 12-10 12S10 21 10 13Z"/><path d="M10 9H5c0 8 3 12 9 12M30 9h5c0 8-3 12-9 12M20 24v7M13 34h14M16 31h8" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="m20 9 1.7 3.5 4 .6-2.9 2.8.7 4-3.5-1.8-3.5 1.8.7-4-2.9-2.8 4-.6Z" fill="#14172b" opacity=".65"/>'
   : '<path d="M23 3 8 23h10l-2 14 16-22H22Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
  badge.innerHTML='<svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">'+shape+'</svg><sup>'+rank+'</sup>'
  const position=document.createElement('div')
  position.className='position';position.textContent=rank
  row.append(position,badge)
  for(const pair of [[p.name,p.point],[fmt(p.points)+' ★',detail]]){
   const cell=document.createElement('div')
   cell.className='rankText'
   const top=document.createElement('div'),bottom=document.createElement('div')
   top.textContent=pair[0];bottom.textContent=pair[1]
   cell.append(top,bottom);row.append(cell)
  }
  const change=document.createElement('div'),old=ranks.get(key(p))
  change.className='trend'
  change.textContent=!old?'—':old===rank?'0':old>rank?'▲ +'+(old-rank):'▼ −'+(rank-old)
  row.append(change)
  if(rank<=3){
   row.classList.add('topRow')
   const pillar=row.cloneNode(true)
   pillar.classList.add('place'+rank)
   podium.append(pillar)
  }
  list.append(row)
  if(active)el('summary').textContent='Ваше место #'+rank+'  ·  '+fmt(p.points)+' ★  ·  '+detail
 })
}
async function refresh(){
 el('reloadBoard').disabled=true
 el('summary').textContent='Обновляем рейтинг…'
 try{await flush();rows=(await api()).rows;render()}
 catch(e){rows=[];el('podium').replaceChildren();el('standings').replaceChildren();el('summary').textContent=e.message.includes('Redis')?e.message:'Не удалось загрузить рейтинг. Попробуй ещё раз.'}
 finally{el('reloadBoard').disabled=false}
}
const periods=[...el('periods').children]
periods.forEach((b,i)=>b.onclick=()=>{
 period=i
 periods.forEach(x=>x.classList.toggle('active',x===b))
 render()
})
el('ranking').onclick=()=>{leaders.showModal();refresh()}
el('hideBoard').onclick=()=>leaders.close()
el('reloadBoard').onclick=refresh
for(const id of ['everyone','myPoint'])el(id).onclick=()=>{
 mine=id==='myPoint'
 el('everyone').classList.toggle('active',!mine);el('myPoint').classList.toggle('active',mine)
 refresh()
}
})()
