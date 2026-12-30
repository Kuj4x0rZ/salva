"use strict";
const crewNames=["Burrito","Gata","Oso","Capibara","Unicornio rosa","Unicornio blanco","Rana","Chinche","Osito polar","Duende"];
const shells=["Bola de hierro","Metralla","Triple bola","Explosiva","Fragmentación","Incendiaria"];
const loads=[0,0],impacts=[],rings=[];
let gunner=0,buildingTime=0;
function cycleCrew(dir){
 gunner=(gunner+dir+crewNames.length)%crewNames.length;
 $("#who").textContent=crewNames[gunner];
 const g=$("#portrait").getContext("2d"),im=heroes[gunner];
 g.clearRect(0,0,144,122);
 if(!im.naturalWidth)return;
 const w=gunner?im.width:224,h=gunner?im.height:208,k=Math.min(144/w,122/h);
 g.drawImage(im,0,0,w,h,(144-w*k)/2,(122-h*k)/2,w*k,h*k);
}
function refreshLoad(){
 const picker=$("#load");
 picker.replaceChildren();
 shells.slice(weapon*3,weapon*3+3).forEach((label,i)=>{
 const btn=document.createElement("button");
 btn.textContent=label;
 btn.setAttribute("aria-pressed",i===loads[weapon]);
 btn.onclick=()=>{
 if(shot||drag)return;
 loads[weapon]=i;refresh=true;
 for(const child of picker.children)child.setAttribute("aria-pressed",child===btn);
 };
 picker.append(btn);
 });
 picker.disabled=!!shot;
}
function buildFort(){
 impacts.length=rings.length=0;buildingTime=0;
 for(const [j,[x,n,rise=0,kind=j+level,narrow=0]] of layout.towers.entries()){
 let y=520;
 for(let k=0;k<n;k++){
 const h=94+Math.round(rise*.55/n);
 const width=174-12*k-narrow;
 const offset=width/2-22;
 for(const d of [-offset,offset])block(x+d,y-h/2,23,h);
 block(x,y-h-10,width,20);
 add(Bodies.rectangle(x,y-23,54,46,{chamfer:{radius:10},density:.0008}),"enemy",{species:(kind+k)%3});
 y-=h+20;
 }
 }
}
function projectile(x,y,vx,vy,r,mode,density){
 const b=add(Bodies.circle(x,y,r,{density,frictionAir:0,restitution:.21,collisionFilter:{group:-8,mask:(mode===0||mode===2)?0xfffffffd:0xffffffff}}),"round",{mode,r});
 Body.setVelocity(b,{x:vx,y:vy});Body.setAngularVelocity(b,.075);
 return b;
}
// Radius, density and contact damage are independent of launch speed.
const shotSpecs=[
 [21,.009,1.9], [9,.009,2.25], [15,.0085,2.25],
 [18,.005,1], [18,.005,1], [18,.005,1], [7,.009,2.05]
];
function launch(x,y,vx,vy){
 const m=weapon*3+loads[weapon];
 const [radius,density]=shotSpecs[m];
 const round=projectile(x,y,vx,vy,radius,m,density);
 const count=m===1?6:m===2?1:0;
 for(let i=-count;i<=count;i++)if(i){
 const a=i*(m===1?.019:.064),s=Math.sin(a),q=Math.cos(a);
 projectile(x,y,vx*q-vy*s,vy*q+vx*s,round.r,m,density);
 }
 return round;
}
function damage(b,energy){
 if(b.gone)return;
 if(b.kind==="enemy"){if(energy>3)remove(b);return}
 if(b.kind!=="block")return;
 b.hp-=energy;
 if(b.hp>0)return;
 remove(b);
 // Two physical remnants retain the parent beam's velocity and spin.
 if(b.broken||world.bodies.length>100)return;
 for(const d of [-1,1]){
 const horizontal=b.w>b.h,offset=(horizontal?b.w:b.h)*d*.28;
 const a=b.angle+(horizontal?0:Math.PI/2);
 const part=block(b.position.x+Math.cos(a)*offset,b.position.y+Math.sin(a)*offset,
 horizontal?b.w*.4:b.w*.65,horizontal?b.h*.65:b.h*.4);
 part.collisionFilter.category=2;part.broken=true;part.hp=2;
 Body.setAngle(part,b.angle);Body.setAngularVelocity(part,b.angularVelocity+d*.06);
 Body.setVelocity(part,{x:b.velocity.x+d*1.7,y:b.velocity.y-1.6});
 }
}
function detonate(b){
 const {x,y}=b.position,m=b.mode;
 const radius=m===3?254:m===4?156:183;
 effect(0,m===5?1.4:.82);
 rings.push({x,y,radius,life:18});
 burst(x,y,30,m===5?"#ff7617":"#ffdc84");
 for(const t of [...world.bodies]){
 if(!["block","enemy"].includes(t.kind))continue;
 const dx=t.position.x-x,dy=t.position.y-y,d=Math.hypot(dx,dy);
 const strength=Math.max(0,1-Math.max(0,d-Math.max(t.w||0,t.h||0)*.35)/radius);
 if(!strength)continue;
 if(m===5){
 if(t.kind==="block"&&!t.burning)t.burning=1;
 if(t.kind==="enemy"&&strength>.15)damage(t,5);
 continue;
 }
 const impulse=strength*(m===3?24:15)/Math.sqrt(Math.max(.6,t.mass));
 Body.setVelocity(t,{x:t.velocity.x+dx/(d||1)*impulse,y:t.velocity.y+(dy/(d||1)-.4)*impulse});
 damage(t,strength*(m===3?43:23));
 }
 if(m===4)for(let i=0;i<32;i++){
 const a=i*Math.PI/16;
 projectile(x,y,Math.cos(a)*21,Math.sin(a)*21,shotSpecs[6][0],6,shotSpecs[6][1]);
 }
}
// Matter normals point from B to A. Count vertical contact only, not side brushes.
function checkCrushing(){
 const loads=new Map();
 for(const pair of engine.pairs.list){
 if(!pair.isActive||Math.abs(pair.collision.normal.y)<.55)continue;
 const {bodyA:a,bodyB:b}=pair;
 const enemy=a.kind==="enemy"?a:b.kind==="enemy"?b:null;
 if(!enemy||enemy.gone)continue;
 const other=enemy===a?b:a;
 if(other.gone||other.kind==="round")continue;
 const above=(enemy===a?1:-1)*pair.collision.normal.y>0;
 const contact=loads.get(enemy)||{weight:0,supported:false};
 if(!above)contact.supported=true;
 else if(other.kind==="block")contact.weight+=other.mass;
 loads.set(enemy,contact);
 }
 for(const enemy of world.bodies){
 if(enemy.kind!=="enemy")continue;
 const load=loads.get(enemy);
 enemy.pinned=load?.supported&&load.weight>=1.55?(enemy.pinned||0)+1:0;
 if(enemy.pinned===22)impacts.push([enemy,enemy,5]);
 }
}
function resolveDamage(){
 checkCrushing();
 for(const [t,h,energy,vx,vy] of impacts){
 if(h.gone||t.gone)continue;
 if(h.kind==="round"&&h.mode>=3&&h.mode<=5){
 h.gone=true;Composite.remove(world,h);detonate(h);continue;
 }
 if(energy>1.5)damage(t,energy);
 // Carry a fraction of the incoming momentum through a fractured support.
 if(h.kind==="round"&&(h.mode===0||h.mode===2)&&t.kind==="block"&&t.gone&&!t.broken&&
    Math.hypot(vx,vy)>6&&(h.pierced||0)<(h.mode===0?3:1)){
 h.pierced=(h.pierced||0)+1;
 const retention=h.mode===0?.81:.68;
 Body.setVelocity(h,{x:vx*retention,y:vy*retention});
 }
 }
 impacts.length=0;
 for(const b of [...world.bodies]){
 if(!b.burning)continue;
 b.burning++;
 if(b.burning%13===0){
 for(const t of world.bodies){
 if(t.kind==="enemy"&&t.position.x>b.bounds.min.x-35&&t.position.x<b.bounds.max.x+35&&t.position.y>b.bounds.min.y-38&&t.position.y<b.bounds.max.y+38){damage(t,4);continue}
 if(t.kind!=="block"||t.burning||t.broken)continue;
 if(Matter.Bounds.overlaps(b.bounds,t.bounds)||Matter.Query.collides(b,[t]).length||
 (t.bounds.min.x<=b.bounds.max.x+5&&t.bounds.max.x>=b.bounds.min.x-5&&
 t.bounds.min.y<=b.bounds.max.y+5&&t.bounds.max.y>=b.bounds.min.y-5))t.burning=1;
 }
 }
 damage(b,.155);
 }
}
function paintRound(b){
 const r=b.r;
 dot(0,0,r,"#101a23");dot(-r*.08,-r*.09,r*.84,["#394859","#c89546","#596776","#354053","#804437","#d45219","#e8bb64"][b.mode]);
 dot(-r*.32,-r*.36,r*.23,"#fff4cd");
 if(b.mode>=3&&b.mode<=5){box(-4,-r-6,9,8,"#be8935",2);dot(1,-r-8,4,"#ffdf55")}
}
function paintBlock(b){
 let {w,h}=b;
 if(w<h){c.rotate(Math.PI/2);[w,h]=[h,w]}
 sprite(3,386,233,46,-w/2,-h/2,w,h);
 if(b.hp<b.maxHP*.7)text("ϟ",0,7,21,"#482419");
 if(b.burning){
 for(let j=-w*.4;j<w*.5;j+=14){
 const size=12+7*Math.sin(j+b.burning*.29);
 dot(j,0,size,"#ff5319cc");dot(j,-3,size*.65,"#ffca28");
 dot(j,-(b.burning+j+200)%42,2,"#ffe26c");
 }
 }
}
let sky,skyFrame=-1;
function setSky(){
 if(!sky){
 sky=document.createElement("canvas");sky.id="weather";sky.width=1200;sky.height=600;
 canvas.before(sky);
 }
 sky.style.backgroundImage='url("'+scenes[scene].src+'")';skyFrame=-1;
}
function animateSky(t){
 const frame=Math.floor(t*.03);
 if(!sky||frame===skyFrame)return;
 skyFrame=frame;
 const g=sky.getContext("2d"),s=frame/30;
 g.clearRect(0,0,1200,600);
 g.lineCap="round";
 for(let i=0;i<6;i++){
 const x=(s*32+i*62+level*247)%1400-100,y=117+Math.sin(s*.64+i*.4)*24+i%3*26;
 const flap=7*Math.sin(s*5+i*.46);
 g.beginPath();g.moveTo(x-14,y-flap);g.quadraticCurveTo(x-4,y-6,x,y+2);
 g.quadraticCurveTo(x+4,y-6,x+14,y-flap);g.strokeStyle=scene>=9?"#fffae5":"#254462bf";g.lineWidth=2.8;g.stroke();
 }
 const storm=weather==="Tormenta",rain=storm||weather==="Lluvia",snow=scene>=9;
 const gust=weather==="Ventisca"||weather==="Viento"||storm;
 const wind=(gust?100:23)*(1+.4*Math.sin(s*1.6));
 if(rain||weather==="Ventisca"){
 g.fillStyle=rain?"#18355745":"#d8ecff33";g.fillRect(0,0,1200,600);
 }
 if(storm&&frame%319<5){
 g.globalAlpha=(5-frame%319)*.05;g.fillStyle="#effaff";g.fillRect(0,0,1200,600);
 g.globalAlpha=.72;g.strokeStyle="white";g.lineWidth=2;
 const x=260+(Math.floor(frame/319)*239)%680;
 g.beginPath();g.moveTo(x,0);g.lineTo(x-54,89);g.lineTo(x-17,80);g.lineTo(x-90,192);g.stroke();g.globalAlpha=1;
 }
 const count=rain?148:snow?(gust?170:weather==="Nieve suave"?48:94):38;
 g.strokeStyle="#d6edff99";g.lineWidth=1.6;g.beginPath();
 for(let i=0;i<count;i++){
 const x=(i*313+s*(gust?100:23)+42*Math.sin(s+i)+55)%1290-45;
 const y=(i*157+s*((rain?490:snow?41:23)+i%23))%560-20;
 if(rain){g.moveTo(x,y);g.lineTo(x+wind*.11,y+12+i%14);continue}
 if(weather==="Brisa"&&[0,3,8].includes(scene)){
 g.fillStyle="rgba(255,251,198,"+(.42+.4*Math.sin(i+s*3))+")";g.fillRect(x,300+y*.32,7+i%12,2);
 }else{
 g.fillStyle=snow?"#ffffffce":weather==="Pétalos"?"#ffd1e1dc":"#ffdd79ce";
 g.beginPath();g.ellipse(x,y,2+i%3,snow?2:1.6,s*2+i,0,Math.PI*2);g.fill();
 }
 }
 if(rain)g.stroke();
 if(gust){
 g.strokeStyle="#fff9";g.lineWidth=1.5;
 for(let i=0;i<6;i++){
 const x=(i*273+s*198)%1500-200,y=110+i*65+Math.sin(s+i)*22;
 g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+50,y-10,x+wind,y);g.stroke();
 }
 }
}
