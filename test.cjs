const fs=require('node:fs'),assert=require('node:assert/strict')
const nodes=new Map()
class Mock {
 style={setProperty(){}}
 classList={add(){},remove(){},toggle(){}}
 children=[]
 append(b){this.children.push(b)}
 replaceChildren(){this.children=[]}
 set innerHTML(v){if(v.includes('class="answers"')){nodes.delete('.answers');nodes.delete('next')}}
 querySelector(k){return get(k)}
 querySelectorAll(){return get('.answers').children}
 setAttribute(){}
 getBoundingClientRect(){}
}
function get(k){if(!nodes.has(k))nodes.set(k,new Mock());return nodes.get(k)}
const document={getElementById:get,createElement:()=>new Mock()}
const window={setCup(on,x){window.fill=x}}
const src=['data','recipes','app'].map(f=>fs.readFileSync(__dirname+'/public/'+f+'.js','utf8')).join('\n;\n')
new Function('document','window','assert',src+'\n;('+function(){
 assert(![...recipes,...weights].some(r=>r.size==='Заготовка'||r.name.includes('в бутылке')))
 assert(recipes.some(r=>r.name==='Чай гранат-грецкий орех'))
 let total=0
 for(const r of recipes){
  current=r;start()
  assert(steps.length>=2)
  assert.equal(window.fill,0)
  for(const q of steps){
   total++
   assert(q.answer&&!q.answer.includes('undefined'))
   if(q.pump){
    assert(q.dose>0)
    for(let i=0;i<Math.floor(q.dose);i++)$('add').onclick()
    if(q.dose%1)$('half').onclick()
    $('check').onclick()
   }else{
    assert(q.options.includes(q.answer)&&new Set(q.options).size>=3)
    $('.answers').children.find(b=>b.textContent===q.answer).onclick()
   }
   assert.equal(scores[index],1)
   if(index===steps.length-1){
    assert.equal(window.fill,1)
    assert($('next').hidden)
    assert.equal(advanceTimer._idleTimeout,1050)
    advanceTimer._onTimeout()
    assert.equal(advanceTimer._idleTimeout,3000)
    advanceTimer._onTimeout()
    assert.notEqual(current.name,r.name)
    assert.equal(window.fill,0)
   }else $('next').onclick()
  }
  assert.equal(window.fill,0)
 }
 for(const x of weights)assert(spoonQuestion(x).options.includes(x.value))
 current=recipes.find(r=>r.id===9&&r.size==='600 мл')
 start();$('check').onclick();assert.equal(window.fill,0);setCount(4.5);$('check').onclick();assert.equal(scores[0],.5)
 $('next').onclick();const before=window.fill
 $('.answers').children.find(b=>b.textContent!==steps[index].answer).onclick()
 assert.equal(window.fill,before)
 $('.answers').children.find(b=>b.textContent===steps[index].answer).onclick()
 assert.equal(scores[1],0)
 grams=true;filter='Зима';start();assert.equal(steps.length,10)
 $('hint').onclick();$('.answers').children.find(b=>b.textContent===steps[0].answer).onclick()
 assert.equal(scores[0],.5)
 console.log({recipes:recipes.length,total,weights:weights.length})
}.toString()+')()')(document,window,assert)
