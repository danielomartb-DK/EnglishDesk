"use strict";

const ICONS = {
  logo:'<path d="M5 5h14v10H9l-4 4V5Z"/><path d="M9 9h6m-6 3h4"/>',
  home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  book:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
  repeat:'<path d="M20 10a8 8 0 1 0-2 8m2-14v6h-6"/>',
  bookmark:'<path d="M6 4h12v16l-6-4-6 4z"/>',
  chart:'<path d="M4 4v16h16M8 15v-3m5 3V8m5 7V5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
  chat:'<path d="M20 4H4v13h4v4l5-4h7z"/><path d="M8 8h8m-8 4h5"/>',
  clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 10v1a6 6 0 0 0 12 0v-1m-6 7v4m-3 0h6"/>',
  pen:'<path d="m15 5 4 4M4 20l1-5L16 4a2 2 0 0 1 4 4L9 19z"/>',
  play:'<path d="m9 5 11 7-11 7z"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  spark:'<path d="M12 2v20M2 12h20M5 5l14 14m0-14L5 19"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  audio:'<path d="M4 10h4l4-4v12l-4-4H4zm11-1c2 1 2 5 0 6m2-8c4 2 4 8 0 10"/>'
};
const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' + ICONS[name] + '</svg>';
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const e = escapeHtml;
const fresh = () => ({name:"", level:"A1", adaptive:true, sessions:{}, results:[], errors:{}, saved:{}, custom:[]});
const KEY = "english-desk-v1:" + new URL(".",location.href).pathname;
let storageAvailable = true;
function loadState() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return fresh(); }
}
let state = loadState();
let current = null;
let practiceFilter = "recomendado";
let reviewFilter = "errores";
let savedFilter = "todos";
let recognition = null;
let activeAudio = null;
let toastTimer;
const view = document.querySelector("#view");
const dialog = document.querySelector("#lesson-dialog");
const tabs = {
  inicio:"Panel de práctica", curso:"Curso de inglés laboral", practicas:"Prácticas", repaso:"Repaso",
  guardados:"Guardados", progreso:"Mi progreso", contenido:"Añadir prácticas"
};
document.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); });

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch {
    storageAvailable = false;
    toast("El navegador no pudo guardar los cambios. Se conservarán hasta que cierres esta página.");
  }
}
function toast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.textContent = ""; }, 3600);
}
const quickLessons = () => [...BUILTIN, ...state.custom];
const lessons = () => [...quickLessons(), ...COURSE_LESSONS];
const byId = id => lessons().find(lesson => lesson.id === id);
const latest = () => Object.values(Object.fromEntries(state.results.map(result => [result.id, result])));
const mastery = id => state.results.some(result => result.id === id && result.passed);
const pendingErrors = () => Object.values(state.errors).filter(item => !item.resolved && byId(item.id));
const drafts = () => Object.keys(state.sessions).map(byId).filter(Boolean);
const pendingLessons = () => [...new Set([...drafts().map(item => item.id), ...pendingErrors().map(item => item.id)])].map(byId);
const mean = results => results.length ? Math.round(results.reduce((sum, result) => sum + result.score, 0)/results.length) : null;
const todayKey = date => date.getFullYear() + "-" + String(date.getMonth()+1).padStart(2,"0") + "-" + String(date.getDate()).padStart(2,"0");
const counts = () => Object.keys(state.saved).length;

function suggested() {
  const atLevel = quickLessons().filter(item => item.level === state.level);
  return atLevel.find(item => state.sessions[item.id]) ??
    atLevel.find(item => pendingErrors().some(error => error.id === item.id && error.count >= 2)) ??
    atLevel.find(item => !mastery(item.id) && !pendingErrors().some(error => error.id === item.id)) ??
    atLevel.find(item => !mastery(item.id)) ?? atLevel[0];
}
function adapt() {
  if (!state.adaptive) return "";
  const index = LEVELS.indexOf(state.level);
  const levelResults = latest().filter(result => result.level === state.level).sort((a,b) => b.time-a.time).slice(0,3);
  if (levelResults.length < 3) return "";
  const average = mean(levelResults);
  if (average >= 80 && index < LEVELS.length-1) {
    state.level = LEVELS[index+1];
    return "Subiste a " + state.level + ". Tus últimas tres prácticas de este nivel promediaron " + average + " %.";
  }
  if (average <= 45 && index > 0) {
    state.level = LEVELS[index-1];
    return "Tu siguiente práctica será de nivel " + state.level + " para reforzar las bases.";
  }
  return "";
}
function button(action, label, name = "", variant = "", value = "") {
  return '<button type="button" class="btn ' + variant + '" data-action="' + action + '" data-value="' + e(value) + '">' + (name ? icon(name) : "") + e(label) + '</button>';
}
const routeLink = (tab,label) => '<a class="btn secondary" href="#' + tab + '">' + e(label) + '</a>';
const tag = text => '<span class="tag">' + e(text) + '</span>';
const bar = value => '<div class="bar" role="progressbar" aria-label="Avance" aria-valuenow="' + value + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + value + '%"></i></div>';
const tile = (name, style = "") => '<span class="tile-icon ' + style + '">' + icon(name) + '</span>';
const heading = (title,subtitle) => '<div class="page-head"><h1>' + e(title) + '</h1><p>' + e(subtitle) + '</p></div>';
const empty = (title,description,cta = "") => '<div class="card empty"><h3>' + e(title) + '</h3><p class="muted">' + e(description) + '</p>' + cta + '</div>';
const mode = lesson => MODES[lesson.mode] ?? ["Comprensión " + (lesson.mode === "reading" ? "lectora" : "auditiva"), lesson.mode === "reading" ? "book" : "audio","blue"];
const status = lesson => state.sessions[lesson.id] ? "En curso" : pendingErrors().some(error => error.id === lesson.id) ? "Por repasar" : mastery(lesson.id) ? "Completada" : "Disponible";
const startButton = (lesson, variant = "") => button("start", state.sessions[lesson.id] ? "Continuar" : status(lesson) === "Disponible" ? "Practicar" : "Repetir", "", variant, lesson.id);
function row(lesson) {
  return '<article class="card lesson-row">' + tile(mode(lesson)[1],mode(lesson)[2]) + '<div class="row-info"><h3>' + e(lesson.title) + '</h3><p>' + e(mode(lesson)[0]) + ' · ' + lesson.level + ' · ' + status(lesson) + '</p></div>' + startButton(lesson,"secondary") + '</article>';
}
function metric(name,style,value,label) {
  return '<div class="metric">' + tile(name,style) + '<div><strong>' + e(value) + '</strong><small>' + e(label) + '</small></div></div>';
}
function week() {
  const today = new Date();
  const days = new Set(state.results.map(result => result.day));
  const monday = new Date(today.getFullYear(),today.getMonth(),today.getDate() - (today.getDay()+6)%7);
  return '<div class="week" aria-label="Días con prácticas terminadas">' + ["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map((label,index) => {
    const date = new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+index);
    const active = days.has(todayKey(date));
    const isToday = todayKey(date) === todayKey(today);
    return '<div class="day ' + (active ? "done " : "") + (isToday ? "today" : "") + '" aria-label="' + label + ' ' + date.getDate() + (active ? ', con práctica' : ', sin práctica') + '"><span>' + (active ? icon("check") : date.getDate()) + '</span>' + label + '</div>';
  }).join("") + '</div>';
}
function home() {
  const lesson = suggested();
  const pending = pendingLessons();
  const nearby = quickLessons().filter(item => item.id !== lesson.id && item.level === state.level);
  const next = [...new Map([...pending, ...nearby].filter(item => item.id !== lesson.id).map(item => [item.id,item])).values()].slice(0,3);
  const hasWeek = state.results.some(result => {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay()+6)%7);
    return result.day >= todayKey(monday) && result.day <= todayKey(now);
  });
  return '<div class="home-intro">' + heading(state.name ? "Hola, " + state.name : "Practica inglés para el trabajo","Mejora tu inglés para llamadas, correos y reuniones.") + routeLink("curso","Abrir el curso de 16 meses") + '</div>' +
    '<section class="hero" aria-labelledby="suggested"><div class="hero-copy"><div class="hero-kicker">' + icon("spark") +
    'Práctica recomendada · ' + lesson.level + '</div><h2 id="suggested">' + e(lesson.title) + '</h2><p>' + e(lesson.description) +
    '</p><div class="actions">' + button("start", state.sessions[lesson.id] ? "Continuar práctica" : "Empezar práctica","play","",lesson.id) +
    '<span class="tag">' + icon("clock") + ' ' + (lesson.steps.length + 1) + ' min aprox.</span></div></div>' +
    '<div class="hero-art" aria-hidden="true"><span class="orbit"></span><span class="orbit two"></span><span class="orbit three"></span><span class="spark one">✦</span><span class="spark two">✧</span><span class="bubble first">' + icon("chat") + 'Hi, nice to meet you!</span><span class="bubble second">' + icon("chat") + 'Great to meet you, too.</span></div></section>' +
    '<div class="metrics">' + metric("check","green",lessons().filter(item => mastery(item.id)).length,"Dominadas") +
    metric("target","",mean(latest()) === null ? "—" : mean(latest()) + " %","Aciertos") +
    metric("bookmark","peach",counts(),"Guardados") + '</div>' +
    '<div class="panel-grid"><section><div class="section-head"><h2>Sigue practicando</h2><a class="btn ghost" href="#practicas">Ver todas</a></div><div class="stack">' +
    next.map(row).join("") + '</div></section><section class="panel"><h2>Tu semana</h2><p>' + (hasWeek ? "Días en los que terminaste una práctica." : "Completa una práctica para marcar tu primer día.") +
    '</p>' + week() + '<div class="quick"><span class="muted">' + pending.length + ' por retomar o repasar</span><a class="btn ghost" href="#repaso">Ver repaso</a></div></section></div>';
}
function filterButtons(action,items,active) {
  return '<div class="filters">' + items.map(([key,label]) =>
    '<button type="button" class="btn secondary" data-action="' + action + '" data-value="' + e(key) + '" aria-pressed="' + (key === active) + '">' + e(label) + '</button>'
  ).join("") + '</div>';
}
function practices() {
  const all = quickLessons().filter(item => practiceFilter === "todos" || item.level === (practiceFilter === "recomendado" ? state.level : practiceFilter));
  return heading("Prácticas","Elige una situación laboral y resuélvela en pocos minutos.") +
    filterButtons("practice-filter",[["recomendado","Mi nivel"],["todos","Todas"],...LEVELS.map(level => [level,level])],practiceFilter) +
    '<div class="list-grid">' + all.map(lesson => '<article class="card entry"><div class="entry-head">' + tile(mode(lesson)[1],mode(lesson)[2]) +
      tag(lesson.level + " · " + mode(lesson)[0]) + '</div><h3>' + e(lesson.title) + '</h3><p>' + e(lesson.description) +
      '</p><p>' + status(lesson) + ' · ' + (lesson.steps.length + 1) + ' min aprox.</p><div class="actions">' + startButton(lesson) + '</div></article>').join("") + '</div>';
}
function review() {
  const pending = pendingLessons();
  const errors = pendingErrors().sort((a,b) => b.count-a.count || b.time-a.time);
  let list = "";
  if (reviewFilter === "pendientes") {
    list = pending.length ? '<div class="stack">' + pending.map(row).join("") + '</div>' :
      empty("Todo al día","Las actividades empezadas o con errores pendientes aparecerán aquí.",routeLink("practicas","Ir a prácticas"));
  } else {
    list = errors.length ? '<div class="list-grid">' + errors.map(item => {
      const lesson = byId(item.id);
      const step = lesson.steps[item.step];
      return '<article class="card entry"><div class="entry-head"><h3>' + e(lesson.title) + '</h3>' + tag(item.count + (item.count === 1 ? " intento" : " intentos")) +
        '</div><p>' + e(step.prompt) + '</p><p>Tu respuesta · <span lang="en">' + e(item.answer) + '</span></p><h3 lang="en">' +
        e(modelAnswer(step)) + '</h3><p>' + e(step.tip) + '</p><div class="actions">' +
        button("review-step","Repetir ejercicio","repeat","",item.id + ":" + item.step) + '</div></article>';
    }).join("") + '</div>' : empty("Aún no tienes errores pendientes","Aquí verás tus respuestas, correcciones y los ejercicios que más te cuestan.",routeLink("practicas","Ir a prácticas"));
  }
  return heading("Repaso","Repite los ejercicios que te costaron y retoma prácticas pendientes.") +
    filterButtons("review-filter",[["errores","Errores · " + errors.length],["pendientes","Pendientes · " + pending.length]],reviewFilter) + list;
}
function getSavedKey(en) { return "term-" + normalize(en); }
function saved() {
  const items = Object.entries(state.saved).filter(([,item]) => savedFilter === "todos" || item.type === savedFilter);
  return heading("Guardados","Escucha y repasa las expresiones que quieras volver a usar.") +
    filterButtons("saved-filter",[["todos","Todos"],["Palabra","Vocabulario"],["Frase","Frases"]],savedFilter) +
    (items.length ? '<div class="list-grid">' + items.map(([key,item]) => '<article class="card entry"><div class="entry-head"><h3 lang="en">' + e(item.en) +
      '</h3>' + tag(item.type) + '</div><p>' + e(item.es) + '</p><div class="actions">' + button("audio","Escuchar","audio","secondary",item.en) +
      button("unsave","Quitar","","ghost",key) + '</div></article>').join("") + '</div>' :
      empty("Aún no hay elementos en esta vista","Puedes guardar expresiones desde cualquier práctica.",routeLink("practicas","Explorar prácticas")));
}
function progress() {
  const complete = lessons().filter(item => mastery(item.id)).length;
  const accuracy = mean(latest());
  return heading("Mi progreso","Consulta tus resultados y ajusta la dificultad de tus prácticas rápidas.") +
    '<form id="profile-form" class="panel profile-form"><label class="field">Tu nombre o alias <input id="profile-alias" name="alias" autocomplete="nickname" maxlength="40" value="' +
    e(state.name) + '" placeholder="Opcional"></label><button class="btn secondary" type="submit">Guardar perfil</button></form>' +
    '<div class="metrics">' + metric("check","green",complete,"Dominadas") + metric("target","",accuracy === null ? "—" : accuracy + " %","Aciertos") +
    metric("repeat","peach",state.results.length,"Sesiones finalizadas") + '</div><div class="panel-grid"><section class="panel stack"><h2>Avance por nivel</h2>' +
    LEVELS.map(level => {
      const items = lessons().filter(lesson => lesson.level === level);
      const done = items.filter(lesson => mastery(lesson.id)).length;
      return '<div><div class="section-head"><strong>' + level + '</strong><span class="muted">' + done + ' / ' + items.length + '</span></div>' +
        bar(Math.round(done/items.length*100)) + '</div>';
    }).join("") + '<p>Una práctica se considera dominada si resuelves todos sus ejercicios sin marcar respuestas para repasar.</p></section>' +
    '<section class="panel"><h2>Dificultad</h2><label class="field">Nivel actual<select id="level-select">' +
    LEVELS.map(level => '<option' + (level === state.level ? " selected" : "") + '>' + level + '</option>').join("") +
    '</select></label><label class="actions"><input type="checkbox" id="adaptive-toggle" style="width:auto" ' +
    (state.adaptive ? "checked" : "") + '> Ajuste automático</label><p>Con tres prácticas distintas del mismo nivel, subes si promedias 80 % o más y bajas si promedias 45 % o menos. El curso conserva su orden por meses. Puedes elegir el nivel de tus prácticas rápidas en cualquier momento.</p></section></div>' +
    '<section class="panel stack" style="margin-top:15px"><h2>Actividad reciente</h2>' +
    (state.results.length ? state.results.slice(-8).reverse().map(item => '<div class="entry-head"><div><strong>' + e(byId(item.id)?.title || item.id) +
    '</strong><p>' + new Intl.DateTimeFormat("es-CO",{dateStyle:"medium"}).format(new Date(item.time)) + ' · ' + item.level + '</p></div>' + tag(item.score + " %") + '</div>').join("") :
    '<p>Tu historial aparecerá al terminar la primera práctica.</p>') + '</section>';
}

function contentPanel() {
  return heading("Añadir prácticas","Genera nuevas actividades en ChatGPT y tráelas a tu plan de estudio.") +
    '<div class="panel-grid"><section class="panel"><h2>Preparar una práctica con ChatGPT</h2><p>Elige un tema y copia el encargo con tu nivel y los errores más frecuentes. Pégalo en el chat para pedir una actividad nueva o añade tus propias instrucciones.</p>' +
    '<label class="field">Tema<input id="topic" maxlength="140" placeholder="Ej. explicar un proyecto a un cliente"></label>' +
    button("copy-brief","Copiar encargo","layers") + ' <a class="btn secondary" href="https://chatgpt.com/" target="_blank" rel="noopener">Abrir ChatGPT</a>' +
    '<textarea id="brief-output" rows="5" hidden aria-label="Encargo para ChatGPT" readonly></textarea></section>' +
    '<section class="panel"><h2>Importar actividades</h2><p>Pega la respuesta en formato JSON. Las nuevas prácticas aparecerán de inmediato en su nivel.</p>' +
    '<form id="import-form"><label class="field">JSON de la práctica<textarea required id="import-json" rows="5" spellcheck="false" placeholder="Pega aquí el JSON de ChatGPT"></textarea></label>' +
    '<button class="btn" type="submit">Importar</button><p id="import-message" class="form-status" role="status"></p></form></section></div>' +
    (state.custom.length ? '<section class="panel stack" style="margin-top:15px"><h2>Prácticas añadidas</h2>' + state.custom.map(row).join("") + '</section>' : '');
}

function render() {
  const requested = location.hash.slice(1);
  const tab = Object.hasOwn(tabs,requested) ? requested : "inicio";
  document.querySelector("#breadcrumb").textContent = tabs[tab];
  document.querySelector("#profile-name").textContent = state.name || "Mi perfil";
  document.querySelector("#profile-avatar").textContent = state.name ? Array.from(state.name)[0].toLocaleUpperCase("es") : "E";
  document.querySelector("#profile-level").textContent = "Nivel " + state.level;
  document.querySelector("#active-level").innerHTML = icon("layers") + " Nivel " + state.level;
  document.querySelectorAll("[data-tab]").forEach(el => {
    if (el.dataset.tab === tab) el.setAttribute("aria-current","page");
    else el.removeAttribute("aria-current");
  });
  view.innerHTML = ({inicio:home,curso:learnCourse,practicas:practices,repaso:review,guardados:saved,progreso:progress,contenido:contentPanel})[tab]() +
    (storageAvailable ? "" : '<p class="muted">El almacenamiento local no está disponible.</p>');
}

function normalize(text) {
  return text.toLowerCase().replace(/[’‘]/g,"'").replace(/\bi'm\b/g,"i am").replace(/\bi'll\b/g,"i will")
    .replace(/\bhere's\b/g,"here is").replace(/\bthat's\b/g,"that is").replace(/\bcan't\b/g,"cannot")
    .replace(/[^a-z0-9]+/g," ").trim();
}
const includes = (text, item) => (" " + text + " ").includes(" " + normalize(item) + " ");
const modelAnswer = step => step.type === "choice" ? step.options[step.correct] : step.model;
function assess(step, answer) {
  if (step.type === "choice") return { verdict: Number(answer) === step.correct ? "correct" : "retry", missed:[] };
  const text = normalize(answer);
  if (step.answers.some(item => normalize(item) === text)) return {verdict:"correct",missed:[]};
  if (step.strict) return {verdict:"retry",missed:[]};
  const missed = step.checks.filter(group => !group.some(item => includes(text,item))).map(group => group[0]);
  return {verdict:"compare",missed};
}
function session() { return current.review ? current.draft : state.sessions[current.id]; }
function startLesson(id, step = null) {
  const lesson = byId(id);
  if (!lesson || (step !== null && !lesson.steps[step])) return;
  current = { id, review:step !== null, done:false, notice:"" };
  if (current.review) current.draft = { index:step, answers:{}, feedback:null, outcomes:[] };
  else {
    state.sessions[id] ??= {index:0,answers:{},feedback:null,outcomes:[]};
    save();
  }
  stopSpeech();
  dialog.showModal();
  renderLesson();
}
function record(lesson,stepIndex,answer,correct) {
  const key = lesson.id + ":" + stepIndex;
  if (!correct) {
    const previous = state.errors[key];
    state.errors[key] = {id:lesson.id,step:stepIndex,count:(previous?.count ?? 0)+1,answer,resolved:false,time:Date.now()};
  } else if (state.errors[key]) state.errors[key].resolved = true;
}
function checkAnswer() {
  const lesson = byId(current.id);
  const draft = session();
  if (draft.feedback) return;
  const step = lesson.steps[draft.index];
  const value = draft.answers[draft.index];
  if (value === undefined || !String(value).trim()) {
    dialog.querySelector("#lesson-hint").textContent = "Escribe o selecciona una respuesta para continuar.";
    return;
  }
  const evaluation = assess(step,value);
  const answer = step.type === "choice" ? step.options[value] : value;
  draft.feedback = { ...evaluation, answer };
  if (evaluation.verdict !== "compare") finalizeAnswer(evaluation.verdict === "correct");
  save();
  renderLesson();
}
function finalizeAnswer(correct,selfChecked = false) {
  const lesson = byId(current.id);
  const draft = session();
  record(lesson,draft.index,draft.feedback.answer,correct);
  draft.outcomes[draft.index] = correct;
  draft.feedback.verdict = correct ? "correct" : "retry";
  draft.feedback.selfChecked = selfChecked;
}
function nextStep() {
  const lesson = byId(current.id);
  const draft = session();
  if (!draft.feedback || draft.feedback.verdict === "compare") return;
  stopSpeech();
  if (current.review) {
    current.done = true;
    current.success = draft.outcomes[draft.index];
  } else if (draft.index + 1 < lesson.steps.length) {
    draft.index += 1;
    draft.feedback = null;
  } else {
    const score = Math.round(draft.outcomes.filter(Boolean).length / lesson.steps.length * 100);
    state.results.push({id:lesson.id,level:lesson.level,score,passed:score === 100,time:Date.now(),day:todayKey(new Date())});
    delete state.sessions[lesson.id];
    current.done = true;
    current.score = score;
    current.notice = lesson.level === state.level ? adapt() : "";
  }
  save();
  renderLesson();
}
function closeControl() {
  return '<button type="button" class="icon-button" data-action="close" aria-label="Cerrar actividad">' + icon("close") + '</button>';
}
function renderLesson() {
  const lesson = byId(current.id);
  if (current.done) {
    const title = current.review ? (current.success ? "Ejercicio superado" : "Ejercicio por repasar") : "Práctica terminada";
    const desc = current.review ? (current.success ? "Tu error quedó marcado como resuelto." : "El ejercicio sigue disponible en Repaso.") :
      "Aciertos en esta sesión · " + current.score + " %. " + (current.score < 100 ? "Los ejercicios pendientes están en Repaso." : "Esta práctica quedó marcada como dominada.");
    dialog.innerHTML = '<div class="dialog-inner"><div class="dialog-top">' + tile("check","green") + closeControl() + '</div><h2>' + title +
      '</h2><p>' + desc + '</p>' + (current.notice ? '<div class="feedback success">' + e(current.notice) + '</div>' : '') +
      '<div class="dialog-actions">' + button("close","Cerrar","","secondary") + button("after",current.review || current.score < 100 ? "Ver repaso" : lesson.month != null ? "Volver al curso" : "Ver prácticas","","",
        current.review || current.score < 100 ? "repaso" : lesson.month != null ? "curso" : "practicas") + '</div></div>';
    dialog.querySelector('[data-action="after"]').focus();
    render();
    return;
  }
  const draft = session();
  const step = lesson.steps[draft.index];
  const phrase = lesson.phrases[0];
  const feedback = draft.feedback;
  const isSpeaking = step.type === "speak";
  const criteria = step.criteria ? '<ul class="practice-criteria">' + step.criteria.map(item => '<li>' + e(item) + '</li>').join("") + '</ul>' : "";
  const support = step.listening ? '<details class="practice-aid"><summary>Ver transcripción en inglés</summary><p lang="en">' + e(step.audio) + '</p></details>' :
    step.readingTranslation ? '<details class="practice-aid"><summary>Ver traducción al español</summary><p lang="es">' + e(step.readingTranslation) + '</p></details>' : "";
  const canRecognize = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const phraseActions = draft.index === 0 && phrase ?
    '<div class="actions">' + lesson.phrases.map((item,index) => button("save-phrase",
      state.saved[getSavedKey(item.en)] ? "Guardado · " + item.en : "Guardar · " + item.en,"bookmark","secondary",String(index))).join("") + '</div>' : "";
  let answerArea;
  if (step.type === "choice") {
    answerArea = '<div class="choices" role="group" aria-label="Opciones">' + step.options.map((item,index) =>
      '<button type="button" class="choice" lang="' + (step.type === "choice" && (step.audio || lesson.month != null) ? "es" : "en") + '" data-action="choose" data-value="' + index +
      '" aria-pressed="' + (draft.answers[draft.index] === String(index)) + '"' + (feedback ? " disabled" : "") + '>' + e(item) + '</button>'
    ).join("") + '</div>';
  } else {
    answerArea = (isSpeaking ? '<div class="actions">' + button("audio","Escuchar modelo","audio","secondary",step.model) +
      (canRecognize && !feedback ? button("record","Usar micrófono","mic","secondary") : "") +
      '</div><p class="muted">' + (canRecognize ? "Di la frase y revisa la transcripción. La corrección se basa en el texto." : "Practica en voz alta y escribe lo que dijiste. El dictado no está disponible en este navegador.") + '</p>' : "") +
      '<label class="field">' + (isSpeaking ? "Tu transcripción" : "Tu respuesta en inglés") +
      '<textarea id="lesson-answer" lang="en" maxlength="1200" rows="3" ' + (feedback ? "readonly" : "") + '>' + e(draft.answers[draft.index]) + '</textarea></label>' + criteria;
  }
  let feedbackArea = "";
  if (feedback) {
    const correct = feedback.verdict === "correct";
    const compare = feedback.verdict === "compare";
    feedbackArea = '<div id="lesson-feedback" tabindex="-1" class="feedback ' + (correct ? 'success' : 'retry') +
      '" aria-live="polite"><strong>' + (correct ? (feedback.selfChecked ? "Respuesta validada por ti" : "Respuesta correcta") : compare ? "Compara tu respuesta" : "Para repasar") +
      '</strong><div>Modelo · <strong lang="' + (step.type === "choice" && (step.audio || lesson.month != null) ? "es" : "en") + '">' + e(modelAnswer(step)) +
      '</strong></div><div>' + e(step.tip) + '</div>' +
      (compare ? '<div>' + (feedback.missed.length ? "Revisa si expresaste: " + e(feedback.missed.join(" · ")) + "." :
        "Tu respuesta incluye las expresiones clave. Confirma si conserva el sentido y suena natural.") + '</div>' : '') + '</div>';
    if (step.type !== "choice") {
      const stored = state.saved[getSavedKey(step.model)];
      feedbackArea += '<div class="actions">' + button("save-model",stored ? "Modelo guardado" : "Guardar frase modelo","bookmark","secondary") + '</div>';
    }
  }
  dialog.innerHTML = '<div class="dialog-inner"><div class="dialog-top"><div class="actions">' + tag(lesson.level + " · " + mode(lesson)[0]) +
    '<span class="muted">' + (current.review ? "Repaso" : (draft.index+1) + " de " + lesson.steps.length) +
    '</span></div>' + closeControl() + '</div>' + bar(Math.round((current.review ? (feedback ? 1 : 0) : (draft.index + (feedback ? 1 : 0))/lesson.steps.length)*100)) +
    '<h2>' + e(lesson.title) + '</h2><p>' + e(step.prompt) + '</p>' +
    (step.context ? '<div class="prompt-box" lang="en">' + e(step.context) + '</div>' : '') +
    ((step.context || step.audio) && !step.silent ? '<div class="actions">' + button("audio","Escuchar","audio","secondary",step.audio || step.context) +
      (step.listening ? button("audio-slow","Escuchar despacio","","secondary",step.audio) + button("stop-audio","Detener audio","","ghost") : "") + '</div>' : '') +
    support + phraseActions + answerArea + '<p id="lesson-hint" class="muted" role="status"></p>' + feedbackArea +
    '<div class="dialog-actions">' + button("close",current.review ? "Salir del repaso" : "Guardar y salir","","ghost") +
    '<div class="actions">' + (feedback?.verdict === "compare" ?
      button("decide","Repasar","","secondary","0") + button("decide","Mi respuesta cumple","","","1") :
      feedback ? button("next",current.review || draft.index === lesson.steps.length-1 ? "Ver resultado" : "Siguiente") :
      button("check","Corregir","check")) + '</div></div></div>';
}
function speak(text, lang = "en-US", rate = .86) {
  stopSpeech();
  const recording = courseAudio.get(lang + ":" + text);
  if (recording) {
    const player = new Audio(recording);
    activeAudio = player;
    player.playbackRate = rate / .86;
    player.addEventListener("playing",() => {
      if (activeAudio === player) speechStatus("Reproduciendo audio…");
    },{once:true});
    player.addEventListener("ended",() => {
      if (activeAudio === player) { activeAudio = null; speechStatus(""); }
    },{once:true});
    player.play().catch(() => {
      if (activeAudio === player) { activeAudio = null; speakWithBrowser(text,lang,rate); }
    });
    return;
  }
  speakWithBrowser(text,lang,rate);
}
function speakWithBrowser(text,lang,rate) {
  if (!window.speechSynthesis) {
    speechStatus("La reproducción de voz no está disponible en este navegador.");
    return;
  }
  const speech = new SpeechSynthesisUtterance(text.replace(/(?:^|\n)[^:\n]{1,30}:\s*/g,"\n").replace(/…/g,""));
  speech.lang = lang;
  speech.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find(item => item.lang === lang) || voices.find(item => item.lang.startsWith(lang.slice(0,2)));
  if (voice) speech.voice = voice;
  speech.onerror = event => {
    if (!["canceled","interrupted"].includes(event.error)) speechStatus("No se pudo reproducir el audio. Revisa la salida de voz del navegador.");
  };
  window.speechSynthesis.speak(speech);
}
function speechStatus(message) {
  const hint = dialog.open && dialog.querySelector("#lesson-hint");
  const status = hint || document.querySelector("#reading-status");
  if (status) status.textContent = message;
  else if (message) toast(message);
}
function stopSpeech() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
    speechStatus("");
  }
  if (recognition) {
    const active = recognition;
    recognition = null;
    active.abort();
  }
  window.speechSynthesis?.cancel();
}
function recordSpeech() {
  if (recognition) {
    recognition.stop();
    return;
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) return;
  stopSpeech();
  const capture = new Speech();
  recognition = capture;
  capture.lang = "en-US";
  capture.interimResults = false;
  const control = dialog.querySelector('[data-action="record"]');
  control.textContent = "Detener dictado";
  speechStatus("Cuando el navegador active el micrófono, di tu respuesta en inglés.");
  capture.onresult = event => {
    if (recognition !== capture || !dialog.open || !current || session().feedback) return;
    const draft = session();
    const text = event.results[0][0].transcript.slice(0,1200);
    draft.answers[draft.index] = text;
    dialog.querySelector("#lesson-answer").value = text;
    speechStatus("Revisa el texto antes de corregirlo.");
    if (!current.review) save();
  };
  capture.onerror = event => {
    if (recognition !== capture) return;
    speechStatus(event.error === "not-allowed" ? "El micrófono está bloqueado. Puedes escribir tu respuesta." :
      "El dictado no produjo texto. Puedes intentarlo de nuevo o escribir tu respuesta.");
  };
  capture.onend = () => {
    if (recognition !== capture) return;
    recognition = null;
    control.textContent = "Usar micrófono";
  };
  try { capture.start(); }
  catch {
    recognition = null;
    control.textContent = "Usar micrófono";
    speechStatus("El dictado no pudo iniciarse. Puedes escribir tu respuesta.");
  }
}
function saveItem(item,action) {
  state.saved[getSavedKey(item.en)] = item;
  save();
  renderLesson();
  dialog.querySelector('[data-action="' + action + '"]')?.focus();
  speechStatus("Guardado para repasar.");
}

function buildBrief(topic) {
  const errors = pendingErrors().sort((a,b) => b.count-a.count).slice(0,4)
    .map(item => byId(item.id).steps[item.step].tip);
  return "Crea una micropráctica nueva para mi sitio English Desk. Nivel actual " + state.level +
    ". Tema: " + (topic.trim() || "una situación de inglés laboral que complemente mi práctica") +
    ". Usa instrucciones y correcciones en español y diálogos en inglés. " +
    (errors.length ? "Refuerza, cuando corresponda, estos puntos: " + errors.join(" / ") + ". " : "") +
    "Devuelve únicamente un array JSON válido. Cada objeto debe tener id (slug único en minúsculas, sin espacios), level (A1, A2 o B1), mode (vocab, dialog, speaking o writing), title, description, phrases (1 a 5 objetos con en, es y type igual a Frase o Palabra), y steps (2 a 6). " +
    "Incluye al menos una pregunta de vocabulario o diálogo y al menos una respuesta productiva. Un paso choice usa type: choice, prompt, context, options (2 a 5 textos), correct (índice desde 0), tip, y audio opcional (inglés). Un paso write o speak usa type, prompt, model, answers (lista de respuestas aceptadas que incluya el modelo), checks (grupos de expresiones equivalentes en inglés, como [[\"could you\",\"can you\"],[\"repeat\"]]), tip, y context opcional. Da un diálogo realista, respuestas modelo naturales y una explicación breve.";
}
async function copyBrief() {
  const output = document.querySelector("#brief-output");
  output.value = buildBrief(document.querySelector("#topic").value);
  output.hidden = false;
  try {
    await navigator.clipboard.writeText(output.value);
    toast("Encargo copiado. Pégalo en ChatGPT.");
  } catch {
    output.focus();
    output.select();
    toast("Copia el texto seleccionado con Ctrl+C o Cmd+C.");
  }
}
function validateImport(raw) {
  let input;
  try { input = JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")); }
  catch { throw new Error("El texto no es JSON válido. Copia la actividad completa desde ChatGPT."); }
  const batch = Array.isArray(input) ? input : [input];
  if (batch.length < 1 || batch.length > 20) throw new Error("Importa entre 1 y 20 prácticas a la vez.");
  const known = new Set(lessons().map(lesson => lesson.id));
  const str = (value,max = 900) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
  const strings = (list,min,max) => Array.isArray(list) && list.length >= min && list.length <= max && list.every(value => str(value));
  for (const [index,item] of batch.entries()) {
    const fail = message => { throw new Error("Práctica " + (index+1) + " · " + message); };
    if (!item || typeof item.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || item.id.length > 75) fail("El ID debe usar letras minúsculas, números o guiones.");
    if (item.id in Object.prototype) fail("Usa un ID más específico, como practica-entrevista.");
    if (known.has(item.id)) fail("El ID «" + item.id + "» ya existe. Cambia el ID para añadir esta versión.");
    known.add(item.id);
    if (!LEVELS.includes(item.level) || !Object.hasOwn(MODES,item.mode) || !str(item.title,100) || !str(item.description,240)) fail("Revisa el nivel, el tipo, el título y la descripción.");
    if (!Array.isArray(item.phrases) || item.phrases.length < 1 || item.phrases.length > 5 ||
      !item.phrases.every(phrase => phrase && str(phrase.en,200) && str(phrase.es,300) && ["Frase","Palabra"].includes(phrase.type))) fail("Incluye de 1 a 5 expresiones válidas.");
    if (!Array.isArray(item.steps) || item.steps.length < 2 || item.steps.length > 6) fail("Incluye de 2 a 6 ejercicios.");
    for (const [position,step] of item.steps.entries()) {
      const problem = () => fail("Revisa los campos del ejercicio " + (position+1) + ".");
      if (!step || !str(step.prompt) || !str(step.tip) || (step.context != null && !str(step.context)) || (step.audio != null && !str(step.audio))) problem();
      if (step.type === "choice") {
        if (!strings(step.options,2,5) || !Number.isInteger(step.correct) || step.correct < 0 || step.correct >= step.options.length) problem();
      } else if (["write","speak"].includes(step.type)) {
        if (!str(step.model) || !strings(step.answers,1,10) || !step.answers.some(answer => normalize(answer) === normalize(step.model)) ||
          !Array.isArray(step.checks) || step.checks.length < 1 || step.checks.length > 8 ||
          !step.checks.every(group => strings(group,1,8) && group.every(value => normalize(value)))) problem();
      } else problem();
    }
    if (!item.steps.some(step => step.type === "choice") || !item.steps.some(step => step.type !== "choice")) fail("Combina una selección con una respuesta oral o escrita.");
  }
  return batch;
}
document.addEventListener("click",event => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const {action,value} = control.dataset;
  if (action === "start") return startLesson(value);
  if (action === "review-step") {
    const [id,index] = value.split(":");
    return startLesson(id,Number(index));
  }
  if (action === "audio") return speak(value);
  if (action === "audio-slow") return speak(value,"en-US",.68);
  if (action === "read-en") return speak(value,"en-US");
  if (action === "read-es") return speak(value,"es-CO",.93);
  if (action === "stop-audio") { stopSpeech(); return; }
  if (action === "course-next") {
    const lesson = byId(value);
    selectedMonth = lesson.month;
    selectedWeek = lesson.week;
    return startLesson(value);
  }
  if (action === "course-save") {
    const [m,w,index] = value.split(":").map(Number);
    const term = COURSE[m].weeks[w].terms[index];
    state.saved[getSavedKey(term.en)] = term;
    save();
    control.innerHTML = icon("bookmark") + "Guardado";
    toast("Guardado para repasar.");
    return;
  }
  if (action === "practice-filter") { practiceFilter = value; return render(); }
  if (action === "review-filter") { reviewFilter = value; return render(); }
  if (action === "saved-filter") { savedFilter = value; return render(); }
  if (action === "unsave") { delete state.saved[value]; save(); return render(); }
  if (action === "copy-brief") return copyBrief();
  if (!current || !dialog.open) return;
  if (action === "close") return dialog.close();
  if (action === "after") { dialog.close(); location.hash = value; return; }
  if (action === "check") {
    checkAnswer();
    dialog.querySelector("#lesson-feedback")?.focus();
    return;
  }
  if (action === "next") return nextStep();
  if (action === "record") return recordSpeech();
  const draft = session();
  const lesson = byId(current.id);
  if (action === "choose" && !draft.feedback) {
    draft.answers[draft.index] = value;
    dialog.querySelectorAll(".choice").forEach(el => el.setAttribute("aria-pressed",String(el === control)));
    dialog.querySelector("#lesson-hint").textContent = "";
    if (!current.review) save();
  }
  if (action === "decide" && draft.feedback?.verdict === "compare") {
    finalizeAnswer(value === "1",true);
    save();
    renderLesson();
    dialog.querySelector("#lesson-feedback")?.focus();
  }
  if (action === "save-phrase" && lesson.phrases[value]) saveItem(lesson.phrases[value],action);
  if (action === "save-model") {
    const step = lesson.steps[draft.index];
    saveItem({en:step.model,es:step.prompt,type:"Frase"},action);
  }
});
document.addEventListener("change",event => {
  if (event.target.id === "course-month" || event.target.id === "course-week") {
    const id = event.target.id;
    const value = Number(event.target.value);
    if (id === "course-month") { selectedMonth = value; selectedWeek = 0; }
    else selectedWeek = value;
    stopSpeech();
    render();
    document.getElementById(id).focus();
    return;
  }
  if (event.target.id === "level-select") { state.level = event.target.value; save(); render(); }
  if (event.target.id === "adaptive-toggle") { state.adaptive = event.target.checked; save(); }
});
document.addEventListener("input",event => {
  if (event.target.id !== "lesson-answer" || !current) return;
  const draft = session();
  draft.answers[draft.index] = event.target.value;
  dialog.querySelector("#lesson-hint").textContent = "";
  if (!current.review) save();
});
document.addEventListener("submit",event => {
  if (event.target.id === "profile-form") {
    event.preventDefault();
    state.name = document.querySelector("#profile-alias").value.trim().slice(0,40);
    save();
    render();
    document.querySelector("#profile-form button").focus();
    if (storageAvailable) toast("Perfil guardado en este navegador.");
    return;
  }
  if (event.target.id !== "import-form") return;
  event.preventDefault();
  try {
    const batch = validateImport(document.querySelector("#import-json").value);
    state.custom.push(...batch);
    save();
    render();
    document.querySelector("#import-message").textContent = batch.length === 1 ? "Práctica añadida." : batch.length + " prácticas añadidas.";
  } catch (error) {
    document.querySelector("#import-message").textContent = error.message;
  }
});
dialog.addEventListener("close",() => { stopSpeech(); current = null; render(); });
window.addEventListener("hashchange",() => { stopSpeech(); render(); window.scrollTo(0,0); });
render();
