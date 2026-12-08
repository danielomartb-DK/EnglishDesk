"use strict";
function hour(text){
 const s=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’']/g,"").trim();
 const tokens=[...s.matchAll(/\b(\d{1,2}):(\d{2})\b/g)];
 const form=[];for(const m of tokens)if(+m[1]>=1&&+m[1]<=12&&+m[2]<60)form.push([+m[1],+m[2]]);
 const word=s.replace(/[:-]/g," ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ");
 const nums={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
 for(const m of word.matchAll(/\b(half past|a quarter past|quarter past|a quarter to|quarter to) (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[1-9]|1[0-2])\b/g)){const h=nums[m[2]]||+m[2];form.push([m[1].endsWith("to")?(h+10)%12+1:h,m[1]==="half past"?30:m[1].endsWith("to")?45:15]);}
 for(const m of word.matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (fifteen|thirty|forty five)\b/g))form.push([nums[m[1]],m[2]==="fifteen"?15:m[2]==="thirty"?30:45]);
 const unique=[...new Set(form.map(f=>f.join(":")))];return unique.length===1?unique[0]:null;
}
function mount(){
 const k="ed-a1-horario-v1",fields=["listen","read","oral","transfer"];let done=[];
 try{const d=JSON.parse(localStorage.getItem(k)||"[]");if(Array.isArray(d))done=[...new Set(d.filter(v=>fields.includes(v)))];}catch{}
 const mark=(id,yes=true)=>{done=yes?[...new Set([...done,id])]:done.filter(x=>x!==id);try{localStorage.setItem(k,JSON.stringify(done));}catch{};meter();};
 const meter=()=>{document.getElementById("avance").value=done.length;document.getElementById("avance-label").textContent=done.length+" de 4 actividades registradas";};meter();
 const oral=document.getElementById("oral");oral.checked=done.includes("oral");oral.addEventListener("change",()=>mark("oral",oral.checked));
 const lines={model:["What time is the class?","It starts at half past eight.","And what time do we meet?","At a quarter past eight."],half:["It's half past eight."],quarter:["It's a quarter to ten."],direct:["It's eight fifteen."]};
 for(const b of document.querySelectorAll("[data-voice]"))b.addEventListener("click",()=>{
  const info=b.closest(".step").querySelector(".media-note");info.textContent="";
  if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==="undefined"){info.textContent="No hay una voz disponible. Lee el texto de apoyo.";return;}
  window.speechSynthesis.cancel();const voices=window.speechSynthesis.getVoices().filter(x=>x.lang.toLowerCase().startsWith("en"));for(const [i,line] of lines[b.dataset.voice].entries()){const u=new SpeechSynthesisUtterance(line);u.lang="en-US";u.rate=Number(b.dataset.rate);if(voices.length)u.voice=voices[i%voices.length];u.onerror=ev=>{if(!["canceled","interrupted"].includes(ev.error))info.textContent="No se pudo reproducir la voz. Usa el texto de apoyo.";};window.speechSynthesis.speak(u);}
 });
 for(const f of document.querySelectorAll("[data-check]"))f.addEventListener("submit",ev=>{
  ev.preventDefault();const d=new FormData(f),area=f.querySelector(".feedback"),key=f.dataset.check;
  if(key==="transfer"){
   const m=String(d.get("meet")||""),c=String(d.get("class")||"");if(!m.trim()||!c.trim()){area.textContent="Intenta las dos confirmaciones antes de ver el modelo.";return;}
   const a=hour(m),b=hour(c);document.getElementById("model").hidden=false;
   if(a==="11:15"&&b==="11:30"){area.textContent="Correcto: confirmaste ambas horas. Usa el modelo para revisar si tus mensajes también dejan claro qué ocurre a cada hora.";mark(key);}
   else if(a==="11:30"&&b==="11:15")area.textContent="Las horas quedaron intercambiadas. Se encuentran antes de que empiece la clase.";
   else area.textContent="No pude reconocer ambas horas. Prueba con a quarter past eleven, half past eleven o un formato numérico equivalente.";
   return;
  }
  const val=d.get("answer");if(val===null){area.textContent="Escoge una respuesta.";return;}
  const ok=key==="listen"?val==="15":val==="check";if(ok)mark(key);
  area.textContent=key==="listen"?(ok?"Correcto: a quarter past eight es 08:15.":"Distingue meet de class. Escucha de nuevo «What time do we meet?»"):(ok?"Correcto: check-in es el registro de llegada.":"Mira la línea que dice Check-in. Class corresponde al comienzo de la clase.");
 });
}
if(typeof document!=="undefined")mount();