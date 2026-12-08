"use strict";
const lines=["I wake up at seven each day.","I catch the bus at half past eight.","I walk home at five on weekdays.","I turn off the light when it's late."];
const play=document.querySelector("#play"),stop=document.querySelector("#stop"),status=document.querySelector("#voice");
const voice=window.speechSynthesis;
let generation=0,timer=null;
function halt(message){generation++;clearTimeout(timer);voice?.cancel();stop.disabled=true;play.disabled=false;status.textContent=message;}
if(!voice||typeof SpeechSynthesisUtterance!=="function"){status.textContent="No hay una voz disponible. Puedes abrir la letra y hacer las pausas al leer.";}
else{
 play.hidden=false;stop.hidden=false;stop.disabled=true;
 stop.addEventListener("click",()=>halt("Audio detenido. Puedes volver a empezar."));
 play.addEventListener("click",()=>{
  halt("");const token=generation;stop.disabled=false;play.disabled=true;
  function speak(i){if(token!==generation)return;if(i===lines.length){halt("Rima terminada. Ahora cambia dos detalles de la rutina.");return;}
   status.textContent="Línea "+(i+1)+" de "+lines.length+". Después de escuchar, puedes hacer eco.";
   const u=new SpeechSynthesisUtterance(lines[i]);u.lang="en-US";u.rate=.84;
   u.onend=()=>{if(token===generation)timer=setTimeout(()=>speak(i+1),2000);};
   u.onerror=()=>{if(token===generation)halt("La voz no pudo reproducirse. Abre la letra para seguir sin audio.");};
   voice.speak(u);
  }
  speak(0);
 });
 window.addEventListener("pagehide",()=>halt(""));
}