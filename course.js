"use strict";

const COURSE_SKILLS = [
  { id:"reading", name:"Reading", label:"Comprensión lectora", icon:"book", tone:"blue" },
  { id:"listening", name:"Listening", label:"Comprensión auditiva", icon:"audio", tone:"" },
  { id:"speaking", name:"Speaking", label:"Expresión oral", icon:"mic", tone:"green" },
  { id:"writing", name:"Writing", label:"Expresión escrita", icon:"pen", tone:"peach" }
];
const GRAMMAR_NOTES = [
  ["Usa am con I, is con he o she y are con you, we o they. En presente simple, la mayoría de los verbos añade -s con he o she.","I’m a tutor. Maya teaches online.","Soy tutor. Maya enseña en línea."],
  ["There is introduce una cosa y there are introduce varias. Para dar una instrucción, empieza directamente con el verbo.","There are two rooms on this floor. Take the stairs.","Hay dos salas en este piso. Usa las escaleras."],
  ["Usa can o can’t seguido del verbo base para hablar de lo que puedes hacer. Para pedir un dato, empieza con Can I have…?","I can find the order. Can I have your order number?","Puedo buscar el pedido. ¿Me das tu número de pedido?"],
  ["Usa el pasado simple para una acción terminada ayer. Para un plan próximo, usa am, is o are + going to + verbo.","Yesterday I wrote the script. Tomorrow I’m going to record it.","Ayer escribí el guion. Mañana lo voy a grabar."],
  ["El presente continuo también sirve para un plan ya agendado. Después de confirm, la pregunta indirecta conserva el orden del enunciado.","I’m meeting a client at two. Could you confirm what time the call starts?","Me reúno con un cliente a las dos. ¿Podrías confirmar a qué hora empieza la llamada?"],
  ["Could you…? abre una solicitud cortés. Explica el motivo con because e indica el plazo con by si incluye toda la fecha o la hora indicada.","Could you send the draft by Friday? I need it for the review.","¿Podrías enviar el borrador a más tardar el viernes? Lo necesito para la revisión."],
  ["Ordena los pasos con first, then y finally. Para preguntar por un hecho pasado usa did + sujeto + verbo base.","First, open the project. What did you change before the error appeared?","Primero, abre el proyecto. ¿Qué cambiaste antes de que apareciera el error?"],
  ["Usa have/has + participio para conectar con el presente. Si dices cuándo ocurrió una acción terminada, usa pasado simple.","I’ve already sent the draft. I sent it on Monday.","Ya envié el borrador. Lo envié el lunes."],
  ["Para indicar qué harás ante una condición posible, usa If + presente, seguido del resultado con will o imperativo.","If the charge is still visible on Friday, please contact us.","Si el cargo sigue visible el viernes, comunícate con nosotros."],
  ["Usa asked para contar qué pidió alguien. Puedes introducir un desacuerdo con I see your point y luego explicar tu razón con but o however.","Maya asked us to test the form. I see your point, but we still need to check it on mobile.","Maya nos pidió probar el formulario. Entiendo tu punto, pero aún debemos probarlo en celular."],
  ["May y might expresan posibilidad sin asegurar el resultado. Usa would para plantear qué implicaría una opción.","If the files arrive late, the launch may slip. Moving it to Monday would give us more time.","Si los archivos llegan tarde, el lanzamiento podría retrasarse. Pasarlo al lunes nos daría más tiempo."],
  ["Usa pasado simple para la situación y las acciones de un ejemplo concreto. Enlaza la acción con su resultado usando as a result.","I changed the onboarding guide. As a result, fewer students asked where to start.","Cambié la guía de inducción. Como resultado, menos estudiantes preguntaron por dónde empezar."],
  ["Usa be + participio para centrarte en el estado del archivo o la tarea. Puedes mencionar a la persona con by si importa.","The script was approved yesterday. The captions are still being reviewed.","El guion fue aprobado ayer. Los subtítulos aún se están revisando."],
  ["Usa from y to para nombrar el valor inicial y el final. Usa while para comparar dos resultados y may para una interpretación prudente.","Requests rose from twenty to thirty, while the response time fell. The new guide may have helped.","Las solicitudes subieron de veinte a treinta, mientras el tiempo de respuesta disminuyó. Puede que la nueva guía haya ayudado."],
  ["Introduce una aclaración con Just to clarify. Después de Could you tell me…?, usa el orden de una afirmación dentro de la pregunta.","Just to clarify, I meant next Friday. Could you tell me whether that date works for you?","Para aclarar, me refería al próximo viernes. ¿Podrías decirme si esa fecha te sirve?"],
  ["En un informe breve, combina pasado para el resultado, however para un límite y will para el siguiente paso.","We received fewer questions. However, some students missed the captions. We’ll test an on-screen reminder.","Recibimos menos preguntas. Sin embargo, algunos estudiantes no vieron los subtítulos. Probaremos un recordatorio en pantalla."]
];
const courseId = (month,week,skill) => "curso-m" + (month+1) + "-s" + (week+1) + "-" + skill;

function courseChoice(question,seed,tip,fields = {}) {
  const [prompt,...options] = question;
  const shift = seed % options.length;
  return {type:"choice",prompt,options:[...options.slice(shift),...options.slice(0,shift)],
    correct:(options.length-shift)%options.length,tip,...fields};
}

function dictationExcerpt(audio) {
  return audio.split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
}

function courseSteps(week,skill,level,seed) {
  const { terms, structure } = week;
  const term = terms[seed % terms.length];
  const lexical = courseChoice(["¿Qué significa la expresión?", term.es, ...terms.filter(item => item !== term).map(item => item.es)],
    seed+1,term.en + " significa «" + term.es + "». Léela de nuevo dentro de la historia.",{context:term.en,audio:term.en});
  if (skill === "reading") {
    return [
      courseChoice(week.reading,seed,"La lectura indica: " + week.reading[1],{context:week.en,readingTranslation:week.es,silent:true}),
      lexical
    ];
  }
  if (skill === "listening") {
    const excerpt = dictationExcerpt(week.audio);
    return [
      courseChoice(week.listening,seed,"En la grabación, el detalle correcto es: " + week.listening[1],{audio:week.audio,listening:true}),
      {type:"write",listening:true,strict:true,prompt:"Escucha este fragmento y escribe en inglés lo que oyes.",
        audio:excerpt, model:excerpt, answers:[excerpt], checks:[],
        tip:"Repite el fragmento despacio y compara palabra por palabra. Puedes usar o desarrollar las contracciones."}
    ];
  }
  const [prompt,model,key] = week[skill];
  const oral = skill === "speaking";
  const criteria = level === "A1" ?
    (oral ? ["Responde en voz alta y completa la idea pedida.","Repite el modelo y vuelve a decir la frase sin mirarla."] :
      ["Incluye todos los datos pedidos.","Revisa el orden de las palabras y la puntuación."]) :
    (oral ? ["Responde a todos los puntos con frases completas y a un ritmo claro.","Vuelve a responder cambiando un dato sin leer el modelo."] :
      ["Incluye todos los detalles pedidos y conéctalos en un orden claro.","Revisa los tiempos verbales y si el tono encaja con el destinatario."]);
  return [lexical,{type:oral ? "speak" : "write",prompt,model,answers:[model],checks:[[key]],criteria,tip:structure ||
    (oral ? "Compara tu respuesta con el modelo. Practica por grupos de palabras y responde otra vez con tus propios datos." :
      "Compara tu texto con el modelo. Conserva los datos de la consigna y comprueba si tu mensaje deja clara la acción que esperas.")}];
}

const COURSE_LESSONS = COURSE.flatMap((module,monthIndex) => module.weeks.flatMap((week,weekIndex) =>
  COURSE_SKILLS.map(skill => ({
    id:courseId(monthIndex,weekIndex,skill.id),level:module.level,mode:skill.id,title:week.title,
    description:skill.label,month:monthIndex,week:weekIndex,phrases:week.terms,
    steps:courseSteps(week,skill.id,module.level,monthIndex*4+weekIndex)
  }))
));

const COURSE_NARRATION = COURSE.flatMap((month,m) => month.weeks.flatMap((week,w) => {
  const prefix = "m" + (m+1) + "-s" + (w+1);
  const entries = [
    ["en","en-US",week.en],
    ["es","es-CO",week.es],
    ["listen","en-US",week.audio],
    ["dictation","en-US",dictationExcerpt(week.audio)],
    ["speaking","en-US",week.speaking[1]],
    ...week.terms.map((term,i) => ["term" + (i+1),"en-US",term.en])
  ];
  return entries.map(([name,lang,text]) => ({path:"audio/" + prefix + "-" + name + ".mp3",lang,text}));
}));
const courseAudio = new Map(COURSE_NARRATION.map(item => [item.lang + ":" + item.text,item.path]));

let selectedMonth = null;
let selectedWeek = null;
const courseHistory = () => new Set(state.results.map(item => item.id));
function nextCourseLesson() {
  const done = courseHistory();
  return COURSE_LESSONS.find(item => !done.has(item.id)) ?? COURSE_LESSONS.find(item => !mastery(item.id));
}
function learnCourse() {
  const next = nextCourseLesson();
  const done = courseHistory();
  const completed = COURSE_LESSONS.filter(lesson => done.has(lesson.id)).length;
  const m = selectedMonth ?? next?.month ?? 0;
  const w = selectedWeek ?? (m === next?.month ? next.week : 0);
  const month = COURSE[m];
  const week = month.weeks[w];
  const [rule,example,translation] = GRAMMAR_NOTES[m];
  const allMonth = COURSE_LESSONS.filter(item => item.month === m);
  const allWeek = allMonth.filter(item => item.week === w);
  const doneMonth = allMonth.filter(item => done.has(item.id)).length;
  const doneWeek = allWeek.filter(item => done.has(item.id)).length;
  return '<div class="course-head"><div><div class="hero-kicker">' + icon("layers") + ' Ruta de aprendizaje</div>' +
    heading("Curso de inglés laboral","16 meses · 64 semanas · A1 a B1") +
    '<div class="actions">' + (next ? button("course-next",state.sessions[next.id] ? "Retomar práctica" : "Ir a mi próxima práctica","play","",next.id) : tag("Ruta completada")) +
    '</div></div><div class="course-total"><strong>' + completed + ' / ' + COURSE_LESSONS.length + '</strong><span>actividades finalizadas</span>' +
    bar(Math.round(completed/COURSE_LESSONS.length*100)) + '</div></div>' +
    '<div class="course-controls"><label class="field">Mes<select id="course-month">' +
    COURSE.map((item,index) => '<option value="' + index + '"' + (index === m ? ' selected' : '') + '>Mes ' + (index+1) + ' · ' + e(item.title) + ' · ' + item.level + '</option>').join("") +
    '</select></label><label class="field">Semana<select id="course-week">' +
    month.weeks.map((item,index) => '<option value="' + index + '"' + (index === w ? ' selected' : '') + '>Semana ' + (index+1) + ' · ' + e(item.title) + '</option>').join("") +
    '</select></label></div>' +
    '<section class="panel course-month"><div class="entry-head"><h2>' + e(month.title) + '</h2>' + tag("Mes " + (m+1) + " · " + month.level) +
    '</div><p>' + e(month.goal) + '</p><p><strong>Gramática</strong> · ' + e(month.grammar) + '</p><details class="practice-aid"><summary>Ver explicación y ejemplo</summary><p>' + e(rule) + '</p><p lang="en"><strong>' +
    e(example) + '</strong></p><p lang="es">' + e(translation) + '</p></details><div class="course-month-progress"><span>' + doneMonth + ' de ' + allMonth.length + ' actividades del mes</span>' +
    bar(Math.round(doneMonth/allMonth.length*100)) + '</div></section>' +
    '<div class="section-head course-week-head"><h2>' + e(week.title) + '</h2>' + tag("Semana " + (w+1) + " · " + doneWeek + "/4 hechas") + '</div>' +
    '<div class="course-body"><section class="course-skills" aria-label="Habilidades de la semana">' +
    allWeek.map((lesson,index) => {
      const skill = COURSE_SKILLS[index];
      const misses = pendingErrors().some(item => item.id === lesson.id);
      const progress = state.sessions[lesson.id] ? "En curso" : misses ? "Por repasar" : done.has(lesson.id) ? "Finalizada" : "Disponible";
      return '<article class="card course-skill">' + tile(skill.icon,skill.tone) + '<div class="row-info"><h3>' + skill.name + '</h3><p>' + skill.label + '</p><small>' + progress +
        '</small></div>' + button("start",state.sessions[lesson.id] ? "Continuar" : done.has(lesson.id) ? "Repetir" : "Practicar","","secondary",lesson.id) + '</article>';
    }).join("") + '</section>' + courseReading(week,m,w) + '</div>' +
    '<details class="panel course-method"><summary>Cómo estudiar esta semana</summary><ol>' +
    '<li><strong>Lee y escucha.</strong> Lee primero en inglés. Identifica la idea principal, verifica en español y vuelve al inglés con audio. Guarda las expresiones nuevas.</li>' +
    '<li><strong>Practica la escucha.</strong> Haz el ejercicio sin abrir la transcripción. Vuelve a escuchar para confirmar detalles y termina con el dictado.</li>' +
    '<li><strong>Habla y escribe.</strong> Resuelve las tareas. Luego repítelas con tus propios datos o cambia el destinatario, la hora o el motivo.</li>' +
    '<li><strong>Repasa al final de la semana.</strong> Vuelve a usar tres expresiones sin mirar y repite lo pendiente desde Repaso. En la cuarta semana, rehace una tarea de cada habilidad sin ayudas.</li>' +
    '</ol><p>Distribuye la práctica en cuatro sesiones de 20 a 30 minutos. Cada actividad breve deja tiempo para escuchar otra vez, mejorar tu respuesta y volver a intentarlo.</p></details>';
}

function courseReading(week,monthIndex,weekIndex) {
  return '<section class="panel course-reading"><div class="entry-head"><h3>Lectura bilingüe</h3>' +
    button("stop-audio","Detener audio","","ghost") + '</div><div id="reading-status" role="status"></div>' +
    '<div class="parallel-text"><div class="reading-column"><div class="reading-language"><strong>English</strong>' +
    button("read-en","Escuchar en inglés","audio","secondary",week.en) + '</div><p lang="en">' + e(week.en) +
    '</p></div><div class="reading-column"><div class="reading-language"><strong>Español</strong>' +
    button("read-es","Escuchar en español","audio","secondary",week.es) + '</div><p lang="es">' + e(week.es) + '</p></div></div>' +
    '<div class="mini-glossary"><h3>Léxico de la lectura</h3>' + week.terms.map((term,index) =>
    '<div class="glossary-row"><div><strong lang="en">' + e(term.en) + '</strong><span>' + e(term.es) + '</span></div><div class="actions">' +
    button("audio","Escuchar","audio","ghost",term.en) +
    button("course-save",state.saved[getSavedKey(term.en)] ? "Guardado" : "Guardar","bookmark","secondary",
      monthIndex + ":" + weekIndex + ":" + index) + '</div></div>').join("") + '</div></section>';
}
