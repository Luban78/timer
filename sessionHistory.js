// V32 – historie relací. Bez závislostí na Bluetooth nebo externích grafech.
const MODES = ["wca", "pll", "oll"];
const validTime = value => Number.isFinite(Number(value)) && Number(value) > 0;
const validId = value => value !== null && value !== undefined && value !== "" &&
  Number.isSafeInteger(Number(value)) && Number(value) > 0;

export function sessionMode(name, mode) {
  if (MODES.includes(mode)) return mode;
  const alg = String(name || "").trim();
  if (!alg || alg === "Nevybráno" || /^wca\b/i.test(alg)) return "wca";
  return /^oll\b|^oll\d/i.test(alg) ? "oll" : "pll";
}

export function sessionRows(data) {
  if (!Array.isArray(data)) return [];
  return data.filter(p => validTime(p?.cas)).map(p => {
    const rezim = sessionMode(p.alg, p.rezim);
    return {
      cas: Number(p.cas), tps: Number(p.tps) || 0,
      rezim, alg: rezim === "wca" ? "WCA 3x3" : String(p.alg || ""),
      solveId: validId(p.solveId) ? Number(p.solveId) : null,
      date: typeof p.date === "string" ? p.date : ""
    };
  });
}

export function matchesScope(row, mode, algorithm) {
  return row.rezim === mode && (mode === "wca" || row.alg === algorithm);
}

// V18–V25 neměly vždy solveId. Párujeme nejvýše jeden detail na jeden čas,
// pouze ve stejném režimu/algoritmu. Časy bez detailu nikdy nezahazujeme.
export function reconcileSessions(rawRows, rawDetails) {
  const rows = sessionRows(rawRows);
  const reserved = new Set(rows.filter(r => r.solveId !== null).map(r => r.solveId));
  const used = new Set();
  const details = (Array.isArray(rawDetails) ? rawDetails : []).filter(s => s && typeof s === "object").map(s => {
    let id = validId(s.id) ? Number(s.id) : null;
    if (id === null || used.has(id)) {
      id = Date.now();
      while (used.has(id) || reserved.has(id)) id++;
    }
    used.add(id);
    return s.id === id ? s : { ...s, id };
  });
  const byId = new Map(details.map(s => [s.id, s]));
  const matched = new Set();
  const same = (r, s) => matchesScope(r, sessionMode(s.algorithm, s.mode), String(s.algorithm || "")) &&
    Math.abs(r.cas - Number(s.time)) < 0.011;
  for (const r of rows) {
    if (r.solveId === null) continue;
    const s = byId.get(r.solveId);
    if (s && same(r, s) && !matched.has(s.id)) {
      matched.add(s.id);
      if (!r.date) r.date = String(s.date || "");
    }
  }
  for (const r of rows) {
    if (r.solveId !== null) continue;
    const s = details.find(s => !matched.has(s.id) && !reserved.has(s.id) && same(r, s));
    if (s) {
      r.solveId = s.id;
      matched.add(s.id);
      if (!r.date) r.date = String(s.date || "");
    }
  }
  // Zachování pořadí existující session; starší nebo importované detaily
  // doplníme podle sousedního spárovaného solve, případně podle časového ID.
  for (let i = 0; i < details.length; i++) {
    const s = details[i];
    if (matched.has(s.id) || !validTime(s.time)) continue;
    const mode = sessionMode(s.algorithm, s.mode);
    const row = { cas: Number(s.time), tps: Number(s.tps ?? s.avg) || 0,
      rezim: mode, alg: mode === "wca" ? "WCA 3x3" : String(s.algorithm || ""),
      solveId: s.id, date: String(s.date || "") };
    let at = -1;
    for (let j = i - 1; j >= 0; j--) {
      const newer = rows.findIndex(r => r.solveId === details[j].id && same(r, details[j]));
      if (newer >= 0) { at = newer + 1; break; }
    }
    if (at < 0) {
      const older = rows.findIndex(r => r.solveId !== null && r.solveId < s.id);
      at = older >= 0 ? older : rows.length;
    }
    // Kolizní ID nesmí ukazovat na jiný detail ani smazat jiný algoritmus.
    if (rows.some(r => r.solveId === s.id)) {
      let id = Date.now();
      while (used.has(id) || reserved.has(id)) id++;
      used.add(id);
      details[i] = { ...s, id };
      row.solveId = id;
    }
    rows.splice(at, 0, row);
    matched.add(row.solveId);
  }
  return { rows, details };
}

export function linkedSolve(row, details) {
  if (!row || row.solveId == null) return null;
  return details.find(s => Number(s.id) === row.solveId &&
    matchesScope(row, sessionMode(s.algorithm, s.mode), String(s.algorithm || "")) &&
    Math.abs(row.cas - Number(s.time)) < 0.011) || null;
}

export function withoutSessionRows(rows, details, removedRows) {
  const removed = new Set(removedRows);
  const remaining = rows.filter(r => !removed.has(r));
  const ids = new Set(removedRows.map(r => linkedSolve(r, details)?.id).filter(id => id != null));
  return { rows: remaining, details: details.filter(s => !ids.has(s.id) ||
    remaining.some(r => linkedSolve(r, [s]) === s)) };
}

// Mazání přímo z detailu: odstraníme jen konkrétní otevřený objekt
// a odpovídající session řádek, nikdy jiný solve se stejným časem.
export function withoutSolveDetail(rows, details, solve) {
  if (!details.includes(solve)) return { rows, details, removed: false };
  return {
    rows: rows.filter(row => linkedSolve(row, details) !== solve),
    details: details.filter(item => item !== solve),
    removed: true
  };
}

export function summarizeSession(newestFirst, average) {
  const chronological = [...newestFirst].reverse();
  const times = chronological.map(r => r.cas);
  const n = times.length;
  const mean = n ? times.reduce((a, b) => a + b, 0) / n : null;
  const sorted = [...times].sort((a,b) => a-b);
  const median = n ? (sorted[Math.floor((n-1)/2)] + sorted[Math.floor(n/2)])/2 : null;
  const deviation = n ? Math.sqrt(times.reduce((s,t) => s+(t-mean)**2,0)/n) : null;
  let record = Infinity;
  const best = times.map(t => record = Math.min(t, record));
  const series = { times, best, mean: times.map(() => mean) };
  const metrics = [{ label: "Single", now: times[n-1] ?? null, best: n ? record : null }];
  for (const count of [5,12,50,100]) {
    const values = times.map((_, i) => i+1 < count ? null : average(times.slice(i+1-count,i+1)));
    series["ao"+count] = values;
    let min = Infinity;
    for (const val of values) if (Number.isFinite(val)) min = Math.min(min, val);
    metrics.push({ label: "Ao"+count, now: values[n-1] ?? null, best: Number.isFinite(min) ? min : null });
  }
  return { chronological, n, mean, median, deviation, series, metrics };
}

const SERIES = [
  ["times","Časy","#829da9"],["best","Rekord","#54b7fc"],["ao5","Ao5","#00e676"],
  ["ao12","Ao12","#ff8178"],["ao50","Ao50","#c4a4ff"],["ao100","Ao100","#56d9e8"],
  ["mean","Průměr","#f6c451"]
];
const escape = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Vlastní přehled ladí s Cube Trainerem; pořadí X vždy od prvního do posledního solve.
export function createSessionHistory({ root, getRows, getAlgorithms, average, format, onClose, onDetail, onDelete }) {
  root.innerHTML = `
    <div class="sh-shell">
      <header class="sh-header"><button type="button" class="sh-back" aria-label="Zpět">‹</button><h2>Graf a historie</h2></header>
      <div class="sh-modes" role="group" aria-label="Režim tréninku">
        <button type="button" data-sh-mode="wca">WCA 3×3</button><button type="button" data-sh-mode="pll">PLL</button><button type="button" data-sh-mode="oll">OLL</button>
      </div>
      <label class="sh-alg-wrap">Algoritmus <select class="sh-alg"></select></label>
      <div class="sh-overview">
        <section class="sh-card sh-chart-card">
          <div class="sh-card-head"><h3>Vývoj časů</h3><span class="sh-count"></span></div>
          <div class="sh-plot"><canvas aria-label="Graf časů od prvního po poslední solve"></canvas><div class="sh-empty" hidden>Zatím žádné časy</div></div>
          <div class="sh-legend" aria-label="Zobrazené křivky"></div>
          <div class="sh-date-range" hidden></div>
          <button type="button" class="sh-point" hidden></button>
        </section>
        <section class="sh-card sh-metrics-card">
          <h3>Statistiky relace</h3><div class="sh-metrics"></div><div class="sh-extra"></div>
        </section>
      </div>
      <section class="sh-card sh-history">
        <div class="sh-card-head"><h3>Historie</h3><button type="button" class="sh-clear">Smazat session</button></div>
        <div class="sh-history-label"></div><div class="sh-list"></div>
      </section>
    </div>`;
  const $ = sel => root.querySelector(sel);
  const alg = $(".sh-alg");
  const canvas = $("canvas");
  const toggles = new Set(["times","best","ao5","ao12","ao50","mean"]);
  let mode = "wca", selectedAlg = "", rows = [], summary, selected = null, busy = false, previousFocus;
  let plot = null;
  const fmt = n => Number.isFinite(n) ? format(n) : "—";

  function chooseAlgorithm(preferred) {
    const names = [...new Set([...getAlgorithms(mode),
      ...getRows().filter(r => r.rezim === mode).map(r => r.alg)])].filter(Boolean);
    const recorded = getRows().find(r => r.rezim === mode && r.alg);
    selectedAlg = names.includes(preferred) ? preferred : recorded?.alg || names[0] || "";
    alg.replaceChildren(...names.map(name => new Option(name,name)));
    alg.value = selectedAlg;
    $(".sh-alg-wrap").hidden = mode === "wca";
  }

  function draw() {
    if (root.hidden || !summary) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (!w || !h) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = w*dpr; canvas.height = h*dpr;
    const ctx = canvas.getContext("2d"); ctx.scale(dpr,dpr);
    const { n, series } = summary;
    $(".sh-empty").hidden = n > 0;
    plot = null;
    if (!n) return;
    const enabled = SERIES.filter(([key]) => toggles.has(key));
    let lo = Infinity, hi = -Infinity;
    for (const [key] of enabled) for (const v of series[key]) {
      if (Number.isFinite(v)) { lo = Math.min(lo,v); hi = Math.max(hi,v); }
    }
    if (!Number.isFinite(lo)) { lo = Math.min(...series.times); hi = Math.max(...series.times); }
    const span = Math.max(hi-lo, hi*.12, .2);
    const rawStep = span/4;
    const base = 10**Math.floor(Math.log10(rawStep));
    const step = ([1,2,2.5,5,10].find(v=>v*base>=rawStep)||10)*base;
    lo = Math.max(0, Math.floor((lo-span*.08)/step)*step);
    hi = Math.ceil((hi+span*.08)/step)*step;
    if (hi<=lo) hi=lo+step;
    const l=48,r=w-12,t=12,b=h-26;
    const x=i=>n===1?(l+r)/2:l+i/(n-1)*(r-l);
    const y=v=>b-(v-lo)/(hi-lo)*(b-t);
    plot={l,r,n};
    ctx.font="11px system-ui"; ctx.textBaseline="middle";
    ctx.textAlign="right";
    for (let v=lo, i=0; v<=hi+step*.001 && i<15; v+=step,i++) {
      const yy=y(v);
      ctx.strokeStyle="#263b40"; ctx.lineWidth=1; ctx.setLineDash([3,5]);
      ctx.beginPath(); ctx.moveTo(l,yy); ctx.lineTo(r,yy); ctx.stroke();
      ctx.fillStyle="#a5b7bc"; ctx.fillText(v>=60 ? format(v).replace(/\.00$/,"") : Number(v.toFixed(2)).toString()+"s",l-5,yy);
    }
    ctx.setLineDash([]); ctx.textAlign="center"; ctx.fillStyle="#a5b7bc";
    for (const i of [...new Set([0,Math.floor((n-1)/2),n-1])]) ctx.fillText("#"+(i+1),x(i),h-10);
    for (const [key,,color] of enabled) {
      const vals=series[key];
      ctx.strokeStyle=color; ctx.fillStyle=color;
      ctx.globalAlpha=key==="times"?.68:1; ctx.lineWidth=key==="times"?1.5:2;
      ctx.setLineDash(key==="mean"?[5,4]:key==="best"?[2,3]:[]);
      ctx.beginPath();
      let active=false, points=0, last;
      vals.forEach((v,i)=>{
        if (!Number.isFinite(v)) { active=false; return; }
        const xx=x(i), yy=y(v);
        if (!active) ctx.moveTo(xx,yy); else ctx.lineTo(xx,yy);
        active=true; points++; last=[xx,yy];
      });
      ctx.stroke(); ctx.setLineDash([]);
      if (points===1) { ctx.beginPath(); ctx.arc(...last,3,0,Math.PI*2); ctx.fill(); }
      if (key==="best") vals.forEach((v,i)=>{
        if (i===0 || v<vals[i-1]) { ctx.beginPath(); ctx.arc(x(i),y(v),3,0,Math.PI*2); ctx.fill(); }
      });
      ctx.globalAlpha=1;
    }
    if (selected!==null && toggles.has("times")) {
      const xx=x(selected), yy=y(series.times[selected]);
      ctx.strokeStyle="#f4f7f6"; ctx.setLineDash([3,3]); ctx.beginPath(); ctx.moveTo(xx,t); ctx.lineTo(xx,b);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle="#f4f7f6";ctx.beginPath();ctx.arc(xx,yy,4,0,Math.PI*2);ctx.fill();
    }
  }

  function render() {
    rows = getRows().filter(r => matchesScope(r,mode,selectedAlg));
    summary = summarizeSession(rows, average);
    selected = null; $(".sh-point").hidden = true;
    root.querySelectorAll("[data-sh-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.shMode===mode)));
    $(".sh-count").textContent=summary.n+" solve";
    const dateOnly = value => String(value || "").match(/\d{1,2}\.\s*\d{1,2}\.\s*\d{4}/)?.[0] || "";
    const firstDate = dateOnly(summary.chronological[0]?.date);
    const lastDate = dateOnly(summary.chronological.at(-1)?.date);
    const range = $(".sh-date-range");
    range.hidden = !firstDate || !lastDate;
    range.textContent = firstDate === lastDate ? firstDate : firstDate+" – "+lastDate;
    $(".sh-metrics").innerHTML='<div class="sh-metric-row sh-metric-label"><span></span><span>NOW</span><span>BEST</span></div>'+
      summary.metrics.map(m=>`<div class="sh-metric-row"><span>${m.label}</span><strong>${fmt(m.now)}</strong><strong>${fmt(m.best)}</strong></div>`).join("");
    $(".sh-extra").innerHTML=[["Průměr",summary.mean],["Medián",summary.median],["Odchylka",summary.deviation]].map(([label,val])=>`<div><span>${label}</span><strong>${fmt(val)}</strong></div>`).join("");
    $(".sh-history-label").textContent=(mode==="wca"?"WCA 3×3":selectedAlg)+" · "+summary.n+" solve";
    $(".sh-clear").disabled=!rows.length || busy;
    $(".sh-list").innerHTML=rows.length?rows.map((row,i)=>`<div class="sh-row">
      <button type="button" class="sh-result" data-detail="${i}"><span class="sh-number">#${rows.length-i}</span><span class="sh-row-info"><strong>${fmt(row.cas)} s</strong><small>${Number(row.tps||0).toFixed(2)} TPS${row.date ? " · "+escape(row.date):""}</small></span><span class="sh-chevron">›</span></button>
      <button type="button" class="sh-delete" data-delete="${i}" aria-label="Smazat solve ${fmt(row.cas)} s" title="Smazat čas">×</button></div>`).join(""):'<p class="sh-no-history">První dokončený solve se objeví tady.</p>';
    requestAnimationFrame(draw);
  }
  $(".sh-legend").innerHTML=SERIES.map(([key,label,color])=>`<button type="button" data-series="${key}" aria-pressed="${toggles.has(key)}"><span style="background:${color}"></span>${label}</button>`).join("");
  $(".sh-legend").onclick=e=>{
    const b=e.target.closest("[data-series]");if(!b)return;
    const key=b.dataset.series;
    if(toggles.has(key))toggles.delete(key);else toggles.add(key);
    b.setAttribute("aria-pressed",String(toggles.has(key)));draw();
  };
  canvas.addEventListener("click",e=>{
    if(!plot || !summary.n)return;
    const rect=canvas.getBoundingClientRect();
    const i=Math.round((e.clientX-rect.left-plot.l)/(plot.r-plot.l)*(plot.n-1));
    selected=Math.max(0,Math.min(plot.n-1,i));
    const row=summary.chronological[selected];
    const point=$(".sh-point");point.textContent="#"+(selected+1)+" · "+fmt(row.cas)+" s · Detail ›";point.hidden=false;draw();
  });
  $(".sh-point").onclick=()=>{if(selected!==null)onDetail(summary.chronological[selected]);};
  $(".sh-back").onclick=()=>onClose();
  root.querySelector(".sh-modes").onclick=e=>{
    const btn=e.target.closest("[data-sh-mode]");if(!btn||busy)return;
    mode=btn.dataset.shMode;chooseAlgorithm("");render();
  };
  alg.onchange=()=>{if(busy)return;selectedAlg=alg.value;render();};
  async function remove(items, all) {
    if(busy||!items.length)return;
    busy=true; $(".sh-clear").disabled=true;
    try { await onDelete(items,all,mode==="wca"?"WCA 3×3":selectedAlg); }
    finally {busy=false;render();}
  }
  $(".sh-clear").onclick=()=>remove([...rows],true);
  $(".sh-list").onclick=e=>{
    const del=e.target.closest("[data-delete]");if(del){remove([rows[Number(del.dataset.delete)]],false);return;}
    const detail=e.target.closest("[data-detail]");if(detail&&!busy)onDetail(rows[Number(detail.dataset.detail)]);
  };
  if(typeof ResizeObserver==="function")new ResizeObserver(draw).observe(canvas);
  else window.addEventListener("resize",draw);
  return {
    open(initialMode,initialAlg) {
      previousFocus=document.activeElement;mode=MODES.includes(initialMode)?initialMode:"wca";
      chooseAlgorithm(initialAlg);root.hidden=false;root.scrollTop=0;render();$(".sh-back").focus();
    },
    close() {root.hidden=true;previousFocus?.focus?.({preventScroll:true});},
    refresh() {if(!root.hidden)render();}
  };
}
