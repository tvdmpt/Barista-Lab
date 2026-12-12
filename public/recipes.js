const recipes=[],weights=[]
for(const row of bank){
 const [id,name,size,ing,value,type,measure]=row
 if(type)weights.push({id,name,size,ing,value,type,measure})
 if(id===8||size==='Заготовка')continue
 let rec=recipes.find(r=>r.id===id&&r.name===name&&r.size===size)
 if(!rec){
  rec={id,name,size,brand:[2,3].includes(id)?'DP':'OD',cold:[1,3,5].includes(id),items:new Map()}
  recipes.push(rec)
 }
 if(!rec.items.has(ing))rec.items.set(ing,{})
 rec.items.get(ing)[type||'amount']=value
 if(measure)rec.items.get(ing).measure=measure
}
function choices(value,others){
 const unique=[...new Set([value,...others])]
 return unique.slice(0,4)
}
function numbers(val){
 if(val==='1 раз')return ['1 раз','2 раза','3 раза','4 раза']
 const [raw,u]=val.split(' '),n=Number(raw.replace(',','.'))
 const step=n<2?.1:n<=6?1:n<=30?5:n<100?10:50
 return choices(val,[-1,1,-2,2,3].map(d=>Math.round((n+d*step)*10)/10).filter(x=>x>0).map(x=>String(x).replace('.',',')+' '+u))
}
function spoonQuestion(x){
 const count=x.type==='count'
 return {label:x.ing||x.name,prompt:count?'Сколько ложек по '+x.measure+' добавить?':'Какую мерную ложку взять?',answer:x.value,options:choices(x.value,count?['1 шт.','2 шт.','3 шт.','4 шт.','6 шт.','8 шт.']:['0,6 мл','1,25 мл','5 мл','15 мл']),spoon:true}
}
function build(r){
 const {id,name:n,size,cold,items}=r,out=[]
 const ask=(label,prompt,answer,alts)=>out.push({label,prompt,answer,options:choices(answer,alts)})
 const num=(label,prompt,v)=>ask(label,prompt,v,numbers(v))
 const keys=[...items.keys()],find=prefix=>keys.find(k=>k.startsWith(prefix))
 function amount(k,prompt){num(k,prompt,items.get(k).amount)}
 function scoop(k){
  const item=items.get(k)
  for(const type of ['spoon','count'])out.push({...spoonQuestion({type,ing:k,value:item[type],measure:item.measure}),note:type==='count'?item.amount:''})
 }
 function pump(k){
  const v=items.get(k).amount
  out.push({label:k,prompt:k.includes('на выбор')?'Гость попросил сироп. Сколько нажатий добавить?':'Сколько нажатий дозатора добавить?',answer:v,pump:true,dose:parseInt(v)/10})
 }
 const coffee=items.get('Кофе')
 const shots=verb=>{
  const count=parseInt(coffee.amount)/8
  ask('Эспрессо',verb,count+' '+(count===1?'шот':count>4?'шотов':'шота'),['1 шот','2 шота','3 шота','4 шота','6 шотов'])
 }
 function froth(style){
  ask('Текстура пены','Вспень как на …',style,['Латте','Капучино','Не вспенивать'])

 }
 function decoration(list){
  ask('Украшение','Чем украсить напиток?',list.join(' + '),['Вафельная крошка','Цветы розы','Кокосовая стружка','Взрывная карамель','Шоколадная глазурь'])
  for(const k of list)scoop(k)
 }
 const foam=big=>num('Молоко и пена','Вспень до высоты пены ?', (big?[2,2,3,4]:[1,1,2,3])[[200,300,400,600].indexOf(parseInt(size))]+' см')
 const pour=()=>ask('Сборка','Как соединить компоненты?','Молоко в эспрессо',['Эспрессо в молоко','Молоко в эспрессо','Вспенить вместе','Взбить со льдом'])
 if(id===9){
  const j=[300,400,600].indexOf(parseInt(size))
  const ml=values=>values[j]+' мл'
  function dose(label,values){
   const answer=ml(values)
   out.push({label,prompt:'Сколько нажатий дозатора добавить?',answer,pump:true,dose:values[j]/10})
  }
  function measure(label,vol,times,weight){
   const data={ing:label,measure:vol+' мл'}
   out.push(spoonQuestion({...data,type:'spoon',value:data.measure}))
   out.push({...spoonQuestion({...data,type:'count',value:times+' шт.'}),note:weight+' г'})
  }
  function decor(value){
   ask('Украшение','Чем украсить напиток?',value,['Корица','Апельсиновая карамель','Вафельная крошка','Сушёный апельсин','Сушёный апельсин и цветы розы'].sort((a,b)=>Number(b.includes('Сушёный'))-Number(a.includes('Сушёный'))))
  }
  if(n.startsWith('Чай')){
   const red=n.includes('гранат')
   dose('Пюре «Малина»',[15,30,40])
   dose(red?'Кордиал «Гранат-грецкий орех»':'Кордиал «Малина-шишки-лайм»',[30,40,50])
   ask('Основа','Какой чай налить в чистый питчер?',red?'Чёрный':'Зелёный',['Зелёный','Чёрный','Гречишный','Анчан'])
   num('Чайная заготовка','Налей на 1 см больше, чем на латте. Сколько это?',ml([250,350,450]))
   ask('Нагрев','Нагрей стимером и перелей в стакан. До какой температуры?','60–70 °C',['40–50 °C','75–85 °C','90–95 °C'])
   decor(red?'Сушёный апельсин и цветы розы':'Сушёный апельсин')
   num('Сушёный апельсин','Сколько слайсов добавить?','1 шт.')
   out.at(-1).note='3 г'
   if(red)measure('Цветы розы','5',1,'1')
  }else if(n.startsWith('Раф')){
   shots('Приготовь в кофейные питчеры ?')
   dose('Пюре «Банан»',[10,20,30])
   dose('Сироп «Попкорн»',[10,20,30])
   num('Сливки 10%','Налей в средний питчер и добавь эспрессо. Сколько сливок взять?',ml([180,230,300]))
   froth('Капучино')
   decor('Апельсиновая карамель')
   num('Мельница','Сколько оборотов сделать?','2 об.')
   out.at(-1).note='1 г'
  }else{
   const latte=n.startsWith('Латте')
   dose(latte?'Сироп «Кокос»':'Сироп «Брауни»',latte?[15,30,45]:[10,20,30])
   num('Молоко','Налей в средний питчер ?',ml([230,300,350]))
   if(latte)measure('Молотая корица','0,6',1,'0,5')
   else measure('Цикорий','15',[2,3,6][j],[7,10,20][j])
   froth('Латте')
   if(latte){
    shots('Перелей молоко в стакан и влей эспрессо сверху ?')
    decor('Корица')
    num('Диспенсер','Сколько раз перевернуть диспенсер с корицей?','1 раз')
    out.at(-1).note='0,25 г'
   }else{
    decor('Вафельная крошка')
    measure('Вафельная крошка','5',1,'1,5')
   }
  }
 }else if(id===7){

  const iris=n.includes('ириска')
  for(const k of keys){
   if(k.startsWith('Сироп'))pump(k)
   if(k.startsWith('Топпинг')&&!k.includes('сверху')&&!iris)
    amount(k,k.includes('Мёд')||n.startsWith('Сникерс')&&k.includes('Шоколад')?'Налей на дно стакана ?':'Нанеси по кругу на стенки ?')
  }
  amount('Молоко','Налей в питчер ?')
  froth('Латте')
  shots('Перелей молоко в стакан. Сколько шотов из питчера влить сверху?')
  const top=keys.find(k=>k.includes('сверху')||iris&&k.startsWith('Топпинг'))
  if(top)amount(top,'Нанеси зигзагом ?')
  decoration(keys.filter(k=>items.get(k).spoon))
 }else if(id===6){
  if(find('Сироп'))pump(find('Сироп'))
  if(n==='Эспрессо'){
   amount('Кофе','Сколько кофе намолоть в холдер?')
   ask('Подготовка','Что сделать перед экстракцией?','Темперовка',['Вспенивание','Фильтрация','Охлаждение'])
   num('Подача','Приготовь эспрессо в стакан объёмом ?','100 мл')
  }else if(n==='Американо'){
   amount('Горячая вода','Налей воду из бойлера в стакан ?')
   shots('Приготовь поверх воды ?')
   amount('Молоко на выбор','Гость попросил молоко. Добавь в конце ?')
  }else if(n==='Раф'){
   shots('Приготовь в питчеры ?')
   amount('Сливки 10%','Налей в молочный питчер и добавь эспрессо. Сколько сливок взять?')
   foam(true)
  }else{
   if(coffee&&n!=='Латте')shots('Приготовь в стакан ?')
   amount('Молоко','Налей в питчер ?')
   for(const k of keys)if(items.get(k).spoon)scoop(k)
   if(['Латте','Капучино','Флэт уайт'].includes(n))foam(n==='Капучино')
   else froth('Капучино')
   if(n==='Латте')shots('Влей в стакан молоко, затем сверху ?')
   else if(coffee)pour()
  }
 }else{
  const mix=['Милки орео','Шоколад-банан','Дубайский с тапиокой'].includes(n)
  let ice=false
  for(const k of keys){
   if(k==='Кофе')continue
   if(cold&&!ice&&/^(Молоко|Чай)/.test(k)){
    ask('Лёд','До какого уровня добавить лёд?','До половины',['До края','До трети','Без льда'])
    ice=true
   }
   if(k.startsWith('Сироп')||k.startsWith('Пюре'))pump(k)
   else if(k.startsWith('Лимон'))num('Лимон','Добавь свежие слайсы. Сколько штук?','2 шт.')
   else if(k==='Цветы розы'||k.includes('украшение'))decoration([k])
   else if(k.startsWith('Матча')){
    num('Подготовка матчи','Налей горячую воду в чистый питчер. Высота от дна ?','1 см')
    scoop(k)
    num('Матча','Размешай круговыми движениями и резко влей. Сколько времени мешать?','3 сек')
   }else if(items.get(k).spoon)scoop(k)
   else if(k==='Молоко'){
    amount(k,cold&&!mix?'Влей из пачки до 2 см от края. Объём по карте ?':'Налей в питчер ?')
    if(!mix&&!cold)froth('Латте')
   }else if(k.startsWith('Чай')){
    amount(k,cold||k.includes('Анчан')?'Влей заготовку в стакан ?':'Налей в питчер ?')
    if(!cold&&!k.includes('Анчан'))ask('Нагрев','Нагрей чай стимером и перелей. До какой температуры?','60–70 °C',['40–50 °C','75–85 °C','90–95 °C'])
   }else if(k==='Взбитые сливки')num(k,'Сколько оборотов сделать?','3 об.')
   else if(k==='Печенье')ask('Финальный декор','Что положить щипцами сверху?','Целое печенье',['Вафлю','Лимон','Лепестки роз'])
   else amount(k,k.startsWith('Топпинг')?'Нанеси по кругу на стенки ?':'Добавь в стакан ?')
   if(mix&&/^(Печенье \(|Какао|Основа сухая)/.test(k)){
    if(cold)num('Молочная смесь','Размешай стимером и перелей. Сколько времени мешать?','3 сек')
    else froth(n==='Милки орео'?'Капучино':'Латте')
   }
  }
  if(coffee)shots('Влей сверху ?')
 }
 return out
}
for(const name of ['Латте кокос-корица','Раф банановый пай','Брауни стаут','Чай малина-шишки-лайм','Чай гранат-грецкий орех']){
 for(const size of ['300 мл','400 мл','600 мл']){
  const items=new Map([['Кофе',{amount:([300,400,600].indexOf(parseInt(size))+1)*8+' г'}]])
  const r={name,size,id:9,brand:'OD',cold:false,items}
  recipes.push(r)
  const questions=build(r)
  questions.forEach((q,i)=>{
   if(!q.spoon)return
   const count=q.answer.endsWith('шт.')
   weights.push({id:9,name,size,ing:q.label,type:count?'count':'spoon',value:q.answer,measure:count?questions[i-1].answer:null})
  })
 }
}
