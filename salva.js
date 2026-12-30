"use strict";
const $=s=>document.querySelector(s), canvas=$("canvas"), base=canvas.getContext("2d");
const overlay=document.createElement("canvas"),ink=overlay.getContext("2d");
overlay.style.cssText="position:absolute;top:0;left:0;pointer-events:none";
overlay.setAttribute("aria-hidden","true");
canvas.after(overlay);
canvas.parentElement.style.isolation="isolate";
let c=base,dirty=true,refresh=true;
function resizeAim(){
 const rect=canvas.getBoundingClientRect();
 overlay.width=Math.min(2400,Math.max(1,Math.round(rect.width*devicePixelRatio)));
 overlay.height=Math.max(1,Math.round(overlay.width/2));
 if(canvas.width!==overlay.width||canvas.height!==overlay.height){
 canvas.width=overlay.width;canvas.height=overlay.height;
 }
 refresh=dirty=true;
}
new ResizeObserver(resizeAim).observe(canvas);
resizeAim();
const {Engine,Events,Bodies,Body,Composite}=Matter;
const engine=Engine.create({positionIterations:10}),world=engine.world;
world.gravity.y=1.6;
function image(name){const i=new Image();i.src="assets/"+name;return i}
const heroes="burrito-movimiento-v2 gata oso capibara unicornio-rosa unicornio-blanco rana bicho osito-polar duende".split(" ").map(n=>image(n+".png"));
const boar=image("jabali.png"),foes=image("enemigos-hd.png");
const landscapes=["costa","valle","almendros","rio","sierra","lavanda","vinedos","bosque","salinas","navidad-faro","navidad-puente","navidad-aurora"];
const scenes=landscapes.map(()=>new Image());
function loadScene(n){
 const bg=scenes[n];
 if(bg&&!bg.src)bg.src="assets/"+landscapes[n]+".jpg";
}
const tutorials=[
 [[600,1]],[[760,1],[1000,1]],[[890,2],[1100,1]]
];
const titles=["El embarcadero","Las gemelas","El mirador","Paso del río","La ciudadela","Colina de lavanda","Los viñedos","El claro oculto","Las salinas","El faro helado","Puente de nieve","Bajo la aurora"];
let seed=Math.floor(Math.random()*4294967296),layout,scene,weather,menuCount=12;
function landscapeAt(index){
 if(index<3)return index;
 // Rotate through all twelve landscapes without repeating adjacent ones.
 const offset=seed%11;
 return ((index-3)*5+3+offset)%12;
}
function generateMap(index){
 let state=(seed+Math.imul(index,0x9e3779b9))>>>0;
 function rand(min,max){
 state=(Math.imul(state,1664525)+1013904223)>>>0;
 return min+Math.floor(state/4294967296*(max-min+1));
 }
 const background=landscapeAt(index);
 const climates=background>=9?["Nieve","Ventisca","Nieve suave"]:
 ["Brisa","Lluvia","Viento","Tormenta",...[2,5,6,7].includes(background)?["Pétalos","Pétalos"]:["Brisa"]];
 const climate=index<3?["Brisa","Viento","Pétalos"][index]:climates[rand(0,climates.length-1)];
 if(index<3)return {background,climate,towers:tutorials[index],shots:index?4:3};
 const stage=Math.min(index-3,14);
 const count=stage<2?rand(2,3):stage<6?3:rand(3,4);
 const maxHeight=stage<2?2:stage<5?3:4;
 const gaps=Array.from({length:count-1},()=>rand(193,254));
 const lastX=rand(1280+stage*24,1450+stage*19);
 let x=lastX-gaps.reduce((a,b)=>a+b,0);
 const peak=rand(0,count-1),towers=[];
 let population=0;
 for(let j=0;j<count;j++){
 const floors=j===peak?maxHeight:rand(stage>=7?2:1,maxHeight);
 population+=floors;
 towers.push([x,floors,rand(0,floors===4?36:78),rand(0,2),rand(0,18)]);
 x+=gaps[j]||0;
 }
 return {background,climate,towers,shots:count+2+Math.floor(population/5)};
}
const angle={value:7},power={value:50},fire=$("#fire"),panel=$("aside");
let level=0,ammo,shot,age,rest,particles,weapon=0,won;
const settings=[[4,39,7,50,28,114],[46,72,53,66,27,72]];
const atlas=new Image();atlas.src="atlas.png";

let drag=null,smoke=[],flash,span;
function hint(){
 dirty=true;
 const message=shot?"En vuelo…":drag?(drag.ready?"Suelta para disparar · Vuelve al inicio para cancelar":"↕ Apunta · ↔ Estira"):"↕ Apunta · ↔ Estira · Suelta para disparar";
 if($("#hint").textContent!==message)$("#hint").textContent=message;
}

function select(i){
 if(shot||drag)return;
 refresh=dirty=true;weapon=i;refreshLoad();
 const [min,max,a,p]=settings[i];
 angle.min=min;angle.max=max;angle.value=a;power.value=p;
 $("#gun").setAttribute("aria-pressed",i===0);$("#how").setAttribute("aria-pressed",i===1);
 update();
}
function update(){
 settings[weapon][2]=+angle.value;settings[weapon][3]=+power.value;

}

$("#gun").onclick=()=>select(0);$("#how").onclick=()=>select(1);
function add(body,kind,props={}){
 Object.assign(body,{kind},props);Composite.add(world,body);return body;
}
function block(x,y,w,h){
 const hp=8;return add(Bodies.rectangle(x,y,w,h,{density:.001,friction:.85}),"block",{w,h,hp,maxHP:hp});
}
function start(){
 refresh=true;drag=null;smoke=[];flash=null;layout=generateMap(level);
 scene=layout.background;weather=layout.climate;
 span=Math.max(1200,layout.towers.at(-1)[0]+140);
 const nextScene=landscapeAt(level+1);
 loadScene(scene);setSky();loadScene(nextScene);
 for(let i=0;i<scenes.length;i++)if(i!==scene&&i!==nextScene&&scenes[i].src)scenes[i].removeAttribute("src");
 Composite.clear(world,false);Engine.clear(engine);panel.hidden=true;fire.disabled=false;
 particles=[];shot=null;won=false;hint();
 ammo=Array(layout.shots).fill(0);
 add(Bodies.rectangle(900,570,2200,100,{isStatic:true}),"floor");
 buildFort();refreshLoad();
}
function aim(){
 const a=angle.value*Math.PI/180,v=settings[weapon][4]*power.value/100,r=settings[weapon][5]+22;
 return {a,x:143+r*Math.cos(a),y:461-r*Math.sin(a),vx:v*Math.cos(a),vy:-v*Math.sin(a)};
}
function burst(x,y,n,color){
 for(let i=0;i<n;i++)particles.push({x,y,vx:Math.random()*9-4.5,vy:-Math.random()*7,life:32,color});
}
fire.onclick=()=>{
 if(shot||!ammo.length)return;
 const {x,y,vx,vy}=aim();
 ammo.pop();shot=launch(x,y,vx,vy);$("#load").disabled=true;
 effect(0,weapon?.69:1.04);shot.mortar=weapon;age=rest=0;fire.disabled=true;hint();
 const {a}=aim();
 flash={x:x-22*Math.cos(a),y:y+22*Math.sin(a),a};
 for(let i=0;i<32;i++){
 const dir=a+(Math.random()-.5)*1.25,v=1+Math.random()*5;
 smoke.push({x:flash.x,y:flash.y,vx:v*Math.cos(dir),vy:-v*Math.sin(dir),life:35+Math.random()*30,r:5+Math.random()*11});
 }
};
function remove(b){
 if(b.gone)return;effect(1,b.kind==="enemy"?1.4:.9);b.gone=true;Composite.remove(world,b);
 burst(b.position.x,b.position.y,15,b.kind==="enemy"?"#ffe455":"#cd803c");
}
// Defer fracture until the solver has transferred momentum to both bodies.
Events.on(engine,"collisionStart",({pairs})=>{
 if(!shot)return;
 for(const {bodyA:a,bodyB:b,collision} of pairs){
 const n=collision.normal;
 const v=Math.abs((a.velocity.x-b.velocity.x)*n.x+(a.velocity.y-b.velocity.y)*n.y);
 const mass=1/(a.inverseMass+b.inverseMass);
 for(const [t,h] of [[a,b],[b,a]]){
 const falling=t.kind==="enemy"&&h.kind==="block"&&h.position.y<t.position.y&&
 Math.abs(n.y)>.45&&h.velocity.y-t.velocity.y>1.6&&h.mass*v>3;
 if(h.kind==="round"||falling||v>3.5){
 const hit=t.kind==="enemy"&&(falling||h.kind==="round"||
   (v>4.5&&(h.kind!=="block"||h.mass*v>4)));
 const energy=.065*mass*v*v*(h.kind==="round"?shotSpecs[h.mode][2]:1);
 // During collisionStart Matter stores displacement per half step.
 // setVelocity expects velocity normalized to the engine base timestep.
 const incoming=(h.mode===0||h.mode===2)?Body.getVelocity(h):h.velocity;
 impacts.push([t,h,hit?Math.max(4,energy):energy,incoming.x,incoming.y]);
 }
 }
 }
});
const remaining=()=>world.bodies.filter(b=>b.kind==="enemy").length;
function tick(){

 for(const p of smoke){p.x+=p.vx;p.y+=p.vy;p.vx*=.93;p.vy=p.vy*.93-.07;p.life--;p.r+=.33}
 if(smoke.length)smoke=smoke.filter(p=>p.life>0);
 if(shot||buildingTime<60){
 buildingTime++;
 for(let i=0;i<2;i++){
 Engine.update(engine,1000/120);
 if(shot)resolveDamage();
 }
 }
 for(const r of rings)r.life--;
 while(rings.length&&rings[0].life<=0)rings.shift();
 for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.24;p.life--}
 if(particles.length){refresh=true;particles=particles.filter(p=>p.life>0)}
 if(!shot)return;
 age++;
 const {x,y}=shot.position;

 for(const b of [...world.bodies])if(b.kind==="enemy"&&(b.position.x>span||b.position.x<0||b.position.y>560))remove(b);
 const moving=world.bodies.some(b=>b.burning||(!b.isStatic&&b.position.x>=0&&b.position.x<=span&&b.position.y<560&&b.speed>1));
 rest=moving?0:rest+1;
 if(rest>38||age>480){
 for(const b of [...world.bodies])if(b.kind==="round")Composite.remove(world,b);
 shot=null;$("#load").disabled=false;fire.disabled=false;hint();
 won=!remaining();if(won)effect(2);
 if(won||!ammo.length){
 panel.hidden=false;
 $("h2").textContent=won?"¡Fortaleza tomada!":"¡Sin munición!";
 $("p").textContent=won?"Disparos usados · "+(layout.shots-ammo.length):"Prueba otro ángulo o cambia de arma";
 $("#next").textContent=won?"Siguiente fortaleza":"Reintentar";
 }
 }
}
$("#next").onclick=()=>{if(won){level++;menuCount=Math.max(menuCount,level+1)}start()};
$("#reset").onclick=start;
function box(x,y,w,h,fill,r=5,stroke="#40251d"){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
 if(stroke){c.lineWidth=2;c.strokeStyle=stroke;c.stroke()}
}
function dot(x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function text(s,x,y,size,color="#fff4d5"){
 c.fillStyle=color;c.font="bold "+size+"px Georgia";c.textAlign="center";c.fillText(s,x,y);
}
function hero(i,x,y,s){
 const img=heroes[i];if(!img?.naturalWidth)return;
 const w=i?img.width:224,h=i?img.height:208,f=s/Math.max(w,h);
 c.drawImage(img,0,0,w,h,x-w*f/2,y-h*f/2,w*f,h*f);
}
function sprite(x,y,w,h,dx,dy,dw,dh){
 if(atlas.naturalWidth)c.drawImage(atlas,x*2.6125,y*2.6125,w*2.6125,h*2.6125,dx,dy,dw,dh);
}
function cannon(){
 const kick=shot?Math.sin(Math.min(1,age/19)*Math.PI)*15:0;
 c.save();c.translate(143-kick*.5,461);c.rotate(-aim().a);c.translate(-kick,0);
 if(weapon)sprite(270,30,183,141,-41,-43,115,87);
 else sprite(1,66,239,75,-60,-27,177,55);
 c.restore();
 if(weapon)sprite(244,205,234,119,61-kick*.5,441,162,80);
 else sprite(4,212,234,119,58-kick*.5,444,153,77);
 if(flash&&shot&&age<10){
 c.save();c.translate(flash.x,flash.y);c.rotate(-flash.a);c.globalAlpha=1-age/10;
 const glow=c.createRadialGradient(22,0,3,22,0,86);
 glow.addColorStop(0,"#ffffed");glow.addColorStop(.4,"#ffbe24ce");glow.addColorStop(1,"#ff680000");
 dot(22,0,86,glow);
 c.fillStyle="#fffbc5";c.beginPath();c.moveTo(0,-12);
 for(const [x,y] of [[48,-28],[35,-8],[104,0],[39,9],[56,27],[0,13]])c.lineTo(x,y);
 c.fill();c.restore();
 }
 for(const p of smoke){
 c.globalAlpha=Math.min(.57,p.life/65);
 dot(p.x,p.y,p.r,"#b6b0a7");dot(p.x,p.y-p.r*.24,p.r*.91,"#fff8e6");
 }
 c.globalAlpha=1;
 if(!shot){
 const {a}=aim(),len=35+power.value*1.65;
 c.save();c.translate(143,461);c.rotate(-a);c.translate(settings[weapon][5]+3,0);
 c.lineCap="round";
 c.beginPath();c.moveTo(0,0);c.lineTo(len,0);
 c.strokeStyle="#fff6d8dd";c.lineWidth=8;c.stroke();
 c.strokeStyle="#f32624";c.lineWidth=5;c.stroke();
 dot(len,0,6,"#d21919");c.restore();
 }
}
function drawScene(){
 const ratio=canvas.width/1200;
 c.setTransform(ratio,0,0,ratio,0,0);c.imageSmoothingQuality="medium";
 c.clearRect(0,0,1200,600);
 c.save();
 const scale=1200/span;
 c.translate(0,520*(1-scale));c.scale(scale,scale);
 box(-4,549,span+8,140,"#694123",0);
 for(let i=0;i<span+40;i+=330)sprite(242,347,237,95,i-10,461,354,154);
 hero(gunner,61,452-(shot?Math.max(0,14-age):0),118);
 if(shot)cannon();
 for(const b of world.bodies){
 c.save();c.translate(b.position.x,b.position.y);c.rotate(b.angle);
 if(b.kind==="block")paintBlock(b);
 if(b.kind==="round")paintRound(b);
 c.restore();
 }
 for(const r of rings){
 c.beginPath();c.arc(r.x,r.y,r.radius*(1-r.life/19),0,Math.PI*2);
 c.strokeStyle="rgba(255,182,51,"+r.life/19+")";c.lineWidth=r.life;c.stroke();
 }
 for(const p of particles){c.globalAlpha=p.life/32;dot(p.x,p.y,p.life/5,p.color)}
 c.globalAlpha=1;
 c.restore();
 if(shot&&!shot.gone&&520+(shot.position.y-520)*scale<0){
 const x=shot.position.x*scale;
 dot(x,34,32,"#143743dd");dot(x,34,16,"#526274");text("▲",x,84,20,"#fff");
 }
 const navy="#102f39ed",gold="#ffcd73";
 box(18,16,294,74,navy,18,gold);
 text("SALVA  •  "+(level+1)+"  ·  "+weather,165,43,17,gold);
 text(titles[scene],165,73,26);
 box(996,16,186,60,navy,16,gold);
 text("Enemigos   "+remaining(),1089,54,23);
 box(460,18,280,48,navy,14,gold);
 text("Derrota a los enemigos",600,50,22);
 box(18,546,350,48,navy,14,gold);
 text(crewNames[gunner]+"  ·  Tiros "+ammo.length,193,578,22,gold);
 box(845,546,337,48,navy,14,gold);
 text(shells[weapon*3+loads[weapon]],1013,578,22);
}
// Keep idle motion independent of aim input and static terrain.
const actors=document.createElement("canvas"),actorCtx=actors.getContext("2d");
actors.style.cssText=overlay.style.cssText+";left:0;top:0;width:100%;height:100%;";
actors.setAttribute("aria-hidden","true");
canvas.parentElement.style.position="relative";
overlay.before(actors);actors.style.height="auto";
let lastSpan;
const erased=[];
function drawEnemies(t){
 const w=overlay.width,h=overlay.height;
 if(actors.width!==w||actors.height!==h||lastSpan!==span){actors.width=w;actors.height=h;lastSpan=span}
 const g=actorCtx,k=1200/span;
 g.resetTransform();
 g.scale(w/1200,h/600);g.translate(0,520-520*k);g.scale(k,k);
 for(const pos of erased)g.clearRect(pos.x-65,pos.y-65,130,130);
 erased.length=0;
 for(const b of world.bodies){
 if(b.kind!=="enemy")continue;
 erased.push({x:b.position.x,y:b.position.y});
 const phase=t*.004+b.id*2.7,wave=Math.sin(phase);
 g.save();g.translate(b.position.x,b.position.y);g.rotate(b.angle);
 if(!b.species&&boar.naturalWidth){
 // Plant the hooves while breathing, then paw and snort.
 const snort=Math.pow(Math.max(0,Math.sin(phase*.47)),8);
 g.translate(0,23);g.rotate(.025*wave+.105*snort);
 g.scale(1-.024*wave,1+.054*wave);
 g.drawImage(boar,-31,-49,62,50);
 if(snort>.35){
 g.fillStyle="rgba(255,255,240,.7)";
 for(let j=0;j<2;j++){g.beginPath();g.arc(-27-snort*(9+j*6),-15-j*6,3*snort,0,Math.PI*2);g.fill()}
 }
 }else if(foes.naturalWidth){
 const bat=b.species===2;
 const frame=bat?1+Math.floor(t/110)%2:0;
 g.translate(0,bat?-7+5*wave:23);
 g.rotate((bat?.09:.055)*wave);
 if(!bat)g.scale(1-.035*wave,1+.06*wave);
 g.drawImage(foes,frame*256,0,256,176,-36,bat?-25:-48,72,49);
 }
 g.restore();
 }
}
// Only the barrel, arc and readout follow the pointer.
function drawAim(){
 c=ink;
 c.imageSmoothingQuality="low";
 const k=overlay.width/1200;
 c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,1200,601);
 if(!shot){
 c.save();
 const scale=1200/span;
 c.translate(0,520*(1-scale));c.scale(scale,scale);
 cannon();c.restore();
 if(drag){
 dot(drag.x,drag.y,24,"#11333d88");dot(drag.x,drag.y,10,"#ffdf89");
 }
 }
 c=base;dirty=false;
}
for(const img of [atlas,boar,foes,...scenes,...heroes])img.addEventListener("load",()=>{refresh=dirty=true});
let last=0,acc=0,prevShot=null,previousActors=-Infinity;
function loop(t){
 if(cover.open)return;
 animateSky(t);
 const dt=Math.min(50,t-last);
 if(drag)followAim(dt);
 acc+=Math.min(100,t-last);last=t;
 while(acc>=1000/60){tick();acc-=1000/60}
 if(refresh||shot||prevShot||particles.length||buildingTime<60){
 drawScene();refresh=false;
 }
 if(shot||refresh||dirty||prevShot||t-previousActors>=32){drawEnemies(t);previousActors=t}
 if(dirty||shot!==prevShot)drawAim();
 prevShot=shot;
 animationId=requestAnimationFrame(loop);
}
function coords(e){
 const r=drag?.rect||canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)*1200/r.width,y:(e.clientY-r.top)*600/r.height};
}
// Follow the latest sample at display cadence, including between touch events.
function followAim(dt){
 const da=drag.angle-angle.value,dp=drag.power-power.value;
 if(!da&&!dp)return;
 const gain=1-Math.exp(-dt/20);
 angle.value+=Math.abs(da)<.001?da:da*gain;
 power.value+=Math.abs(dp)<.001?dp:dp*gain;
 dirty=true;
}
function point(e){
 if(!drag||drag.id!==e.pointerId)return;
 const pos=coords(e),wasReady=drag.ready;
 const distance=Math.hypot(pos.x-drag.x,pos.y-drag.y);
 drag.ready=distance>(wasReady?12:24);
 // Consume each delta even at the stops so reversing responds immediately.
 const dy=drag.lastY-pos.y,dx=pos.x-drag.lastX;
 drag.lastX=pos.x;drag.lastY=pos.y;
 if(dy*(drag.angle-angle.value)<0)drag.angle=angle.value;
 if(dx*(drag.power-power.value)<0)drag.power=power.value;
 drag.angle=Math.max(angle.min,Math.min(angle.max,drag.angle+dy*(angle.max-angle.min)/240));
 drag.power=Math.max(35,Math.min(100,drag.power+dx*.22));
 if(wasReady!==drag.ready)hint();
}
canvas.onpointerdown=e=>{
 if(shot||drag||!panel.hidden||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 const origin=coords(e);
 drag={...origin,lastX:origin.x,lastY:origin.y,angle:angle.value,power:power.value,rect:canvas.getBoundingClientRect(),id:e.pointerId,started:e.timeStamp,ready:false};hint();
};
canvas.onpointermove=point;
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 point(e);const ready=drag.ready;
 // Quick swipes can end before the first rendered frame.
 if(ready&&e.timeStamp-drag.started<90){
 angle.value=drag.angle;power.value=drag.power;
 }
 drag=null;
 if(ready){update();fire.click()}else cancelAim();
};
function cancelAim(){
 drag=null;
 angle.value=settings[weapon][2];power.value=settings[weapon][3];hint();
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.id===e.pointerId)cancelAim()
};
const cover=$("#cover");
let chosen=0,animationId;
function choose(step){
 chosen=(chosen+step+menuCount)%menuCount;
 $("#mapTitle").innerHTML="<small>MAPA "+(chosen+1)+(chosen<3?"":" · ALEATORIO")+"</small>"+titles[landscapeAt(chosen)];
}
function openMenu(){
 cancelAnimationFrame(animationId);chosen=level;choose(0);
 $("#bay").append(soundButton);
 cover.showModal();
}
cover.oncancel=e=>e.preventDefault();
$("#prev").onclick=()=>choose(-1);
$("#forward").onclick=()=>choose(1);
$("#home").onclick=openMenu;
$("#play").onclick=()=>{
 $("#reset").before(soundButton);
 cover.close();level=chosen;start();
 last=performance.now();acc=0;
 animationId=requestAnimationFrame(loop);
};
$("#leftCrew").onclick=()=>cycleCrew(-1);
$("#rightCrew").onclick=()=>cycleCrew(1);
for(const im of heroes)im.addEventListener("load",()=>cycleCrew(0));
cycleCrew(0);select(0);openMenu();



