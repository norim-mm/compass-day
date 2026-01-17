// Compass Day (MVP) - LocalStorage single-file app
// Data model:
// store.days: { [date]: DayEntry }
// store.stopLogs: { [date]: StopLog[] }

const STORAGE_KEY = "compass_day_store_v1";

const QUESTIONS = [
  "今、何を避けている？",
  "直近2時間の行動は、何を『避ける／守る』ための行動だった？",
  "今の行動は『安心』を買ってる？それとも『前進』してる？",
  "いま頭の中で繰り返してる言葉は？",
  "今日いちばん『生きていた』瞬間は？",
  "今日いちばん『死んでいた』瞬間は？",
  "いま、誰の目を気にしてる？",
  "いま、本当は休みたい？動きたい？",
  "いま身体は固い？ゆるい？（判断不要、観察だけ）",
  "いま、1つだけ小さく前に進めるなら何？（答えなくてもOK）",
];

function todayStr(){
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,"0");
  const dd = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${dd}`;
}

function formatJPDate(iso){
  const [y,m,d] = iso.split("-").map(x=>parseInt(x,10));
  return `${y}年${m}月${d}日`;
}

function loadStore(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return {days:{}, stopLogs:{}};
    const obj = JSON.parse(raw);
    if(!obj.days) obj.days = {};
    if(!obj.stopLogs) obj.stopLogs = {};
    return obj;
  }catch(e){
    return {days:{}, stopLogs:{}};
  }
}

function saveStore(store){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function ensureDay(store, date){
  if(!store.days[date]){
    store.days[date] = {
      date,
      morning: {
        badFuture:"",
        avoidCat:"",
        avoidNote:"",
        belief:"",
        y3:"",
        identity:"",
        weekOne:"",
        done:false,
      },
      night: {
        blockReason:"",
        trueEnemy:"",
        reject:"",
        direction:"",
        tasks:[
          {text:"", time:""},
          {text:"", time:""},
          {text:"", time:""},
        ],
        done:false,
      },
      stopCount:0
    };
  }
  if(!store.stopLogs[date]) store.stopLogs[date] = [];
  return store.days[date];
}

function prevDateStr(date){
  const [y,m,d] = date.split("-").map(n=>parseInt(n,10));
  const dt = new Date(y, m-1, d);
  dt.setDate(dt.getDate()-1);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth()+1).padStart(2,"0");
  const dd = String(dt.getDate()).padStart(2,"0");
  return `${yy}-${mm}-${dd}`;
}

function $(id){ return document.getElementById(id); }

let store = loadStore();
let currentDate = todayStr();
let currentQuestion = QUESTIONS[Math.floor(Math.random()*QUESTIONS.length)];
let toggleState = { mode: null, vital: null };

function setView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
  $(`view-${name}`).classList.add("active");
  document.querySelector(`.tab[data-view="${name}"]`).classList.add("active");

  // refresh data per view
  if(name === "home") renderHome();
  if(name === "morning") renderMorning();
  if(name === "stop") renderStop();
  if(name === "night") renderNight();
  if(name === "history") renderHistory();
}

function renderHome(){
  const day = ensureDay(store, currentDate);
  $("todayLabel").textContent = formatJPDate(currentDate);

  $("statMorning").textContent = day.morning.done ? "完了" : "未";
  $("statStops").textContent = String(day.stopCount || 0);
  $("statNight").textContent = day.night.done ? "完了" : "未";

  const prev = prevDateStr(currentDate);
  const prevDay = store.days[prev];
  $("prevReject").textContent = prevDay?.night?.reject || "—";
  $("prevDirection").textContent = prevDay?.night?.direction || "—";

  // reminders preset text
  renderReminderText();
}

function renderReminderText(){
  const preset = parseInt($("reminderPreset").value, 10);
  const timesByPreset = {
    3: ["11:30", "15:00", "19:00"],
    5: ["10:30", "12:30", "15:00", "17:30", "20:00"],
    8: ["09:30", "10:45", "12:00", "13:30", "15:00", "16:30", "18:00", "20:00"],
  };
  const times = timesByPreset[preset] || timesByPreset[5];
  const picks = [];
  for(let i=0;i<times.length;i++){
    picks.push(QUESTIONS[i % QUESTIONS.length]);
  }
  const lines = times.map((t, i)=> `${t}「${picks[i]}」`).join("\n");
  $("reminderText").value = lines;
}

function renderMorning(){
  const day = ensureDay(store, currentDate);

  $("m_badFuture").value = day.morning.badFuture || "";
  $("m_avoidCat").value = day.morning.avoidCat || "";
  $("m_avoidNote").value = day.morning.avoidNote || "";
  $("m_belief").value = day.morning.belief || "";
  $("m_3y").value = day.morning.y3 || "";
  $("m_identity").value = day.morning.identity || "";
  $("m_weekOne").value = day.morning.weekOne || "";
}

function renderStop(){
  ensureDay(store, currentDate);

  $("stopQuestion").textContent = currentQuestion;
  toggleState = { mode: null, vital: null };
  document.querySelectorAll(".toggle").forEach(b=>b.classList.remove("active"));
  $("stopMemo").value = "";

  // list
  const logs = store.stopLogs[currentDate] || [];
  const list = $("stopLogList");
  list.innerHTML = "";
  if(logs.length === 0){
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "まだありません。";
    list.appendChild(div);
    return;
  }
  logs.slice().reverse().forEach(log=>{
    const item = document.createElement("div");
    item.className = "item";
    const t = new Date(log.ts);
    const hh = String(t.getHours()).padStart(2,"0");
    const mm = String(t.getMinutes()).padStart(2,"0");
    item.innerHTML = `
      <div class="item-title">${hh}:${mm} / ${escapeHtml(log.mode || "-")}・${escapeHtml(log.vital || "-")}</div>
      <div class="item-sub">${escapeHtml(log.q)}${log.memo ? "\n" + escapeHtml(log.memo) : ""}</div>
    `;
    list.appendChild(item);
  });
}

function renderNight(){
  const day = ensureDay(store, currentDate);

  $("n_blockReason").value = day.night.blockReason || "";
  $("n_trueEnemy").value = day.night.trueEnemy || "";
  $("n_reject").value = day.night.reject || "";
  $("n_direction").value = day.night.direction || "";

  const tasks = day.night.tasks || [{}, {}, {}];
  $("t1").value = tasks[0]?.text || "";
  $("t1_time").value = tasks[0]?.time || "";
  $("t2").value = tasks[1]?.text || "";
  $("t2_time").value = tasks[1]?.time || "";
  $("t3").value = tasks[2]?.text || "";
  $("t3_time").value = tasks[2]?.time || "";
}

function renderHistory(){
  const list = $("historyList");
  list.innerHTML = "";

  const dates = Object.keys(store.days).sort().reverse();
  if(dates.length === 0){
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "履歴はまだありません。";
    list.appendChild(div);
    $("historyDetailCard").style.display = "none";
    return;
  }

  dates.forEach(date=>{
    const day = store.days[date];
    const item = document.createElement("div");
    item.className = "item";
    const r = day?.night?.reject || "—";
    const d = day?.night?.direction || "—";
    item.innerHTML = `
      <div class="item-title">${escapeHtml(formatJPDate(date))}</div>
      <div class="item-sub">拒否：${escapeHtml(r)}\n方向：${escapeHtml(d)}</div>
    `;
    item.addEventListener("click", ()=> openHistoryDetail(date));
    list.appendChild(item);
  });
}

function openHistoryDetail(date){
  const day = store.days[date];
  if(!day) return;

  $("historyDetailCard").style.display = "block";
  $("histDate").textContent = formatJPDate(date);

  $("histReject").textContent = day.night.reject || "—";
  $("histDirection").textContent = day.night.direction || "—";

  $("histBadFuture").textContent = day.morning.badFuture || "—";
  const avoid = [day.morning.avoidCat, day.morning.avoidNote].filter(Boolean).join(" / ");
  $("histAvoid").textContent = avoid || "—";
  $("histBelief").textContent = day.morning.belief || "—";
  $("hist3y").textContent = day.morning.y3 || "—";
  $("histIdentity").textContent = day.morning.identity || "—";
  $("histWeekOne").textContent = day.morning.weekOne || "—";

  $("histBlock").textContent = day.night.blockReason || "—";
  $("histEnemy").textContent = day.night.trueEnemy || "—";

  // stops
  const stops = store.stopLogs[date] || [];
  const stopsDiv = $("histStops");
  stopsDiv.innerHTML = "";
  if(stops.length === 0){
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "なし";
    stopsDiv.appendChild(div);
  }else{
    stops.slice().reverse().forEach(log=>{
      const t = new Date(log.ts);
      const hh = String(t.getHours()).padStart(2,"0");
      const mm = String(t.getMinutes()).padStart(2,"0");
      const item = document.createElement("div");
      item.className = "item";
      item.innerHTML = `
        <div class="item-title">${hh}:${mm} / ${escapeHtml(log.mode || "-")}・${escapeHtml(log.vital || "-")}</div>
        <div class="item-sub">${escapeHtml(log.q)}${log.memo ? "\n" + escapeHtml(log.memo) : ""}</div>
      `;
      stopsDiv.appendChild(item);
    });
  }

  // tasks
  const tasks = day.night.tasks || [];
  const tasksDiv = $("histTasks");
  tasksDiv.innerHTML = "";
  const filled = tasks.filter(t=>t?.text);
  if(filled.length === 0){
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "なし";
    tasksDiv.appendChild(div);
  }else{
    filled.forEach(t=>{
      const item = document.createElement("div");
      item.className = "item";
      const time = t.time ? `（${escapeHtml(t.time)}）` : "";
      item.innerHTML = `<div class="item-title">${escapeHtml(t.text)} ${time}</div>`;
      tasksDiv.appendChild(item);
    });
  }

  // scroll into view
  $("historyDetailCard").scrollIntoView({behavior:"smooth", block:"start"});
}

function escapeHtml(s){
  return String(s)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

// Events
document.querySelectorAll(".tab").forEach(btn=>{
  btn.addEventListener("click", ()=> setView(btn.dataset.view));
});

document.querySelectorAll("[data-goto]").forEach(btn=>{
  btn.addEventListener("click", ()=> setView(btn.dataset.goto));
});

$("btnNewDay").addEventListener("click", ()=>{
  ensureDay(store, currentDate);
  saveStore(store);
  renderHome();
  setView("morning");
});

$("reminderPreset").addEventListener("change", renderReminderText);

$("btnCopyReminders").addEventListener("click", async ()=>{
  renderReminderText();
  try{
    await navigator.clipboard.writeText($("reminderText").value);
    alert("コピーしました。端末のリマインダーに貼り付けて使えます。");
  }catch(e){
    $("reminderText").select();
    document.execCommand("copy");
    alert("コピーしました。");
  }
});

$("btnSaveMorning").addEventListener("click", ()=>{
  const day = ensureDay(store, currentDate);
  day.morning.badFuture = $("m_badFuture").value.trim();
  day.morning.avoidCat = $("m_avoidCat").value;
  day.morning.avoidNote = $("m_avoidNote").value.trim();
  day.morning.belief = $("m_belief").value.trim();
  day.morning.y3 = $("m_3y").value.trim();
  day.morning.identity = $("m_identity").value.trim();
  day.morning.weekOne = $("m_weekOne").value.trim();

  // minimal validation
  if(!day.morning.badFuture){
    alert("Step1（嫌な未来）を少しだけでも書いてください。");
    return;
  }
  if(!day.morning.identity){
    alert("『私は◯◯する人間だ』を1文で入れてください。");
    return;
  }

  day.morning.done = true;
  saveStore(store);
  alert("朝を完了しました。");
  setView("home");
});

function pickNewQuestion(){
  currentQuestion = QUESTIONS[Math.floor(Math.random()*QUESTIONS.length)];
  $("stopQuestion").textContent = currentQuestion;
}

$("btnNewQuestion").addEventListener("click", pickNewQuestion);

document.querySelectorAll(".toggle").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    const group = btn.dataset.toggle; // mode or vital
    const val = btn.dataset.value;

    // deactivate others in same group
    document.querySelectorAll(`.toggle[data-toggle="${group}"]`).forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");
    toggleState[group] = val;
  });
});

$("btnSaveStop").addEventListener("click", ()=>{
  const day = ensureDay(store, currentDate);

  if(!toggleState.mode || !toggleState.vital){
    alert("『避けてる/向かってる』と『生きてた/死んでた』を選んでください。");
    return;
  }

  const memo = $("stopMemo").value.trim();
  const log = {
    ts: Date.now(),
    q: currentQuestion,
    mode: toggleState.mode,
    vital: toggleState.vital,
    memo
  };
  store.stopLogs[currentDate].push(log);
  day.stopCount = (day.stopCount || 0) + 1;
  saveStore(store);

  // reset
  pickNewQuestion();
  renderHome();
  renderStop();
});

$("btnSaveNight").addEventListener("click", ()=>{
  const day = ensureDay(store, currentDate);

  day.night.blockReason = $("n_blockReason").value.trim();
  day.night.trueEnemy = $("n_trueEnemy").value.trim();
  day.night.reject = $("n_reject").value.trim();
  day.night.direction = $("n_direction").value.trim();

  const tasks = [
    {text: $("t1").value.trim(), time: $("t1_time").value},
    {text: $("t2").value.trim(), time: $("t2_time").value},
    {text: $("t3").value.trim(), time: $("t3_time").value},
  ];
  day.night.tasks = tasks;

  if(!day.night.reject || !day.night.direction){
    alert("コンパス2文（拒否／方向）は必須です。");
    return;
  }
  if(!tasks[0].text){
    alert("明日のタスク1は必須です。");
    return;
  }

  day.night.done = true;
  saveStore(store);
  alert("今日を閉じました。コンパスは履歴に残りました。");
  setView("home");
});

$("btnCloseDetail").addEventListener("click", ()=>{
  $("historyDetailCard").style.display = "none";
});

$("btnExport").addEventListener("click", async ()=>{
  const data = JSON.stringify(store, null, 2);
  try{
    await navigator.clipboard.writeText(data);
    alert("JSONをコピーしました。バックアップとしてメモ等に保存できます。");
  }catch(e){
    const blob = new Blob([data], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `compass-day-backup-${currentDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
});

$("btnDangerReset").addEventListener("click", ()=>{
  if(confirm("この端末のデータをすべて削除します。よろしいですか？")){
    localStorage.removeItem(STORAGE_KEY);
    store = {days:{}, stopLogs:{}};
    alert("削除しました。");
    setView("home");
  }
});

// init
ensureDay(store, currentDate);
saveStore(store);
$("todayLabel").textContent = formatJPDate(currentDate);
renderHome();
setView("home");
