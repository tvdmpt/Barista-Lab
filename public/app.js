const $=id=>document.getElementById(id)
const shuffle=items=>{
 const a=[...items]
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
const tag=r=>r.brand+' · '+(r.id===9?'Зима 26/27':r.cold?'Холодный':'Горячий')
let queue=[],advanceTimer
function nextRecipe(previous){
 queue=queue.filter(name=>name!==previous)
 if(!queue.length){
  queue=shuffle([...new Set(recipes.map(r=>r.name))])
  if(queue[0]===previous)queue.push(queue.shift())
 }
 const name=queue.shift()
 return shuffle(recipes.filter(r=>r.name===name))[0]
}
let current=nextRecipe()
let steps,scores,index,helped,wrong,locked,timer,grams=false,filter='Все ложки',count
function button(parent,text,fn,cls=''){
 const el=document.createElement('button')
 el.textContent=text;el.onclick=fn;el.className=cls;parent.append(el);return el
}
function start(replay=false){
 clearTimeout(advanceTimer)
 $('recipe').classList.toggle('active',!grams)
 $('grams').classList.toggle('active',grams)
 if(!replay)steps=grams?shuffle(weights.filter(x=>filter==='Все ложки'||(filter==='Зима'?x.id===9:filter==='Объём ложки'?x.type==='spoon':x.type==='count'))).slice(0,10).map(x=>({...spoonQuestion(x),context:[x.id===8?'Таблица':([2,3].includes(x.id)?'DP':'OD'),x.ing?x.name:'',x.size].filter(Boolean).join(' · ')})):build(current)
 $('choose').hidden=!grams
 $('drinkName').hidden=grams
 $('drinkName').textContent=current.name+' · '+current.size
 $('choose').textContent=filter+'  ▾'
 index=0;scores=[];draw()
}
function idle(){
 clearTimeout(timer)
 if(grams||locked||$('picker').open||$('login').open||$('leaders').open)return
 timer=setTimeout(()=>{
  $('stage').classList.remove('idle')
  void $('stage').offsetHeight
  $('stage').classList.add('idle')
 },5000)
}
function update(){
 const fill=scores.length/steps.length
 $('meter').textContent='★ '+String(scores.reduce((a,b)=>a+b,0)).replace('.',',')+' / '+steps.length
 $('level').textContent=Math.round(fill*100)+'%'
 $('counter').textContent=(grams?'Вопрос ':'Шаг ')+Math.min(index+1,steps.length)+' / '+steps.length
 $('progress').innerHTML=steps.map((_,i)=>'<i class="'+(i<scores.length?scores[i]===1?'good':scores[i]===.5?'half':'bad':i===index?'now':'')+'"></i>').join('')
 $('cup').style.display=grams?'none':''
 $('spoon').style.display=grams?'':'none'
 $('liquid').style.transform='translateY('+(fill?319-227*fill:345)+'px)'
 window.setCup?.(!grams,fill)
 $('stage').style.setProperty('--fill',fill)
}
function draw(){
 clearTimeout(advanceTimer)
 const panel=$('panel'),q=steps[index]
 locked=!q;helped=wrong=false;count=0
 $('stage').classList.remove('idle','pour','finished')
 $('spoon').setAttribute('class','')
 update();idle()
 if(!q){
  const total=Math.round(scores.reduce((a,b)=>a+b,0)*100/steps.length)
  $('stage').classList.add('finished')
  panel.innerHTML='<b>Итог · '+total+'% баллов</b><h1>'+(grams?'Раунд завершён':current.name+' готов!')+'</h1><p>Самостоятельно — '+scores.filter(s=>s===1).length+'<br>С подсказкой — '+scores.filter(s=>s===.5).length+'<br>После ошибки — '+scores.filter(s=>!s).length+'</p>'
  if(grams){
   button(panel,'Ещё 10 вопросов',()=>start()).id='next'
   button(panel,'Повторить',()=>start(true),'restart')
  }else{
   const next=nextRecipe(current.name)
   panel.innerHTML+='<div class="upcoming">Далее · '+next.name+' · '+next.size+'</div>'
   advanceTimer=setTimeout(()=>{current=next;start()},3000)
  }
  return
 }
 panel.innerHTML='<div class="step"><button id="hint" aria-label="Показать ответ за половину балла">?</button><b></b><h1></h1><p></p><div class="answers"></div><footer>Подсказка «?» · половина балла</footer><button id="next" disabled>'+(index===steps.length-1?'Показать итог':'Продолжить')+'</button></div>'
 panel.querySelector('b').textContent=grams?q.context:tag(current)+' · '+current.size
 panel.querySelector('h1').textContent=q.label
 panel.querySelector('p').textContent=q.prompt
 $('hint').onclick=()=>reveal(false)
 $('next').onclick=()=>{index++;draw()}
 const box=panel.querySelector('.answers')
 if(q.pump){
  box.classList.add('pump')
  box.innerHTML='<button id="add"></button><button id="half">+ ½</button><button id="clear">Сбросить</button><output id="count">Нажатий · 0</output><button id="check">Проверить</button>'
  $('add').textContent=q.label+' ＋'
  $('add').onclick=()=>setCount(count+1)
  $('half').onclick=()=>setCount(count+.5)
  $('clear').onclick=()=>setCount(0)
  $('check').onclick=()=>{if(count===q.dose)finish($('add'));else{setCount(0);reveal(true)}}
 }else shuffle(q.options).forEach((value,i)=>{
  const el=button(box,value,()=>{
   if(locked)return
   if(value===q.answer)finish(el)
   else{el.classList.add('bad');el.disabled=true;reveal(true)}
  })
  el.style.setProperty('--order',i)
 })
}
function setCount(x){
 count=x;$('count').textContent='Нажатий · '+String(x).replace('.',',')
 idle()
}
function effect(cls){
 const s=$('spoon');s.setAttribute('class','');void s.getBoundingClientRect();s.setAttribute('class',cls)
}
function reveal(miss){
 const q=steps[index]
 helped=true
 if(miss){
  if(!q.pump)wrong=true
  effect('no')
  $('panel').classList.remove('miss');void $('panel').offsetWidth;$('panel').classList.add('miss')
 }
 const footer=$('panel').querySelector('footer')
 footer.textContent=(miss?'Попробуй ещё. ':'')+'Ответ — '+(q.pump?String(q.dose).replace('.',',')+' × 10 мл':q.answer)+(wrong?' · 0 баллов':' · ½ балла')
 footer.style.color='#ffcc93';idle()
}
function finish(el){
 if(locked)return
 locked=true;clearTimeout(timer)
 const q=steps[index],points=wrong?0:helped?.5:1
 scores.push(points)
 if(scores.length===steps.length)window.recordRound?.(scores)
 for(const b of $('panel').querySelectorAll('.answers button,#hint'))b.disabled=true
 el.classList.add('good')
 if(!grams&&index===steps.length-1){
  $('next').hidden=true
  advanceTimer=setTimeout(()=>{index++;draw()},1050)
 }else $('next').disabled=false
 const footer=$('panel').querySelector('footer')
 footer.textContent='Верно'+(q.note?' · '+q.note:q.pump?' · '+q.answer:'')+' · '+(points===1?'+1 балл':points?'+½ балла':'0 баллов')
 footer.style.color='white'
 $('stage').classList.remove('idle')
 $('stage').classList.add('pour')
 effect('yes');update()
 const tg=window.Telegram?.WebApp
 if(tg?.isVersionAtLeast?.('6.1'))tg.HapticFeedback?.notificationOccurred('success')
}
function openPicker(){
 if(!grams)return
 const list=$('list')
 list.replaceChildren()
 for(const key of ['Все ложки','Объём ложки','Количество ложек','Зима'])button(list,key,()=>{filter=key;$('picker').close();start()},'restart')
 $('picker').showModal()
}
$('support').onclick=e=>{
 const app=window.Telegram?.WebApp
 if(app?.openTelegramLink&&app.platform!=='unknown'){
  e.preventDefault()
  app.openTelegramLink('https://t.me/sightlessshadow')
 }
}
$('choose').onclick=openPicker
$('close').onclick=()=>$('picker').close()
$('picker').onclose=idle
$('recipe').onclick=()=>{if(grams){grams=false;start()}}
$('grams').onclick=()=>{if(!grams){grams=true;start()}else openPicker()}
document.onkeydown=e=>{
 if($('picker').open||$('login').open||$('leaders').open||e.repeat)return
 if(/^[1-4]$/.test(e.key))document.querySelectorAll('.answers:not(.pump) button')[+e.key-1]?.click()
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON')$('next')?.click()
}
window.resetTraining=()=>{current=nextRecipe(current.name);start()}
window.resumeTraining=idle
start()
