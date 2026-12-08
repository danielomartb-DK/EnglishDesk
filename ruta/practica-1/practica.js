"use strict";
const tasks=[["a0-1","Escucha y encuentra el saludo","escucha","Hi! I'm Sam.","¡Hola! Soy Sam.","¿Cómo saluda Sam?",["Hi!","Bye!","Thanks!"],0,"Hi abre una conversación. Bye la cierra."],["a0-2","Reconoce la pregunta","escucha","What's your name?","¿Cómo te llamas?","¿Qué quiere saber la otra persona?",["Tu país","Tu nombre","Tu edad"],1,"Name quiere decir nombre."],["a0-3","Elige una respuesta","lectura","Hi! I'm Alex. What's your name?","¡Hola! Soy Alex. ¿Cómo te llamas?","¿Qué le responderías?",["See you!","I'm Dani.","I'm from Canada."],1,"I'm + nombre responde a What's your name?"],["a0-4","Pide que repitan","lectura","Could you repeat that, please?","¿Puedes repetir eso, por favor?","¿Cuándo te sirve esta frase?",["Cuando quieres despedirte","Cuando quieres decir tu país","Cuando no entendiste lo que dijeron"],2,"Pedir que repitan ayuda a mantener una conversación."],["a0-5","Ensaya en voz alta","habla","Hi! I'm Sam. What's your name?","¡Hola! Soy Sam. ¿Cómo te llamas?","Escucha el modelo, luego di un saludo, preséntate y pregunta el nombre. Usa un nombre inventado. No grabamos ni calificamos tu voz.",[],null,"Si practicas sin hablar, prueba a escribir la conversación fuera de la actividad."],["a0-6","Resuelve una conversación nueva","escritura","","","Vas a conocer a Robin. Escribe cuatro mensajes cortos en inglés sin consultar el modelo.",[],null,"Las comprobaciones reconocen expresiones comunes de esta práctica. Una persona puede ayudarte a revisar otras respuestas válidas."]];
const clean=x=>x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’']/g,"").replace(/[^a-z0-9 ]/g," ").trim().replace(/\s+/g," ");
const rules=[/^(hi|hello|hey)( [a-z0-9]+)?$/,/^(i am|im|my name is) [a-z][a-z0-9]*( [a-z][a-z0-9]*){0,4}$/,/^(what is your name|whats your name|may i ask your name)$/,/^(bye|goodbye|good bye|see you|see you later|bye bye)$/];
function judge(texts){return texts.map((x,i)=>rules[i].test(clean(x)));}
function boot(){
 const key="englishdesk-a0-starter-v1";let done=[];
 try{const x=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(x))done=[...new Set(x.filter(n=>Number.isInteger(n)&&n>=0&&n<6))];}catch{}
 const area=document.getElementById("activities");
 function record(i,yes=true){done=yes?[...new Set([...done,i])]:done.filter(x=>x!==i);try{localStorage.setItem(key,JSON.stringify(done));}catch{};meter();}
 function meter(){document.getElementById("practice-progress").value=done.length;document.getElementById("practice-meter").textContent=done.length+" de 6 actividades registradas";}
 for(const [i,[id,title,skill,en,es,prompt,opts,answer,hint]] of tasks.entries()){
  const card=document.createElement("section");card.className="activity";card.id=id;
  const wrap=(english,spanish)=>'<details><summary>Ver transcripción y apoyo en español</summary><p lang="en">'+english+'</p><p>'+spanish+'</p></details>';
  let h='<p class="label">'+skill+'</p><h2>'+(i+1)+'. '+title+'</h2><p>'+prompt+'</p>';
  if(en)h+='<fieldset><legend>Audio y apoyo</legend><button class="audio" type="button" data-speed="0.95">Escuchar</button> <button class="audio" type="button" data-speed="0.72">Más despacio</button>'+((i===2||i===3)?'<p class="lessonword" lang="en">'+en+'</p>':"")+wrap(en,es)+'</fieldset>';
  if(opts.length)h+='<form><fieldset><legend>Escoge una respuesta</legend>'+opts.map((o,j)=>'<label><input name="choice" type="radio" value="'+j+'"> <span>'+o+'</span></label>').join("")+'</fieldset><button>Comprobar</button></form>';
  if(i===4)h+='<p>'+hint+'</p><label><input type="checkbox" class="self" '+(done.includes(i)?"checked":"")+'> Ya practiqué mi respuesta en voz alta o por escrito.</label>';
  if(i===5)h+='<div class="lessonword">Robin quiere conocerte. Saluda, di cómo te llamas, pregunta su nombre y despídete.</div><form>'+["Tu saludo","Tu nombre en una frase","Pregunta su nombre","Tu despedida"].map((l,j)=>'<label class="answer">'+l+' <input type="text" name="line'+j+'" maxlength="100" lang="en" autocomplete="off" spellcheck="false"></label>').join("")+'<button>Revisar mi conversación</button></form><p>'+hint+'</p><details id="model" hidden><summary>Comparar con un ejemplo</summary><p lang="en">Hi! My name is Jamie. What’s your name? See you later!</p></details>';
  h+='<p class="feedback" role="status"></p>';card.innerHTML=h;area.append(card);
  const f=card.querySelector(".feedback");
  card.querySelectorAll(".audio").forEach(b=>b.addEventListener("click",()=>{
   if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==="undefined"){f.textContent="No hay voz disponible. Abre la transcripción.";return;}
   window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(en);u.lang="en-US";u.rate=Number(b.dataset.speed);u.onerror=()=>{f.textContent="Si no oyes la frase, abre la transcripción.";};window.speechSynthesis.speak(u);
  }));
  card.querySelector(".self")?.addEventListener("change",e=>record(i,e.target.checked));
  card.querySelector("form")?.addEventListener("submit",e=>{
   e.preventDefault();const data=new FormData(e.target);
   if(i<4){const c=data.get("choice");if(c===null){f.textContent="Escoge una opción.";return;}const ok=Number(c)===answer;f.textContent=(ok?"Correcto. ":"Intenta otra vez. ")+hint;if(ok)record(i);return;}
   const answers=Array.from({length:4},(_,j)=>String(data.get("line"+j)||""));
   if(answers.some(a=>!a.trim())){f.textContent="Prueba los cuatro mensajes antes de comparar.";return;}
   const result=judge(answers).filter(Boolean).length;
   f.textContent=result===4?"Cumpliste las cuatro acciones. Prueba ahora con otro nombre, sin el ejemplo.":"Reconocí "+result+" de 4 acciones. Compara con el modelo y vuelve a intentar; una frase distinta también podría ser correcta.";
   card.querySelector("#model").hidden=false;if(result===4)record(i);
  });
 }
 meter();
}
if(typeof document!=="undefined")boot();