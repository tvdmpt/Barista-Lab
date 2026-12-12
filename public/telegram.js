;(function(){
 const app=window.Telegram?.WebApp
 if(!app)return
 const root=document.documentElement
 function fit(){
  const height=app.viewportStableHeight||window.innerHeight
  root.style.setProperty('--window-height',height+'px')
  for(const side of ['top','bottom','left','right']){
   const value=(app.safeAreaInset?.[side]||0)+(app.contentSafeAreaInset?.[side]||0)
   root.style.setProperty('--tg-pad-'+side,value+'px')
  }
  root.classList.toggle('compact',height<750)
 }
 for(const event of ['viewportChanged','safeAreaChanged','contentSafeAreaChanged'])app.onEvent?.(event,fit)
 app.ready()
 app.expand()
 fit()
 if(app.isVersionAtLeast?.('6.1')){
  app.setBackgroundColor('#06070a')
  if(app.isVersionAtLeast('6.9'))app.setHeaderColor('#06070a')
  if(app.isVersionAtLeast('7.10'))app.setBottomBarColor?.('#06070a')
 }
})()
