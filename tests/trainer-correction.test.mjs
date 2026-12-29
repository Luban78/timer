import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as helper from '../trainerCorrection.js';
import * as orientation from '../orientation.js';
import {createTrainerPhysicalRecovery} from '../trainerPhysicalRecovery.js';
const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const m=fs.readFileSync(new URL('../moveTrainer.js',import.meta.url),'utf8');
const algorithms=fs.readFileSync(new URL('../algorithms.js',import.meta.url),'utf8');
const gPerms=Object.fromEntries([...algorithms.matchAll(/'(G[abcd]-perm)': "([^"]+)"/g)].map(([,name,alg])=>[name,alg]));
assert.equal(Object.keys(gPerms).length,4);
const sliceAdapter = (move)=>({move,debug:move});
const range=(s,start,end)=>{let i=s.indexOf(start),j=end?s.indexOf(end,i):s.length;assert(i>=0&&j>=i,start);return s.slice(i,j).replaceAll(/^export /gm,'')};
// Independent facelet permutation model: each sticker has position and outward normal.
const axes={R:[0,1],L:[0,-1],U:[1,1],D:[1,-1],F:[2,1],B:[2,-1],M:[0,0],E:[1,0],S:[2,0]};
const solved=[];
for(let axis=0;axis<3;axis++)for(let sign of [-1,1])for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
 let p=[0,0,0],n=[0,0,0];p[axis]=sign;n[axis]=sign;p[(axis+1)%3]=i;p[(axis+2)%3]=j;
 solved.push({p,n});
}
const createSolvedPattern=()=>solved.map(({p,n})=>({p:[...p],n:[...n]}));
function applyAlgorithm(pattern,alg){
 let out=pattern.map(({p,n})=>({p:[...p],n:[...n]}));
 for(const move of alg.split(/\s+/).filter(Boolean)){
  let [axis,layer]=axes[move[0]];let turns=move.endsWith('2')?2:move.endsWith("'")?3:1;
  let direction=layer===-1?1:-1; // clockwise as viewed from outside the turned face
  for(let t=0;t<turns;t++)for(const st of out){
   if(st.p[axis]!==layer)continue;
   for(const v of [st.p,st.n]){
    let j=(axis+1)%3,k=(axis+2)%3; const y=v[j],z=v[k];v[j]=-direction*z;v[k]=direction*y;
   }
  }
 }
 return out;
}
const patternsIdentical=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const isIdentity=stack=>patternsIdentical(createSolvedPattern(),applyAlgorithm(createSolvedPattern(),stack.join(' ')));
function testReducer(seq,expected=true){
 const stack=[];let result;
 for(const move of seq)result=helper.reduceCorrectionMove(stack,move,isIdentity);
 assert.equal(!stack.length,expected,JSON.stringify({seq,stack,result}));
}
testReducer(['R2',"R'","R'"]);
testReducer(['R','R','R','R']);
testReducer(['R','L',"R'","L'"]);
testReducer(['R','U','R2',"U'","R'"],false);
testReducer(Array.from({length:6},()=>['R','U',"R'","U'"]).flat());
const core = range(m,'let displayMoves = [];','export function renderAlgorithmPreview')+'\n'+range(m,'function zkusZamknoutOrientaciPll(',null);
const app = [
 range(a,'function prepareNext({','function normalizeMove(move)'),
 range(a,'function normalizeMove(move)','function showMoveDebug('),
 range(a,'function zpracujSmartAufDvojtah(','function pripravPllStartPattern('),
 range(a,'function commitMove(move, now,','function updateUI()'),
 range(a,'function zpracujPredAufNavratu(move)','function nastavPllProTrenink(')
].join('\n');
let time=10000, nextId=1,timers=new Map();
const setTimeout=(f,delay)=>{let id=nextId++;timers.set(id,{f,at:time+delay});return id};
const clearTimeout=id=>timers.delete(id);
const advance=ms=>{const target=time+ms;while(true){let due=[...timers].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;time=due[1].at;timers.delete(due[0]);due[1].f()}time=target;};
const el=()=>({dataset:{},style:{},innerText:''});
const context=vm.createContext({...helper,...orientation,createSolvedPattern,applyAlgorithm,patternsIdentical,createTrainerPhysicalRecovery,createPatternFromGanState:state=>state,
 adaptSliceMoveForTrainer:sliceAdapter,console,assert,performance:{now:()=>time},setTimeout,clearTimeout,advance,
 selectedAlg:el(),stateMsg:el(),movesVal:el(),pauseVal:el(),notation:el(),mDebug:null,window:{},pllAlgs:gPerms,ollAlgs:{},
 tpsDiv:el(),timeVal:el(),avgVal:el(),maxVal:el(),ctx:null,canvas:null,isConnected:true,
 resetStatsUI({tpsDiv}){tpsDiv.innerText="0.0";},clearCanvas(){},
 showMoveDebug(){},renderTrainer(){},saveStartFacelets(){},naplanujTrainerPrechod:setTimeout,
 getActivePllAlg(){return ''},getActiveOllAlg(){return ''},
 processWcaScrambleMove(){return {status:'wrong'}},paintWcaScramble(){},zrusTrainerTransitionTimers(){timers.clear()}
});
vm.runInContext(`
let puzzleMode="pll",cubeMode="smart",activeScreen="timer",trainerPaused=false,trainerLocked=false,trainingMode="random";
let returnEnabled=false,physicalSolved=true,solvedChecks=0,nextRuns=0,results=[],tpsHistory=[],maxTPS=0;
function jePllPoAufSlozeny(){solvedChecks++;return physicalSolved;}
function jeRandomPllNavratDoSlozeneZapnuty(){return returnEnabled;}
let trainerLastPartialEvent=null,pllStartPattern=null;
const trainerPhysicalRecovery=createTrainerPhysicalRecovery({apply:applyAlgorithm,equals:patternsIdentical});
let trainerCekaNaPllAuf=false,trainerOcekavanyPllAuf="",cekajiciPllNavratPoPredAuf=null;
let chybyPredAuf=[],chybyPostAuf=[],randomPllFazeNavratu=false,lastFaceletsAt=0;
let isSolving=false,seq=[],currentMoves=[],moveTimes=[],lastMoveTime=0,totalMoves=0,longestPause=0,startTime=0,wcaScrambleReady=false,wcaSolvedConfirmations=0;
let pendingMove=null,pendingMoveTime=0,pendingTimer=null,pendingGuidedOuter=null,pendingGuidedOuterTimer=null,pendingSliceRaw=null,pendingSliceTimer=null,pendingPllAufHalf=null,pendingPllAufHalfTimer=null;
let sliceCenter=[0,1,2,3,4,5],currentAlgorithmName="test";
const SLICE_CENTER_ROT=[[0,2,4,3,5,1],[5,1,0,2,4,3],[4,0,2,1,3,5]], DOUBLE_MOVE_WINDOW=450, SLICE_DOUBLE_MOVE_WINDOW=450,SLICE_PAIR_WINDOW=100;
let sounds=[],repeats=0,finished=0,preCompleted=0,wcaMoves=[];
function beep(freq,duration){sounds.push({freq,duration})}
function playErrorSound(){sounds.push({freq:'WCA'})}
function registrujPllChybuProOpakovani(){repeats++}
function runStartSolve(now){startTime=now;isSolving=true;lastMoveTime=now;seq=[];currentMoves=[];stateMsg.dataset.trainerState="running";}
function finishSolve(now){finished++;results.push({time:now-startTime,htm:totalMoves,moves:currentMoves.map(m=>m.move)});tpsDiv.innerText=String(now-startTime);stateMsg.innerText="HOTOVO";isSolving=false;}
function prepareNextTrainerRun(){nextRuns++;}
function dokonciPllPoAuf(){finishSolve();trainerCekaNaPllAuf=false;}
function zkontrolujPllPoAuf(){}
function dokonciPredAufANastavNavrat(){preCompleted++;cekajiciPllNavratPoPredAuf=null;}
function applyWcaLiveMove(move){wcaMoves.push(move);}
`+core+'\n'+app+`
function setup(alg,mode="pll"){
  trainerLastPartialEvent=null;trainerPhysicalRecovery.forget();
  zrusTrainerTransitionTimers();clearPendingMove();clearSliceMoveBuffer();clearGuidedOuterBuffer();clearPllAufBuffer();resetSliceCenter();
  puzzleMode=mode;cubeMode="smart";trainingMode="random";returnEnabled=false;physicalSolved=true;solvedChecks=0;nextRuns=0;results=[];trainerPaused=false;trainerLocked=false;trainerCekaNaPllAuf=false;trainerOcekavanyPllAuf="";cekajiciPllNavratPoPredAuf=null;chybyPredAuf=[];chybyPostAuf=[];randomPllFazeNavratu=false;
  sounds=[];repeats=0;finished=0;preCompleted=0;wcaMoves=[];isSolving=false;seq=[];currentMoves=[];moveTimes=[];totalMoves=0;lastMoveTime=0;longestPause=0;
  selectedAlg.dataset.algName="";selectedAlg.dataset.algText=alg;selectedAlg.innerText="Algoritmus: "+alg;
  displayMoves=alg.split(" ");checkMoves=expandAlgorithm(displayMoves);resetTrainer(selectedAlg);setTrainerTop("white");setTrainerRotation(0);
  stateMsg.dataset.trainerState="ready";wcaScrambleReady=true;
}
function raw(move,delay=5){advance(delay);handleSmartRawMove(move);}
function errors(n){assert.equal(sounds.filter(x=>x.freq===660).length,n,JSON.stringify(sounds));assert.equal(sounds.filter(x=>x.freq==='WCA').length,0);}
function expect(move){assert.equal(getExpectedMove(),move);}
function corrected(){assert.equal(getTrainerCorrectionMove(),"");assert.equal(stateMsg.dataset.trainerState,"corrected");}
setup("R U R' U2 F");
raw("R");expect("U");raw("F2");assert.equal(getTrainerCorrectionMove(),"F2");errors(1);
raw("F'",1000);assert.equal(getTrainerCorrectionMove(),"F'");stateMsg.dataset.trainerState="partial-double";raw("F'",1500);corrected();expect("U");errors(1);
raw("U");raw("R'");raw("U",5);raw("U",1200);expect("F");raw("F");assert.equal(finished,1);errors(1);
setup("R U2 F");
raw("R");raw("F",10);raw("F",1000);assert.equal(getTrainerCorrectionMove(),"F2");
raw("F'",1200);raw("F'",1000);corrected();expect("U2");raw("U");raw("U",1000);raw("F");assert.equal(finished,1);errors(1);
setup("R U2 F");
raw("R");raw("F");raw("F2",50);assert.equal(getTrainerCorrectionMove(),"F");raw("F");corrected();expect("U2");
setup("F U");
raw("R");raw("L");raw("R'");raw("L'");corrected();expect("F");raw("F");raw("U");assert.equal(finished,1);errors(1);
setup("F U");
for(let j=0;j<6;j++)for(const move of ["R","U","R'","U'"])raw(move);
corrected();expect("F");raw("F");raw("U");assert.equal(finished,1);errors(1);
setup("R U","oll");
raw("F");raw("B");raw("U");assert.equal(getTrainerCorrectionMove(),"U'");errors(1);assert.equal(finished,0);raw("U'");raw("B'");raw("F'");corrected();raw("R");raw("U");assert.equal(finished,1);errors(1);
setup("R U M");
raw("F2");assert.equal(getTrainerCorrectionMove(),"F2");raw("F'");raw("F'",1000);corrected();expect("R");errors(1);
setup("R U");
cekajiciPllNavratPoPredAuf={predAuf:"U2"};raw("R2");raw("R'");raw("R'",1200);assert.equal(chybyPredAuf.length,0);raw("U");raw("U",1200);assert.equal(preCompleted,1);errors(1);
setup("R U");
isSolving=true;startTime=performance.now();trainerCekaNaPllAuf=true;trainerOcekavanyPllAuf="U2";raw("U");raw("R");assert.equal(chybyPostAuf.length,2);raw("R'");raw("U'",1000);assert.equal(chybyPostAuf.length,0);raw("U");raw("U",20);assert.equal(finished,1);errors(1);
setup("M2 U R");
handleRawMove("M");handleRawMove("U");assert.equal(getTrainerCorrectionMove(),"U'");handleRawMove("U'");assert.equal(getTrainerCorrectionMove(),"M'");
setup("M2 U R");
handleRawMove("M");handleRawMove("M2");assert.equal(getTrainerCorrectionMove(),"M");
setup("M U R");
raw("R");raw("U");raw("U'");assert.equal(getTrainerCorrectionMove(),"R'");raw("R'");corrected();
const na="R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'";
setup(na);
const naMoves=na.split(" ");
for(let i=0;i<naMoves.length;i++){
  const move=naMoves[i];
  if(i===3||i===13||i===16){
    raw("L2");raw("L'",850);raw("L'",1300);corrected();expect(move);
  }
  if(move.endsWith("2")) {raw(move[0]);raw(move[0],850);}else raw(move);
}
assert.equal(finished,1);errors(3);
// Physical yellow/green coordinates used by the app on the phone.
function physical(logical) {
  for (const f of "URFDLB") {
    const rawMove=f+logical.slice(1);
    if (rotateMove(rawMove)===logical) return rawMove;
  }
  throw Error("No mapped physical turn "+logical);
}
function logical(move,delay=5) {raw(physical(move),delay);}
setup(na);
setTrainerTop("yellow");setTrainerRotation(2);
for (let i=0;i<naMoves.length;i++) {
  const move=naMoves[i];
  if(i===17) {
    // At screenshot index 17 (U2), one correct half, another face mistaken,
    // undo only the actual wrong turn, not the already correct half.
    logical("U");assert.equal(getTrainerPartialDoubleMove(),"U");expect("U2");
    logical("R");assert.equal(getTrainerCorrectionMove(),"R'");
    logical("R'",1300);corrected();assert.equal(getTrainerPartialDoubleMove(),"U");
    advance(500);assert.equal(stateMsg.innerText,"DOKONČI U2");
    logical("U",1300);expect("R");assert.equal(getTrainerPartialDoubleMove(),"");
    continue;
  }
  if(move.endsWith("2")) {logical(move[0]);logical(move[0],850);}else logical(move);
}
assert.equal(finished,1);errors(1);
setup("R U2 R'");
raw("R");raw("U'");raw("F2");raw("F",900);raw("F",1200);corrected();assert.equal(getTrainerPartialDoubleMove(),"U'");raw("U'");raw("R'");errors(1);assert.equal(finished,1);
setup("R U2 F");
raw("R");raw("U");raw("U'");assert.equal(getTrainerPartialDoubleMove(),"");expect("U2");errors(0);raw("U2");raw("F");assert.equal(finished,1);
setup("R U2 F");
raw("R");raw("U");raw("U2");assert.equal(getTrainerPartialDoubleMove(),"U'");raw("U'");expect("F");raw("F");errors(0);assert.equal(finished,1);
setup("R U2 F");
raw("R");raw("U");raw("U",2000);assert.equal(totalMoves,2);assert.equal(currentMoves.length,2);assert.equal(currentMoves[1].move,"U2");raw("F");assert.equal(finished,1);
setup("R U2 F");
raw("R");raw("U");raw("F");raw("F'");corrected();raw("U'");assert.equal(getTrainerPartialDoubleMove(),"");raw("U2");raw("F");assert.equal(finished,1);errors(1);
// Exact physical recovery after lost inverse event: no false accept on just
// one snapshot or a stale packet, and no advance of the algorithm.
setup("R U F");
const initial=createSolvedPattern();
function observePhysical(pattern,delay=220) {advance(delay);zpracujFyzickyStavTraineru({state:pattern},performance.now());}
observePhysical(initial);observePhysical(initial);
raw("R");const checkpoint=applyAlgorithm(initial,"R");expect("U");
raw("F");assert.equal(getTrainerCorrectionMove(),"F'");
observePhysical(checkpoint);observePhysical(checkpoint);assert.equal(getTrainerCorrectionMove(),"F'"); // stale before evidence
observePhysical(applyAlgorithm(checkpoint,"F"));
observePhysical(checkpoint);assert.equal(getTrainerCorrectionMove(),"F'"); // one match insufficient
observePhysical(checkpoint);corrected();expect("U");
raw("U");raw("F");assert.equal(finished,1);errors(1);
// Lost physical correction while in the middle of U2 preserves half.
setup("R U2 F");
observePhysical(initial);observePhysical(initial);raw("R");raw("U");assert.equal(getTrainerPartialDoubleMove(),"U");
const halfState=applyAlgorithm(initial,"R U");
raw("F");observePhysical(applyAlgorithm(halfState,"F"));observePhysical(halfState);observePhysical(halfState);
corrected();assert.equal(getTrainerPartialDoubleMove(),"U");expect("U2");raw("U",50);expect("F");raw("F");assert.equal(finished,1);errors(1);
setup("R U F");
observePhysical(initial);observePhysical(initial);raw("R");raw("F");raw("B");
observePhysical(checkpoint);raw("L");observePhysical(checkpoint);assert.notEqual(getTrainerCorrectionMove(),""); // intervening raw invalidated confirmation
observePhysical(applyAlgorithm(checkpoint,"F B L"));assert.notEqual(getTrainerCorrectionMove(),"");
// Every current G-perm variant has order four. Single without Return measures
// each execution, not only the fourth one where the actual cube is solved.
for (const [name,alg] of Object.entries(pllAlgs)) {
  setup(alg);trainingMode="single";selectedAlg.dataset.algName=name;
  resetTrainer(selectedAlg);setTrainerTop("yellow");setTrainerRotation(2);
  let pattern=createSolvedPattern();
  const moves=alg.split(" ");
  for (let rep=1;rep<=50;rep++) {
    for (const move of moves) {
      // Split every R2 into two physical quarter turns; start the next
      // repetition virtually immediately, without a 700ms lock.
      const parts=move.endsWith("2")?[move[0],move[0]]:[move];
      for(const part of parts) {
        const input=physical(part);
        pattern=applyAlgorithm(pattern,input);
        physicalSolved=patternsIdentical(pattern,createSolvedPattern());
        raw(input,35);
      }
    }
    assert.equal(physicalSolved,rep%4===0,name+" physical order");
    if (!physicalSolved) for(const auf of ["D","D'","D2"]) {
      assert.equal(patternsIdentical(applyAlgorithm(pattern,auf),createSolvedPattern()),false,name+" no valid AUF");
    }
    assert.equal(finished,rep,name+" count");
    assert.equal(isSolving,false);
    assert.equal(trainerLocked,false);
    assert.equal(trainerCekaNaPllAuf,false);
    assert.equal(stateMsg.dataset.trainerState,"ready");
    assert.equal(stateMsg.innerText,"HOTOVO");
    assert.equal(results[rep-1].htm,moves.length);
    assert.equal(results[rep-1].moves.length,moves.length);
    assert.equal(Number(tpsDiv.innerText),results[rep-1].time);
    expect(moves[0]);errors(0);
  }
  assert.equal(solvedChecks,0);
}
// Single still requires correction before completing and then re-arms.
setup("R U2 F");trainingMode="single";physicalSolved=false;
raw("R",100);raw("U",100);raw("B",100);assert.equal(finished,0);
raw("B'",100);corrected();raw("U",100);raw("F",100);
assert.equal(finished,1);assert.equal(trainerCekaNaPllAuf,false);expect("R");errors(1);
// Return enabled still uses the existing return transition; a known
// final AUF remains mandatory in the return phase.
setup("R U");trainingMode="single";returnEnabled=true;physicalSolved=false;
raw("R");raw("U");assert.equal(finished,1);assert.equal(nextRuns,1);
setup("R U");trainingMode="single";returnEnabled=true;randomPllFazeNavratu=true;trainerOcekavanyPllAuf="U'";
raw("R");raw("U");assert.equal(finished,0);assert.equal(trainerCekaNaPllAuf,true);
raw("U'");assert.equal(finished,1);
// Random without Return preserves the existing solved/AUF path.
setup("R U");physicalSolved=false;raw("R");raw("U");assert.equal(finished,0);assert.equal(trainerCekaNaPllAuf,true);
setup("R U","wca");wcaScrambleReady=false;raw("F");assert.equal(sounds[0].freq,"WCA");wcaScrambleReady=true;raw("F");assert.deepEqual(wcaMoves,["F"]);
`,context);
assert.equal((a.match(/playErrorSound\(\)/g)||[]).length,1);
console.log("PASS: reducer 5 cases; 200 consecutive G-perm drills (50 each), legacy trainer scenarios, unchanged Return/Random flow, full Na-perm in the real yellow/green mapping, half-turn corrections, guarded physical checkpoint and pending slice flush (slow split doubles, stale UI, commute & exact cubie identity, completion, OLL, slice outer correction, PRE/POST-AUF, WCA); one error signal per episode.");
