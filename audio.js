const soundButton=document.querySelector("#sound");
const theme=new Audio("assets/mar.mp3");
theme.loop=true;
theme.volume=.21;
const effects=["assets/boom.mp3","assets/impacto.mp3","assets/victoria.mp3"].map(path=>{
 const clip=new Audio(path);
 clip.preload="auto";
 clip.preservesPitch=false;
 return clip;
});
let muted=false,unlocked=false,lastImpact=-Infinity;
function playMusic(){
 if(unlocked&&!muted&&!document.hidden&&theme.paused)theme.play().catch(()=>{});
}
function effect(index,rate=1){
 if(!unlocked||muted||document.hidden)return;
 if(index===1){
 const now=performance.now();
 if(now-lastImpact<140)return;
 lastImpact=now;
 }
 const clip=effects[index];
 clip.volume=[.65,.32,.36][index];
 clip.playbackRate=rate;
 clip.currentTime=0;
 clip.play().catch(()=>{});
}
document.addEventListener("pointerdown",e=>{
 if(e.target!==soundButton){unlocked=true;playMusic()}
},{capture:true});
soundButton.onclick=()=>{
 muted=!muted;unlocked=true;
 soundButton.textContent=muted?"🔇":"🔊";
 soundButton.setAttribute("aria-label",muted?"Activar sonido":"Silenciar");
 if(muted){theme.pause();effects.forEach(a=>a.pause())}else playMusic();
};
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){theme.pause();effects.forEach(a=>a.pause())}else playMusic();
});
document.addEventListener("pointerup",e=>{if(e.target!==soundButton)playMusic()},{capture:true});
