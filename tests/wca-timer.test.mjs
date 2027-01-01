import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { installManualTimerInput } from "../manualTimerInput.js";
import { withoutSolveDetail, linkedSolve } from "../sessionHistory.js";
import * as wca from "../wcaTrainer.js";

function fakeEvents() {
  const handlers = new Map();
  return {
    addEventListener(type, handler) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(handler);
    },
    emit(type, extra = {}) {
      const e = {type, pointerId: 1, isPrimary: true, button: 0, detail: 1,
        clientX: 20, clientY: 20, target: "area", consumed: false,
        preventDefault() { this.prevented = true; },
        stopImmediatePropagation() { this.consumed = true; },
        ...extra};
      for (const handler of handlers.get(type) || []) {
        handler(e);
        if (e.consumed) break;
      }
      return e;
    }
  };
}
let clock = 0, timerId = 0;
const scheduled = new Map();
const advance = ms => {
  const end = clock + ms;
  for (;;) {
    const next = [...scheduled].filter(([,timer]) => timer.at <= end).sort((a,b) => a[1].at-b[1].at)[0];
    if (!next) break;
    clock = next[1].at; scheduled.delete(next[0]); next[1].fn();
  }
  clock = end;
};
const doc = fakeEvents(), win = fakeEvents();
let running = false, allowed = true, mode = "normal", starts = [], stops = [], phases = [];
const input = installManualTimerInput({
  target: doc, lifecycle: win, now: () => clock,
  setTimer: (fn, delay) => {const id = ++timerId;scheduled.set(id,{fn,at:clock+delay});return id;},
  clearTimer: id => scheduled.delete(id),
  canStart: e => allowed && !running && mode === "normal" && e.target === "area",
  isStartAllowed: () => allowed && !running && mode === "normal",
  canStop: e => running && (mode === "normal" || e.target === "timer"),
  onStart: at => {running=true;starts.push(at);},
  onStop: at => {running=false;stops.push(at);},
  onHoldChange: phase => phases.push(phase)
});
const down = extra => doc.emit("pointerdown",extra);
const up = extra => doc.emit("pointerup",extra);
assert.equal(down({target:"menu"}).consumed,false);
down();advance(999);up();assert.equal(starts.length,0);assert.equal(phases.at(-1),"idle");
down();advance(999);assert.equal(phases.at(-1),"holding");advance(1);assert.equal(phases.at(-1),"ready");assert.equal(running,false);
advance(60);up();assert.equal(starts.at(-1),clock);assert.equal(running,true);
assert.equal(doc.emit("click").consumed,true);
advance(900);
assert.equal(down({target:"menu"}).consumed,true);assert.equal(stops.at(-1),clock);assert.equal(running,false);
up({target:"menu"});assert.equal(doc.emit("click",{target:"menu"}).consumed,true);
assert.equal(starts.length,1);assert.equal(stops.length,1);
assert.equal(down({target:"menu"}).consumed,false);assert.equal(doc.emit("click",{target:"menu"}).consumed,false);
down();advance(1050);doc.emit("pointercancel");up();assert.equal(starts.length,1);
down();advance(100);doc.emit("pointermove",{clientX:80});advance(400);up();assert.equal(starts.length,1);
down();advance(1050);allowed=false;up();assert.equal(starts.length,1);allowed=true;
down();advance(1050);win.emit("blur");up();assert.equal(starts.length,1);
down();advance(1050);input.cancel();up();assert.equal(starts.length,1);
// Stop does not become start on a long-held stop gesture.
down();advance(1050);up();advance(50);down({target:"history"});advance(650);up();assert.equal(starts.length,2);assert.equal(stops.length,2);
// Space works on desktop; auto-repeat is ignored.
const space = {key:" ",code:"Space"};
doc.emit("keydown",space);advance(1000);doc.emit("keydown",{...space,repeat:true});assert.equal(running,false);
doc.emit("keyup",space);assert.equal(starts.length,3);advance(1000);
doc.emit("keydown",space);doc.emit("keydown",{...space,repeat:true});doc.emit("keyup",space);
assert.equal(stops.length,3);assert.equal(starts.length,3);
mode="smart";down();advance(1100);up();assert.equal(starts.length,3);
running=true;assert.equal(down({target:"menu"}).consumed,false);assert.equal(running,true);
down({target:"timer"});up();assert.equal(stops.length,4);

// Same time in multiple modes and algorithms must never remove another solve.
const a={id:1,algorithm:"WCA 3x3",mode:"wca",time:40.25};
const b={id:2,algorithm:"WCA 3x3",mode:"wca",time:40.25};
const c={id:3,algorithm:"Ga-perm",mode:"pll",time:40.25};
const orphan={id:4,algorithm:"OLL 1",mode:"oll",time:6};
const rows=[{solveId:1,rezim:"wca",alg:"WCA 3x3",cas:40.25},{solveId:2,rezim:"wca",alg:"WCA 3x3",cas:40.25},{solveId:3,rezim:"pll",alg:"Ga-perm",cas:40.25},{solveId:99,rezim:"wca",alg:"WCA 3x3",cas:40.25}];
const details=[a,b,c,orphan];
let next=withoutSolveDetail(rows,details,a);
assert.deepEqual(next.rows,rows.slice(1));assert.deepEqual(next.details,[b,c,orphan]);
assert.equal(linkedSolve(next.rows[0],next.details),b);
assert.equal(withoutSolveDetail(next.rows,next.details,a).removed,false);
next=withoutSolveDetail(rows,details,orphan);
assert.deepEqual(next.rows,rows);assert.deepEqual(next.details,[a,b,c]);

// Exercise the real app's WCA finish/prepare path with a fake DOM and cube
// engine. The saved scramble must be the one actually solved, and the next
// scramble must be prepared for both manual and automatic completions.
const source=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
const range=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
// The hold indication changes only the font size, never the existing status
// text or any foreground/border color. Cleanup restores the responsive size.
const sizeProps = new Map();
const visualTimer = {
  dataset:{},style:{
    setProperty:(name,value,priority="")=>sizeProps.set(name,{value,priority}),
    getPropertyValue:name=>sizeProps.get(name)?.value??"",
    getPropertyPriority:name=>sizeProps.get(name)?.priority??"",
    removeProperty:name=>sizeProps.delete(name)
  },innerText:"42.50"
};
const visualStatus={innerText:"PŘIPRAVEN",style:{color:"#00e676"},addEventListener(){}};
let visualCallbacks;
const visual=vm.createContext({
  document:{addEventListener(){}},window:{},tpsDiv:visualTimer,stateMsg:visualStatus,
  ovladejTrainerStav(){},installManualTimerInput:config=>(visualCallbacks=config,{}),
  getComputedStyle:()=>({fontSize:"72px"}),manualTimerInput:null,
  lzeRucneSpustitWca:()=>true
});
vm.runInContext(range("function setupGlobalControls()","function setupProfileButtons()")+"\nsetupGlobalControls();",visual);
visualCallbacks.onHoldChange("holding");
assert.equal(sizeProps.size,0);assert.equal(visualTimer.dataset.manualHold,undefined);
visualCallbacks.onHoldChange("ready");
assert.deepEqual(sizeProps.get("font-size"),{value:"76px",priority:"important"});
assert.equal(visualTimer.dataset.manualHold,"ready");
assert.equal(visualTimer.innerText,"42.50");
assert.equal(visualStatus.innerText,"PŘIPRAVEN");assert.equal(visualStatus.style.color,"#00e676");
visualCallbacks.onHoldChange("idle");
assert.equal(sizeProps.size,0);assert.equal(visualTimer.dataset.manualHold,undefined);
// Preserve the user's original inline Visual Debug font setting after release.
visualTimer.style.setProperty("font-size","72px","important");
visualCallbacks.onHoldChange("holding");
assert.deepEqual(sizeProps.get("font-size"),{value:"72px",priority:"important"});
visualCallbacks.onHoldChange("ready");
visualCallbacks.onHoldChange("ready"); // repeated readiness cannot accumulate size
assert.deepEqual(sizeProps.get("font-size"),{value:"76px",priority:"important"});
visualCallbacks.onHoldChange("idle");
assert.deepEqual(sizeProps.get("font-size"),{value:"72px",priority:"important"});
const el=()=>({dataset:{},style:{},innerText:"",classList:{add(){}}});
const runtime=vm.createContext({
  assert,console,...wca,
  document:{getElementById:()=>null},selectedAlg:el(),stateMsg:el(),tpsDiv:el(),
  getCurrentFacelets:()=>"",setTrainerTop(){},setTrainerFrontColor(){},
  setWcaStopFallbackEnabled(){},prepareWcaLivePattern:s=>{runtime.wcaLiveScramble=s;},
  setTrainerPaused:paused=>{runtime.trainerPaused=paused;},
  prepareNext({zachovatVysledek}={}){if(!zachovatVysledek)runtime.tpsDiv.innerText="0.0";},
  renderAlgorithmPreview(){},resetTrainer(){},
  performance:{now:()=>1000},clearTimeout(){},
  applyAlgorithm(){return "solved";},isPatternSolved:p=>p==="solved",zaznamenejWcaCfopVzorek(){},
  finishSolve(time, manual){runtime.saved.push({scramble:runtime.wcaLiveScramble,time,manual});runtime.tpsDiv.innerText="42.50";runtime.isSolving=false;},
  manualTimerInput:null,isConnected:true,puzzleMode:"wca",cubeMode:"normal",isSolving:false,
  wcaLiveScramble:"",wcaLivePattern:"",wcaScrambleReady:false,wcaSolvedFacelets:"",wcaSolvedConfirmations:0,
  currentAlgorithmName:"",trainerPaused:false,pendingMove:null,saved:[]
});
vm.runInContext(range("function finishWcaSolve(","function setPuzzleMode(")+"\n"+
  range("function manualStop(","function getNormalMoveCount()")+ `
prepareWcaScramble();
assert.equal(wcaScrambleReady,true);
let prior=selectedAlg.dataset.algText;
isSolving=true;
manualStop(2000);
assert.equal(JSON.stringify(saved[0]),JSON.stringify({scramble:prior,time:2000,manual:true}));
assert.notEqual(selectedAlg.dataset.algText,prior);
assert.equal(tpsDiv.innerText,"42.50");
assert.equal(trainerPaused,false);
assert.equal(wcaScrambleReady,true);
assert.equal(stateMsg.innerText,"PŘIPRAVEN");
assert.equal(finishWcaSolve(),false);
assert.equal(saved.length,1);
cubeMode="smart";prepareWcaScramble();prior=selectedAlg.dataset.algText;
assert.equal(wcaScrambleReady,false);
isSolving=true;wcaLivePattern="scrambled";
assert.equal(applyWcaLiveMove("R",2500),true);
assert.equal(JSON.stringify(saved[1]),JSON.stringify({scramble:prior,time:2500,manual:false}));
assert.notEqual(selectedAlg.dataset.algText,prior);
assert.equal(wcaScrambleReady,false);assert.equal(trainerPaused,false);
assert.equal(stateMsg.innerText,"SCRAMBLE");
assert.equal(getWcaScrambleState().index,0);
// First move of the new Smart scramble is accepted immediately.
assert.notEqual(processWcaScrambleMove(selectedAlg.dataset.algText.split(" ")[0]).status,"wrong");
`,runtime);

// Real app deletion flow: cancellation, commit, refresh, and rollback on failure.
const store = new Map([["cubeTrainerProfessionalSessionV1",JSON.stringify(rows)],["mg3i_solves",JSON.stringify(details)]]);
let approve=false, failWrite=false, closed=0, refreshes=0, notices=0;
const deletion=vm.createContext({
  console,withoutSolveDetail,RELACE_STORAGE_KEY:"cubeTrainerProfessionalSessionV1",
  pokusyRelace:rows,savedSolves:details,isSolving:false,activeDetailSolve:a,
  formatCasRelace:n=>n.toFixed(2),askUser:async()=>approve,
  localStorage:{
    getItem:key=>store.get(key)??null,
    setItem(key,value){if(failWrite&&key==="mg3i_solves")throw Error("mock quota");store.set(key,value);},
    removeItem:key=>store.delete(key)
  },
  closeSolveDetail(){closed++;deletion.activeDetailSolve=null;},
  vykresliStatistikyRelace(){refreshes++;},refreshAll(){refreshes++;},
  sessionHistoryUI:{refresh(){refreshes++;}},showNotice(){notices++;}
});
vm.runInContext(range("function persistSessionPair(","function migrateSessionHistory(")+"\n"+
  range("async function deleteDetailSolve(","closeDetailBtn.onclick"),deletion);
assert.equal(await vm.runInContext("deleteDetailSolve(savedSolves[0])",deletion),false);
assert.equal(closed,0);
approve=true;failWrite=true;
const origRows=store.get("cubeTrainerProfessionalSessionV1"),origDetails=store.get("mg3i_solves");
assert.equal(await vm.runInContext("deleteDetailSolve(savedSolves[0])",deletion),false);
assert.equal(store.get("cubeTrainerProfessionalSessionV1"),origRows);
assert.equal(store.get("mg3i_solves"),origDetails);assert.equal(notices,1);
failWrite=false;
assert.equal(await vm.runInContext("deleteDetailSolve(savedSolves[0])",deletion),true);
assert.equal(closed,1);assert.equal(refreshes,3);
assert.deepEqual(JSON.parse(store.get("mg3i_solves")),[b,c,orphan]);
assert.deepEqual(JSON.parse(store.get("cubeTrainerProfessionalSessionV1")),rows.slice(1));

console.log("PASS: WCA hold/release, screen-wide stop + click consumption, keyboard, cancellations, Smart fallback, automatic next scramble in both modes, retained result, exact detail deletion and transactional rollback.");
