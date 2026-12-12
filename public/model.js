// Revolved meshes in object space. Transparent surfaces are drawn back to front.
;(function(){
const canvas=document.getElementById('model'),gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true})
if(!gl)return
const program=gl.createProgram()
function shader(type,src){
 const sh=gl.createShader(type)
 gl.shaderSource(sh,src);gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
 gl.attachShader(program,sh)
}
shader(gl.VERTEX_SHADER,`
attribute vec3 pos,norm;
attribute vec2 uv;
uniform float angle,tilt,aspect,level,time; uniform mediump float kind;
varying vec3 N,P;
varying vec2 v;
void main(){
 float c=cos(angle),s=sin(angle),a=cos(tilt),b=sin(tilt);
 mat3 R=mat3(1.,0.,0.,0.,a,b,0.,-b,a)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 vec3 p=pos;
 if(kind==1.){
  float wave=.012*sin(6.*pos.x+time*3.)+.009*cos(7.*pos.z+time*2.);
  p.y=-.91+pos.y*(1.86*level+wave);
  p.xz*=.575+.122*(p.y+1.);
 }
 P=R*p; N=R*norm; v=uv;
 float w=4.8-P.z;
 gl_Position=vec4(P.x*3.55/aspect,P.y*3.55-.05,-P.z,w);
}`)
shader(gl.FRAGMENT_SHADER,`
precision mediump float;
varying vec3 N,P;
varying vec2 v;
uniform sampler2D decal;
uniform float kind;
void main(){
 vec3 n=normalize(N),eye=normalize(vec3(0.,0.,4.8)-P);
 float rim=pow(1.-abs(dot(n,eye)),2.);
 vec3 r=reflect(-eye,n);
 float strip=pow(max(0.,1.-abs(r.x+.86)),23.)*.65+pow(max(0.,1.-abs(r.x-.70)),42.)*.52;
 float light=strip*(.58+.32*P.y)+rim*.82+.13*abs(n.y);
 vec3 blue=vec3(.69,.82,.98);
 vec4 col=vec4(mix(blue,vec3(1.),light),.065+light);
 if(kind==1.){
  float glow=.83+.11*sin(P.y*2.)+.07*light;
  col=vec4(mix(vec3(glow*.96,glow*.99,glow),vec3(1.),max(n.y*.93,light*.65)),.96);
 }
 if(kind==2.)col=vec4(blue+.25*light,.34+light);
 if(kind==3.){
  col=texture2D(decal,v);
  col.rgb*=.78+.22*max(0.,dot(n,normalize(vec3(-.4,.4,1.))));
 }
 gl_FragColor=col;
}`)
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))return
gl.useProgram(program)
function uniform(k,x){gl.uniform1f(gl.getUniformLocation(program,k),x)}
const attrs=['pos','norm','uv'].map(k=>gl.getAttribLocation(program,k))
function mesh(profile,arc=Math.PI){
 const vertices=[]
 function point(i,j){
  const [radius,y,nr,ny]=profile[i],u=j/128,t=(u*2-1)*arc,x=Math.sin(t),z=Math.cos(t)
  vertices.push(radius*x,y,radius*z,nr*x,ny,nr*z,u,1-i/(profile.length-1))
 }
 for(let i=0;i<profile.length-1;i++)for(let j=0;j<128;j++){
  point(i,j);point(i,j+1);point(i+1,j)
  point(i+1,j);point(i,j+1);point(i+1,j+1)
 }
 const buf=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
 return function(kind,back=false){
  uniform('kind',kind)
  gl.cullFace(back?gl.FRONT:gl.BACK)
  gl.bindBuffer(gl.ARRAY_BUFFER,buf)
  attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,[3,3,2][i],gl.FLOAT,false,32,[0,12,24][i])})
  gl.drawArrays(gl.TRIANGLES,0,vertices.length/8)
 }
}
const wall=mesh([[.61,-1,1,-.12],[.85,1,1,-.12]])
function ring(radius,y,d){
 return mesh(Array.from({length:25},(_,i)=>{
 const t=i*Math.PI/12
 return [radius+d*Math.cos(t),y+d*Math.sin(t),Math.cos(t),Math.sin(t)]
 }))
}
const lip=ring(.85,1,.034),base=ring(.615,-.98,.026)
const drink=mesh([[0,0,0,-1],[1,0,1,-.12],[1,1,1,-.12],[1,1,0,1],...Array.from({length:24},(_,i)=>[1-(i+1)/24,1,0,1])])
const mark=mesh([[.625,-.90,1,-.12],[.809,.63,1,-.12]],1.03)
gl.enable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
const tex=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,tex)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
let target=0,current=0,angle=0,tilt=.20,visible=false,ready=false,drag,frame
const img=new Image()
img.onload=()=>{
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
 ready=true;show(visible,target)
}
img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="768" height="920" viewBox="248 309 384 460">'+document.getElementById('logo').innerHTML+'</svg>')
function render(ms){
 frame=null
 if(!visible||!ready||document.hidden)return
 const d=Math.min(devicePixelRatio,2),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d)
 if(!w||!h)return
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT)
 current+=(target-current)*.078
 uniform('level',current);uniform('time',ms/1000);uniform('aspect',w/h)
 uniform('angle',angle);uniform('tilt',tilt)
 wall(0,true);base(2);lip(2)
 if(current>.005)drink(1)
 wall(0);mark(3)
 if(current>.005||Math.abs(target-current)>.002)request()
}
function request(){if(!frame)frame=requestAnimationFrame(render)}
function show(on,x){
 visible=on;target=x
 if(!x)current=0
 canvas.style.display=on&&ready?'block':'none'
 document.getElementById('cup').style.visibility=ready?'hidden':'visible'
 request()
}
window.setCup=show
new ResizeObserver(request).observe(canvas)
document.addEventListener('visibilitychange',request)
})()
