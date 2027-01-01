// app.js
// Hlavní logika MG3i Traineru

import { openVariantPicker, initVariantPicker } from "./variantPicker.js?v=n-perm-v33";
import { adaptSliceMoveForTrainer } from "./sliceAdapter.js";
import {
  setTrainerRotation,
  setTrainerTop,
  setTrainerFrontColor,
  detectFrontColorFromFacelets,
  getTrainerRotation
} from "./orientation.js";

import { detectPLLRotationFromFacelets } from "./pllDetector.js?v=3";

import {
  makeStateSignature,
  recognizeStateMove,
  saveStateMoveMap,
  exportMoveMapsText,
  getMoveMapCount
} from "./moveMaps.js";

import {
  saveBaseFacelets,
  diffFacelets,
  getBaseFacelets
} from "./faceletMapper.js";

import {
  initCubeEngine,
  createSolvedPattern,
  applyAlgorithm,
  isPatternSolved,
  createPatternFromGanState,
  patternsIdentical
} from "./cubeEngine.js?v=diag-1";

import {
  setCurrentFacelets,
  getCurrentFacelets,
  saveStartFacelets,
  isBackToStart,
  setCurrentCubeState,
  getCurrentCubeState,
  saveBaseCubeState,
  getBaseCubeState
} from "./cubeState.js?v=diag-1";

import {
  renderAlgorithmPreview,
  checkMove,
  getExpectedMove,
  getTrainerCorrectionMove,
  getTrainerPartialDoubleMove,
  recoverTrainerCorrection,
  jeKorekceIdentita,
  resetTrainer
} from "./moveTrainer.js?v=checkpoint-v37";
import { createTrainerPhysicalRecovery } from "./trainerPhysicalRecovery.js?v=37";
import { reduceCorrectionMove } from "./trainerCorrection.js?v=36";

import { startSolve } from "./timer.js";
import { updateCoach } from "./coach.js";
import { updateStats, calcAverage } from "./statistics.js";

import {
  updateXPUI,
  showLevelUp,
  addXP
} from "./xp.js";

import {
  updateAchievementList,
  unlockAchievement
} from "./achievements.js";

import {
  saveDailyProgress,
  resetDailyProgress,
  updateDailyTasks,
  checkDailyTasks
} from "./dailyTasks.js";

import { getAlgorithmStats } from "./algorithmStats.js";
import { drawDetailGraph } from "./detailGraph.js?v=v26-solve-detail";
import { openPLLMenu, openOLLMenu } from "./algMenu.js?v=pll-picker-v30-single-return";
import {
  generateWcaScramble,
  beginWcaScramble,
  processWcaScrambleMove,
  paintWcaScramble,
  isSolvedFacelets,
  normalizeWcaFacelets
} from "./wcaTrainer.js";
import { resetStatsUI, clearCanvas, showRecord } from "./ui.js";
import { initAudio, beep, playErrorSound } from "./sound.js";
import { drawGraph, resizeGraphCanvas } from "./graph.js";
import { renderHistory } from "./history.js";
import {
  sessionRows, matchesScope, reconcileSessions, linkedSolve,
  withoutSessionRows, withoutSolveDetail, createSessionHistory
} from "./sessionHistory.js?v=39";
import { installManualTimerInput } from "./manualTimerInput.js?v=42";
import { loadSolves, saveSolves, loadProfile, saveProfile } from "./storage.js";
import { connectCube } from "./cubeConnection.js?v=14";
import { pllAlgs, ollAlgs, getActivePllAlg, getActiveOllAlg } from "./algorithms.js?v=n-perm-v33";

/*
localStorage.removeItem("mg3i_move_maps");
alert("Move maps vymazány");
*/

const DEV_MODE = true;
// V17: čistý profesionální tréninkový režim – gamifikace je dočasně vypnutá.
const GAMIFICATION_ENABLED = false;

const btn = document.getElementById("btn");
const modeButtons = document.getElementById("modeButtons");
const pllBtn = document.getElementById("pllBtn");
const ollBtn = document.getElementById("ollBtn");
const puzzleModeBtn = document.getElementById("puzzleModeBtn");
const puzzleModeLabel = document.getElementById("puzzleModeLabel");
const puzzleModeMenu = document.getElementById("puzzleModeMenu");
const trainingModeBtn = document.getElementById("trainingModeBtn");
const trainingModeLabel = document.getElementById("trainingModeLabel");
const trainingModeMenu = document.getElementById("trainingModeMenu");
const modal = document.getElementById("modal");
const algList = document.getElementById("algList");
const closeModal = document.getElementById("closeModal");
const status = document.getElementById("status");
const selectedAlg = document.getElementById("selectedAlg");
const algorithmCardWrap = document.getElementById("algorithm-card-wrap");
const mDebug = document.getElementById("m-debug");
const notation = document.getElementById("notation");
const stateMsg = document.getElementById("state-msg");
const tpsDiv = document.getElementById("tps");
const timeVal = document.getElementById("time-val");
const movesVal = document.getElementById("moves-val");
const avgVal = document.getElementById("avg-val");
const maxVal = document.getElementById("max-val");
const pauseVal = document.getElementById("pause-val");
const historyList = document.getElementById("history-list");
const canvas = document.getElementById("graph");
const ctx = canvas.getContext("2d");

const statBest = document.getElementById("stat-best");
const statAo3 = document.getElementById("stat-ao3");
const statAo5 = document.getElementById("stat-ao5");
const statAo12 = document.getElementById("stat-ao12");
const statAo100 = document.getElementById("stat-ao100");
const statCount = document.getElementById("stat-count");

const clearHistoryBtn = document.getElementById("clear-history-btn");
const solveDetail = document.getElementById("solve-detail");
const solveDetailContent = document.getElementById("solve-detail-content");
const closeDetailBtn = document.getElementById("close-detail-btn");
const deleteDetailBtn = document.getElementById("delete-detail-btn");
let activeDetailSolve = null;

const exportHistoryBtn = document.getElementById("export-history-btn");
const exportModal = document.getElementById("export-modal");
const exportText = document.getElementById("export-text");
const closeExportBtn = document.getElementById("close-export-btn");
const copyExportBtn = document.getElementById("copy-export-btn");

const importHistoryBtn = document.getElementById("import-history-btn");
const importModal = document.getElementById("import-modal");
const importText = document.getElementById("import-text");
const runImportBtn = document.getElementById("run-import-btn");
const closeImportBtn = document.getElementById("close-import-btn");

const navTimer = document.getElementById("nav-timer");
const navResetAttempt = document.getElementById("nav-reset-attempt");
const navStats = document.getElementById("nav-stats");
const navSettings = document.getElementById("nav-settings");
const navSessionPanelToggle = document.getElementById("nav-session-panel-toggle");
const topMenuWrap = document.getElementById("top-menu-wrap");
const topMenuBtn = document.getElementById("top-menu-btn");
const globalMenuBtn = document.getElementById("globalMenuBtn");
const screenTopMenuBtn = document.getElementById("screen-top-menu-btn");
const screenMenuDropdown = document.getElementById("screen-menu-dropdown");
const aoPanel = document.getElementById("ao-panel");
const aoPanelToggle = document.getElementById("aoPanelToggle");
const aoPinBtn = document.getElementById("aoPinBtn");
const historyPanelToggle = document.getElementById("historyPanelToggle");
const historyPinBtn = document.getElementById("historyPinBtn");

const appScreen = document.getElementById("app");
const mainLayout = document.getElementById("main-layout");
const historyPanel = document.getElementById("history");
const settingsScreen = document.getElementById("settings-screen");
const statsScreen = document.getElementById("stats-screen");

const settingsExportBtn = document.getElementById("settings-export-btn");
const settingsImportBtn = document.getElementById("settings-import-btn");
const settingsClearBtn = document.getElementById("settings-clear-btn");
const settingsResetProfileBtn = document.getElementById("settings-reset-profile-btn");
const settingsCubeModeBtn = document.getElementById("settingsCubeModeBtn");
const settingsLowTpsSoundBtn = document.getElementById("settingsLowTpsSoundBtn");
const settingsLowTpsSoundText = document.getElementById("settingsLowTpsSoundText");
const settingsAlgorithmVoiceBtn = document.getElementById("settingsAlgorithmVoiceBtn");
const settingsAlgorithmVoiceText = document.getElementById("settingsAlgorithmVoiceText");
const deleteAlgorithmBtn = document.getElementById("deleteAlgorithmBtn");

const statsBest = document.getElementById("stats-best");
const statsBestTPS = document.getElementById("stats-best-tps");
const statsSolves = document.getElementById("stats-solves");
const statsAvgTPS = document.getElementById("stats-avg-tps");
const statsTotalTime = document.getElementById("stats-total-time");
const statsWorst = document.getElementById("stats-worst");

const algorithmStatsDiv = document.getElementById("algorithm-stats");
const coachAlg = document.getElementById("coach-alg");
const coachDetail = document.getElementById("coach-detail");

const playerLevel = document.getElementById("player-level");
const xpFill = document.getElementById("xp-fill");
const xpText = document.getElementById("xp-text");

const levelModal = document.getElementById("level-modal");
const levelNumber = document.getElementById("level-number");

const achievementModal = document.getElementById("achievement-modal");
const achievementTitle = document.getElementById("achievement-title");
const achievementList = document.getElementById("achievement-list");

const recordModal = document.getElementById("record-modal");
const recordTime = document.getElementById("record-time");

const dailyList = document.getElementById("daily-list");

const normalCubeBtn = document.getElementById("normalCubeBtn");
const modeLabel = document.getElementById("mode-label");

const devCorrect = document.getElementById("dev-correct");
const devWrong = document.getElementById("dev-wrong");
const devSaveFacelets = document.getElementById("dev-save-facelets");
const devExportMap = document.getElementById("dev-export-map");
const colorPresetBtn = document.getElementById("colorPresetBtn");
const algorithmStatsScreen = document.getElementById("algorithm-stats-screen");
const algorithmStatsTitle = document.getElementById("algorithmStatsTitle");
const openOllStats = document.getElementById("openOllStats");
const openPllStats = document.getElementById("openPllStats");
const backToStatsBtn = document.getElementById("backToStatsBtn");

function showNotice(title, message, type = "success", icon = "✓") {
  if (typeof window.showAppDialog === "function") {
    return window.showAppDialog({ title, message, type, icon });
  }

  window.alert(message || title);
  return Promise.resolve(true);
}

function askUser(title, message, type = "warning", confirmText = "Potvrdit") {
  if (typeof window.confirmAppDialog === "function") {
    return window.confirmAppDialog({
      title,
      message,
      type,
      icon: type === "danger" ? "!" : "?",
      confirmText,
      cancelText: "Zrušit"
    });
  }

  return Promise.resolve(window.confirm(message || title));
}


/*alert(
  "BASE id = " + devSaveFacelets.id +
  "\nMAP id = " + devExportMap.id +
  "\nStejný objekt = " + (devSaveFacelets === devExportMap)
);
devSaveFacelets.onclick = () => alert("KLIK BASE");
devExportMap.onclick = () => alert("KLIK MAP");

*/




const singleModeBtn = document.getElementById("singleModeBtn");
const randomModeBtn = document.getElementById("randomModeBtn");
const sequenceModeBtn = document.getElementById("sequenceModeBtn");

let waitingForStateAfterMove = false;
let moveDebugEnabled = false;
let activeScreen = "timer";
let cubeMode = localStorage.getItem("cubeMode") || "smart";
let trainingMode = localStorage.getItem("trainingMode") || "single";
if (!["single", "random", "sequence"].includes(trainingMode)) trainingMode = "single";
let puzzleMode = localStorage.getItem("puzzleMode") || "wca";
let lowTpsSoundEnabled = localStorage.getItem("lowTpsSoundEnabled") !== "0";
let algorithmVoiceEnabled = localStorage.getItem("algorithmVoiceEnabled") === "1";
let lastAlgorithmVoiceKey = "";
let lastAlgorithmVoiceAt = 0;

const PLL_ERROR_REPEAT_KEY = "pllErrorRepeatCount";
const HIDDEN_PLL_KEY = "hiddenPllAlgorithms";
let pllErrorRepeatCount = Math.max(0, Math.min(10, Number(localStorage.getItem(PLL_ERROR_REPEAT_KEY)) || 0));
let pllErrorRepeatTarget = "";
let pllErrorRepeatRemaining = 0;
let pllSequenceIndex = 0;
let primaryPllName = "";
let primaryPllAlg = "";

// Centrální generace/registry pro opožděné přechody traineru.
// Nouzový reset ji invaliduje, takže už žádný starý timeout nemůže po resetu
// znovu zapnout AUF / návrat / další Random případ.
let trainerTransitionGeneration = 0;
const trainerTransitionTimers = new Set();

let lastFaceletsAt = 0;
let randomPllFazeNavratu = false;
let algorithmStatsFilter = "pll";
let lastStateSignature = "";
let faceletCount = 0;
let trainerLocked = false;
let trainerLastPartialEvent = null;
const trainerPhysicalRecovery = createTrainerPhysicalRecovery({
  apply: applyAlgorithm,
  equals: stejneFyzickeCubiesTraineru
});
let trainerCekaNaPllAuf = false;
let trainerOcekavanyPllAuf = "";
let cekajiciPllNavratPoPredAuf = null;
let chybyPredAuf = [];
let chybyPostAuf = [];

let seq = [];
let moveTimes = [];
let tpsHistory = [];
let totalMoves = 0;
let maxTPS = 0;
let longestPause = 0;

let isSolving = false;
let isConnected = false;
let startTime = 0;
let lastMoveTime = 0;

let uiTimer = null;
let stopTimer = null;

let pendingMove = null;
let pendingMoveTime = 0;
let pendingTimer = null;

let lastBeep = 0;

let currentMoves = [];
let currentAlgorithmName = "Nevybráno";
let wcaScrambleReady = false;
let wcaSolvedFacelets = "";
let wcaSolvedConfirmations = 0;
let wcaLivePattern = null;
let wcaLiveScramble = "";
let manualTimerInput = null;

// V30 – lokální fyzický stav PLL solve. Slouží jako spolehlivý solved fallback
// i když poslední FACELETS packet přijde pozdě (typicky po wide f/f').
let pllStartPattern = null;

// V26 – analytika WCA solve. Během solve ukládáme stav po každém tahu
// a z něj po dokončení odvodíme stabilní hranice Cross / F2L 1–4 / OLL / PLL.
let wcaCfopGeometry = null;
let wcaCfopSamples = [];

function prunikMnozin(...sets) {
  if (!sets.length) return new Set();
  const prvni = [...sets[0]];
  return new Set(prvni.filter(value => sets.slice(1).every(set => set.has(value))));
}

function zmenenePozicePoTahu(solved, move, orbit) {
  try {
    const moved = applyAlgorithm(solved, move);
    const before = solved?.patternData?.[orbit];
    const after = moved?.patternData?.[orbit];
    if (!before || !after) return new Set();

    const result = new Set();
    for (let i = 0; i < before.pieces.length; i += 1) {
      if (
        before.pieces[i] !== after.pieces[i] ||
        before.orientation[i] !== after.orientation[i]
      ) {
        result.add(i);
      }
    }
    return result;
  } catch {
    return new Set();
  }
}

function pripravWcaCfopGeometry() {
  if (wcaCfopGeometry) return wcaCfopGeometry;

  const solved = createSolvedPattern();
  if (!solved?.patternData?.EDGES || !solved?.patternData?.CORNERS) return null;

  const faces = {};
  for (const face of ["U", "D", "F", "R", "B", "L"]) {
    faces[face] = {
      edges: zmenenePozicePoTahu(solved, face, "EDGES"),
      corners: zmenenePozicePoTahu(solved, face, "CORNERS")
    };
  }

  // WCA scramble je v aplikaci definovaný jako White top / Green front.
  // Bílá je tedy v interním barevném rámci U. Fyzické otočení celé kostky
  // při solve nemění cubie pattern, takže můžeme bezpečně sledovat U cross.
  const crossEdges = ["F", "R", "B", "L"]
    .map(side => [...prunikMnozin(faces.U.edges, faces[side].edges)][0])
    .filter(Number.isInteger);

  const slotDefs = [
    ["F", "R"],
    ["R", "B"],
    ["B", "L"],
    ["L", "F"]
  ].map(([a, b]) => ({
    edge: [...prunikMnozin(faces[a].edges, faces[b].edges)][0],
    corner: [...prunikMnozin(faces.U.corners, faces[a].corners, faces[b].corners)][0]
  })).filter(slot => Number.isInteger(slot.edge) && Number.isInteger(slot.corner));

  const lastLayerEdges = [...faces.D.edges];
  const lastLayerCorners = [...faces.D.corners];

  if (crossEdges.length !== 4 || slotDefs.length !== 4) return null;

  wcaCfopGeometry = {
    solved,
    crossEdges,
    slotDefs,
    lastLayerEdges,
    lastLayerCorners
  };

  return wcaCfopGeometry;
}

function jePoziceVyresena(pattern, solved, orbit, index) {
  const current = pattern?.patternData?.[orbit];
  const target = solved?.patternData?.[orbit];
  if (!current || !target || !Number.isInteger(index)) return false;
  return current.pieces[index] === target.pieces[index] &&
    current.orientation[index] === target.orientation[index];
}

function analyzujWcaCfopPattern(pattern) {
  const geometry = pripravWcaCfopGeometry();
  if (!geometry || !pattern) return null;

  const { solved, crossEdges, slotDefs, lastLayerEdges, lastLayerCorners } = geometry;
  const cross = crossEdges.every(index => jePoziceVyresena(pattern, solved, "EDGES", index));
  const slots = slotDefs.filter(slot =>
    jePoziceVyresena(pattern, solved, "EDGES", slot.edge) &&
    jePoziceVyresena(pattern, solved, "CORNERS", slot.corner)
  ).length;

  const edges = pattern?.patternData?.EDGES;
  const corners = pattern?.patternData?.CORNERS;
  const solvedEdges = solved?.patternData?.EDGES;
  const solvedCorners = solved?.patternData?.CORNERS;

  const llOriented = Boolean(
    cross && slots === 4 && edges && corners && solvedEdges && solvedCorners &&
    lastLayerEdges.every(index => edges.orientation[index] === solvedEdges.orientation[index]) &&
    lastLayerCorners.every(index => corners.orientation[index] === solvedCorners.orientation[index])
  );

  return { cross, slots, oll: llOriented };
}

function zaznamenejWcaCfopVzorek(pattern, now = performance.now()) {
  if (puzzleMode !== "wca" || !isSolving || !pattern) return;
  const status = analyzujWcaCfopPattern(pattern);
  if (!status) return;

  const time = Math.max(0, (now - startTime) / 1000);
  wcaCfopSamples.push({
    time: Number(time.toFixed(3)),
    moveIndex: currentMoves.length,
    cross: !!status.cross,
    slots: Number(status.slots) || 0,
    oll: !!status.oll
  });
}

function najdiStabilniMilnik(samples, predicate) {
  if (!Array.isArray(samples) || !samples.length) return null;
  let lastFalse = -1;
  samples.forEach((sample, index) => {
    if (!predicate(sample)) lastFalse = index;
  });
  const candidate = samples[lastFalse + 1];
  if (!candidate || !predicate(candidate)) return null;
  return { time: Number(candidate.time), moveIndex: Number(candidate.moveIndex) || 0 };
}

function sestavWcaCfopRozpad(finalTime) {
  if (puzzleMode !== "wca" || !wcaCfopSamples.length) return null;

  const cross = najdiStabilniMilnik(wcaCfopSamples, s => s.cross);
  const f1 = najdiStabilniMilnik(wcaCfopSamples, s => s.cross && s.slots >= 1);
  const f2 = najdiStabilniMilnik(wcaCfopSamples, s => s.cross && s.slots >= 2);
  const f3 = najdiStabilniMilnik(wcaCfopSamples, s => s.cross && s.slots >= 3);
  const f4 = najdiStabilniMilnik(wcaCfopSamples, s => s.cross && s.slots >= 4);
  const oll = najdiStabilniMilnik(wcaCfopSamples, s => s.cross && s.slots >= 4 && s.oll);

  const milestones = [cross, f1, f2, f3, f4, oll];
  if (milestones.some(item => !item || !Number.isFinite(item.time))) return null;

  const cumulative = milestones.map(item => item.time);
  const labels = ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"];
  const endTimes = [...cumulative, Number(finalTime)];
  let previous = 0;

  const segments = labels.map((label, index) => {
    const end = Math.max(previous, Number(endTimes[index]) || previous);
    const duration = Math.max(0, end - previous);
    const moveIndex = index < milestones.length
      ? milestones[index].moveIndex
      : currentMoves.length;
    const previousMoveIndex = index === 0 ? 0 : (milestones[index - 1]?.moveIndex || 0);

    const segment = {
      label,
      duration: Number(duration.toFixed(3)),
      cumulative: Number(end.toFixed(3)),
      moves: Math.max(0, moveIndex - previousMoveIndex)
    };
    previous = end;
    return segment;
  });

  return {
    method: "CFOP-auto-v1",
    segments
  };
}

let savedSolves = loadSolves();
let playerProfile = loadProfile();
//úprava rychlosti U2
const DOUBLE_MOVE_WINDOW = 450;

const SLICE_PAIR_WINDOW = 260;
const SLICE_DOUBLE_MOVE_WINDOW = 650;


const TPS_WINDOW = 2000;
let moveBaseState = null;

let pendingSliceRaw = null;
let pendingSliceTimer = null;
let pendingGuidedOuter = null;
let pendingGuidedOuterTimer = null;

// AUF má vlastní dvojtahový buffer. Nesmí sdílet stav s běžným U2/R2
// uvnitř algoritmu, jinak se může starý partial-double přelít přes hranici fáze.
let pendingPllAufHalf = null;
let pendingPllAufHalfTimer = null;

let sliceCenter = [0, 1, 2, 3, 4, 5];
const SLICE_CENTER_ROT = [
  [0, 2, 4, 3, 5, 1], // E / y'
  [5, 1, 0, 2, 4, 3], // M / x'
  [4, 0, 2, 1, 3, 5]  // S / z
];
let pendingVariantIndex = null;
let trainerPaused = false;







const COLOR_PRESETS = [
  {
    key: "yellow_green",
    label: "Top Yellow | Front Green",
    top: "yellow",
    front: "green"
  },
  {
    key: "white_green",
    label: "Top White | Front Green",
    top: "white",
    front: "green"
  }
];

function getColorPresetKey() {
  return localStorage.getItem("trainerColorPreset") || "yellow_green";
}

function getColorPreset() {
  const key = getColorPresetKey();
  return COLOR_PRESETS.find(p => p.key === key) || COLOR_PRESETS[0];
}

function getOrientationValueClass(colorName) {
  const map = {
    White: "is-white",
    Yellow: "is-yellow",
    Green: "is-green",
    Blue: "is-blue",
    Red: "is-red",
    Orange: "is-orange"
  };

  return map[colorName] || "";
}

function getOrientationHintHtml(topColor, frontColor) {
  return `
    <div>
      <span class="alg-orientation-label">Top:</span>
      <span class="alg-orientation-color-value ${getOrientationValueClass(topColor)}">${topColor}</span>
    </div>
    <div>
      <span class="alg-orientation-label">Front:</span>
      <span class="alg-orientation-color-value ${getOrientationValueClass(frontColor)}">${frontColor}</span>
    </div>`;
}

function applyColorPreset() {
  const preset = getColorPreset();

  setTrainerTop(preset.top);
  setTrainerFrontColor(preset.front);

  if (colorPresetBtn) {
    const colorPresetText = colorPresetBtn.querySelector("span:last-child");
if (colorPresetText) {
  colorPresetText.textContent = preset.label;
}
  }

  document.querySelectorAll(".alg-orientation-hint").forEach(el => {
    const top = preset.key === "white_green" ? "White" : "Yellow";
    el.innerHTML = getOrientationHintHtml(top, "Green");
  });
}

function toggleColorPreset() {
  const current = getColorPresetKey();
  const next = current === "yellow_green" ? "white_green" : "yellow_green";

  localStorage.setItem("trainerColorPreset", next);
  applyColorPreset();
}

const RELACE_STORAGE_KEY = "cubeTrainerProfessionalSessionV1";
const PLL_OLL_SESSION_PANEL_KEY = "cubeTrainerPllOllSessionPanelV1";
let pllOllSessionPanelEnabled = localStorage.getItem(PLL_OLL_SESSION_PANEL_KEY) !== "0";

function nactiStatistikyRelace() {
  try {
    return sessionRows(JSON.parse(localStorage.getItem(RELACE_STORAGE_KEY) || "[]"));
  } catch (error) {
    console.warn("Session historii se nepodařilo načíst:", error);
    return [];
  }
}

function ulozStatistikyRelace() {
  try {
    localStorage.setItem(RELACE_STORAGE_KEY, JSON.stringify(pokusyRelace));
  } catch (error) {
    console.warn("Session historii se nepodařilo uložit:", error);
    showNotice("Úložiště", "Nový čas je zatím jen v paměti. Uvolni místo v historii, aby se uložil i po vypnutí aplikace.", "danger", "!");
  }
}

let pokusyRelace = nactiStatistikyRelace();
let sessionHistoryUI = null;
let sessionReturnScreen = "timer";

// Oba existující klíče zůstanou zachovány. Při neúspěchu zápisu vracíme
// původní hodnoty, aby mazání nikdy nezůstalo jen v jedné z historií.
function persistSessionPair(rows, details) {
  const keys = [RELACE_STORAGE_KEY, "mg3i_solves"];
  const before = keys.map(key => localStorage.getItem(key));
  const values = [JSON.stringify(rows), JSON.stringify(details)];
  try {
    keys.forEach((key, index) => {
      if (before[index] !== values[index]) localStorage.setItem(key, values[index]);
    });
  } catch (error) {
    keys.forEach((key, index) => {
      try {
        if (localStorage.getItem(key) === before[index]) return;
        if (before[index] === null) localStorage.removeItem(key);
        else localStorage.setItem(key, before[index]);
      } catch (rollbackError) {
        console.error("Obnovení historie selhalo:", rollbackError);
      }
    });
    throw error;
  }
  pokusyRelace = rows;
  savedSolves = details;
}

function migrateSessionHistory(details = savedSolves) {
  const merged = reconcileSessions(pokusyRelace, details);
  persistSessionPair(merged.rows, merged.details);
}

function showSessionSolve(pokus) {
  const solve = najdiUlozenySolveProRelaci(pokus);
  if (solve) showSolveDetail(solve);
  else showNotice("Detail není dostupný",
    "Tento čas je v historii, ale jeho původní Smart Cube detail už nebyl uložen.", "info", "i");
}

async function deleteSessionRows(items, all, scopeName) {
  if (isSolving) return;
  const ok = await askUser(
    all ? "Smazat session" : "Smazat čas",
    all
      ? `Opravdu smazat všech ${items.length} solve v relaci ${scopeName}? Ostatní režimy a algoritmy zůstanou zachovány.`
      : `Smazat čas ${formatCasRelace(items[0].cas)} s z relace ${scopeName}?`,
    "danger", "Smazat"
  );
  if (!ok || isSolving) return;
  const next = withoutSessionRows(pokusyRelace, savedSolves, items);
  try {
    persistSessionPair(next.rows, next.details);
  } catch (error) {
    console.error("Mazání historie selhalo:", error);
    showNotice("Mazání se nepodařilo", "Časy se nepodařilo bezpečně uložit. Zkus to znovu po uvolnění místa.", "danger", "!");
    return;
  }
  vykresliStatistikyRelace();
  refreshAll();
}

function openSessionHistory() {
  if (isSolving) {
    showNotice("Probíhá solve", "Nejprve dokonči aktuální pokus.", "info", "i");
    return;
  }
  if (!sessionHistoryUI) {
    sessionHistoryUI = createSessionHistory({
      root: document.getElementById("session-history-screen"),
      getRows: () => pokusyRelace,
      getAlgorithms: mode => mode === "wca" ? [] : Object.keys(mode === "pll" ? ziskejViditelnaPllAlgs() : ollAlgs),
      average: spocitejPrumerRelace,
      format: formatCasRelace,
      onClose: () => {
        showScreen(sessionReturnScreen);
      },
      onDetail: showSessionSolve,
      onDelete: deleteSessionRows
    });
  }
  sessionReturnScreen = activeScreen;
  document.body.classList.remove("menu-open");
  topMenuWrap?.classList.remove("open");
  showScreen("session");
  sessionHistoryUI.open(puzzleMode, currentAlgorithmName);
}

let relaceSeznamEl = null;
let relacePocetEl = null;
let relaceTitleEl = null;
let relaceNowEls = {};
let relaceBestEls = {};
let legacyRelaceCountEl = null;
let legacyRelaceAverageEl = null;
let legacyRelaceBestEl = null;
let legacyMovesEl = null;
let legacyAvgTpsEl = null;
let legacyLiveTpsEl = null;

function formatCasRelace(cas) {
  const hodnota = Number(cas) || 0;
  if (hodnota < 60) return hodnota.toFixed(2);

  const minuty = Math.floor(hodnota / 60);
  const sekundy = hodnota - minuty * 60;
  return `${minuty}:${sekundy.toFixed(2).padStart(5, "0")}`;
}

function ziskejAktivniPokusyRelace() {
  return pokusyRelace.filter(pokus => matchesScope(pokus, puzzleMode, currentAlgorithmName));
}

function spocitejPrumerRelace(casy) {
  const platne = casy
    .map(Number)
    .filter(cas => Number.isFinite(cas) && cas > 0);

  if (!platne.length) return null;

  if (platne.length >= 3) {
    const serazene = [...platne].sort((a, b) => a - b);
    serazene.shift();
    serazene.pop();
    return serazene.reduce((sum, cas) => sum + cas, 0) / serazene.length;
  }

  return platne.reduce((sum, cas) => sum + cas, 0) / platne.length;
}

function aktualniPrumerRelace(pocet, pokusy = ziskejAktivniPokusyRelace()) {
  if (pokusy.length < pocet) return null;
  return spocitejPrumerRelace(
    pokusy.slice(0, pocet).map(pokus => pokus.cas)
  );
}

function nejlepsiPrumerRelace(pocet, pokusy = ziskejAktivniPokusyRelace()) {
  if (pokusy.length < pocet) return null;

  let nejlepsi = Infinity;
  for (let i = 0; i <= pokusy.length - pocet; i += 1) {
    const prumer = spocitejPrumerRelace(
      pokusy.slice(i, i + pocet).map(pokus => pokus.cas)
    );
    if (Number.isFinite(prumer)) nejlepsi = Math.min(nejlepsi, prumer);
  }

  return Number.isFinite(nejlepsi) ? nejlepsi : null;
}

function vykresliHodnotuRelace(element, hodnota) {
  if (!element) return;
  element.textContent = Number.isFinite(hodnota)
    ? formatCasRelace(hodnota)
    : "—";
}

function najdiUlozenySolveProRelaci(pokus) {
  return linkedSolve(pokus, savedSolves);
}

function vykresliStatistikyRelace() {
  const aktivniPokusy = ziskejAktivniPokusyRelace();

  if (relaceTitleEl) {
    relaceTitleEl.textContent = puzzleMode === "wca"
      ? "SESSION"
      : `SESSION · ${currentAlgorithmName || "—"}`;
  }

  if (relacePocetEl) {
    relacePocetEl.textContent = `${aktivniPokusy.length} solve`;
  }

  if (relaceSeznamEl) {
    if (!aktivniPokusy.length) {
      relaceSeznamEl.innerHTML = `
        <div class="session-pro-empty">
          První dokončený solve se objeví tady.
        </div>
      `;
    } else {
      relaceSeznamEl.innerHTML = aktivniPokusy.map((pokus, index) => {
        return `
          <div class="session-pro-solve-row" data-session-index="${index}">
            <span class="session-pro-solve-tps">${Number(pokus.tps || 0).toFixed(2)}</span>
            <button type="button" class="session-pro-solve-time session-pro-time-button" data-session-index="${index}" aria-label="Otevřít detail solve ${formatCasRelace(pokus.cas)}">${formatCasRelace(pokus.cas)}</button>
          </div>
        `;
      }).join("");

      relaceSeznamEl.querySelectorAll(".session-pro-time-button").forEach(button => {
        button.addEventListener("click", event => {
          event.stopPropagation();
          const index = Number(button.dataset.sessionIndex);
          const pokus = aktivniPokusy[index];
          const solve = najdiUlozenySolveProRelaci(pokus);

          if (solve) {
            showSolveDetail(solve);
          } else {
            showNotice(
              "Detail není dostupný",
              "Tento starší SESSION záznam ještě nemá uložená Smart Cube data.",
              "info",
              "i"
            );
          }
        });
      });
    }
  }

  const posledni = aktivniPokusy[0]?.cas;
  const nejlepsiSingle = aktivniPokusy.length
    ? Math.min(...aktivniPokusy.map(pokus => pokus.cas))
    : null;

  vykresliHodnotuRelace(relaceNowEls.single, posledni);
  vykresliHodnotuRelace(relaceBestEls.single, nejlepsiSingle);

  [5, 12, 50, 100].forEach(pocet => {
    vykresliHodnotuRelace(relaceNowEls[`ao${pocet}`], aktualniPrumerRelace(pocet, aktivniPokusy));
    vykresliHodnotuRelace(relaceBestEls[`ao${pocet}`], nejlepsiPrumerRelace(pocet, aktivniPokusy));
  });

  // Původní tréninková okénka používají stejnou per-algoritmovou relaci.
  if (legacyRelaceCountEl) legacyRelaceCountEl.textContent = String(aktivniPokusy.length);

  if (legacyRelaceAverageEl) {
    const prumer = aktivniPokusy.length
      ? aktivniPokusy.reduce((sum, pokus) => sum + pokus.cas, 0) / aktivniPokusy.length
      : 0;
    legacyRelaceAverageEl.textContent = formatCasRelace(prumer);
  }

  if (legacyRelaceBestEl) {
    legacyRelaceBestEl.textContent = Number.isFinite(nejlepsiSingle)
      ? formatCasRelace(nejlepsiSingle)
      : "—";
  }
}

function resetujStatistikyRelace() {
  pokusyRelace = [];
  try {
    localStorage.removeItem(RELACE_STORAGE_KEY);
  } catch (error) {
    console.warn("Session historii se nepodařilo vymazat:", error);
  }
  vykresliStatistikyRelace();
}

function pridejPokusDoRelace(cas, tps = 0, solveId = null) {
  const hodnota = Number(cas);
  if (!Number.isFinite(hodnota) || hodnota <= 0) return;

  pokusyRelace.unshift({
    cas: hodnota,
    tps: Number.isFinite(Number(tps)) ? Number(tps) : 0,
    rezim: puzzleMode,
    alg: currentAlgorithmName || (puzzleMode === "wca" ? "WCA 3x3" : ""),
    solveId: solveId != null && Number.isFinite(Number(solveId)) ? Number(solveId) : null,
    date: new Date().toLocaleString("cs-CZ")
  });

  // Historie časů se od V32 automaticky nezkracuje.
  ulozStatistikyRelace();
  vykresliStatistikyRelace();
}

function jeProfessionalSessionAktivni() {
  return puzzleMode === "wca" || pllOllSessionPanelEnabled;
}

function aktualizujTlacitkoSessionPanelu() {
  if (!navSessionPanelToggle) return;
  navSessionPanelToggle.textContent = pllOllSessionPanelEnabled
    ? "PLL/OLL panel: SESSION"
    : "PLL/OLL panel: Okénka";
  navSessionPanelToggle.setAttribute("aria-pressed", pllOllSessionPanelEnabled ? "true" : "false");
}

function aplikujZobrazeniSessionPanelu() {
  const pro = jeProfessionalSessionAktivni();

  document.body.classList.toggle("pro-session-active", pro);
  document.body.classList.toggle(
    "legacy-training-stats-active",
    puzzleMode !== "wca" && !pro
  );

  aktualizujTlacitkoSessionPanelu();
  vykresliStatistikyRelace();
}

function synchronizujLegacyLiveHodnoty() {
  if (legacyMovesEl && movesVal) legacyMovesEl.textContent = movesVal.textContent || "0";
  if (legacyAvgTpsEl && avgVal) legacyAvgTpsEl.textContent = avgVal.textContent || "0.0";
  if (legacyLiveTpsEl && timeVal) legacyLiveTpsEl.textContent = timeVal.textContent || "0.0";
}

function vytvorLegacyTrainingPanel() {
  if (document.getElementById("legacy-training-stats-panel") || !tpsDiv) return;

  const panel = document.createElement("section");
  panel.id = "legacy-training-stats-panel";
  panel.setAttribute("aria-label", "Původní tréninkové statistiky");
  panel.innerHTML = `
    <div class="legacy-train-box">
      <div class="legacy-train-label">Počet složení</div>
      <div id="legacy-session-count" class="legacy-train-value">0</div>
    </div>
    <div class="legacy-train-box">
      <div class="legacy-train-label">Průměrný čas</div>
      <div id="legacy-session-average" class="legacy-train-value">0.00</div>
    </div>
    <div class="legacy-train-box">
      <div class="legacy-train-label">Rekord</div>
      <div id="legacy-session-best" class="legacy-train-value">—</div>
    </div>
    <div class="legacy-train-box">
      <div class="legacy-train-label">Moves HTM</div>
      <div id="legacy-session-moves" class="legacy-train-value">0</div>
    </div>
    <div class="legacy-train-box">
      <div class="legacy-train-label">Average TPS</div>
      <div id="legacy-session-avg-tps" class="legacy-train-value">0.0</div>
    </div>
    <div class="legacy-train-box">
      <div class="legacy-train-label">TPS</div>
      <div id="legacy-session-live-tps" class="legacy-train-value">0.0</div>
    </div>
  `;

  tpsDiv.insertAdjacentElement("afterend", panel);

  legacyRelaceCountEl = document.getElementById("legacy-session-count");
  const countBox = legacyRelaceCountEl?.parentElement;
  if (countBox) {
    countBox.classList.add("session-history-shortcut");
    countBox.setAttribute("role", "button");
    countBox.tabIndex = 0;
    countBox.title = "Graf a historie";
    countBox.onclick = openSessionHistory;
    countBox.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSessionHistory(); }
    };
  }
  legacyRelaceAverageEl = document.getElementById("legacy-session-average");
  legacyRelaceBestEl = document.getElementById("legacy-session-best");
  legacyMovesEl = document.getElementById("legacy-session-moves");
  legacyAvgTpsEl = document.getElementById("legacy-session-avg-tps");
  legacyLiveTpsEl = document.getElementById("legacy-session-live-tps");

  synchronizujLegacyLiveHodnoty();
  vykresliStatistikyRelace();

  if (typeof MutationObserver === "function") {
    const observer = new MutationObserver(synchronizujLegacyLiveHodnoty);
    [movesVal, avgVal, timeVal].filter(Boolean).forEach(el => {
      observer.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }
}

function vlozStylyPaneluRelace() {
  if (document.getElementById("session-stats-style")) return;

  const style = document.createElement("style");
  style.id = "session-stats-style";
  style.textContent = `
    /* =========================================================
       V18 – PROFESSIONAL SESSION PANEL
       Kompaktní horní ovládání + persistentní session přímo pod timerem.
       ========================================================= */
    body.screen-timer #main-layout {
      grid-template-rows: minmax(0, 1fr) !important;
    }

    body.screen-timer #app {
      overflow-y: auto !important;
      overflow-x: hidden !important;
      scrollbar-width: none !important;
      padding-bottom: 14px !important;
    }

    body.screen-timer #app::-webkit-scrollbar {
      display: none !important;
    }

    body.screen-timer #ao-panel,
    body.screen-timer #history,
    body.screen-timer #aoPanelToggle,
    body.screen-timer #historyPanelToggle,
    body.screen-timer #aoPinBtn,
    body.screen-timer #historyPinBtn,
    body.screen-timer #app > .stats-grid {
      display: none !important;
    }

    #session-stats-panel {
      width: 100% !important;
      min-height: 224px !important;
      max-height: min(34dvh, 340px) !important;
      margin: 0 !important;
      padding: 12px !important;
      flex: 0 0 auto !important;
      order: 32 !important;
      position: relative !important;
      inset: auto !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 10px !important;
      overflow: hidden !important;
      border: 1.5px solid rgba(0, 230, 118, .82) !important;
      border-radius: 22px !important;
      background: linear-gradient(180deg, rgba(10, 25, 29, .98), rgba(2, 12, 14, .99)) !important;
      box-shadow: inset 0 0 28px rgba(0, 230, 118, .04), 0 0 16px rgba(0, 230, 118, .08) !important;
      box-sizing: border-box !important;
      z-index: 4 !important;
    }

    #session-stats-panel .session-pro-head {
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 12px !important;
      min-height: 24px !important;
      padding: 0 2px 7px !important;
      border-bottom: 1px solid rgba(0, 230, 118, .22) !important;
    }

    #session-stats-panel .session-pro-title {
      color: #f4f7f8 !important;
      font-size: 15px !important;
      font-weight: 800 !important;
      letter-spacing: .08em !important;
    }

    #session-stats-panel #session-solve-count {
      color: #00e676 !important;
      font-size: 13px !important;
      font-weight: 800 !important;
      white-space: nowrap !important;
    }

    #session-stats-panel .session-pro-content {
      min-height: 0 !important;
      flex: 1 1 auto !important;
      display: grid !important;
      grid-template-columns: minmax(0, 1.08fr) minmax(0, .92fr) !important;
      gap: 12px !important;
    }

    #session-stats-panel .session-pro-solves,
    #session-stats-panel .session-pro-summary {
      min-width: 0 !important;
      min-height: 0 !important;
      border: 1px solid rgba(255, 255, 255, .09) !important;
      border-radius: 14px !important;
      background: rgba(255, 255, 255, .025) !important;
      overflow: hidden !important;
    }

    #session-stats-panel .session-pro-columns,
    #session-stats-panel .session-pro-solve-row {
      display: grid !important;
      grid-template-columns: 34px 76px 1fr !important;
      align-items: center !important;
      column-gap: 8px !important;
    }

    #session-stats-panel .session-pro-columns {
      min-height: 31px !important;
      padding: 0 10px !important;
      border-bottom: 1px solid rgba(255, 255, 255, .09) !important;
      color: rgba(255, 255, 255, .53) !important;
      font: 700 12px/1 monospace !important;
      letter-spacing: .05em !important;
    }

    #session-stats-panel .session-pro-columns span:nth-child(2),
    #session-stats-panel .session-pro-solve-tps {
      text-align: right !important;
    }

    #session-stats-panel .session-pro-columns span:nth-child(3),
    #session-stats-panel .session-pro-solve-time {
      text-align: right !important;
    }

    #session-stats-panel .session-pro-list {
      height: calc(100% - 31px) !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
      scrollbar-width: thin !important;
      scrollbar-color: rgba(0,230,118,.45) transparent !important;
    }

    #session-stats-panel .session-pro-solve-row {
      min-height: 34px !important;
      padding: 0 10px !important;
      border-bottom: 1px solid rgba(255,255,255,.055) !important;
      color: rgba(255,255,255,.88) !important;
      font-variant-numeric: tabular-nums !important;
    }

    #session-stats-panel .session-pro-solve-index {
      color: rgba(255,255,255,.34) !important;
      font: 600 12px/1 monospace !important;
    }

    #session-stats-panel .session-pro-solve-tps {
      color: rgba(255,255,255,.66) !important;
      font: 600 14px/1 monospace !important;
    }

    #session-stats-panel .session-pro-solve-time {
      color: #f5f7f8 !important;
      font: 700 17px/1 monospace !important;
    }

    #session-stats-panel .session-pro-empty {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      min-height: 92px !important;
      padding: 14px !important;
      text-align: center !important;
      color: rgba(255,255,255,.42) !important;
      font-size: 13px !important;
    }

    #session-stats-panel .session-pro-summary-head,
    #session-stats-panel .session-pro-summary-row {
      display: grid !important;
      grid-template-columns: 70px 1fr 1fr !important;
      align-items: center !important;
      column-gap: 8px !important;
      padding: 0 10px !important;
    }

    #session-stats-panel .session-pro-summary-head {
      min-height: 31px !important;
      border-bottom: 1px solid rgba(255,255,255,.09) !important;
      color: rgba(255,255,255,.53) !important;
      font: 700 12px/1 monospace !important;
      letter-spacing: .05em !important;
    }

    #session-stats-panel .session-pro-summary-row {
      min-height: 32px !important;
      border-bottom: 1px solid rgba(255,255,255,.055) !important;
      font-variant-numeric: tabular-nums !important;
    }

    #session-stats-panel .session-pro-summary-row:last-child {
      border-bottom: 0 !important;
    }

    #session-stats-panel .session-pro-summary-label {
      color: rgba(255,255,255,.48) !important;
      font: 600 13px/1 monospace !important;
    }

    #session-stats-panel .session-pro-summary-value {
      text-align: right !important;
      color: #eef2f3 !important;
      font: 700 14px/1 monospace !important;
    }

    #session-stats-panel .session-pro-summary-value.best {
      color: rgba(255,255,255,.53) !important;
    }

    body:not(.screen-timer) #session-stats-panel,
    body:not(.trainer-ready) #session-stats-panel {
      display: none !important;
    }

    /* Gamifikace dočasně úplně mimo profesionální režim. */
    #screen-top-strip,
    #top-strip > .top-strip-center,
    #top-strip > .xp-item,
    #xp-card,
    #openProgressStats,
    #openAchievementsStats,
    #stats-progress-view,
    #stats-achievements-view,
    #settings-reset-profile-btn,
    #level-modal,
    #achievement-modal {
      display: none !important;
    }

    body.screen-timer #top-strip {
      display: none !important;
    }

    body.screen-timer #top-dashboard {
      margin: 0 !important;
      padding: 0 !important;
    }

    body.screen-timer #compact-controls {
      display: grid !important;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 58px !important;
      gap: 8px !important;
      width: 100% !important;
      margin: 0 0 6px !important;
      align-items: stretch !important;
    }

    body.screen-timer #compact-controls .compact-main-btn {
      min-height: 54px !important;
      height: 54px !important;
    }

    body.screen-timer #top-menu-wrap {
      display: flex !important;
      width: 58px !important;
      min-width: 58px !important;
      height: 54px !important;
      min-height: 54px !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      background: transparent !important;
    }

    body.screen-timer #top-menu-btn {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 58px !important;
      min-width: 58px !important;
      height: 54px !important;
      min-height: 54px !important;
      padding: 0 !important;
      border: 1.5px solid rgba(0, 230, 118, .78) !important;
      border-radius: 17px !important;
      background: linear-gradient(180deg, rgba(9, 42, 25, .95), rgba(5, 22, 15, .98)) !important;
      color: #00e676 !important;
      box-shadow: inset 0 0 18px rgba(0, 230, 118, .04) !important;
      font-size: 28px !important;
      font-weight: 900 !important;
      line-height: 1 !important;
    }

    body.screen-timer #top-menu-btn .strip-icon {
      display: block !important;
      color: #00e676 !important;
      font-size: 30px !important;
      line-height: .7 !important;
      transform: translateY(-3px) !important;
    }

    body.screen-timer #top-menu-btn .top-menu-label {
      display: none !important;
    }

    body.screen-timer #screen-menu-dropdown {
      left: auto !important;
      right: 18px !important;
      top: max(64px, calc(env(safe-area-inset-top) + 56px)) !important;
      transform-origin: top right !important;
    }

    /* Zvýraznění tahu nesmí měnit rozměry notace. */
    body.screen-timer #selectedAlg .alg-move,
    body.screen-timer #selectedAlg .next-move,
    body.screen-timer #selectedAlg .done-move,
    body.screen-timer #selectedAlg .wrong-move {
      min-width: 0 !important;
      box-sizing: border-box !important;
    }

    body.screen-timer #selectedAlg .next-move,
    body.screen-timer #selectedAlg .done-move,
    body.screen-timer #selectedAlg .wrong-move {
      padding: 0 !important;
      border-radius: 8px !important;
    }

    body.screen-timer #selectedAlg .next-move {
      box-shadow: 0 0 0 .15em var(--yellow) !important;
    }

    body.screen-timer #selectedAlg .done-move {
      box-shadow: 0 0 0 .15em var(--green) !important;
    }

    body.screen-timer #selectedAlg .wrong-move {
      box-shadow: 0 0 0 .15em var(--red) !important;
    }

    @media (max-width: 899px) {
      /* Visual Debug posouvá mobilní timer o 67 px nahoru. Session musí následovat stejný vizuální tok. */
      #session-stats-panel {
        translate: 0 -67px !important;
        margin-bottom: -67px !important;
      }
    }

    @media (max-width: 520px) {
      body.screen-timer #compact-controls {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 52px !important;
        gap: 7px !important;
        margin-bottom: 4px !important;
      }

      body.screen-timer #compact-controls .compact-main-btn,
      body.screen-timer #top-menu-wrap,
      body.screen-timer #top-menu-btn {
        min-height: 50px !important;
        height: 50px !important;
      }

      body.screen-timer #top-menu-wrap,
      body.screen-timer #top-menu-btn {
        width: 52px !important;
        min-width: 52px !important;
      }

      #session-stats-panel {
        min-height: 420px !important;
        max-height: 440px !important;
      }

      #session-stats-panel .session-pro-content {
        grid-template-columns: 1fr !important;
        grid-template-rows: minmax(108px, 1fr) auto !important;
      }

      #session-stats-panel .session-pro-summary {
        min-height: 191px !important;
      }

      #session-stats-panel .session-pro-solves {
        min-height: 112px !important;
      }
    }

    @media (min-width: 900px) {
      #session-stats-panel {
        order: 7 !important;
        min-height: 260px !important;
        max-height: 330px !important;
        margin-top: 8px !important;
      }

      #session-stats-panel .session-pro-title {
        font-size: 17px !important;
      }

      #session-stats-panel .session-pro-solve-time,
      #session-stats-panel .session-pro-summary-value {
        font-size: 16px !important;
      }
    }
  `;
  document.head.appendChild(style);

  const v19Style = document.createElement("style");
  v19Style.id = "cube-trainer-v19-compact-session";
  v19Style.textContent = `
    /* =========================================================
       V19 – COMPACT WCA + CUBEMY-LIKE SESSION
       Pouze layout. Bez zásahu do timer / Smart Cube logiky.
       ========================================================= */

    @media (max-width: 899px) {
      /* Tři horní ovladače nesmí sahat do žluté karty. */
      body.screen-timer #compact-controls {
        grid-template-columns: minmax(0, .92fr) minmax(0, 1.18fr) 46px !important;
        gap: 6px !important;
        margin: 0 0 7px !important;
      }

      body.screen-timer #compact-controls .compact-main-btn {
        min-height: 46px !important;
        height: 46px !important;
        padding: 0 7px !important;
        border-radius: 15px !important;
        font-size: clamp(17px, 4.6vw, 21px) !important;
        line-height: 1 !important;
        white-space: nowrap !important;
      }

      body.screen-timer #top-menu-wrap,
      body.screen-timer #top-menu-btn {
        width: 46px !important;
        min-width: 46px !important;
        min-height: 46px !important;
        height: 46px !important;
      }

      body.screen-timer #top-menu-btn .strip-icon {
        font-size: 27px !important;
        transform: translateY(-2px) !important;
      }

      body.screen-timer #algorithm-card-wrap {
        margin-top: 1px !important;
      }

      /* Přepis i uživatelského Visual Debug min-heightu – karta je záměrně nižší. */
      :is(#ct-vd-specificity-a, #selectedAlg):is(#ct-vd-specificity-b, #selectedAlg):not(:has(.alg-empty-marker)) {
        height: clamp(315px, 42dvh, 340px) !important;
        min-height: clamp(315px, 42dvh, 340px) !important;
        max-height: clamp(315px, 42dvh, 340px) !important;
        padding: 12px 16px !important;
        translate: 0 -7px !important;
      }

      /* Stav a timer zůstávají ve stejném vizuálním toku, jen jsou kompaktnější. */
      :is(#ct-vd-specificity-a, #state-msg):is(#ct-vd-specificity-b, #state-msg) {
        min-height: 24px !important;
        font-size: clamp(24px, 6.3vw, 32px) !important;
        translate: 0 -56px !important;
        margin: 3px 0 3px !important;
      }

      :is(#ct-vd-specificity-a, #tps):is(#ct-vd-specificity-b, #tps) {
        min-height: 88px !important;
        height: 88px !important;
        flex-basis: 88px !important;
        font-size: clamp(62px, 15vw, 84px) !important;
        translate: 0 -54px !important;
        margin-bottom: 5px !important;
      }

      /* SESSION je jeden kompaktní panel: vlevo časy, vpravo NOW/BEST. */
      #session-stats-panel {
        min-height: 218px !important;
        height: 218px !important;
        max-height: 218px !important;
        padding: 8px 9px !important;
        gap: 6px !important;
        translate: 0 -54px !important;
        margin-bottom: -54px !important;
        border-radius: 18px !important;
      }

      #session-stats-panel .session-pro-head {
        min-height: 22px !important;
        padding: 0 2px 5px !important;
        gap: 8px !important;
      }

      #session-stats-panel .session-pro-title {
        font-size: 13px !important;
      }

      #session-stats-panel #session-solve-count {
        font-size: 11px !important;
      }

      #session-stats-panel .session-pro-content {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr) !important;
        grid-template-rows: minmax(0, 1fr) !important;
        gap: 0 !important;
        min-height: 0 !important;
      }

      #session-stats-panel .session-pro-solves,
      #session-stats-panel .session-pro-summary {
        min-height: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        background: transparent !important;
      }

      #session-stats-panel .session-pro-solves {
        padding-right: 8px !important;
      }

      #session-stats-panel .session-pro-summary {
        padding-left: 8px !important;
        border-left: 1px solid rgba(255,255,255,.11) !important;
      }

      #session-stats-panel .session-pro-columns,
      #session-stats-panel .session-pro-solve-row {
        grid-template-columns: minmax(42px, .78fr) minmax(64px, 1.22fr) !important;
        column-gap: 5px !important;
        padding: 0 4px !important;
      }

      #session-stats-panel .session-pro-columns {
        min-height: 27px !important;
        font-size: 10px !important;
      }

      #session-stats-panel .session-pro-columns span:first-child,
      #session-stats-panel .session-pro-solve-tps {
        text-align: left !important;
      }

      #session-stats-panel .session-pro-solve-row {
        min-height: 27px !important;
      }

      #session-stats-panel .session-pro-list {
        height: calc(100% - 27px) !important;
      }

      #session-stats-panel .session-pro-solve-tps {
        font-size: 11px !important;
      }

      #session-stats-panel .session-pro-solve-time {
        font-size: 13px !important;
      }

      #session-stats-panel .session-pro-summary-head,
      #session-stats-panel .session-pro-summary-row {
        grid-template-columns: 42px minmax(44px, 1fr) minmax(44px, 1fr) !important;
        column-gap: 4px !important;
        padding: 0 3px !important;
      }

      #session-stats-panel .session-pro-summary-head,
      #session-stats-panel .session-pro-summary-row {
        min-height: 27px !important;
      }

      #session-stats-panel .session-pro-summary-head {
        font-size: 10px !important;
      }

      #session-stats-panel .session-pro-summary-label {
        font-size: 10px !important;
      }

      #session-stats-panel .session-pro-summary-value {
        font-size: 11px !important;
      }

      #session-stats-panel .session-pro-empty {
        min-height: 80px !important;
        padding: 8px !important;
        font-size: 11px !important;
      }
    }

    @media (max-width: 380px) {
      body.screen-timer #compact-controls .compact-main-btn {
        font-size: 16px !important;
      }

      #session-stats-panel {
        padding-left: 7px !important;
        padding-right: 7px !important;
      }

      #session-stats-panel .session-pro-summary-head,
      #session-stats-panel .session-pro-summary-row {
        grid-template-columns: 37px minmax(40px, 1fr) minmax(40px, 1fr) !important;
      }
    }
  `;
  document.head.appendChild(v19Style);

  const v20Style = document.createElement("style");
  v20Style.id = "cube-trainer-v20-adaptive-session";
  v20Style.textContent = `
    /* =========================================================
       V20 – vyváženější výška + přepínatelný PLL/OLL panel
       ========================================================= */

    /* Boční vysouvací AO/History panely zůstávají schované vždy. */
    body.screen-timer #ao-panel,
    body.screen-timer #history,
    body.screen-timer #aoPanelToggle,
    body.screen-timer #historyPanelToggle,
    body.screen-timer #aoPinBtn,
    body.screen-timer #historyPinBtn,
    body.screen-timer #app > .stats-grid {
      display: none !important;
    }

    body.screen-timer:not(.pro-session-active) #session-stats-panel {
      display: none !important;
    }

    body.screen-timer:not(.legacy-training-stats-active) #legacy-training-stats-panel {
      display: none !important;
    }

    body.screen-timer.legacy-training-stats-active #legacy-training-stats-panel {
      display: grid !important;
    }

    #legacy-training-stats-panel {
      order: 32 !important;
      flex: 0 0 auto !important;
      width: 100% !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      grid-template-rows: repeat(2, minmax(0, 1fr)) !important;
      overflow: hidden !important;
      border: 1.5px solid rgba(0, 230, 118, .82) !important;
      border-radius: 22px !important;
      background: linear-gradient(180deg, rgba(10, 25, 29, .98), rgba(2, 12, 14, .99)) !important;
      box-shadow: inset 0 0 28px rgba(0, 230, 118, .04), 0 0 16px rgba(0, 230, 118, .08) !important;
      box-sizing: border-box !important;
      position: relative !important;
      z-index: 4 !important;
    }

    #legacy-training-stats-panel .legacy-train-box {
      min-width: 0 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
      align-items: center !important;
      gap: 4px !important;
      padding: 9px 5px !important;
      text-align: center !important;
      box-sizing: border-box !important;
    }

    #legacy-training-stats-panel .legacy-train-box:nth-child(2),
    #legacy-training-stats-panel .legacy-train-box:nth-child(3),
    #legacy-training-stats-panel .legacy-train-box:nth-child(5),
    #legacy-training-stats-panel .legacy-train-box:nth-child(6) {
      border-left: 1px solid rgba(0, 230, 118, .42) !important;
    }

    #legacy-training-stats-panel .legacy-train-box:nth-child(n+4) {
      border-top: 1px solid rgba(0, 230, 118, .42) !important;
    }

    #legacy-training-stats-panel .legacy-train-label {
      color: rgba(255,255,255,.62) !important;
      font-size: clamp(12px, 3vw, 16px) !important;
      line-height: 1.05 !important;
    }

    #legacy-training-stats-panel .legacy-train-value {
      color: #00e676 !important;
      font-size: clamp(26px, 6.8vw, 38px) !important;
      font-weight: 800 !important;
      line-height: 1 !important;
      font-variant-numeric: tabular-nums !important;
    }

    #screen-menu-dropdown #nav-session-panel-toggle[aria-pressed="true"] {
      color: #00e676 !important;
    }

    @media (max-width: 899px) {
      /* V19 byl zbytečně stlačený. V20 využívá víc dostupné výšky. */
      body.screen-timer #compact-controls {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 50px !important;
        gap: 7px !important;
        margin-bottom: 8px !important;
      }

      body.screen-timer #compact-controls .compact-main-btn {
        min-height: 50px !important;
        height: 50px !important;
        padding: 0 9px !important;
        font-size: clamp(18px, 4.8vw, 22px) !important;
      }

      body.screen-timer #top-menu-wrap,
      body.screen-timer #top-menu-btn {
        width: 50px !important;
        min-width: 50px !important;
        height: 50px !important;
        min-height: 50px !important;
      }

      :is(#ct-vd-specificity-a, #selectedAlg):is(#ct-vd-specificity-b, #selectedAlg):not(:has(.alg-empty-marker)) {
        /* V24: o trochu hlubší karta, aby se stav PŘIPRAVEN vešel dovnitř rámečku. */
        height: clamp(355px, 46.5dvh, 385px) !important;
        min-height: clamp(355px, 46.5dvh, 385px) !important;
        max-height: clamp(355px, 46.5dvh, 385px) !important;
        padding: 13px 16px !important;
        translate: 0 -4px !important;
      }

      :is(#ct-vd-specificity-a, #state-msg):is(#ct-vd-specificity-b, #state-msg) {
        /* Karta je +20 px vyšší, stav proto držíme vizuálně na místě uvnitř jejího spodku. */
        translate: 0 -52px !important;
        min-height: 34px !important;
        font-size: clamp(25px, 6.5vw, 33px) !important;
      }

      :is(#ct-vd-specificity-a, #tps):is(#ct-vd-specificity-b, #tps) {
        min-height: 100px !important;
        height: 100px !important;
        flex-basis: 100px !important;
        font-size: clamp(68px, 16vw, 88px) !important;
        /* V24: výsledný timer je cca o 8 px níž než ve V23. */
        translate: 0 -55px !important;
        margin-bottom: 7px !important;
      }

      #session-stats-panel {
        height: 232px !important;
        min-height: 232px !important;
        max-height: 232px !important;
        translate: 0 -60px !important;
        margin-bottom: -60px !important;
      }

      #legacy-training-stats-panel {
        height: 168px !important;
        min-height: 168px !important;
        max-height: 168px !important;
        translate: 0 -60px !important;
        margin-bottom: -60px !important;
      }

      /* Historie se dál scrolluje dotykem, ale scrollbar nesmí překrývat TIME. */
      #session-stats-panel .session-pro-list {
        scrollbar-width: none !important;
        -ms-overflow-style: none !important;
        padding-right: 4px !important;
        box-sizing: border-box !important;
      }

      #session-stats-panel .session-pro-list::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
        display: none !important;
      }

      #session-stats-panel .session-pro-columns,
      #session-stats-panel .session-pro-solve-row {
        padding-right: 9px !important;
      }

      #session-stats-panel .session-pro-columns span:nth-child(2),
      #session-stats-panel .session-pro-solve-time {
        transform: translateX(-3px) !important;
      }

      #session-stats-panel .session-pro-title {
        max-width: 72% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
      }
    }

    @media (min-width: 900px) {
      #legacy-training-stats-panel {
        min-height: 180px !important;
        margin: 10px 0 !important;
      }
    }
  `;
  document.head.appendChild(v20Style);
}

function umistiPanelRelace() {
  const panel = document.getElementById("session-stats-panel");
  if (!panel) return;

  // V17: panel je součástí normálního layoutu; žádné absolutní překrývání.
  panel.style.removeProperty("top");
  panel.style.removeProperty("left");
  panel.style.removeProperty("width");
  panel.style.removeProperty("height");
}

function naplanujUmisteniPaneluRelace() {
  requestAnimationFrame(umistiPanelRelace);
}

function vytvorPanelRelace() {
  if (document.getElementById("session-stats-panel")) {
    naplanujUmisteniPaneluRelace();
    return;
  }
  if (!tpsDiv) return;

  vlozStylyPaneluRelace();

  const panel = document.createElement("section");
  panel.id = "session-stats-panel";
  panel.setAttribute("aria-label", "Výsledky aktuální tréninkové relace");
  panel.innerHTML = `
    <div class="session-pro-head">
      <button type="button" id="session-pro-title" class="session-pro-title session-title-link" title="Graf a historie" aria-label="Graf a historie">SESSION</button>
      <span id="session-solve-count">0 solve</span>
    </div>

    <div class="session-pro-content">
      <div class="session-pro-solves">
        <div class="session-pro-columns">
          <span>TPS</span><span>TIME</span>
        </div>
        <div id="session-pro-list" class="session-pro-list"></div>
      </div>

      <div class="session-pro-summary">
        <div class="session-pro-summary-head">
          <span></span><span style="text-align:right">NOW</span><span style="text-align:right">BEST</span>
        </div>
        ${["single", "ao5", "ao12", "ao50", "ao100"].map(label => `
          <div class="session-pro-summary-row">
            <span class="session-pro-summary-label">${label}</span>
            <span id="session-now-${label}" class="session-pro-summary-value">—</span>
            <span id="session-best-${label}" class="session-pro-summary-value best">—</span>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  tpsDiv.insertAdjacentElement("afterend", panel);

  relaceTitleEl = document.getElementById("session-pro-title");
  relaceTitleEl.onclick = openSessionHistory;
  relacePocetEl = document.getElementById("session-solve-count");
  relaceSeznamEl = document.getElementById("session-pro-list");
  ["single", "ao5", "ao12", "ao50", "ao100"].forEach(label => {
    relaceNowEls[label] = document.getElementById(`session-now-${label}`);
    relaceBestEls[label] = document.getElementById(`session-best-${label}`);
  });

  vytvorLegacyTrainingPanel();
  aplikujZobrazeniSessionPanelu();
  vykresliStatistikyRelace();

  if (typeof MutationObserver === "function" && selectedAlg) {
    const algObserver = new MutationObserver(() => {
      vykresliStatistikyRelace();
    });
    algObserver.observe(selectedAlg, {
      attributes: true,
      attributeFilter: ["data-alg-name"]
    });
  }

  window.addEventListener("resize", naplanujUmisteniPaneluRelace);

  window.addEventListener("cube-trainer-random-pll-selection-changed", () => {
    if ((trainingMode === "random" || trainingMode === "sequence") && puzzleMode === "pll") {
      resetPllErrorRepeatQueue();
      resetPllSequence();
      pickNextPLL();
      vykresliStatistikyRelace();
      vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
      naplanujUmisteniPaneluRelace();
    }
  });

  naplanujUmisteniPaneluRelace();
}

function zrusTrainerTransitionTimers() {
  trainerTransitionGeneration += 1;

  trainerTransitionTimers.forEach(timer => clearTimeout(timer));
  trainerTransitionTimers.clear();
}

function naplanujTrainerPrechod(callback, delay) {
  const generation = trainerTransitionGeneration;
  const timer = setTimeout(() => {
    trainerTransitionTimers.delete(timer);
    if (generation !== trainerTransitionGeneration) return;
    callback();
  }, delay);

  trainerTransitionTimers.add(timer);
  return timer;
}

function resetPllSequence() {
  pllSequenceIndex = 0;
}

function obnovPrimarniPllNaKarte() {
  if (
    puzzleMode !== "pll" ||
    !primaryPllName ||
    !primaryPllAlg ||
    !Object.prototype.hasOwnProperty.call(pllAlgs, primaryPllName)
  ) {
    return false;
  }

  currentAlgorithmName = primaryPllName;
  selectedAlg.dataset.algName = primaryPllName;
  selectedAlg.dataset.algText = primaryPllAlg;
  selectedAlg.innerText = "Algoritmus: " + primaryPllAlg;
  selectedAlg.dataset.trainerRenderKey = "";
  renderAlgorithmPreview(selectedAlg);
  return true;
}

function vycistiTrainerDoNuly({ cekatNaSlozeni = false, text = "PŘIPRAVEN • RESET", pozastavitPoResetu = false } = {}) {
  zrusTrainerTransitionTimers();

  clearPendingMove();
  clearSliceMoveBuffer();
  clearGuidedOuterBuffer();
  clearPllAufBuffer();
  resetSliceCenter();

  clearInterval(uiTimer);
  uiTimer = null;
  clearTimeout(stopTimer);
  stopTimer = null;
  manualTimerInput?.cancel();
  setWcaStopFallbackEnabled(false);

  isSolving = false;
  trainerLocked = false;
  trainerCekaNaPllAuf = false;
  trainerOcekavanyPllAuf = "";
  cekajiciPllNavratPoPredAuf = null;
  chybyPredAuf = [];
  chybyPostAuf = [];
  randomPllFazeNavratu = false;

  currentMoves = [];
  seq = [];
  moveTimes = [];
  tpsHistory = [];
  totalMoves = 0;
  maxTPS = 0;
  longestPause = 0;
  startTime = 0;
  lastMoveTime = 0;
  lastBeep = 0;
  wcaSolvedConfirmations = 0;

  // Vyčistí i interní checkIndex / correctionStack / virtuální x/y/z v moveTraineru.
  resetTrainer(selectedAlg);
  prepareNext();

  if (puzzleMode === "pll") {
    setTrainerTop("yellow");
    setTrainerFrontColor("green");
  }

  setTrainerPaused(pozastavitPoResetu);

  // Nečekáme na FACELETS. Při ručním zrušení pokusu necháme vstup v pauze,
  // aby šlo fyzickou kostku v klidu srovnat bez spuštění nového času.
  if (stateMsg) {
    stateMsg.innerText = text;
    stateMsg.dataset.trainerState = pozastavitPoResetu ? "paused" : "ready";
    stateMsg.style.color = pozastavitPoResetu ? "#ffe928" : "#00e676";
  }
}

let trainerPauseTapBound = false;

function jeTrainerResetDostupny() {
  return activeScreen === "timer" && (puzzleMode === "pll" || puzzleMode === "oll");
}

function aktualizujOvladaniResetu() {
  const dostupny = jeTrainerResetDostupny();
  if (navResetAttempt) navResetAttempt.hidden = !dostupny;
  if (!stateMsg) return;
  if (dostupny) {
    stateMsg.setAttribute("role", "button");
    stateMsg.setAttribute("tabindex", "0");
    stateMsg.title = "Klepni pro pauzu, pokračování nebo zrušení pokusu";
  } else {
    stateMsg.removeAttribute("role");
    stateMsg.removeAttribute("tabindex");
    stateMsg.removeAttribute("title");
  }
}

function jeTrainerVeStavuProNouzovyReset() {
  if (!jeTrainerResetDostupny()) return false;
  // I nekonzistentní PAUZA + běžící čas se musí dát zahodit.
  if (isSolving || trainerLocked) return true;
  if (trainerPaused) return false;

  // Není závislé na textu stavu: běžící solve lze zahodit i bez detekované
  // chyby a první půltah se může čekat ještě před rozběhem hodin.
  const stav = stateMsg?.dataset?.trainerState || "";
  return Boolean(
    trainerCekaNaPllAuf ||
    cekajiciPllNavratPoPredAuf || pendingMove || pendingSliceRaw ||
    pendingGuidedOuter || pendingPllAufHalf ||
    chybyPredAuf.length || chybyPostAuf.length || getTrainerCorrectionMove() || getTrainerPartialDoubleMove() ||
    ["wrong", "undoing", "wrong-auf", "undoing-auf", "wrong-pre-auf",
      "pre-auf", "auf", "partial-double"].includes(stav)
  );
}

function resetujAktualniTrainerPokus() {
  if (!jeTrainerResetDostupny()) return;
  // Zahodí pouze probíhající pokus, bez zápisu výsledku a bez odpojení BLE.
  // Obnoví hlavní trénovaný PLL i při resetu v návratové fázi.
  obnovPrimarniPllNaKarte();
  vycistiTrainerDoNuly({
    cekatNaSlozeni: false,
    pozastavitPoResetu: true,
    text: "PAUZA"
  });
}

function ovladejTrainerStav(e) {
  if (!jeTrainerResetDostupny() || (!isConnected && cubeMode === "smart")) return;
  e.preventDefault();
  e.stopPropagation();
  if (jeTrainerVeStavuProNouzovyReset()) {
    resetujAktualniTrainerPokus();
  } else {
    toggleTrainerPaused();
  }
}

function bindTrainerPauseTapOnce() {
  if (!selectedAlg || trainerPauseTapBound) return;

  selectedAlg.addEventListener("pointerdown", e => {
    if (e.target.closest("#editAlgVariantBtn")) return;

    // Klepnutí na kartu při rozběhnutém PLL/OLL zahodí aktuální pokus
    // i při normálním stavu SKLÁDÁŠ. BLE a uložené časy zůstanou beze změny.
    if (jeTrainerVeStavuProNouzovyReset()) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      resetujAktualniTrainerPokus();
      return;
    }

    const klikNaNazevAlgoritmu = e.target.closest(".alg-title");

    if (klikNaNazevAlgoritmu) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (puzzleMode === "pll" && pllBtn) {
        pllBtn.click();
        return;
      }

      if (puzzleMode === "oll" && ollBtn) {
        ollBtn.click();
        return;
      }
    }

    // Ostatní režimy (WCA) si zachovávají původní chování.
    if (isSolving) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    toggleTrainerPaused();
  });

  trainerPauseTapBound = true;
}

function setTrainerPaused(value) {
  trainerPaused = !!value;
  bindTrainerPauseTapOnce();

  if (selectedAlg) {
    selectedAlg.classList.toggle("trainer-paused", trainerPaused);
  }

  if (stateMsg) {
    stateMsg.textContent = trainerPaused ? "PAUZA" : "PŘIPRAVEN";
  }
}

function toggleTrainerPaused() {
  if (!currentAlgorithmName || currentAlgorithmName === "Nevybráno") return;
  setTrainerPaused(!trainerPaused);
  if (jeTrainerResetDostupny() && stateMsg) {
    stateMsg.dataset.trainerState = trainerPaused ? "paused" : "ready";
    stateMsg.style.color = trainerPaused ? "#ffe928" : "#00e676";
  }
}
//localStorage.setItem("pllVariant:Jb-perm", "2");

function showTrainerDashboard() {
  document.body.classList.remove("start-screen-active");
  document.body.classList.add("trainer-ready");

  const topDashboard = document.getElementById("top-dashboard");
  if (topDashboard) {
    topDashboard.classList.add("ready");
  }
}

function hideTrainerDashboard() {
  document.body.classList.add("start-screen-active");
  document.body.classList.remove("trainer-ready");

  const topDashboard = document.getElementById("top-dashboard");
  if (topDashboard) {
    topDashboard.classList.remove("ready");
  }
}
function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function processCubeStateMove(currentState) {
  // State rozpoznání je připravené jen jako ruční/záložní cesta.
  // Pro rychlé skládání se tahy berou z RAW MOVE eventů v handleRawMove().
  if (trainerLocked) return;
  if (!currentState) return;
  if (!moveBaseState) return;

  const stateNow = JSON.stringify(currentState);
  if (stateNow === lastStateSignature) return;
  lastStateSignature = stateNow;

  const signature = makeStateSignature(moveBaseState, currentState);
  if (!signature) return;

  const move = recognizeStateMove(signature);

  if (!move) {
    if (mDebug) mDebug.innerText = "STATE: tah neznám";
    return;
  }

  moveBaseState = cloneState(currentState);
  if (mDebug) mDebug.innerText = "STATE MOVE: " + move;

  commitMove(move, performance.now());
}

/*
document.addEventListener("pointerdown", e => {
  alert(
    "TARGET:\n" +
    "tag: " + e.target.tagName +
    "\nid: " + e.target.id +
    "\nclass: " + e.target.className
  );
}, true);
*/

initCubeEngine().catch((error) => {
  console.warn("CubeEngine init selhal:", error);
});

function updateModeLabel() {
  if (!modeLabel) return;

  modeLabel.innerText =
    cubeMode === "normal"
      ? "Režim: Normal Cube"
      : "Režim: Smart Cube";
}

function updateScreenTopBar() {
  const screenLevel = document.getElementById("screen-top-level");
  const screenXpText = document.getElementById("screen-top-xp-text");
  const screenXpFill = document.getElementById("screen-top-xp-fill");
  const topLevel = document.getElementById("top-level");
  const topXpText = document.getElementById("top-xp-text");
  const topXpFill = document.getElementById("top-xp-fill");

  if (screenLevel && topLevel) screenLevel.textContent = topLevel.textContent || "12";
  if (screenXpText && topXpText) screenXpText.textContent = topXpText.textContent || "720 / 1000";
  if (screenXpFill && topXpFill) screenXpFill.style.width = topXpFill.style.width || "72%";
}

function updateSettingsCubeModeButton() {
  if (!settingsCubeModeBtn) return;

  const settingsCubeModeText = document.getElementById("settingsCubeModeText");

if (settingsCubeModeText) {
  settingsCubeModeText.textContent =
    cubeMode === "normal" ? "Connect the cube" : "Normal cube";
}
  settingsCubeModeBtn.dataset.targetCubeMode = cubeMode === "normal" ? "smart" : "normal";
}

function updateLowTpsSoundSetting() {
  if (!settingsLowTpsSoundBtn || !settingsLowTpsSoundText) return;

  settingsLowTpsSoundText.textContent =
    `Zvuk nízkého TPS: ${lowTpsSoundEnabled ? "Zapnuto" : "Vypnuto"}`;
  settingsLowTpsSoundBtn.setAttribute("aria-pressed", lowTpsSoundEnabled ? "true" : "false");
}

function updateAlgorithmVoiceSetting() {
  if (!settingsAlgorithmVoiceBtn || !settingsAlgorithmVoiceText) return;

  const podporovano = typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  settingsAlgorithmVoiceBtn.disabled = !podporovano;
  settingsAlgorithmVoiceBtn.setAttribute("aria-pressed", algorithmVoiceEnabled ? "true" : "false");
  settingsAlgorithmVoiceText.textContent = podporovano
    ? `Hlásit algoritmus nahlas: ${algorithmVoiceEnabled ? "Zapnuto" : "Vypnuto"}`
    : "Hlásit algoritmus nahlas: Nepodporováno";
}

function ceskaVyslovnostPll(name) {
  const base = String(name || "")
    .replace(/-perm$/i, "")
    .trim();

  const pismena = {
    A: "á", B: "bé", C: "cé", D: "dé", E: "é", F: "ef",
    G: "gé", H: "há", I: "í", J: "jé", K: "ká", L: "el",
    M: "em", N: "en", O: "ó", P: "pé", Q: "kvé", R: "er",
    S: "es", T: "té", U: "ú", V: "vé", W: "dvojité vé",
    X: "iks", Y: "ypsilon", Z: "zet"
  };

  const dvojice = base.match(/^([A-Za-z])([A-Da-d])$/);
  if (dvojice) {
    const prvni = pismena[dvojice[1].toUpperCase()] || dvojice[1];
    const druhe = pismena[dvojice[2].toUpperCase()] || dvojice[2];
    return `${prvni} ${druhe}`;
  }

  if (/^[A-Za-z]$/.test(base)) {
    return pismena[base.toUpperCase()] || base;
  }

  // Záloha pro případné budoucí názvy – pomlčky přečíst jako mezeru.
  return base.replace(/[-_]+/g, " ");
}

function rekniTrainerText(text, { key = "" } = {}) {
  if (!algorithmVoiceEnabled || !text) return false;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return false;

  const now = performance.now();
  if (key && key === lastAlgorithmVoiceKey && now - lastAlgorithmVoiceAt < 700) {
    return false;
  }

  lastAlgorithmVoiceKey = key;
  lastAlgorithmVoiceAt = now;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "cs-CZ";
    utterance.rate = 1.05;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices?.() || [];
    const ceskyHlas = voices.find(v => /^cs(?:-|_)/i.test(v.lang || ""));
    if (ceskyHlas) utterance.voice = ceskyHlas;

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (error) {
    console.warn("[VOICE] Hlasové hlášení selhalo:", error);
    return false;
  }
}

function hlasAlgoritmus(name, { navrat = false } = {}) {
  if (!algorithmVoiceEnabled || !name) return;
  const label = ceskaVyslovnostPll(name);
  const text = navrat ? `Návrat. ${label}` : label;
  rekniTrainerText(text, { key: `${navrat ? "return" : "train"}:${name}` });
}

function setPllErrorRepeatCount(nextValue) {
  pllErrorRepeatCount = Math.max(0, Math.min(10, Number(nextValue) || 0));
  localStorage.setItem(PLL_ERROR_REPEAT_KEY, String(pllErrorRepeatCount));

  if (pllErrorRepeatCount === 0) {
    pllErrorRepeatTarget = "";
    pllErrorRepeatRemaining = 0;
  } else if (pllErrorRepeatRemaining > pllErrorRepeatCount) {
    pllErrorRepeatRemaining = pllErrorRepeatCount;
  }

  return pllErrorRepeatCount;
}

// Random PLL picker si hodnotu čte a mění přes tyto dvě funkce.
// Nastavení už tuto volbu nezobrazuje.
window.getPllErrorRepeatCount = () => pllErrorRepeatCount;
window.setPllErrorRepeatCount = value => setPllErrorRepeatCount(value);

function resetPllErrorRepeatQueue() {
  pllErrorRepeatTarget = "";
  pllErrorRepeatRemaining = 0;
}

function registrujPllChybuProOpakovani() {
  if (
    puzzleMode !== "pll" ||
    (trainingMode !== "random" && trainingMode !== "sequence") ||
    pllErrorRepeatCount <= 0 ||
    !currentAlgorithmName ||
    !Object.prototype.hasOwnProperty.call(pllAlgs, currentAlgorithmName)
  ) {
    return;
  }

  pllErrorRepeatTarget = currentAlgorithmName;
  pllErrorRepeatRemaining = pllErrorRepeatCount;
}

function nactiSkrytaPll() {
  try {
    const value = JSON.parse(localStorage.getItem(HIDDEN_PLL_KEY) || "[]");
    return new Set(Array.isArray(value) ? value.filter(name => typeof name === "string") : []);
  } catch {
    return new Set();
  }
}

function ulozSkrytaPll(names) {
  localStorage.setItem(HIDDEN_PLL_KEY, JSON.stringify([...names]));
}

function jePllSkryte(name) {
  return nactiSkrytaPll().has(name);
}

function ziskejViditelnaPllAlgs() {
  return Object.fromEntries(
    Object.entries(pllAlgs).filter(([name]) => !jePllSkryte(name))
  );
}

function jeTestovaciPll(name) {
  return Boolean(name && Object.prototype.hasOwnProperty.call(pllAlgs, name) && /test/i.test(name));
}

function aktualizujTlacitkoSmazatAlgoritmus() {
  if (!deleteAlgorithmBtn) return;
  const visible = puzzleMode === "pll" && jeTestovaciPll(currentAlgorithmName);
  deleteAlgorithmBtn.hidden = !visible;
  if (visible) {
    deleteAlgorithmBtn.textContent = `Smazat ${currentAlgorithmName}`;
  }
}

function vratAkceVyberuAlgoritmuZPaticky() {
  const modalContent = document.getElementById("modalContent");
  const footer = document.getElementById("pllPickerStickyActions");
  if (!modalContent || !footer) return;

  const closeButton = footer.querySelector("#closeModal");
  if (closeButton) modalContent.appendChild(closeButton);

  // Staré VYBRAT patří k předchozímu otevření PLL pickeru.
  footer.querySelectorAll(".alg-pll-apply-btn").forEach(button => button.remove());
  footer.remove();
  modalContent.classList.remove("pll-picker-v13");
}

function upravPllVyberModalu() {
  const modalContent = document.getElementById("modalContent");
  const list = document.getElementById("algList");
  const closeButton = document.getElementById("closeModal");
  if (!modalContent || !list || !closeButton) return;

  modalContent.classList.add("pll-picker-v13");

  let footer = document.getElementById("pllPickerStickyActions");
  if (!footer) {
    footer = document.createElement("div");
    footer.id = "pllPickerStickyActions";
    modalContent.appendChild(footer);
  }

  const applyButton = list.querySelector(".alg-pll-apply-btn");
  if (applyButton) footer.appendChild(applyButton);
  footer.appendChild(closeButton);

  // Původní wrapper VYBRAT z algMenu už po přesunu nepotřebujeme.
  list.querySelectorAll(".alg-pll-footer").forEach(oldFooter => {
    if (!oldFooter.children.length) oldFooter.remove();
  });
}

function naplanujUpravuPllVyberu() {
  [0, 40, 140].forEach(delay => setTimeout(upravPllVyberModalu, delay));
}


function switchToNormalCubeMode() {
  manualTimerInput?.cancel();
  cubeMode = "normal";
  localStorage.setItem("cubeMode", cubeMode);
  isConnected = true;

  if (btn) btn.style.display = "none";
  if (normalCubeBtn) normalCubeBtn.style.display = "none";
  if (modeButtons) modeButtons.style.display = "none";

  updateModeLabel();
  updateSettingsCubeModeButton();

  if (status) status.innerText = "Normal Cube režim";
  showTrainerDashboard();

  if (puzzleMode === "wca") {
    prepareWcaScramble();
  } else if (stateMsg) {
    stateMsg.innerText = "PŘIPRAVEN";
  }
}


function updateTrainingButtons() {
  if (singleModeBtn) singleModeBtn.classList.toggle("active", trainingMode === "single");
  if (randomModeBtn) randomModeBtn.classList.toggle("active", trainingMode === "random");
  if (sequenceModeBtn) sequenceModeBtn.classList.toggle("active", trainingMode === "sequence");
  updateCompactControlsState();
}

function closeCompactMenus() {
  document.body.classList.remove("puzzle-menu-open", "training-menu-open");
}

function setPuzzleModeLabel(label) {
  if (puzzleModeLabel) puzzleModeLabel.textContent = label;
}

function setTrainingModeLabel(label) {
  if (trainingModeLabel) trainingModeLabel.textContent = label;
}

function updateCompactControlsState() {
  aktualizujOvladaniResetu();
  document.body.classList.toggle("puzzle-wca", puzzleMode === "wca");
  document.body.classList.toggle("puzzle-oll", puzzleMode === "oll");
  document.body.classList.toggle("puzzle-pll", puzzleMode === "pll");

  const puzzleLabel =
    puzzleMode === "oll" ? "OLL" :
    puzzleMode === "pll" ? "PLL" :
    "WCA 3x3";

  setPuzzleModeLabel(puzzleLabel);

  if (puzzleModeMenu) {
    puzzleModeMenu.querySelectorAll("[data-puzzle-mode]").forEach(btn => {
      btn.style.display = btn.dataset.puzzleMode === puzzleMode ? "none" : "";
    });
  }

  if (puzzleMode === "wca") {
    setTrainingModeLabel("Next Scramble");
    if (trainingModeBtn) trainingModeBtn.setAttribute("aria-label", "Next Scramble");
  } else {
    const label =
      trainingMode === "random" ? "Random" :
      trainingMode === "sequence" ? "Pořadí" :
      "Single";
    setTrainingModeLabel(label);
    if (trainingModeBtn) trainingModeBtn.setAttribute("aria-label", "Vybrat trénink");
  }

  aplikujZobrazeniSessionPanelu();
}


function setWcaStopFallbackEnabled(enabled) {
  if (!tpsDiv) return;

  const active = Boolean(enabled);
  const manualReady = !active && puzzleMode === "wca" && cubeMode === "normal" && isConnected;
  tpsDiv.classList.toggle("wca-click-stop", active);
  tpsDiv.classList.toggle("wca-manual-ready", manualReady);

  if (active || manualReady) {
    tpsDiv.setAttribute("role", "button");
    tpsDiv.setAttribute("tabindex", "0");
    const label = manualReady ? "Přidrž čas půl sekundy a uvolni" :
      cubeMode === "normal" ? "Klepnutím kamkoli zastavíš čas" : "Záložní zastavení WCA času";
    tpsDiv.setAttribute("aria-label", label);
    tpsDiv.title = label;
  } else {
    tpsDiv.removeAttribute("role");
    tpsDiv.removeAttribute("tabindex");
    tpsDiv.removeAttribute("aria-label");
    tpsDiv.removeAttribute("title");
  }
}

function prepareWcaLivePattern(scramble) {
  wcaLiveScramble = String(scramble || "").trim();
  wcaLivePattern = null;

  const build = () => {
    if (!wcaLiveScramble || wcaLiveScramble !== String(scramble || "").trim()) return;

    try {
      const solved = createSolvedPattern();
      wcaLivePattern = solved
        ? applyAlgorithm(solved, wcaLiveScramble)
        : null;
    } catch (error) {
      wcaLivePattern = null;
      console.warn("WCA lokální stav se nepodařilo připravit:", error);
    }
  };

  build();

  if (!wcaLivePattern) {
    initCubeEngine()
      .then(build)
      .catch(error => console.warn("WCA engine není připraven:", error));
  }
}

function finishWcaSolve(manual = false, stopTime = performance.now()) {
  if (puzzleMode !== "wca" || !isSolving) return false;

  // Nejprve uložíme celý solve včetně jeho scramble a CFOP dat.
  // Teprve potom vytvoříme nový scramble, ihned a bez pauzy.
  finishSolve(stopTime, manual);
  prepareWcaScramble({ zachovatVysledek: true });
  return true;
}

function applyWcaLiveMove(move, now) {
  if (!wcaLivePattern || puzzleMode !== "wca" || !isSolving) return false;

  try {
    wcaLivePattern = applyAlgorithm(wcaLivePattern, move);
    zaznamenejWcaCfopVzorek(wcaLivePattern, now);

    if (isPatternSolved(wcaLivePattern)) {
      return finishWcaSolve(false, now);
    }
  } catch (error) {
    console.warn("WCA lokální solved check selhal:", error);
    wcaLivePattern = null;
  }

  return false;
}

function prepareWcaScramble({ zachovatVysledek = false } = {}) {
  manualTimerInput?.cancel();
  setWcaStopFallbackEnabled(false);

  const currentFacelets = normalizeWcaFacelets(getCurrentFacelets());
  if (isSolvedFacelets(currentFacelets)) {
    wcaSolvedFacelets = currentFacelets;
  }
  wcaSolvedConfirmations = 0;

  const scramble = generateWcaScramble(20);

  currentAlgorithmName = "WCA 3x3";
  selectedAlg.dataset.algName = "WCA 3x3";
  selectedAlg.dataset.algText = scramble;
  selectedAlg.innerText = "Scramble: " + scramble;
  beginWcaScramble(scramble);
  prepareWcaLivePattern(scramble);

  /* WCA standard orientation: White top, Green front. */
  setTrainerTop("white");
  setTrainerFrontColor("green");

  const editBtn = document.getElementById("editAlgVariantBtn");
  if (editBtn) editBtn.classList.add("hidden");

  wcaScrambleReady = cubeMode === "normal";
  setTrainerPaused(false);
  prepareNext({ zachovatVysledek });
  renderAlgorithmPreview(selectedAlg);
  resetTrainer(selectedAlg);

  stateMsg.innerText = isConnected
    ? (wcaScrambleReady ? "PŘIPRAVEN" : "SCRAMBLE")
    : "CONNECT THE CUBE";
  stateMsg.dataset.wcaState = wcaScrambleReady ? "ready" : "scramble";
  stateMsg.style.color = wcaScrambleReady ? "#00e676" : "#ffe928";
}

function setPuzzleMode(mode) {
  if (mode !== puzzleMode) {
    resetPllErrorRepeatQueue();
    resetPllSequence();
    vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
  }
  puzzleMode = mode;
  setWcaStopFallbackEnabled(false);
  localStorage.setItem("puzzleMode", puzzleMode);

  if (puzzleMode === "wca") {
    closeCompactMenus();
    prepareWcaScramble();
  } else {
    // PLL / OLL se vždy trénují se žlutou nahoře a zelenou vpředu.
    // Tohle je důležité hlavně při návratu z WCA, kde je nahoře bílá.
    setTrainerTop("yellow");
    setTrainerFrontColor("green");
    wcaSolvedConfirmations = 0;
  }

  updateCompactControlsState();
}

function setTrainingMode(mode) {
  if (mode !== "single" && mode !== "random" && mode !== "sequence") return;

  const zmenenRezim = mode !== trainingMode;
  if (zmenenRezim) {
    resetPllErrorRepeatQueue();
    resetPllSequence();
  }

  trainingMode = mode;
  localStorage.setItem("trainingMode", trainingMode);
  updateTrainingButtons();

  // Random i Pořadí používají společný výběr zaškrtnutých PLL.
  if ((trainingMode === "random" || trainingMode === "sequence") && puzzleMode === "pll") {
    pickNextPLL();
  }

  if (zmenenRezim) {
    vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
  }
}

function setupCompactControls() {
  updateCompactControlsState();

  if (puzzleModeBtn) {
    puzzleModeBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      const klikNaSipku = Boolean(e.target.closest(".compact-arrow"));

      if (!klikNaSipku) {
        if (puzzleMode === "pll" && pllBtn) {
          closeCompactMenus();
          pllBtn.click();
          return;
        }

        if (puzzleMode === "oll" && ollBtn) {
          closeCompactMenus();
          ollBtn.click();
          return;
        }
      }

      document.body.classList.toggle("puzzle-menu-open");
      document.body.classList.remove("training-menu-open");
    };
  }

  if (trainingModeBtn) {
    trainingModeBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      if (puzzleMode === "wca") {
        prepareWcaScramble();
        closeCompactMenus();
        return;
      }

      document.body.classList.toggle("training-menu-open");
      document.body.classList.remove("puzzle-menu-open");
    };
  }

  if (puzzleModeMenu) {
    puzzleModeMenu.querySelectorAll("[data-puzzle-mode]").forEach(btn => {
      btn.onclick = e => {
        e.preventDefault();
        e.stopPropagation();

        const mode = btn.dataset.puzzleMode;
        setPuzzleMode(mode);

        if (mode === "pll" && pllBtn) {
          pllBtn.click();
        }

        if (mode === "oll" && ollBtn) {
          ollBtn.click();
        }

        closeCompactMenus();
      };
    });
  }

  if (trainingModeMenu) {
    trainingModeMenu.querySelectorAll("[data-training-mode]").forEach(btn => {
      btn.onclick = e => {
        e.preventDefault();
        e.stopPropagation();

        const mode = btn.dataset.trainingMode;
        if (mode === "single") {
          setTrainingMode("single");
        } else if (mode === "random") {
          setTrainingMode("random");
        } else if (mode === "sequence") {
          setTrainingMode("sequence");
        }

        closeCompactMenus();
      };
    });
  }

  document.addEventListener("pointerdown", e => {
    if (e.target.closest("#compact-controls")) return;
    closeCompactMenus();
  });
}

function setupTrainingButtons() {
  if (singleModeBtn) {
    singleModeBtn.onclick = e => {
      e.stopPropagation();
      setTrainingMode("single");
    };
  }

  if (randomModeBtn) {
    randomModeBtn.onclick = e => {
      e.stopPropagation();
      setTrainingMode("random");
    };
  }

  if (sequenceModeBtn) {
    sequenceModeBtn.onclick = e => {
      e.stopPropagation();
      setTrainingMode("sequence");
    };
  }

  updateTrainingButtons();
}

function setupDevButtons() {
  const devControls = document.getElementById("dev-controls");

  if (!DEV_MODE) {
    if (devControls) devControls.style.display = "none";
    return;
  }

  devCorrect.addEventListener("pointerdown", e => {
    e.stopImmediatePropagation();
    e.preventDefault();

    const move = getExpectedMove();
    if (!move) return;

    commitMove(move, performance.now());
  });

  devWrong.addEventListener("pointerdown", e => {
    e.stopImmediatePropagation();
    e.preventDefault();

    commitMove("F", performance.now());
  });



  devSaveFacelets.addEventListener("click", e => {
  e.stopImmediatePropagation();
  e.preventDefault();
  
  const state = getCurrentCubeState();
  
  if (!state) {
    alert("Nejdřív připoj kostku a počkej na FACELETS.");
    return;
  }
  
  moveBaseState = cloneState(state);
  lastStateSignature = "";
  
  saveBaseCubeState();
  
  status.innerText = "BASE / moveBaseState reset";
});

  devExportMap.addEventListener("click", e => {
  e.stopImmediatePropagation();
  e.preventDefault();
  
  runMapTest();
});
}




function runMapTest() {
  alert("Načteno map: " + getMoveMapCount());
  const baseState = getBaseCubeState();
  const currentState = getCurrentCubeState();

  if (!baseState) {
    alert("Nejdřív klikni BASE.");
    return;
  }

  if (!currentState) {
    alert("Nemám aktuální cubeState.");
    return;
  }

  const signature = makeStateSignature(baseState, currentState);

  if (!signature) {
    alert("Signature je prázdná. Udělej po BASE jeden skutečný tah.");
    return;
  }

  const recognized = recognizeStateMove(signature);

  if (recognized) {
    alert("Rozpoznáno: " + recognized);
    return;
  }

  const move = prompt(
    "Tah neznám.\nSignature:\n" + signature + "\n\nJaký tah jsi udělal?",
    "R"
  );

  if (!move) return;

  saveStateMoveMap(move.toUpperCase(), signature);

  alert("Mapa uložena: " + move.toUpperCase());
}








function setupNavigation() {
  function closeTopMenu() {
    document.body.classList.remove("menu-open");
    if (topMenuWrap) topMenuWrap.classList.remove("open");
  }

  function toggleTopMenu(e) {
    e.preventDefault();
    e.stopPropagation();
    document.body.classList.toggle("menu-open");
    if (topMenuWrap) topMenuWrap.classList.toggle("open", document.body.classList.contains("menu-open"));
  }

  if (topMenuBtn) topMenuBtn.onclick = toggleTopMenu;
  if (globalMenuBtn) globalMenuBtn.onclick = toggleTopMenu;
  if (screenTopMenuBtn) screenTopMenuBtn.onclick = toggleTopMenu;

  if (navResetAttempt) {
    navResetAttempt.onclick = () => {
      closeTopMenu();
      resetujAktualniTrainerPokus();
    };
  }

  if (navSessionPanelToggle) {
    navSessionPanelToggle.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      pllOllSessionPanelEnabled = !pllOllSessionPanelEnabled;
      localStorage.setItem(
        PLL_OLL_SESSION_PANEL_KEY,
        pllOllSessionPanelEnabled ? "1" : "0"
      );

      aplikujZobrazeniSessionPanelu();
      closeTopMenu();
    };
  }

  document.addEventListener("pointerdown", e => {
    if (e.target.closest("#top-menu-btn")) return;
    if (e.target.closest("#globalMenuBtn")) return;
    if (e.target.closest("#screen-top-menu-btn")) return;
    if (e.target.closest("#screen-menu-dropdown")) return;
    closeTopMenu();
  });

  navTimer.onclick = () => {
    closeTopMenu();
    setActiveNav(navTimer);
    showScreen("timer");
  };

  navStats.onclick = () => {
    closeTopMenu();
    setActiveNav(navStats);
    showScreen("stats");
  };

  document.getElementById("nav-session-history").onclick = () => {
    closeTopMenu();
    openSessionHistory();
  };
  document.getElementById("openSessionHistoryStats").onclick = openSessionHistory;

  navSettings.onclick = () => {
    closeTopMenu();
    setActiveNav(navSettings);
    showScreen("settings");
  };

  setActiveNav(navTimer);
  showScreen("timer");
}

function setActiveNav(activeBtn) {
  [navTimer, navStats, navSettings].forEach(btn => {
    btn.classList.remove("active");
  });

  activeBtn.classList.add("active");
}

function showScreen(screen) {
  if (screen !== activeScreen) manualTimerInput?.cancel();
  if (activeScreen === "session" && screen !== "session") sessionHistoryUI?.close();
  activeScreen = screen;
  aktualizujOvladaniResetu();
  document.body.classList.toggle("screen-session", screen === "session");
  document.body.classList.toggle("screen-timer", screen === "timer");
  document.body.classList.toggle("screen-stats", screen === "stats");
  document.body.classList.toggle("screen-settings", screen === "settings");
  document.body.classList.toggle("screen-algstats", screen === "algstats");
  updateScreenTopBar();
  updateSettingsCubeModeButton();

  if (mainLayout) {
    mainLayout.style.display = screen === "timer" ? "grid" : "none";
  }
  if (appScreen) appScreen.style.display = screen === "timer" ? "flex" : "none";
  if (historyPanel) historyPanel.style.display = screen === "timer" ? "block" : "none";
  if (settingsScreen) settingsScreen.style.display = screen === "settings" ? "block" : "none";
  if (statsScreen) statsScreen.style.display = screen === "stats" ? "block" : "none";
  if (algorithmStatsScreen) algorithmStatsScreen.style.display = screen === "algstats" ? "block" : "none";
}

function setupAoPanel() {
  if (!aoPanel || !aoPanelToggle) return;

  const pinned = localStorage.getItem("aoPanelPinned") === "1";
  if (pinned) {
    document.body.classList.add("ao-open", "ao-pinned");
  }

  aoPanelToggle.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    if (document.body.classList.contains("ao-pinned")) return;
    document.body.classList.toggle("ao-open");
  };

  if (aoPinBtn) {
    aoPinBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      const willPin = !document.body.classList.contains("ao-pinned");
      document.body.classList.toggle("ao-pinned", willPin);
      document.body.classList.toggle("ao-open", willPin);
      localStorage.setItem("aoPanelPinned", willPin ? "1" : "0");
    };
  }

  document.addEventListener("pointerdown", e => {
    if (document.body.classList.contains("ao-pinned")) return;
    if (e.target.closest("#ao-panel")) return;
    document.body.classList.remove("ao-open");
  });
}


function setupHistoryPanel() {
  if (!historyPanel || !historyPanelToggle) return;

  const pinned = localStorage.getItem("historyPanelPinned") === "1";
  if (pinned) {
    document.body.classList.add("history-open", "history-pinned");
  }

  historyPanelToggle.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    if (document.body.classList.contains("history-pinned")) return;
    document.body.classList.toggle("history-open");
  };

  if (historyPinBtn) {
    historyPinBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      const willPin = !document.body.classList.contains("history-pinned");
      document.body.classList.toggle("history-pinned", willPin);
      document.body.classList.toggle("history-open", willPin);
      localStorage.setItem("historyPanelPinned", willPin ? "1" : "0");
    };
  }

  document.addEventListener("pointerdown", e => {
    if (document.body.classList.contains("history-pinned")) return;
    if (e.target.closest("#history")) return;
    document.body.classList.remove("history-open");
  });
}

function setupImportExport() {
  function showImportModal() {
    importText.value = "";
    importModal.style.display = "block";
  }

  function showExportModal() {
    exportText.value = JSON.stringify(savedSolves, null, 2);
    exportModal.style.display = "block";
    exportText.select();
  }

  exportHistoryBtn.onclick = showExportModal;
  settingsExportBtn.onclick = showExportModal;

  importHistoryBtn.onclick = showImportModal;
  settingsImportBtn.onclick = showImportModal;

  closeImportBtn.onclick = () => {
    importModal.style.display = "none";
  };

  importModal.onclick = e => {
    if (e.target === importModal) {
      importModal.style.display = "none";
    }
  };

  runImportBtn.onclick = () => {
    try {
      const imported = JSON.parse(importText.value);

      if (!Array.isArray(imported)) {
        showNotice("Import historie", "Neplatný formát souboru.", "danger", "!");
        return;
      }

      migrateSessionHistory(imported);
      vykresliStatistikyRelace();
      refreshAll();
      importModal.style.display = "none";

      showNotice("Import dokončen", "Historie byla úspěšně načtena.", "success", "✓");

    } catch (e) {
      showNotice("Import se nepodařil", "Zkontroluj obsah importovaného souboru.", "danger", "!");
    }
  };

  closeExportBtn.onclick = () => {
    exportModal.style.display = "none";
  };

  copyExportBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(exportText.value);

      const oldText = copyExportBtn.innerText;
      copyExportBtn.innerText = "✅ Zkopírováno";

      setTimeout(() => {
        copyExportBtn.innerText = oldText;
      }, 1500);

    } catch (e) {
      showNotice("Kopírování se nepodařilo", "Prohlížeč nepovolil zápis do schránky.", "danger", "!");
    }
  };

  exportModal.onclick = e => {
    if (e.target === exportModal) {
      exportModal.style.display = "none";
    }
  };
}

function setupCubeButtons() {
  normalCubeBtn.onclick = () => {
    switchToNormalCubeMode();
  };

  btn.onclick = async e => {
    e.stopPropagation();

    try {
      initAudio();
      status.innerText = "Připojuji...";

      trainerPhysicalRecovery.forget();
      await connectCube({
        onMove: move => {
          handleSmartRawMove(move);
        },

        onFacelets: event => {
          faceletCount++;
          lastFaceletsAt = performance.now();

          if (event.facelets) setCurrentFacelets(event.facelets);
          if (event.state) setCurrentCubeState(event.state);
          zpracujFyzickyStavTraineru(event, lastFaceletsAt);

          // PLL AUF: fyzicky složená Smart Cube je autorita.
          // Pokud matematika čeká např. U2, ale kostka je už po první čtvrtotáčce
          // skutečně solved (Ja je typický případ), nesmíme nutit druhou polovinu U2.
          const pllAufJeSlozeny =
            trainerCekaNaPllAuf &&
            chybyPostAuf.length === 0 &&
            puzzleMode === "pll" &&
            cubeMode === "smart" &&
            isSolving &&
            jePllPoAufSlozeny(event.facelets, event.state);

          if (pllAufJeSlozeny && (pendingPllAufHalf || !trainerOcekavanyPllAuf)) {
            trainerOcekavanyPllAuf = "";
            clearPllAufBuffer();
            dokonciPllPoAuf(performance.now());
          }

          /* WCA Smart Cube: po návratu do složeného stavu automaticky zastav čas.
             Vyžadujeme dvě po sobě jdoucí potvrzení, aby starý/stale FACELETS
             packet nezastavil timer omylem hned po prvním tahu. */
          if (puzzleMode === "wca" && isSolving) {
            const normalizedFacelets = normalizeWcaFacelets(event.facelets);
            const solvedByColors = isSolvedFacelets(normalizedFacelets);
            const solvedByBaseline = Boolean(
              wcaSolvedFacelets && normalizedFacelets === wcaSolvedFacelets
            );

            let solvedByState = false;
            if (event.state) {
              try {
                solvedByState = isPatternSolved(
                  createPatternFromGanState(event.state)
                );
              } catch (error) {
                console.warn("WCA solved state check selhal:", error);
              }
            }

            if (solvedByColors || solvedByBaseline || solvedByState) {
              wcaSolvedConfirmations += 1;

              if (wcaSolvedConfirmations >= 2) {
                wcaSolvedConfirmations = 0;
                finishWcaSolve(false, performance.now());
              }
            } else {
              wcaSolvedConfirmations = 0;
            }
          }

          // Automatická BASE jen pro MAP/testování. Trenér jede přes RAW MOVE.
          if (!moveBaseState && event.state) {
            moveBaseState = cloneState(event.state);
            lastStateSignature = "";
          }

          const stateText = isBackToStart() ? " ✅ START" : " 🔄 ZMĚNA";

          status.innerText =
            "FACELETS " + faceletCount + stateText + ":\n" + event.facelets;
        }
      });
      

      isConnected = true;
      cubeMode = "smart";
      localStorage.setItem("cubeMode", cubeMode);

      updateModeLabel();

      btn.style.display = "none";
      normalCubeBtn.style.display = "none";
      modeButtons.style.display = "grid";

      status.innerText = "Připojeno, začni otočením kostky";
      showTrainerDashboard();
      updateSettingsCubeModeButton();

      if (puzzleMode === "wca") {
        prepareWcaScramble();
      } else {
        stateMsg.innerText = "PŘIPRAVEN";
      }

      beep(523, .08);

    } catch (e) {
      status.innerText = "Chyba: " + e.message;
    }
  };
}





function setupAlgorithmButtons() {
  ollBtn.onclick = e => {
    e.preventDefault();
    e.stopPropagation();
    vratAkceVyberuAlgoritmuZPaticky();

    openOLLMenu({
      algList,
      modal,
      selectedAlg,
      ollAlgs,
      onSelect: name => {
        currentAlgorithmName = name;

        selectedAlg.dataset.algName = name;
        selectedAlg.dataset.algText = getActiveOllAlg(name);
        selectedAlg.innerText =
          "Algoritmus: " + selectedAlg.dataset.algText;

        prepareNext();
        setTrainerPaused(false);

        const editBtn = document.getElementById("editAlgVariantBtn");
        if (editBtn) editBtn.classList.remove("hidden");

        clearPendingMove();
        clearSliceMoveBuffer();
        clearGuidedOuterBuffer();
        resetSliceCenter();

        // Výchozí orientace OLL: žlutá nahoře, zelená vpředu.
        setTrainerTop("yellow");
        setTrainerFrontColor("green");

        if (mDebug) {
          mDebug.innerText = "OLL | FRONT: GREEN";
        }

        renderAlgorithmPreview(selectedAlg);
      }
    });
  };
  
  pllBtn.onclick = e => {
    e.stopPropagation();
    
    vratAkceVyberuAlgoritmuZPaticky();

    openPLLMenu({
      algList,
      modal,
      selectedAlg,
      pllAlgs: ziskejViditelnaPllAlgs(),
      randomSelectionMode: trainingMode === "random" || trainingMode === "sequence",
      onSelect: name => {
        currentAlgorithmName = name;
selectedAlg.dataset.algName = name;
selectedAlg.dataset.algText = getActivePllAlg(name);
selectedAlg.innerText = "Algoritmus: " + selectedAlg.dataset.algText;
primaryPllName = name;
primaryPllAlg = selectedAlg.dataset.algText;

prepareNext();
setTrainerPaused(false);
const editBtn = document.getElementById("editAlgVariantBtn");
if (editBtn) editBtn.classList.remove("hidden");
        clearPendingMove();
clearSliceMoveBuffer();
clearGuidedOuterBuffer();
resetSliceCenter();
        setTrainerTop("yellow");
        
        let pllRotation = detectPLLRotationFromFacelets(
          getCurrentFacelets(),
          currentAlgorithmName
          );
          let pllRotationForTrainer = pllRotation;

// TEST: Z-perm ambiguous → ručně zkusíme modrá vpředu = ROT 0.
// Později z toho uděláme tlačítka front barvy.
if (
  currentAlgorithmName === "Z-perm" &&
  window.__pllDebug &&
  window.__pllDebug.manualRotation
) {
  pllRotationForTrainer = 0;
}
        const faceletsNowForDebug = String(getCurrentFacelets() || "");
const pllDbgForDebug = window.__pllDebug || {};

if (moveDebugEnabled) {
  showMoveDebug({
    expected: "PLL ROT: " + pllRotation,
    actual:
  "PATTERN: " + (pllDbgForDebug.detectedPattern || "none") +
  " | ALG: " + currentAlgorithmName +
  " | LEN: " + faceletsNowForDebug.length,
    raw:
      "U: " + faceletsNowForDebug.slice(0, 9) + "\n" +
      "R: " + faceletsNowForDebug.slice(9, 18) + "\n" +
      "F: " + faceletsNowForDebug.slice(18, 27) + "\n" +
      "D: " + faceletsNowForDebug.slice(27, 36) + "\n" +
      "L: " + faceletsNowForDebug.slice(36, 45) + "\n" +
      "B: " + faceletsNowForDebug.slice(45, 54),
    result: "PLL DETECT"
  });
}
        
        
        if (moveDebugEnabled && currentAlgorithmName === "T-perm") {
  const faceletsNow = String(getCurrentFacelets() || "");
  const pllDbg = window.__pllDebug || {};

  showMoveDebug({
    expected: "PLL ROT: " + pllRotation,
    actual: "PATTERN: " + (pllDbg.detectedPattern || "none"),
    raw:
      "U: " + faceletsNow.slice(0, 9) + "\n" +
      "L: " + faceletsNow.slice(36, 45) + "\n" +
      "B: " + faceletsNow.slice(45, 54),
    result: "PLL DETECT"
  });
}
        // Spodní PLL/facelets debug box je vypnutý, aby nepřekrýval timer.
        const oldPllDebugBox = document.getElementById("pllDebugBox");
        if (oldPllDebugBox) oldPllDebugBox.remove();
        
        if (pllRotationForTrainer !== null && pllRotationForTrainer !== undefined) {
  setTrainerRotation(pllRotationForTrainer);
  if (mDebug) mDebug.innerText = "PLL ROT: " + pllRotationForTrainer;
} else {
          
          const frontColor = detectFrontColorFromFacelets(getCurrentFacelets());
          setTrainerFrontColor(frontColor || "green");
          
          if (mDebug) {
            mDebug.innerText = "FRONT fallback: " + (frontColor || "green");
          }
        }
        
        renderAlgorithmPreview(selectedAlg);
        vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
      }
    });

    naplanujUpravuPllVyberu();
  };
  
  closeModal.onclick = e => {
    e.stopPropagation();
    modal.style.display = "none";
  };
  
  modal.onclick = e => {
    if (e.target === modal) {
      modal.style.display = "none";
    }
  };
}



function jeOtevrenyTimerModal() {
  const modals = document.querySelectorAll(".detail-modal, #modal, #algVariantModal, #app-dialog-modal");
  return Array.from(modals).some(el => !el.hidden && getComputedStyle(el).display !== "none");
}

function jeAktivniWcaTimer() {
  return activeScreen === "timer" && puzzleMode === "wca" && isConnected;
}

function lzeRucneSpustitWca() {
  return jeAktivniWcaTimer() && cubeMode === "normal" && !isSolving &&
    wcaScrambleReady && !jeOtevrenyTimerModal();
}

function jePlochaRucnihoStartu(event) {
  const target = event.target;
  if (!target?.closest) return false;
  if (target.closest("#tps")) return true;
  if (event.type === "keydown" && event.key === "Enter") return false;
  // Start z volné plochy, nikoli při procházení historie nebo menu.
  return Boolean(target.closest("#app") || target === document.body || target === document.documentElement) &&
    !target.closest("button, a, input, select, textarea, [contenteditable], [role='button'], #history, #dev-controls, #ao-panel, #screen-menu-dropdown");
}

function setupGlobalControls() {
  if (stateMsg) {
    stateMsg.addEventListener("pointerdown", ovladejTrainerStav, { passive: false });
    stateMsg.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") ovladejTrainerStav(e);
    });
  }

  // Dočasný inline font-size s prioritou important musí přebít i starší
  // mobilní layout s dvojitým ID selektorem a Visual Debug nastavení.
  let puvodniVelikostTimeru = null;
  manualTimerInput = installManualTimerInput({
    target: document,
    lifecycle: window,
    canStart: e => lzeRucneSpustitWca() && jePlochaRucnihoStartu(e),
    isStartAllowed: lzeRucneSpustitWca,
    canStop: e => {
      if (!jeAktivniWcaTimer() || !isSolving) return false;
      const timerOnly = cubeMode === "smart" || (e.type === "keydown" && e.key === "Enter");
      return !timerOnly || Boolean(e.target?.closest?.("#tps"));
    },
    onStart: now => {
      try { initAudio(); } catch {}
      runStartSolve(now);
      tpsDiv.innerText = formatCasRelace(0);
    },
    onStop: now => manualStop(now),
    onHoldChange: phase => {
      // Jediný signál připravenosti: číslice se po půl sekundě zvětší o 8 px.
      // Neměníme text stavu, barvu, rámeček ani rozměry okna timeru.
      if (phase === "ready") {
        if (puvodniVelikostTimeru) return;
        const size = parseFloat(getComputedStyle(tpsDiv).fontSize);
        if (Number.isFinite(size) && size > 0) {
          puvodniVelikostTimeru = {
            value: tpsDiv.style.getPropertyValue("font-size"),
            priority: tpsDiv.style.getPropertyPriority("font-size")
          };
          tpsDiv.style.setProperty("font-size", `${size + 8}px`, "important");
          tpsDiv.dataset.manualHold = "ready";
        }
      } else {
        delete tpsDiv.dataset.manualHold;
        if (puvodniVelikostTimeru) {
          const { value, priority } = puvodniVelikostTimeru;
          if (value) tpsDiv.style.setProperty("font-size", value, priority);
          else tpsDiv.style.removeProperty("font-size");
          puvodniVelikostTimeru = null;
        }
      }
    }
  });

  // Ruční PLL/OLL zachová dosavadní ovládání. Smart Cube se nadále
  // spouští a zastavuje pohybem kostky; ruční WCA fallback je nahoře.
  document.addEventListener("pointerdown", e => {
    if (activeScreen !== "timer" || cubeMode !== "normal" || puzzleMode === "wca" ||
        !e.target.closest("#tps")) return;
    if (!isSolving) runStartSolve(performance.now());
    else manualStop();
  });
  document.addEventListener("keydown", e => {
    if (activeScreen !== "timer" || cubeMode !== "normal" || puzzleMode === "wca" ||
        e.repeat || !["Enter", " "].includes(e.key) || !e.target.closest("#tps")) return;
    e.preventDefault();
    if (!isSolving) runStartSolve(performance.now());
    else manualStop();
  });
}

function setupProfileButtons() {
  settingsClearBtn.onclick = clearHistory;
  clearHistoryBtn.onclick = clearHistory;
  settingsResetProfileBtn.onclick = resetProfile;
}

function isPllAlgorithmName(name) {
  if (!name) return false;
  if (Object.prototype.hasOwnProperty.call(pllAlgs, name)) return true;
  return /-perm$/i.test(name) || /perm/i.test(name);
}

function renderAlgorithmStatsScreen(filter = algorithmStatsFilter) {
  algorithmStatsFilter = filter;
  if (algorithmStatsTitle) {
    algorithmStatsTitle.textContent = filter === "oll" ? "Statistiky OLL" : "Statistiky PLL";
  }
  updateAlgorithmStats();
}

function updateAlgorithmStats() {
  if (!algorithmStatsDiv) return;

  const allStats = getAlgorithmStats(savedSolves);
  const algStats = allStats.filter(a => {
    const isPll = isPllAlgorithmName(a.name);
    return algorithmStatsFilter === "pll" ? isPll : !isPll;
  });

  if (algStats.length === 0) {
    algorithmStatsDiv.innerHTML = `<p class="empty-alg-stats">Zatím žádná data pro ${algorithmStatsFilter === "oll" ? "OLL" : "PLL"}.</p>`;
    return;
  }

  algorithmStatsDiv.innerHTML = algStats.map(a => `
    <div class="stat-card alg-stat-row">
      <h3>${a.name}</h3>
      <div>${a.count}×</div>
      <p>Best: ${a.best.toFixed(2)} s</p>
      <p>Avg: ${a.avg.toFixed(2)} s</p>
    </div>
  `).join("");
}

function updateStatistics() {
  if (savedSolves.length === 0) {
    statsBest.textContent = "-";
    statsBestTPS.textContent = "-";
    statsSolves.textContent = "0";
    statsAvgTPS.textContent = "-";
    statsTotalTime.textContent = "-";
    statsWorst.textContent = "-";
    return;
  }

  const best = Math.min(...savedSolves.map(s => Number(s.time) || 0));
  const bestTPS = Math.max(...savedSolves.map(s => Number(s.tps ?? s.avg ?? 0)));

  const avgTPS =
    savedSolves.reduce((sum, s) => sum + Number(s.tps ?? s.avg ?? 0), 0) /
    savedSolves.length;

  const totalTime =
    savedSolves.reduce((sum, s) => sum + Number(s.time || 0), 0);

  const worst =
    Math.max(...savedSolves.map(s => Number(s.time) || 0));

  statsBest.textContent = best.toFixed(2) + " s";
  statsBestTPS.textContent = bestTPS.toFixed(1);
  statsSolves.textContent = savedSolves.length;
  statsAvgTPS.textContent = avgTPS.toFixed(1);
  statsTotalTime.textContent = totalTime.toFixed(1) + " s";
  statsWorst.textContent = worst.toFixed(2) + " s";
}

function refreshAll() {
  renderHistory(historyList, savedSolves, showSolveDetail);

  updateStats(
    savedSolves,
    statCount,
    statBest,
    statAo3,
    statAo5,
    statAo12,
    statAo100,
    calcAverage
  );

  updateStatistics();
  updateAlgorithmStats();

  if (GAMIFICATION_ENABLED) {
    updateCoach(
      savedSolves,
      getAlgorithmStats,
      coachAlg,
      coachDetail
    );

    updateAchievementList(achievementList, playerProfile);
  }
}

async function resetProfile() {
  const ok = await askUser(
    "Reset profilu",
    "Opravdu vymazat XP, level a všechny odznaky?",
    "danger",
    "Resetovat"
  );
  if (!ok) return;

  playerProfile = {
    xp: 0,
    level: 1,
    streak: 0,
    totalXP: 0,
    achievements: []
  };

  saveProfile(playerProfile);
  resetDailyProgress();

  updateXPUI(playerProfile, playerLevel, xpText, xpFill);
  updateAchievementList(achievementList, playerProfile);
  updateDailyTasks(dailyList);

  showNotice("Profil resetován", "XP, level a odznaky byly vymazány.", "success", "✓");
}

function showAchievement(title) {
  achievementTitle.textContent = title;
  achievementModal.style.display = "block";

  setTimeout(() => {
    achievementModal.style.display = "none";
  }, 2200);
}

function jeRandomPllNavratDoSlozeneZapnuty() {
  return (
    puzzleMode === "pll" &&
    ["single", "random", "sequence"].includes(trainingMode) &&
    typeof window.getRandomPllReturnToSolvedEnabled === "function" &&
    window.getRandomPllReturnToSolvedEnabled()
  );
}

function invertujTahProNavrat(tah) {
  const value = String(tah || "").trim();
  if (!value) return "";
  if (value.endsWith("2")) return value;
  if (value.endsWith("'")) return value.slice(0, -1);
  return value + "'";
}

function normalizujAlgSekvenci(...casti) {
  return casti
    .map(value => String(value || "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function cenaAuf(tah) {
  if (!tah) return 0;
  return String(tah).includes("2") ? 2 : 1;
}

/*
 * Matematika návratu musí počítat STEJNÝ fyzický stav jako Smart Cube trainer.
 * moveTrainer.js celé rotace x/y/z nepovažuje za tah stickerů: pouze si je
 * zapamatuje jako virtuální osu a následující tahy přemapuje. Kdybychom zde
 * poslali např. Ja = "y R' ..." přímo do cubing.js, vyjde jiný stav a chybný
 * PRE/POST-AUF (u Ja typicky U2 místo skutečného U').
 *
 * Tato čistá funkce zrcadlí přesně pořadí mapování v moveTrainer.js:
 * Z -> X -> Y. Rotace samy ze sekvence odstraní.
 */
function prevedAlgoritmusNaFyzickeTahyTraineru(algorithm) {
  const moves = String(algorithm || "").trim().split(/\s+/).filter(Boolean);
  let virtualX = 0;
  let virtualY = 0;
  let virtualZ = 0;

  const xMaps = [
    { U: "U", D: "D", F: "F", B: "B", R: "R", L: "L" },
    { U: "F", D: "B", F: "D", B: "U", R: "R", L: "L" },
    { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" },
    { U: "B", D: "F", F: "U", B: "D", R: "R", L: "L" }
  ];

  const yMaps = [
    { F: "F", R: "R", B: "B", L: "L" },
    { F: "L", R: "F", B: "R", L: "B" },
    { F: "B", R: "L", B: "F", L: "R" },
    { F: "R", R: "B", B: "L", L: "F" }
  ];

  const zMaps = [
    { U: "U", D: "D", R: "R", L: "L", F: "F", B: "B" },
    { U: "R", R: "D", D: "L", L: "U", F: "F", B: "B" },
    { U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" },
    { U: "L", L: "D", D: "R", R: "U", F: "F", B: "B" }
  ];

  function aplikujMapu(move, map) {
    if (!move) return move;
    const face = move[0];
    const suffix = move.slice(1);
    return map[face] ? map[face] + suffix : move;
  }

  const vysledek = [];

  for (const move of moves) {
    if (/^[xyz](?:2|')?$/.test(move)) {
      const base = move[0];
      const suffix = move.slice(1);
      const krok = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;

      if (base === "x") virtualX = (virtualX + krok) % 4;
      if (base === "y") virtualY = (virtualY + krok) % 4;

      // moveTrainer má pro z opačný směr čítače než pro x/y.
      if (base === "z") {
        const zKrok = suffix === "2" ? 2 : suffix === "'" ? 1 : 3;
        virtualZ = (virtualZ + zKrok) % 4;
      }
      continue;
    }

    let physicalMove = move;
    physicalMove = aplikujMapu(physicalMove, zMaps[virtualZ]);
    physicalMove = aplikujMapu(physicalMove, xMaps[virtualX]);
    physicalMove = aplikujMapu(physicalMove, yMaps[virtualY]);
    vysledek.push(physicalMove);
  }

  return vysledek.join(" ");
}

function ziskejPreferovanePllProNavrat() {
  const vybrane = typeof window.getSelectedRandomPllNames === "function"
    ? window.getSelectedRandomPllNames(Object.keys(pllAlgs))
    : [];

  const platne = Array.isArray(vybrane)
    ? vybrane.filter(name =>
        Object.prototype.hasOwnProperty.call(pllAlgs, name) &&
        !jePllSkryte(name)
      )
    : [];

  const vsechny = Object.keys(pllAlgs).filter(name => !/test/i.test(name) && !jePllSkryte(name));

  return [...new Set([...platne, ...vsechny])];
}

/*
 * Matematický návrat do složené:
 * - žádná ruční tabulka Aa↔Ab / Ra↔Rb
 * - vyjdeme z přesného právě provedeného algoritmu na solved kostce
 * - pro každý známý PLL zkusíme nejkratší AUF před + aktivní variantu PLL + AUF po
 * - první řešení s nejnižší cenou je skutečný návrat
 */
function najdiNavratovyPllMatematicky(puvodniNazev, puvodniAlgoritmus) {
  if (!puvodniAlgoritmus) return null;

  const solved = createSolvedPattern();
  if (!solved) return null;

  let stavPoPrvnim;

  try {
    const fyzickyPuvodniAlgoritmus = prevedAlgoritmusNaFyzickeTahyTraineru(puvodniAlgoritmus);
    stavPoPrvnim = applyAlgorithm(solved, fyzickyPuvodniAlgoritmus);
  } catch (error) {
    console.warn("PLL návrat: nepodařilo se vytvořit stav po algoritmu.", error);
    return null;
  }

  const aufs = ["", "U", "U'", "U2"];
  const kandidati = [];
  const poradi = ziskejPreferovanePllProNavrat();

  for (const name of poradi) {
    const algorithm = getActivePllAlg(name);
    if (!algorithm) continue;

    for (const predAuf of aufs) {
      for (const postAuf of aufs) {
        try {
          const fyzickyAlgorithm = prevedAlgoritmusNaFyzickeTahyTraineru(algorithm);
          const sekvence = normalizujAlgSekvenci(predAuf, fyzickyAlgorithm, postAuf);
          const vysledek = applyAlgorithm(stavPoPrvnim, sekvence);

          if (!isPatternSolved(vysledek)) continue;

          kandidati.push({
            name,
            algorithm,
            predAuf,
            postAuf,
            cena: cenaAuf(predAuf) + cenaAuf(postAuf),
            stejnyPripad: name === puvodniNazev
          });
        } catch (error) {
          console.warn("PLL návrat: kandidát selhal:", name, predAuf, postAuf, error);
        }
      }
    }
  }

  if (!kandidati.length) return null;

  kandidati.sort((a, b) => {
    if (a.cena !== b.cena) return a.cena - b.cena;

    const ai = poradi.indexOf(a.name);
    const bi = poradi.indexOf(b.name);
    if (ai !== bi) return ai - bi;

    if (a.stejnyPripad !== b.stejnyPripad) return a.stejnyPripad ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const vybrany = kandidati[0];

  console.info("[PLL NAVRAT]", {
    from: puvodniNazev,
    to: vybrany.name,
    predAuf: vybrany.predAuf || "-",
    postAuf: vybrany.postAuf || "-",
    algorithm: vybrany.algorithm,
    fyzickyAlgorithm: prevedAlgoritmusNaFyzickeTahyTraineru(vybrany.algorithm)
  });

  return vybrany;
}

function dokonciPredAufANastavNavrat() {
  const navrat = cekajiciPllNavratPoPredAuf;
  if (!navrat) return false;

  cekajiciPllNavratPoPredAuf = null;
  chybyPredAuf = [];
  clearPllAufBuffer();

  return nastavPllProTrenink(
    navrat.name,
    navrat.algorithm,
    {
      navrat: true,
      postAuf: navrat.postAuf || ""
    }
  );
}

function zpracujPredAufNavratu(move) {
  const navrat = cekajiciPllNavratPoPredAuf;
  if (!navrat) return false;

  move = normalizeMove(move);
  if (!move) return true;

  if (chybyPredAuf.length > 0) {
    const vysledek = reduceCorrectionMove(chybyPredAuf, move, jeKorekceIdentita);
    if (stateMsg) {
      stateMsg.innerText = vysledek === "corrected"
        ? `OPRAVENO • AUF ${navrat.predAuf}`
        : "VRACEJ CHYBU";
      stateMsg.dataset.trainerState = vysledek === "corrected" ? "pre-auf" : "wrong-pre-auf";
      stateMsg.style.color = "#ffe928";
    }
    if (vysledek === "corrected") beep(523, .05);
    return true;
  }

  if (move !== navrat.predAuf) {
    chybyPredAuf.push(move);

    if (stateMsg) {
      stateMsg.innerText = "CHYBA – VRAŤ TAH";
      stateMsg.dataset.trainerState = "wrong-pre-auf";
      stateMsg.style.color = "red";
    }

    registrujPllChybuProOpakovani();
    beep(660, .09);
    return true;
  }

  beep(523, .05);
  dokonciPredAufANastavNavrat();
  return true;
}

function nastavPllProTrenink(name, algorithm, { navrat = false, postAuf = "" } = {}) {
  if (!name || !algorithm) return false;

  setTrainerTop("yellow");
  setTrainerFrontColor("green");

  currentAlgorithmName = name;
  selectedAlg.dataset.algName = name;
  selectedAlg.dataset.algText = algorithm;
  selectedAlg.innerText = "Algoritmus: " + algorithm;

  prepareNext();
  trainerOcekavanyPllAuf = navrat ? String(postAuf || "") : "";

  if (!navrat) {
    primaryPllName = name;
    primaryPllAlg = algorithm;
  }

  selectedAlg.dataset.trainerRenderKey = "";
  renderAlgorithmPreview(selectedAlg);
  resetTrainer(selectedAlg);
  setTrainerPaused(false);

  // Hlasový coach: hlásí pouze automaticky zvolené PLL v Random/Pořadí.
  // Při návratu do složené navíc řekne „Návrat“, aby nebylo nutné sledovat displej.
  if (trainingMode === "random" || trainingMode === "sequence") {
    hlasAlgoritmus(name, { navrat });
  }

  if (navrat && stateMsg) {
    stateMsg.innerText = "NÁVRAT DO SLOŽENÉ";
    stateMsg.dataset.trainerState = "return";
    stateMsg.style.color = "yellow";
  }

  return true;
}

function ziskejPllPoolProTrenink() {
  const vsechnyViditelne = Object.keys(pllAlgs).filter(name => !jePllSkryte(name));
  const vybraneNazvy = typeof window.getSelectedRandomPllNames === "function"
    ? window.getSelectedRandomPllNames(vsechnyViditelne)
    : [];

  const vybrane = new Set(
    Array.isArray(vybraneNazvy)
      ? vybraneNazvy.filter(name =>
          Object.prototype.hasOwnProperty.call(pllAlgs, name) &&
          !jePllSkryte(name)
        )
      : []
  );

  // Pořadí je vždy podle skutečného pořadí PLL v databázi/menu, ne podle toho,
  // v jakém pořadí uživatel checkboxy naklikal.
  const platneVybrane = vsechnyViditelne.filter(name => vybrane.has(name));
  return platneVybrane.length > 0 ? platneVybrane : vsechnyViditelne;
}

function ziskejPllProOpakovaniPoChybe() {
  if (
    pllErrorRepeatRemaining > 0 &&
    pllErrorRepeatTarget &&
    Object.prototype.hasOwnProperty.call(pllAlgs, pllErrorRepeatTarget) &&
    !jePllSkryte(pllErrorRepeatTarget)
  ) {
    const name = pllErrorRepeatTarget;
    pllErrorRepeatRemaining -= 1;
    if (pllErrorRepeatRemaining < 0) pllErrorRepeatRemaining = 0;
    return name;
  }

  return "";
}

function pickRandomPLL() {
  const names = ziskejPllPoolProTrenink();
  if (names.length === 0) return;

  const repeatName = ziskejPllProOpakovaniPoChybe();
  const randomName = repeatName || names[Math.floor(Math.random() * names.length)];
  const randomAlg = getActivePllAlg(randomName);

  randomPllFazeNavratu = false;
  nastavPllProTrenink(randomName, randomAlg, { navrat: false });
}

function pickSequentialPLL() {
  const names = ziskejPllPoolProTrenink();
  if (names.length === 0) return;

  const repeatName = ziskejPllProOpakovaniPoChybe();
  let name = repeatName;

  if (!name) {
    if (pllSequenceIndex >= names.length) pllSequenceIndex = 0;
    name = names[pllSequenceIndex];
    pllSequenceIndex = (pllSequenceIndex + 1) % names.length;
  }

  const algorithm = getActivePllAlg(name);
  randomPllFazeNavratu = false;
  nastavPllProTrenink(name, algorithm, { navrat: false });
}

function pickNextPLL() {
  if (trainingMode === "sequence") {
    pickSequentialPLL();
    return;
  }

  pickRandomPLL();
}

function pripravNavratDoSlozene() {
  const puvodniNazev = currentAlgorithmName;
  const puvodniAlgoritmus = selectedAlg?.dataset?.algText || getActivePllAlg(puvodniNazev);
  if (!puvodniNazev || !puvodniAlgoritmus) return false;

  const navratovy = najdiNavratovyPllMatematicky(puvodniNazev, puvodniAlgoritmus);

  if (!navratovy?.algorithm) {
    console.warn("[PLL NAVRAT] Matematický návrat nebyl nalezen.", {
      puvodniNazev,
      puvodniAlgoritmus
    });
    return false;
  }

  randomPllFazeNavratu = true;

  if (navratovy.predAuf) {
    prepareNext();
    clearPllAufBuffer();
    cekajiciPllNavratPoPredAuf = { ...navratovy };
    chybyPredAuf = [];

    if (stateMsg) {
      stateMsg.innerText = `AUF ${navratovy.predAuf} → ${navratovy.name}`;
      stateMsg.dataset.trainerState = "pre-auf";
      stateMsg.style.color = "#ffe928";
    }

    return true;
  }

  cekajiciPllNavratPoPredAuf = null;
  chybyPredAuf = [];

  return nastavPllProTrenink(
    navratovy.name || puvodniNazev,
    navratovy.algorithm,
    {
      navrat: true,
      postAuf: navratovy.postAuf || ""
    }
  );
}

function prepareNextTrainerRun() {
  // Návrat do složené je dostupný ve všech PLL režimech, včetně Single.
  if (jeRandomPllNavratDoSlozeneZapnuty()) {
    if (!randomPllFazeNavratu) {
      if (pripravNavratDoSlozene()) return;
    } else {
      randomPllFazeNavratu = false;

      // Single se po dokončení návratu musí vrátit k původně zvolenému PLL,
      // ne zůstat na návratovém algoritmu.
      if (trainingMode === "single") {
        const name = primaryPllName || currentAlgorithmName;
        const algorithm = primaryPllAlg || (name ? getActivePllAlg(name) : "");
        if (name && algorithm) {
          nastavPllProTrenink(name, algorithm, { navrat: false });
          return;
        }
      }
    }
  }

  if (trainingMode === "random" || trainingMode === "sequence") {
    pickNextPLL();
    return;
  }

  randomPllFazeNavratu = false;
  resetTrainer(selectedAlg);
  prepareNext();
}

/*
 * Po chybě necháváme stejný algoritmus.
 * Platí to i pro návratovou fázi – chyba nikdy nepřeskočí na nový Random PLL.
 */
function restartCurrentTrainerRun() {
  resetTrainer(selectedAlg);
  prepareNext();
  renderAlgorithmPreview(selectedAlg);
  setTrainerPaused(false);

  if (randomPllFazeNavratu && stateMsg) {
    stateMsg.innerText = "NÁVRAT DO SLOŽENÉ";
    stateMsg.style.color = "yellow";
  }
}

function prepareNext({ zachovatVysledek = false } = {}) {
  trainerPhysicalRecovery.resetAttempt();
  trainerLastPartialEvent = null;
  pllStartPattern = null;
  trainerCekaNaPllAuf = false;
  trainerOcekavanyPllAuf = "";
  chybyPostAuf = [];
  clearPendingMove();
  clearSliceMoveBuffer();
  clearGuidedOuterBuffer();
  clearPllAufBuffer();
  resetSliceCenter();

  seq = [];
  moveTimes = [];
  tpsHistory = [];
  totalMoves = 0;
  maxTPS = 0;
  longestPause = 0;
  pendingMove = null;

  // Při plynulém Single drill zůstane poslední čas a TPS viditelný,
  // ale kontrola dalšího algoritmu je připravena už teď.
  if (zachovatVysledek) {
    if (stateMsg) {
      stateMsg.dataset.trainerState = "ready";
    }
    return;
  }

  resetStatsUI({
    notation,
    stateMsg,
    tpsDiv,
    timeVal,
    movesVal,
    avgVal,
    maxVal,
    pauseVal,
    isConnected
  });

  clearCanvas(ctx, canvas);
}

function normalizeMove(move) {
  if (move == null) return "";

  return String(move)
    .trim()
    .replace(/\s+/g, "")
    .replace("’", "'");
}

function isSmallFWideNotation(move) {
  return /^(?:f|Fw)(?:2|')?$/.test(normalizeMove(move));
}

function clearPendingMove() {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }

  pendingMove = null;
  pendingMoveTime = 0;
}

function baseFace(move) {
  return String(move).replace("2", "").replace("'", "");
}

function direction(move) {
  return String(move).includes("'") ? -1 : 1;
}

function makeDoubleMove(move) {
  return baseFace(move) + "2";
}

function getCurrentAlgorithmText() {
  if (currentAlgorithmName && pllAlgs[currentAlgorithmName]) {
    return getActivePllAlg(currentAlgorithmName);
  }

  if (currentAlgorithmName && ollAlgs[currentAlgorithmName]) {
    return getActiveOllAlg(currentAlgorithmName);
  }

  if (puzzleMode === "wca") {
    return selectedAlg?.dataset?.algText || "";
  }

  const text = selectedAlg ? (selectedAlg.innerText || "") : "";
  const parts = text.split(":");
  return parts[1] ? parts[1].trim() : "";
}






function selectedAlgorithmUsesSlice() {
  return /(^|\s)[MES](?:2|'|\s|$)/.test(selectedAlg?.dataset?.algText || getCurrentAlgorithmText());
}

function isSliceNotationMove(move) {
  return /^[MES](?:2|')?$/.test(normalizeMove(move));
}

function resetSliceCenter() {
  sliceCenter = [0, 1, 2, 3, 4, 5];
}

function clearSliceMoveBuffer() {
  if (pendingSliceTimer) {
    clearTimeout(pendingSliceTimer);
    pendingSliceTimer = null;
  }
  pendingSliceRaw = null;
}

function clearGuidedOuterBuffer() {
  if (pendingGuidedOuterTimer) {
    clearTimeout(pendingGuidedOuterTimer);
    pendingGuidedOuterTimer = null;
  }
  pendingGuidedOuter = null;
}

function clearPllAufBuffer() {
  if (pendingPllAufHalfTimer) {
    clearTimeout(pendingPllAufHalfTimer);
    pendingPllAufHalfTimer = null;
  }
  pendingPllAufHalf = null;
}

function getMoveSuffix(move) {
  move = normalizeMove(move);
  if (move.endsWith("2")) return "2";
  if (move.endsWith("'")) return "'";
  return "";
}

function getMovePow(move) {
  const suffix = getMoveSuffix(move);
  return " 2'".indexOf(suffix || " ") % 3;
}

function logicalOuterMove(rawMove) {
  rawMove = normalizeMove(rawMove);
  const rawFace = rawMove.charAt(0);
  const rawAxis = "URFDLB".indexOf(rawFace);
  if (rawAxis < 0) return rawMove;

  const logicalAxis = sliceCenter.indexOf(rawAxis);
  if (logicalAxis < 0) return rawMove;

  return "URFDLB".charAt(logicalAxis) + getMoveSuffix(rawMove);
}

function rotateSliceCenter(axisM, powM) {
  // Stejný princip jako csTimer getPrettyMoves(): po slice tahu se změní
  // orientační rámec středů. Díky tomu následné U po M neskočí jako D/U'.
  for (let p = 0; p < powM + 1; p++) {
    const next = [];
    for (let c = 0; c < 6; c++) {
      next[c] = sliceCenter[SLICE_CENTER_ROT[axisM][c]];
    }
    sliceCenter = next;
  }
}

function tryMakeSliceMove(rawA, rawB) {
  const a = logicalOuterMove(rawA);
  const b = logicalOuterMove(rawB);
  
  const axis = "URFDLB".indexOf(a.charAt(0));
  const axis2 = "URFDLB".indexOf(b.charAt(0));
  
  if (axis < 0 || axis2 < 0) return null;
  
  const pow = getMovePow(a);
  const pow2 = getMovePow(b);
  
  if (axis !== axis2 && axis % 3 === axis2 % 3 && pow + pow2 === 2) {
    const axisM = axis % 3;
    let powM = (pow - 1) * [1, 1, -1, -1, -1, 1][axis] + 1;
    
    // MG3i / GAN má M směr opačně proti tomu, co nám tady vyšlo.
    // R' + L má být M, ne M'.
    if (axisM === 1) {
      if (powM === 0) {
        powM = 2;
      } else if (powM === 2) {
        powM = 0;
      }
    }
    
    const move = "URFDLBEMS".charAt(axisM + 6) + " 2'".charAt(powM);
    
    rotateSliceCenter(axisM, powM);
    
    return move.trim();
  }
  
  return null;
}

function moveAxisGroup(move) {
  move = normalizeMove(move);
  const axis = "URFDLB".indexOf(move.charAt(0));
  return axis < 0 ? -1 : axis % 3;
}

function rawMatchesExpectedAxis(rawMove, expectedMove) {
  const expectedGroup = moveAxisGroup(expectedMove);
  if (expectedGroup < 0) return false;

  const rawGroup = moveAxisGroup(rawMove);
  const logicalGroup = moveAxisGroup(logicalOuterMove(rawMove));

  return rawGroup === expectedGroup || logicalGroup === expectedGroup;
}

function handleGuidedOuterMove(rawMove, expectedMove) {
  rawMove = normalizeMove(rawMove);
  expectedMove = normalizeMove(expectedMove);

  if (!rawMove || !expectedMove) return;

  const expectedBase = baseFace(expectedMove);
  if (!"URFDLB".includes(expectedBase)) {
    handleRawMove(logicalOuterMove(rawMove));
    return;
  }

  const now = performance.now();

  if (!rawMatchesExpectedAxis(rawMove, expectedMove)) {
    // Pokud už máme první polovinu očekávaného dvojtahu a uživatel místo
    // druhé poloviny otočí jinou osu, první tah nesmíme zahodit. Nejdřív ho
    // necháme trainer označit jako chybu a hned potom zpracujeme aktuální tah.
    const prvniPulTah = pendingGuidedOuter;
    clearGuidedOuterBuffer();

    if (expectedMove.endsWith("2") && prvniPulTah?.rawMove) {
      commitMove(logicalOuterMove(prvniPulTah.rawMove), prvniPulTah.time);
      commitMove(logicalOuterMove(rawMove), now);
      return;
    }

    handleRawMove(logicalOuterMove(rawMove));
    return;
  }

  if (!expectedMove.endsWith("2")) {
    clearGuidedOuterBuffer();
    commitMove("=" + expectedMove, now);
    return;
  }

  // Nezahodit první půltah, pokud dorazil před celým dvojtahem.
  if (getMoveSuffix(rawMove) === "2") {
    const prvni = pendingGuidedOuter;
    clearGuidedOuterBuffer();
    if (prvni) {
      commitMove(logicalOuterMove(prvni.rawMove), prvni.time);
      commitMove(logicalOuterMove(rawMove), now);
      return;
    }
    if (stateMsg?.dataset?.trainerState === "partial-double") {
      stateMsg.innerText = "SKLÁDÁŠ..";
      stateMsg.dataset.trainerState = "running";
      stateMsg.style.color = "#00e676";
    }
    commitMove("=" + expectedMove, now);
    return;
  }

  if (pendingGuidedOuter) {
    const prvniPulTah = pendingGuidedOuter;
    const stejnaFyzickaStena =
      baseFace(prvniPulTah.rawMove) === baseFace(rawMove);
    const stejnySmer =
      getMoveSuffix(prvniPulTah.rawMove) === getMoveSuffix(rawMove);

    clearGuidedOuterBuffer();

    if (stejnaFyzickaStena && stejnySmer) {
      // Dvojtah nemá tvrdý časový limit. Pomalé U + U je pořád U2.
      if (stateMsg?.dataset?.trainerState === "partial-double") {
        stateMsg.innerText = "SKLÁDÁŠ..";
        stateMsg.dataset.trainerState = "running";
        stateMsg.style.color = "#00e676";
      }
      commitMove("=" + expectedMove, now);
      return;
    }

    // Korekci porovnáváme v témže souřadném rámci jako první chybný tah.
    commitMove(logicalOuterMove(prvniPulTah.rawMove), prvniPulTah.time);
    commitMove(logicalOuterMove(rawMove), now);
    return;
  }

  // První polovina U2/R2/... Zůstane uložená bez časového limitu.
  // Po krátké chvíli pouze zobrazíme nápovědu, buffer ale NEZAHODÍME.
  pendingGuidedOuter = { expected: expectedMove, rawMove, time: now };
  pendingGuidedOuterTimer = setTimeout(() => {
    pendingGuidedOuterTimer = null;

    if (!pendingGuidedOuter || pendingGuidedOuter.expected !== expectedMove) return;

    if (mDebug) {
      mDebug.innerText = "Čekám na 2. část " + expectedMove;
    }

    if (stateMsg && !trainerPaused) {
      stateMsg.innerText = "DOKONČI " + expectedMove;
      stateMsg.dataset.trainerState = "partial-double";
      stateMsg.style.color = "#ffe928";
    }
  }, SLICE_DOUBLE_MOVE_WINDOW);

  if (mDebug) {
    mDebug.innerText = "1/2 pro " + expectedMove;
  }
}

function flushSlicePendingRaw() {
  if (!pendingSliceRaw) return;

  const item = pendingSliceRaw;
  clearSliceMoveBuffer();
  handleRawMove(logicalOuterMove(item.move));
}
function showMoveDebug(info = {}) {
  let box = document.getElementById("moveDebugBox");
  
  if (!box) {
    box = document.createElement("div");
    box.id = "moveDebugBox";
    document.body.appendChild(box);
  }
  
  if (!moveDebugEnabled) {
    box.style.display = "none";
    return;
  }
  
  box.style.display = "block";
  box.style.position = "fixed";
box.style.left = "10px";
box.style.top = "80px";
box.style.right = "auto";
box.style.bottom = "auto";
box.style.width = "260px";
box.style.maxWidth = "calc(100vw - 20px)";
box.style.maxHeight = "45vh";
box.style.overflow = "auto";
box.style.zIndex = "99999";
box.style.background = "rgba(0,0,0,0.88)";
box.style.color = "#fff";
box.style.border = "1px solid #00e676";
box.style.borderRadius = "10px";
box.style.padding = "10px";
box.style.fontSize = "15px";
box.style.lineHeight = "19px";
box.style.whiteSpace = "pre-line";
  
  box.innerText =
  "DEBUG TAH\n" +
  "ROT: " + getTrainerRotation() + "\n" +
  "OČEKÁVÁ: " + (info.expected || "-") + "\n" +
  "PŘIŠLO: " + (info.actual || "-") + "\n" +
  "RAW: " + (info.raw || "-") + "\n" +
  "VÝSLEDEK: " + (info.result || "-");
}



function zpracujSmartAufDvojtah(rawMove, expectedMove) {
  rawMove = normalizeMove(rawMove);
  expectedMove = normalizeMove(expectedMove);
  if (!rawMove || !expectedMove || !expectedMove.endsWith("2")) return false;

  const now = performance.now();
  const logicalMove = normalizeMove(logicalOuterMove(rawMove));
  const expectedGroup = moveAxisGroup(expectedMove);
  const rawGroup = moveAxisGroup(rawMove);
  const logicalGroup = moveAxisGroup(logicalMove);

  // AUF je samostatná fáze: zahodíme případný starý dvojtah z algoritmu.
  clearGuidedOuterBuffer();
  clearPendingMove();

  // Celý dvojtah nesmí smazat dříve zachycenou čtvrtotáčku.
  if (getMoveSuffix(rawMove) === "2") {
    const prvni = pendingPllAufHalf;
    clearPllAufBuffer();
    if (prvni) {
      commitMove(prvni.logicalMove || prvni.rawMove, prvni.time);
      commitMove(logicalMove || rawMove, now);
    } else {
      commitMove("=" + expectedMove, now);
    }
    return true;
  }

  // Jiná osa není část AUF U2. Pokud už byla rozdělaná první půlka,
  // pošleme ji i aktuální tah do AUF korekce ve správném pořadí.
  if (expectedGroup < 0 || (rawGroup !== expectedGroup && logicalGroup !== expectedGroup)) {
    const prvni = pendingPllAufHalf;
    clearPllAufBuffer();

    if (prvni?.logicalMove) {
      commitMove(prvni.logicalMove, prvni.time);
    }
    commitMove(logicalMove || rawMove, now);
    return true;
  }

  if (pendingPllAufHalf) {
    const prvni = pendingPllAufHalf;
    clearPllAufBuffer();

    const stejnaFyzickaStena = baseFace(prvni.rawMove) === baseFace(rawMove);
    const stejnySmer = getMoveSuffix(prvni.rawMove) === getMoveSuffix(rawMove);

    if (stejnaFyzickaStena && stejnySmer) {
      commitMove("=" + expectedMove, now);
      return true;
    }

    // Např. U + U' není U2. Oba tahy zpracuje AUF correction stack.
    commitMove(prvni.logicalMove || prvni.rawMove, prvni.time);
    commitMove(logicalMove || rawMove, now);
    return true;
  }

  pendingPllAufHalf = {
    rawMove,
    logicalMove: logicalMove || rawMove,
    expectedMove,
    time: now
  };

  // Když Smart Cube už po první čtvrtotáčce hlásí solved, je skutečný stav
  // důležitější než předpočítané U2. Kontrolujeme jen čerstvý FACELETS/state,
  // aby starý solved packet z minulého pokusu nemohl solve ukončit omylem.
  const kontrolovanyAufPulTah = pendingPllAufHalf;
  naplanujTrainerPrechod(() => {
    if (trainerPaused || pendingPllAufHalf !== kontrolovanyAufPulTah) return;

    const faceletsJsouCerstve = lastFaceletsAt >= now - 120;
    if (faceletsJsouCerstve && jePllPoAufSlozeny()) {
      trainerOcekavanyPllAuf = "";
      clearPllAufBuffer();
      dokonciPllPoAuf(performance.now());
    }
  }, 90);

  // Žádný hard timeout: text je jen nápověda, první čtvrtotáčka zůstává uložená.
  pendingPllAufHalfTimer = setTimeout(() => {
    pendingPllAufHalfTimer = null;
    if (!pendingPllAufHalf || pendingPllAufHalf.expectedMove !== expectedMove) return;

    if (stateMsg && !trainerPaused) {
      stateMsg.innerText = `AUF ${expectedMove} • 1/2 – DOKONČI`;
      stateMsg.dataset.trainerState = "partial-double";
      stateMsg.style.color = "#ffe928";
    }
  }, DOUBLE_MOVE_WINDOW);

  return true;
}

function zpracujSmartAufTah(rawMove, expectedMove) {
  rawMove = normalizeMove(rawMove);
  expectedMove = normalizeMove(expectedMove);

  if (!rawMove || !expectedMove) return false;

  const logicalMove = normalizeMove(logicalOuterMove(rawMove));

  // Při vracení chyby je důležitý skutečný tah, nikoli očekávaný AUF.
  // Opravu dvojtahu může kostka poslat jako dvě čtvrtotáčky.
  if (chybyPredAuf.length || chybyPostAuf.length) {
    clearPllAufBuffer();
    clearGuidedOuterBuffer();
    clearPendingMove();
    commitMove(logicalMove || rawMove, performance.now());
    return true;
  }

  const expectedGroup = moveAxisGroup(expectedMove);
  const rawGroup = moveAxisGroup(rawMove);
  const logicalGroup = moveAxisGroup(logicalMove);

  // AUF U/U'/U2 se na GAN kostce při žluté nahoře může hlásit jako D/D'/D2.
  // Proto porovnáváme osu U-D, ne doslovné písmeno stěny. Směr ale zachováme,
  // aby U nebylo omylem přijato jako U'.
  if (expectedGroup < 0 || (rawGroup !== expectedGroup && logicalGroup !== expectedGroup)) {
    // Při odbočení z rozdělaného AUF U2 nezahodíme první půltah.
    const prvni = pendingPllAufHalf;
    clearPllAufBuffer();
    if (prvni) commitMove(prvni.logicalMove || prvni.rawMove, prvni.time);
    commitMove(logicalMove || rawMove, performance.now());
    return true;
  }

  if (!expectedMove.endsWith("2")) {
    // Jednootáčkový AUF nesmí zdědit žádný rozdělaný U2/R2 buffer.
    clearPllAufBuffer();
    clearGuidedOuterBuffer();
    clearPendingMove();

    const expectedSuffix = getMoveSuffix(expectedMove);
    const rawSuffix = getMoveSuffix(rawMove);
    const logicalSuffix = getMoveSuffix(logicalMove);

    if (rawSuffix !== expectedSuffix && logicalSuffix !== expectedSuffix) {
      commitMove(logicalMove || rawMove, performance.now());
      return true;
    }

    // '=' říká traineru: fyzická osa sedí, použij logický tah zobrazený uživateli.
    commitMove("=" + expectedMove, performance.now());
    return true;
  }

  // AUF U2 má vlastní buffer oddělený od běžných dvojtahů algoritmu.
  return zpracujSmartAufDvojtah(rawMove, expectedMove);
}

function zpracujTrainerDvojtahBezLimitu(rawMove, labelMove = "") {
  rawMove = normalizeMove(rawMove);
  if (!rawMove) return;

  const now = performance.now();
  clearPendingMove();

  // Přímý dvojtah nesmí zahodit předcházející rozdělanou čtvrtotáčku.
  if (getMoveSuffix(rawMove) === "2") {
    const prvni = pendingGuidedOuter;
    clearGuidedOuterBuffer();
    if (prvni) {
      commitMove(prvni.rawMove, prvni.time);
      commitMove(rawMove, now);
      return;
    }
    if (stateMsg?.dataset?.trainerState === "partial-double") {
      stateMsg.innerText = "SKLÁDÁŠ..";
      stateMsg.dataset.trainerState = "running";
      stateMsg.style.color = "#00e676";
    }
    commitMove(rawMove, now);
    return;
  }

  if (pendingGuidedOuter) {
    const prvni = pendingGuidedOuter;
    clearGuidedOuterBuffer();

    const stejnaStena = baseFace(prvni.rawMove) === baseFace(rawMove);
    const stejnySmer = getMoveSuffix(prvni.rawMove) === getMoveSuffix(rawMove);

    if (stejnaStena && stejnySmer) {
      // ŽÁDNÝ časový limit: U + U je U2 i když mezi tahy byla delší pauza.
      if (stateMsg?.dataset?.trainerState === "partial-double") {
        stateMsg.innerText = "SKLÁDÁŠ..";
        stateMsg.dataset.trainerState = "running";
        stateMsg.style.color = "#00e676";
      }
      commitMove(makeDoubleMove(rawMove), now);
      return;
    }

    if (stateMsg?.dataset?.trainerState === "partial-double") {
      stateMsg.innerText = "SKLÁDÁŠ..";
      stateMsg.dataset.trainerState = "running";
      stateMsg.style.color = "#00e676";
    }

    // Dvě různé čtvrtotáčky nejsou dvojtah. Obě pošleme do traineru přesně
    // v pořadí, v jakém fyzicky proběhly. První může vytvořit chybu a druhá ji
    // může hned vrátit (např. U + U').
    commitMove(prvni.rawMove, prvni.time);
    commitMove(rawMove, now);
    return;
  }

  // První polovina dvojtahu čeká BEZ timeoutu na druhou polovinu.
  pendingGuidedOuter = {
    mode: "trainer-double",
    expected: labelMove,
    rawMove,
    time: now
  };

  // Timer pouze zobrazí nápovědu. Tah se po jeho vypršení NESMÍ commitnout
  // jako samostatná chyba – právě to dříve rozbíjelo pomalejší U2/R2.
  pendingGuidedOuterTimer = setTimeout(() => {
    pendingGuidedOuterTimer = null;
    if (!pendingGuidedOuter || pendingGuidedOuter.mode !== "trainer-double") return;

    if (stateMsg && !trainerPaused) {
      stateMsg.innerText = "DOKONČI " + (labelMove || "DVOJTAH");
      stateMsg.dataset.trainerState = "partial-double";
      stateMsg.style.color = "#ffe928";
    }
  }, DOUBLE_MOVE_WINDOW);
}

function handleSmartRawMove(move) {
  // Sledujeme fyzický stav i při pauze, bez zasahování do času nebo WCA.
  move = normalizeMove(move);
  const rawNow = performance.now();
  const physicalBefore = puzzleMode !== "wca"
    ? trainerPhysicalRecovery.recordMove(move, rawNow)
    : (trainerPhysicalRecovery.forget(), null);
  if (trainerPaused) {
    return;
  }
  window.__smartInCount = (window.__smartInCount || 0) + 1;

if (mDebug) {
  mDebug.innerText =
    "SMART IN #" + window.__smartInCount + "\n" +
    "MOVE: " + move;
}
  window.__lastRawDebug = String(move || "");
  
  move = normalizeMove(move);
  if (!move) return;

  // V21 – WCA musí být úplně oddělené od PLL/OLL moveTraineru.
  // Po přepnutí z PLL/OLL mohl v moveTraineru zůstat starý expected tah
  // (typicky L2/U2/R2). handleSmartRawMove pak WCA tah omylem chytil
  // do trainer double-bufferu a zobrazil „DOKONČI L2“, i když WCA
  // scramble čekal úplně jiný tah.
  //
  // WCA má vlastní tolerantní kontrolu dvojtahů/chyb ve wcaTrainer.js,
  // proto všechny Smart Cube tahy pošleme rovnou do commitMove() a
  // předtím zrušíme pouze zbytky PLL/OLL bufferů. WCA partial/error stav
  // tím nemažeme – ten žije samostatně uvnitř wcaTrainer.js.
  if (puzzleMode === "wca" && cubeMode === "smart") {
    clearPendingMove();
    clearSliceMoveBuffer();
    clearGuidedOuterBuffer();
    clearPllAufBuffer();
    resetSliceCenter();

    commitMove(move, performance.now());
    return;
  }

  // PRE/POST-AUF je mimo běžnou sekvenci algoritmu, takže getExpectedMove() je zde
  // prázdné. Kdybychom tah poslali běžnou cestou, fyzické U' se při žluté nahoře
  // může z GANu hlásit jako D' a přímé porovnání by falešně zahlásilo chybu.
  // V AUF fázi proto používáme stejnou osu-logiku jako trainer.
  const expectedAufMove =
    (trainerCekaNaPllAuf && trainerOcekavanyPllAuf)
      ? trainerOcekavanyPllAuf
      : (cekajiciPllNavratPoPredAuf?.predAuf || "");

  if (
    expectedAufMove &&
    puzzleMode === "pll" &&
    cubeMode === "smart"
  ) {
    zpracujSmartAufTah(move, expectedAufMove);
    return;
  }

  // Pokud aktuální algoritmus NEobsahuje M/E/S, nesmí se používat slice buffer.
// Jinak se při rychlém T-permu může dvojice raw tahů omylem vyhodnotit jako M/E/S
// a rozhodí orientaci nebo pending tahy.
if (!selectedAlgorithmUsesSlice()) {
  clearSliceMoveBuffer();
  resetSliceCenter();

  window.__lastRawDebug = move;

  const expectedOuter = normalizeMove(getExpectedMove());

  // Pro běžný PLL/OLL už nerozděluje dvojtah externí buffer: moveTrainer
  // si pamatuje správný půltah i v průběhu korekce. Slice/wide dvojtahy
  // ponecháváme na jejich dosavadním mapperu.
  if (getTrainerCorrectionMove() || expectedOuter) {
    if (activeScreen !== "timer" || cubeMode !== "smart" || trainerLocked) return;
    if (!getTrainerCorrectionMove() && expectedOuter.endsWith("2") && !/^[URFDLB]2$/.test(expectedOuter)) {
      zpracujTrainerDvojtahBezLimitu(move, expectedOuter);
      return;
    }
    clearGuidedOuterBuffer();
    clearPendingMove();
    commitMove(move, rawNow, {directTrainer: true, physicalBefore});
    return;
  }

  clearGuidedOuterBuffer();
  handleRawMove(move);
  return;
}
  

  const correctionMove = getTrainerCorrectionMove();
  if (correctionMove && !isSliceNotationMove(correctionMove)) {
    clearSliceMoveBuffer();
    clearGuidedOuterBuffer();
    clearPendingMove();
    commitMove(logicalOuterMove(move), performance.now());
    return;
  }

  const expected = normalizeMove(correctionMove || getExpectedMove());

  // V algoritmech se slice tahy (M/E/S) skládají z rychlé dvojice RAW tahů.
  // Jakmile se čeká běžný tah U/U2/R/... po slice tahu, nepoužíváme název z kostky
  // jako pravdu, protože po změně rámce může přijít jako U', D' apod.
  if (expected && !isSliceNotationMove(expected)) {
    clearSliceMoveBuffer();
    handleGuidedOuterMove(move, expected);
    return;
  }

  clearGuidedOuterBuffer();

  const now = performance.now();

  if (!pendingSliceRaw) {
    pendingSliceRaw = { move, time: now };
    pendingSliceTimer = setTimeout(flushSlicePendingRaw, SLICE_PAIR_WINDOW);
    if (mDebug) mDebug.innerText = "RAW čekám pár: " + move;
    return;
  }

  const previous = pendingSliceRaw;

  if (now - previous.time <= SLICE_PAIR_WINDOW) {
    const sliceMoveRaw = tryMakeSliceMove(previous.move, move);

if (sliceMoveRaw) {
  clearSliceMoveBuffer();
  
  const expectedNow = normalizeMove(getTrainerCorrectionMove() || getExpectedMove());

  const adaptedSlice = adaptSliceMoveForTrainer(
  sliceMoveRaw,
  expectedNow,
  getTrainerRotation(),
  getTrainerCorrectionMove() ? "" : currentAlgorithmName
);

let sliceMove = adaptedSlice.move;
  /*
  // U Ua/Ub algoritmů očekáváme M/M'/M2.
  // Když je PLL otočené jinou barvou dopředu,
  // fyzické M může z kostky přijít jako S.
  // Pro trenér ho převedeme zpět na očekávané M.
  if (
    expectedNow &&
    expectedNow.charAt(0) === "M" &&
    sliceMoveRaw.charAt(0) === "S"
  ) {
    sliceMove = "M" + sliceMoveRaw.slice(1);
  }
  */
  window.__lastRawDebug =
  previous.move + " + " + move + " => " + adaptedSlice.debug;
  
  if (mDebug) {
    mDebug.innerText =
      "RAW: " + previous.move + " + " + move +
      " → " + sliceMove +
      " | EXPECTED: " + expectedNow;
  }
  
  if ( !getTrainerCorrectionMove() && expectedNow && expectedNow.endsWith("2")) {
    handleRawMove(sliceMove);
  } else {
    clearPendingMove();
    commitMove(sliceMove, performance.now());
  }
  
  return;
}
  
  }

  flushSlicePendingRaw();

  // Vyprázdnění první nezkompletované dvojice mohlo právě založit korekci.
  // Aktuální čtvrtotáčku v takovém případě neukládej do bufferu, který by
  // další korekční tah zahodil.
  const correctionAfterFlush = getTrainerCorrectionMove();
  if (correctionAfterFlush && !isSliceNotationMove(correctionAfterFlush)) {
    commitMove(logicalOuterMove(move), now);
    return;
  }

  pendingSliceRaw = { move, time: now };
  pendingSliceTimer = setTimeout(flushSlicePendingRaw, SLICE_PAIR_WINDOW);
}

function handleRawMove(move) {
    if (trainerPaused) {
    return;
  }
  if (activeScreen !== "timer") return;
  if (cubeMode === "normal") return;
  if (trainerLocked) return;

  move = normalizeMove(move);
  if (!move) return;

  const now = performance.now();

  if (puzzleMode !== "wca" && getTrainerCorrectionMove()) {
    const prvni = pendingMove;
    const prvniCas = pendingMoveTime;
    clearPendingMove();
    if (prvni) commitMove(prvni, prvniCas);
    commitMove(move, now);
    return;
  }

  if (!isSolving && seq.length > 0) {
    prepareNext();
  }
    const expectedMove = normalizeMove(getExpectedMove());
  
  // FIX: běžné tahy nečekají v double-bufferu.
  // Debug okno aplikaci zpomalovalo, a tím maskovalo chybu.
  // Buffer necháme jen pro očekávané dvojtahy typu R2/U2/M2.
  if (
    expectedMove &&
    !expectedMove.endsWith("2") &&
    !isSliceNotationMove(expectedMove)
  ) {
    if (pendingMove) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
      commitMove(pendingMove, pendingMoveTime);
      pendingMove = null;
      pendingMoveTime = 0;
    }
    
    commitMove(move, now);
    return;
  }
  
  // Když kostka pošle R2/U2 přímo jako jeden tah, potvrď ho hned.
  if (
    expectedMove &&
    expectedMove.endsWith("2") &&
    normalizeMove(move) === expectedMove
  ) {
    const prvni = pendingMove;
    const prvniCas = pendingMoveTime;
    clearPendingMove();
    if (prvni) commitMove(prvni, prvniCas);
    commitMove(move, now);
    return;
  }
  const doubleWindow =
    isSliceNotationMove(pendingMove) || isSliceNotationMove(move)
      ? SLICE_DOUBLE_MOVE_WINDOW
      : DOUBLE_MOVE_WINDOW;

  if (
    pendingMove &&
    !pendingMove.endsWith("2") && !move.endsWith("2") &&
    baseFace(pendingMove) === baseFace(move) &&
    direction(pendingMove) === direction(move) &&
    now - pendingMoveTime < doubleWindow
  ) {
    clearTimeout(pendingTimer);

    const merged = makeDoubleMove(move);

    pendingMove = null;
    commitMove(merged, now);
    return;
  }

  if (pendingMove) {
    const prvni = pendingMove;
    const prvniCas = pendingMoveTime;
    clearPendingMove();
    commitMove(prvni, prvniCas);
    if (trainerLocked) return;
    if (puzzleMode !== "wca" && getTrainerCorrectionMove()) {
      // Chyba vznikla při flushi, druhý tah patří už do korekce.
      commitMove(move, now);
      return;
    }
  }

  pendingMove = move;
  pendingMoveTime = now;

  pendingTimer = setTimeout(() => {
    if (pendingMove) {
      commitMove(pendingMove, pendingMoveTime);
      pendingMove = null;
    }
  }, doubleWindow);
}



function pripravPllStartPattern() {
  pllStartPattern = null;
  if (puzzleMode !== "pll" || cubeMode !== "smart") return;

  const state = getCurrentCubeState();
  if (!state) return;

  try {
    pllStartPattern = createPatternFromGanState(state);
  } catch (error) {
    pllStartPattern = null;
    console.warn("PLL start pattern se nepodařilo vytvořit:", error);
  }
}

function jePllLokálněSlozeny() {
  if (!pllStartPattern || !Array.isArray(currentMoves) || currentMoves.length === 0) {
    return false;
  }

  try {
    let pattern = pllStartPattern;

    for (const item of currentMoves) {
      const move = normalizeMove(item?.move).replace(/^=/, "");
      if (!move) continue;
      pattern = applyAlgorithm(pattern, move);
    }

    return Boolean(pattern && isPatternSolved(pattern));
  } catch (error) {
    console.warn("PLL lokální solved check selhal:", error);
    return false;
  }
}

function runStartSolve(now) {
  pripravPllStartPattern();

  startSolve(now, {
    currentMoves,
    isSolving,
    startTime,
    lastMoveTime,
    totalMoves,
    maxTPS,
    longestPause,
    moveTimes,
    tpsHistory,
    seq,
    stateMsg,
    timeVal,
    movesVal,
    avgVal,
    maxVal,
    pauseVal,
    notation,
    uiTimer,
    updateUI
  });

  isSolving = true;
  startTime = now;
  lastMoveTime = now;
  totalMoves = 0;
  maxTPS = 0;
  longestPause = 0;
  currentMoves = [];
  moveTimes = [];
  tpsHistory = [];
  seq = [];
  wcaCfopSamples = puzzleMode === "wca" ? [] : wcaCfopSamples;

  clearInterval(uiTimer);
  uiTimer = setInterval(updateUI, 100);
  setWcaStopFallbackEnabled(puzzleMode === "wca");
}



function jePllPoAufSlozeny(facelets = getCurrentFacelets(), cubeState = getCurrentCubeState()) {
  try {
    const normalizedFacelets = normalizeWcaFacelets(facelets);
    if (isSolvedFacelets(normalizedFacelets)) return true;
  } catch {}

  if (cubeState) {
    try {
      const pattern = createPatternFromGanState(cubeState);
      if (pattern && isPatternSolved(pattern)) return true;
    } catch {}
  }

  // FACELETS/state mohou po posledním tahu přijít pozdě. Lokální pattern vzniká
  // z cubie stavu na začátku solve + skutečně provedených tahů. U wide f/f'
  // ukládáme do currentMoves právě logické f/f', takže výsledek odpovídá kostce.
  if (jePllLokálněSlozeny()) return true;

  return false;
}

function dokonciPllPoAuf(now = performance.now()) {
  if (!trainerCekaNaPllAuf || trainerLocked || !isSolving) return false;

  trainerCekaNaPllAuf = false;
  trainerLocked = true;

  clearPendingMove();
  clearSliceMoveBuffer();
  clearGuidedOuterBuffer();
  clearPllAufBuffer();

  finishSolve(now, false);

  naplanujTrainerPrechod(() => {
    prepareNextTrainerRun();
    trainerLocked = false;
  }, 1200);

  return true;
}

function zkontrolujPllPoAuf(now = performance.now()) {
  if (!trainerCekaNaPllAuf || puzzleMode !== "pll" || cubeMode !== "smart") return false;

  if (jePllPoAufSlozeny()) {
    return dokonciPllPoAuf(now);
  }

  if (stateMsg) {
    stateMsg.innerText = "AUF – DOKONČI DO SLOŽENÉ";
    stateMsg.dataset.trainerState = "auf";
    stateMsg.style.color = "#ffe928";
  }

  return false;
}

function commitMove(move, now, {directTrainer = false, physicalBefore = null} = {}) {
  if (trainerLocked || (puzzleMode !== "wca" && trainerPaused)) return;

  move = normalizeMove(move);
  if (!move) return;

  // V přímých AUF fázích může smart-cube mapper předat logický tah s prefixem '='.
  // Tady už nejsme v checkMove(), takže prefix odstraníme před přímým porovnáním.
  if (
    move.startsWith("=") &&
    (cekajiciPllNavratPoPredAuf || trainerCekaNaPllAuf)
  ) {
    move = move.slice(1);
  }

  if (
    cekajiciPllNavratPoPredAuf &&
    puzzleMode === "pll" &&
    cubeMode === "smart"
  ) {
    zpracujPredAufNavratu(move);
    return;
  }

  /* WCA Smart Cube – tolerantní kontrola zamíchání.
     Dvojtahy nemají časový limit. Při chybě čekáme na její vrácení. */
  if (puzzleMode === "wca" && cubeMode === "smart" && !wcaScrambleReady) {
    const scrambleState = processWcaScrambleMove(move);

    notation.innerText = "Scramble:\n" + (selectedAlg.dataset.algText || "");
    paintWcaScramble(selectedAlg, scrambleState);

    if (scrambleState.status === "finished") {
      wcaScrambleReady = true;
      stateMsg.innerText = "PŘIPRAVEN";
      stateMsg.dataset.wcaState = "ready";
      tpsDiv.innerText = "0.0";
      beep(659, .09);
      return;
    }

    if (scrambleState.status === "wrong") {
      stateMsg.innerText = "CHYBA – VRAŤ TAH";
      stateMsg.dataset.wcaState = "wrong";
      registrujPllChybuProOpakovani();
      playErrorSound();
      return;
    }

    if (scrambleState.status === "corrected") {
      stateMsg.innerText = "OPRAVENO";
      stateMsg.dataset.wcaState = "corrected";
      beep(523, .05);
      setTimeout(() => {
        if (!wcaScrambleReady && stateMsg.dataset.wcaState === "corrected") {
          stateMsg.innerText = "SCRAMBLE";
          stateMsg.dataset.wcaState = "scramble";
        }
      }, 450);
      return;
    }

    if (scrambleState.status === "partial") {
      stateMsg.innerText = "DOKONČI " + (scrambleState.expected || "DVOJTAH");
      stateMsg.dataset.wcaState = "partial";
      return;
    }

    stateMsg.innerText = "SCRAMBLE";
    stateMsg.dataset.wcaState = "scramble";
    return;
  }

  if (!isSolving) {
    saveStartFacelets();
    if (puzzleMode === "wca") wcaSolvedConfirmations = 0;
    runStartSolve(now);
  } else {
    const pause = (now - lastMoveTime) / 1000;

    if (totalMoves > 0 && pause > longestPause) {
      longestPause = pause;
      pauseVal.innerText = pause.toFixed(2) + "s";
    }
  }

  lastMoveTime = now;
  totalMoves++;
  movesVal.innerText = totalMoves;

  seq.push(move);

  currentMoves.push({
    move,
    time: Number(((now - startTime) / 1000).toFixed(3))
  });

  if (seq.length > 24) seq.shift();

  notation.innerText = "Notace:\n" + seq.join(" ");

  /* WCA nemá předepsanou sekvenci řešení – pouze měří solve.
     Současně vedeme lokální stav kostky. Ten zastaví čas i tehdy,
     když prohlížeč po posledním tahu nedoručí FACELETS packet. */
  if (puzzleMode === "wca") {
    moveTimes.push(now);
    applyWcaLiveMove(move, now);
    return;
  }

  // PLL POST-AUF: u matematického návratu známe přesný AUF, který má
  // následovat po PLL algoritmu. I tady funguje stejné vracení chyby.
  if (trainerCekaNaPllAuf && puzzleMode === "pll" && cubeMode === "smart") {
    moveTimes.push(now);

    if (trainerOcekavanyPllAuf) {
      if (chybyPostAuf.length > 0) {
        const vysledek = reduceCorrectionMove(chybyPostAuf, move, jeKorekceIdentita);
        if (stateMsg) {
          stateMsg.innerText = vysledek === "corrected"
            ? `OPRAVENO • AUF ${trainerOcekavanyPllAuf}`
            : "VRACEJ CHYBU";
          stateMsg.dataset.trainerState = vysledek === "corrected" ? "auf" : "undoing-auf";
          stateMsg.style.color = "#ffe928";
        }
        if (vysledek === "corrected") beep(523, .05);
        return;
      }

      if (move !== trainerOcekavanyPllAuf) {
        chybyPostAuf.push(move);

        if (stateMsg) {
          stateMsg.innerText = "CHYBA – VRAŤ TAH";
          stateMsg.dataset.trainerState = "wrong-auf";
          stateMsg.style.color = "red";
        }

        registrujPllChybuProOpakovani();
        beep(660, .09);
        return;
      }

      // Matematický návrat už přesně ví, že tento post-AUF je poslední
      // krok celé sekvence. Po jeho správném provedení tedy nečekáme na
      // FACELETS packet (může přijít pozdě nebo vůbec), ale solve rovnou
      // dokončíme.
      trainerOcekavanyPllAuf = "";
      chybyPostAuf = [];
      clearPllAufBuffer();

      // Správný známý POST-AUF je poslední tah matematického návratu.
      // Dokončíme solve vždy – nespoléháme na randomPllFazeNavratu ani FACELETS,
      // protože při jediném vybraném PLL (např. jen Ra) může být fáze už přepnutá.
      dokonciPllPoAuf(now);
      return;
    }

    if (stateMsg) {
      stateMsg.innerText = "AUF – DOKONČI DO SLOŽENÉ";
      stateMsg.dataset.trainerState = "auf";
      stateMsg.style.color = "#ffe928";
    }

    naplanujTrainerPrechod(() => zkontrolujPllPoAuf(performance.now()), 90);
    return;
  }

  const expectedBeforeMove = getExpectedMove();
  const uzOpravujeme = Boolean(getTrainerCorrectionMove());
  const predchoziPulTah = trainerLastPartialEvent;
  trainerLastPartialEvent = null;
  const trainerResult = checkMove(move, selectedAlg, {allowPartialDouble: directTrainer});

  // Dva bezprostředně po sobě jdoucí správné půltahy zůstanou v HTM
  // a historii jedním dvojtahem. Přerušené dvojtahy zachovají skutečnou
  // posloupnost pohybů včetně opravy.
  if (
    directTrainer && !uzOpravujeme &&
    (trainerResult === "correct" || trainerResult === "finished") &&
    predchoziPulTah && currentMoves[currentMoves.length - 2] === predchoziPulTah.item &&
    /^[URFDLB]'?$/.test(move) && predchoziPulTah.item.move === move
  ) {
    const combined = makeDoubleMove(move);
    currentMoves.splice(currentMoves.length - 2, 1);
    currentMoves[currentMoves.length - 1].move = combined;
    seq.splice(seq.length - 2, 2, combined);
    totalMoves--;
    movesVal.innerText = totalMoves;
    const prevTimeIndex = moveTimes.lastIndexOf(predchoziPulTah.now);
    if (prevTimeIndex >= 0) moveTimes.splice(prevTimeIndex, 1);
    notation.innerText = "Notace:\n" + seq.join(" ");
  }

  if (trainerResult === "partial-double" || trainerResult === "partial-cancelled") {
    const partial = getTrainerPartialDoubleMove();
    if (partial) trainerLastPartialEvent = {item: currentMoves[currentMoves.length - 1], now};
    stateMsg.innerText = partial ? "DOKONČI " + expectedBeforeMove : "SKLÁDÁŠ..";
    stateMsg.dataset.trainerState = partial ? "partial-double" : "running";
    stateMsg.style.color = partial ? "#ffe928" : "#00e676";
    moveTimes.push(now);
    return;
  }

  if ((trainerResult === "correct" || trainerResult === "finished") && ["partial-double", "corrected"].includes(stateMsg?.dataset?.trainerState)) {
    stateMsg.innerText = "SKLÁDÁŠ..";
    stateMsg.dataset.trainerState = "running";
    stateMsg.style.color = "#00e676";
  }

  // Smart Cube může wide f/f' interně doručit přes opačnou vnější stěnu.
  // V historii/notaci ale chceme vždy uživatelskou notaci algoritmu, ne HW proxy.
  if (
    isSmallFWideNotation(expectedBeforeMove) &&
    (trainerResult === "correct" || trainerResult === "finished")
  ) {
    const wideLabel = normalizeMove(expectedBeforeMove);
    if (currentMoves.length > 0) {
      currentMoves[currentMoves.length - 1].move = wideLabel;
    }
    if (seq.length > 0) {
      seq[seq.length - 1] = wideLabel;
      notation.innerText = "Notace:\n" + seq.join(" ");
    }
  }
showMoveDebug({
  expected: expectedBeforeMove,
  actual: move,
  raw: window.__lastRawDebug || "",
  result: trainerResult
});
  if (mDebug) {
    mDebug.innerText =
      "MOVE: " + move +
      " | EXPECTED: " + (getExpectedMove() || "-") +
      " | RESULT: " + trainerResult;
  }

  if (trainerResult === "wrong") {
    clearPendingMove();
    clearSliceMoveBuffer();
    clearGuidedOuterBuffer();

    stateMsg.innerText = "CHYBA – VRAŤ TAH";
    stateMsg.dataset.trainerState = "wrong";
    stateMsg.style.color = "red";
    // Jedno krátké upozornění na začátku chybové epizody, ne za každý tah.
    if (!uzOpravujeme) {
      if (directTrainer) trainerPhysicalRecovery.startCorrection(physicalBefore);
      registrujPllChybuProOpakovani();
      beep(660, .09);
    }
    return;
  }

  if (trainerResult === "undoing") {
    // Uživatel správně vrací chybu, ale v zásobníku je ještě další chybný tah.
    stateMsg.innerText = "VRACEJ CHYBU";
    stateMsg.dataset.trainerState = "undoing";
    stateMsg.style.color = "#ffe928";
    return;
  }

  if (trainerResult === "corrected") {
    clearGuidedOuterBuffer();
    trainerPhysicalRecovery.resetAttempt();
    zobrazTrainerOpravu();
    return;
  }
  if (trainerResult === "finished") {
    clearPendingMove();
    clearSliceMoveBuffer();
    clearGuidedOuterBuffer();

    // První průchod v Random + Návrat začíná ze solved kostky.
    // Po algoritmu má tedy záměrně vzniknout PLL případ; NESMÍME čekat,
    // že už teď bude kostka složená.
    if (
      puzzleMode === "pll" &&
      cubeMode === "smart" &&
      jeRandomPllNavratDoSlozeneZapnuty() &&
      !randomPllFazeNavratu
    ) {
      // Random + Návrat: po prvním PLL nesmí vzniknout mrtvé časové okno.
      // Speedcuber může udělat PRE-AUF okamžitě po posledním tahu ještě dřív,
      // než prohlížeč stihne překreslit výzvu. Původní 700ms lock takový tah
      // zahodil a fyzická kostka se rozešla se stavem traineru.
      // Návratovou fázi proto připravíme synchronně; další Smart Cube event už
      // uvidí správný PRE-AUF / návratový algoritmus a nic se neztratí.
      trainerLocked = true;
      finishSolve(performance.now(), false);
      prepareNextTrainerRun();
      trainerLocked = false;

      return;
    }

    // Návratová fáze je matematicky známá celá:
    // - má-li finální AUF, čekáme přesně na něj;
    // - nemá-li finální AUF, návratový PLL algoritmus právě skončil ve solved.
    // V obou případech není potřeba čekat na FACELETS paket.
    if (
      puzzleMode === "pll" &&
      cubeMode === "smart" &&
      randomPllFazeNavratu
    ) {
      if (trainerOcekavanyPllAuf) {
        trainerCekaNaPllAuf = true;
        chybyPostAuf = [];
        clearPllAufBuffer();

        if (stateMsg) {
          stateMsg.innerText = `AUF ${trainerOcekavanyPllAuf} – DOKONČI`;
          stateMsg.dataset.trainerState = "auf";
          stateMsg.style.color = "#ffe928";
        }

        return;
      }

      trainerCekaNaPllAuf = true;
      dokonciPllPoAuf(performance.now());
      return;
    }

    // Single bez Návratu je drill přesné sekvence, nikoli solve kostky.
    // Například Ga/Gb/Gc/Gd mají periodu čtyři: první tři průchody
    // záměrně zanechají nesložený PLL stav, který nelze opravit AUF.
    // Každý správně dokončený algoritmus uložíme samostatně a začneme
    // další pokus bez čekání na FACELETS nebo časového zámku.
    if (
      puzzleMode === "pll" &&
      cubeMode === "smart" &&
      trainingMode === "single" &&
      !jeRandomPllNavratDoSlozeneZapnuty()
    ) {
      trainerLocked = true;
      finishSolve(now, false);
      resetTrainer(selectedAlg);
      prepareNext({ zachovatVysledek: true });
      trainerLocked = false;
      return;
    }

    // Ostatní PLL: pokud je kostka už solved, dokončíme rovnou.
    if (puzzleMode === "pll" && cubeMode === "smart") {
      if (jePllPoAufSlozeny()) {
        trainerLocked = true;
        finishSolve(performance.now(), false);

        naplanujTrainerPrechod(() => {
          prepareNextTrainerRun();
          trainerLocked = false;
        }, 700);

        return;
      }

      trainerCekaNaPllAuf = true;

      if (stateMsg) {
        stateMsg.innerText = "AUF – DOKONČI DO SLOŽENÉ";
        stateMsg.dataset.trainerState = "auf";
        stateMsg.style.color = "#ffe928";
      }

      naplanujTrainerPrechod(() => zkontrolujPllPoAuf(performance.now()), 120);
      return;
    }

    trainerLocked = true;
    finishSolve(performance.now(), false);

    naplanujTrainerPrechod(() => {
      prepareNextTrainerRun();
      trainerLocked = false;
    }, 1200);

    return;
  }

  moveTimes.push(now);

  // Smart PLL trainer se dokončuje přes checkMove() == "finished".
  // Ne auto-timeoutem, jinak se uprostřed algoritmu ukládal falešný solve.
}

function zobrazTrainerOpravu() {
  stateMsg.innerText = "OPRAVENO";
  stateMsg.dataset.trainerState = "corrected";
  stateMsg.style.color = "#00e676";
  beep(523, .05);

  naplanujTrainerPrechod(() => {
    if (!trainerPaused && stateMsg.dataset.trainerState === "corrected") {
      const partial = getTrainerPartialDoubleMove();
      stateMsg.innerText = partial ? "DOKONČI " + getExpectedMove() : isSolving ? "SKLÁDÁŠ.." : "PŘIPRAVEN";
      stateMsg.style.color = partial ? "#ffe928" : "#00e676";
      stateMsg.dataset.trainerState = partial ? "partial-double" : isSolving ? "running" : "ready";
    }
  }, 450);
}

function stejneFyzickeCubiesTraineru(a, b) {
  // Gan a KPattern mohou jinak reprezentovat orientaci středů. U vnějších
  // tahů nás zajímá přesná pozice a orientace všech hran a rohů.
  if (!a?.patternData || !b?.patternData) return patternsIdentical(a, b);
  return ["EDGES", "CORNERS"].every(orbit => {
    const x = a.patternData[orbit], y = b.patternData[orbit];
    return x && y && ["pieces", "orientation"].every(k => x[k]?.length === y[k]?.length &&
      x[k]?.every((v, i) => v === y[k][i]));
  });
}

function zpracujFyzickyStavTraineru(event, now) {
  if (puzzleMode === "wca" || !event.state) return;
  try {
    const pattern = createPatternFromGanState(event.state);
    const ordinary = !selectedAlgorithmUsesSlice() && !trainerCekaNaPllAuf && !cekajiciPllNavratPoPredAuf;
    const correcting = Boolean(getTrainerCorrectionMove());
    const recover = trainerPhysicalRecovery.observe(pattern, now, {
      canAnchor: !correcting && (trainerPaused || !isSolving || (ordinary && !pendingMove && !pendingGuidedOuter)),
      canRebase: trainerPaused || !isSolving,
      canRecover: ordinary && correcting && isSolving && !trainerPaused && !trainerLocked && activeScreen === "timer"
    });
    if (recover && recoverTrainerCorrection(selectedAlg)) {
      clearPendingMove();
      clearSliceMoveBuffer();
      clearGuidedOuterBuffer();
      trainerLastPartialEvent = null;
      // Pokud chyběl BLE MOVE event, log tahů nemusí přesně modelovat
      // fyzickou kostku. Pro dokončení PLL pak čekáme na skutečný stav.
      pllStartPattern = null;
      zobrazTrainerOpravu();
    }
  } catch (error) {
    // Stavový fallback je volitelný; kontrola tahů funguje i bez něj.
    console.warn("PLL/OLL fyzický checkpoint:", error);
  }
}

function updateUI() {
  const now = performance.now();
  
  moveTimes = moveTimes.filter(t => now - t < TPS_WINDOW);
  
  const currentTPS = moveTimes.length / (TPS_WINDOW / 1000);
  
  if (!isSolving) {
    return;
  }
  
  const elapsed = (now - startTime) / 1000;
  
  // Velké číslo uprostřed = čas. Nad 60 s přepneme na M:SS.xx.
  tpsDiv.innerText = formatCasRelace(elapsed);
  
  // Malý levý box = aktuální TPS
timeVal.innerText = currentTPS.toFixed(1);
  
  if (elapsed > 0) {
    const avg = totalMoves / elapsed;
    avgVal.innerText = avg.toFixed(1);
    
    const trainerVKlidoveFazi =
      trainerPaused ||
      (puzzleMode !== "wca" && Boolean(getTrainerCorrectionMove() || getTrainerPartialDoubleMove())) ||
      trainerCekaNaPllAuf ||
      chybyPostAuf.length > 0 ||
      Boolean(cekajiciPllNavratPoPredAuf) ||
      stateMsg?.dataset?.trainerState === "wrong" ||
      stateMsg?.dataset?.trainerState === "undoing" ||
      (puzzleMode !== "wca" && ["corrected", "wrong-auf", "wrong-pre-auf"].includes(stateMsg?.dataset?.trainerState)) ||
      stateMsg?.dataset?.trainerState === "pre-auf" ||
      stateMsg?.dataset?.trainerState === "partial-double";

    if (
      lowTpsSoundEnabled &&
      !trainerVKlidoveFazi &&
      totalMoves > 8 &&
      currentTPS < avg * .65 &&
      now - lastBeep > 1200
    ) {
      beep(220, .12);
      lastBeep = now;
    }
  }
  
  if (currentTPS > maxTPS) {
    maxTPS = currentTPS;
    maxVal.innerText = maxTPS.toFixed(1);
  }
  
  tpsHistory.push(currentTPS);
  
  if (tpsHistory.length > 100) {
    tpsHistory.shift();
  }
  
  drawGraph(ctx, canvas, tpsHistory);
}





function manualStop(stopTime = performance.now()) {
  if (puzzleMode === "wca") return finishWcaSolve(true, stopTime);

  if (pendingMove) {
    clearTimeout(pendingTimer);
    commitMove(pendingMove, pendingMoveTime);
    pendingMove = null;
  }

  if (isSolving) finishSolve(stopTime, true);
}

function getNormalMoveCount() {
  const algText = selectedAlg.innerText || "";
  const parts = algText.split(":");
  const alg = parts[1] ? parts[1].trim() : "";

  if (!alg) return 0;

  return alg
    .split(/\s+/)
    .filter(m => m.length > 0)
    .length;
}

function giveXP(amount) {
  addXP(
    amount,
    playerProfile,
    saveProfile,
    updateXPUI,
    playerLevel,
    xpText,
    xpFill,
    showLevelUp,
    levelModal,
    levelNumber
  );
}

function finishSolve(stopTime, manual) {
  if (!isSolving) return;

  const finalTime = (stopTime - startTime) / 1000;

  if (finalTime < 0.5) {
    isSolving = false;
    setWcaStopFallbackEnabled(false);
    clearInterval(uiTimer);
    clearTimeout(stopTimer);
    prepareNext();
    return;
  }

  isSolving = false;
  setWcaStopFallbackEnabled(false);

  clearInterval(uiTimer);
  clearTimeout(stopTimer);

  let finalMoves = totalMoves;

  if (cubeMode === "normal") {
    finalMoves = getNormalMoveCount();
    totalMoves = finalMoves;
    movesVal.innerText = finalMoves;
  }

  const finalAvg = finalTime > 0 ? finalMoves / finalTime : 0;

  // timeVal je aktuální TPS, ne čas solve – po zastavení necháme poslední
  // naměřenou hodnotu. Average TPS se dopočítá z celého solve.
  avgVal.innerText = finalAvg.toFixed(1);

  // Finální čas používá stejný formát jako běžící timer.
  tpsDiv.innerText = formatCasRelace(finalTime);
moveTimes = [];

  stateMsg.innerText = manual ? "ZASTAVENO" : "HOTOVO";
  stateMsg.style.color = "yellow";

  const oldBest = savedSolves.length
    ? Math.min(...savedSolves.map(s => Number(s.time) || 999))
    : Infinity;

  const isPB = finalTime < oldBest;

  const solveId = Date.now();

  if (
    currentAlgorithmName &&
    currentAlgorithmName !== "Nevybráno"
  ) {
    // Panel relace funguje i pro WCA: počet solve, průměr a rekord.
    // solveId propojí čas v SESSION s plným Smart Cube detailem.
    pridejPokusDoRelace(finalTime, finalAvg, solveId);
  }

  saveSolve(finalTime, finalMoves, finalAvg, solveId);

  if (GAMIFICATION_ENABLED) {
    giveXP(10);

    checkDailyTasks(
      savedSolves,
      finalAvg,
      isPB,
      dailyList,
      giveXP
    );

    if (isPB) {
      unlockAchievement(
        "new_pb",
        "Nový osobní rekord",
        100,
        playerProfile,
        saveProfile,
        giveXP,
        showAchievement,
        updateAchievementList,
        achievementList
      );
    }

    if (savedSolves.length === 1) {
      unlockAchievement(
        "first_solve",
        "První solve",
        50,
        playerProfile,
        saveProfile,
        giveXP,
        showAchievement,
        updateAchievementList,
        achievementList
      );
    }
  }

  if (isPB) {
    showRecord(finalTime, recordTime, recordModal);
  }

  beep(880, .2);
}

function failSolve() {
  clearPendingMove();
  clearSliceMoveBuffer();
  clearGuidedOuterBuffer();
  if (!isSolving) return;

  isSolving = false;
  setWcaStopFallbackEnabled(false);

  clearInterval(uiTimer);
  clearTimeout(stopTimer);

  moveTimes = [];

  stateMsg.innerText = "INCORRECT";
  stateMsg.style.color = "red";
}

function saveSolve(time, moves, avg, solveId = Date.now()) {
  const solve = {
    id: solveId,
    algorithm: currentAlgorithmName,
    mode: puzzleMode,
    time: Number(time.toFixed(2)),
    htm: moves,
    tps: Number(avg.toFixed(1)),
    peakTPS: Number(maxTPS.toFixed(1)),
    longestPause: Number(longestPause.toFixed(2)),
    notation: Array.isArray(currentMoves)
      ? currentMoves.map(m => m.move)
      : [],
    moves: Array.isArray(currentMoves)
      ? [...currentMoves]
      : [],
    scramble: puzzleMode === "wca" ? String(wcaLiveScramble || "") : "",
    cfop: puzzleMode === "wca" ? sestavWcaCfopRozpad(time) : null,
    date: new Date().toLocaleString("cs-CZ")
  };

  savedSolves.unshift(solve);
  savedSolves = savedSolves.slice(0, 200);

  saveSolves(savedSolves);
  refreshAll();
}

async function clearHistory() {
  const ok = await askUser(
    "Vymazat historii",
    "Opravdu vymazat všechny uložené časy? Tuto akci nelze vrátit.",
    "danger",
    "Vymazat"
  );
  if (!ok) return;

  savedSolves = [];
  saveSolves(savedSolves);
  resetujStatistikyRelace();

  refreshAll();
}

function escapeSolveHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function ziskejNejvetsiPauzySolve(solve, limit = 4) {
  const moves = Array.isArray(solve?.moves) ? solve.moves : [];
  const pauses = [];

  for (let i = 1; i < moves.length; i += 1) {
    const previous = Number(moves[i - 1]?.time);
    const current = Number(moves[i]?.time);
    if (!Number.isFinite(previous) || !Number.isFinite(current)) continue;
    const delta = current - previous;
    if (delta <= 0) continue;

    pauses.push({
      delta,
      move: String(moves[i]?.move || "?"),
      at: current,
      index: i + 1
    });
  }

  return pauses.sort((a, b) => b.delta - a.delta).slice(0, limit);
}

function vykresliCfopDetail(solve) {
  const segments = Array.isArray(solve?.cfop?.segments) ? solve.cfop.segments : [];
  if (!segments.length) {
    if (String(solve?.algorithm || "") !== "WCA 3x3") return "";
    return `
      <section class="solve-detail-section">
        <h3>CFOP úseky</h3>
        <p class="solve-detail-muted">Automatický rozpad Cross / F2L / OLL / PLL se ukládá u nových WCA solve od této verze.</p>
      </section>
    `;
  }

  return `
    <section class="solve-detail-section">
      <h3>CFOP úseky</h3>
      <div class="solve-phase-grid">
        ${segments.map(segment => `
          <div class="solve-phase-row">
            <span>${escapeSolveHtml(segment.label)}</span>
            <strong>${Number(segment.duration || 0).toFixed(2)} s</strong>
            <small>${Number(segment.moves || 0)} tahů</small>
          </div>
        `).join("")}
      </div>
    </section>
  `;
}

function showSolveDetail(solve) {
  const notationMoves = Array.isArray(solve?.notation) ? solve.notation : [];
  const pauses = ziskejNejvetsiPauzySolve(solve);
  const isWca = String(solve?.algorithm || "") === "WCA 3x3";

  solveDetailContent.innerHTML = `
    <section class="solve-detail-hero">
      <div>
        <span class="solve-detail-kicker">${isWca ? "WCA 3×3" : escapeSolveHtml(solve.algorithm || "Nevybráno")}</span>
        <strong class="solve-detail-main-time">${Number(solve.time || 0).toFixed(2)} s</strong>
      </div>
      <div class="solve-detail-metrics">
        <span><b>${Number(solve.htm ?? notationMoves.length ?? 0)}</b> HTM</span>
        <span><b>${Number(solve.tps ?? solve.avg ?? 0).toFixed(2)}</b> TPS</span>
        <span><b>${Number(solve.longestPause ?? 0).toFixed(2)} s</b> max pauza</span>
      </div>
    </section>

    ${isWca && solve.scramble ? `
      <section class="solve-detail-section">
        <h3>Scramble</h3>
        <div class="solve-detail-scramble">${escapeSolveHtml(solve.scramble)}</div>
      </section>
    ` : ""}

    <section class="solve-detail-section solve-detail-notation-section">
      <h3>Notace solve</h3>
      <div class="solve-detail-notation">${notationMoves.length ? notationMoves.map(escapeSolveHtml).join(" ") : "—"}</div>
    </section>

    <section class="solve-detail-section">
      <h3>Průběh TPS / pauz</h3>
      <div class="solve-detail-graph-wrap">
        <canvas id="detail-graph"></canvas>
      </div>
    </section>

    ${vykresliCfopDetail(solve)}

    <section class="solve-detail-section">
      <h3>Kde ztrácíš čas</h3>
      ${pauses.length ? `
        <div class="solve-pause-list">
          ${pauses.map(pause => `
            <div class="solve-pause-row">
              <span>před <b>${escapeSolveHtml(pause.move)}</b> · tah ${pause.index}</span>
              <strong>+${pause.delta.toFixed(2)} s</strong>
            </div>
          `).join("")}
        </div>
      ` : `<p class="solve-detail-muted">Zatím není dost Smart Cube timing dat.</p>`}
    </section>

    <div class="solve-detail-date">${escapeSolveHtml(solve.date || "")}</div>
  `;

  activeDetailSolve = solve;
  if (deleteDetailBtn) deleteDetailBtn.disabled = isSolving;
  solveDetail.style.display = "block";

  requestAnimationFrame(() => {
    if (activeDetailSolve !== solve) return;
    drawDetailGraph(
      document.getElementById("detail-graph"),
      solve
    );
  });
}

function closeSolveDetail() {
  activeDetailSolve = null;
  solveDetail.style.display = "none";
}

async function deleteDetailSolve(solve) {
  if (isSolving || !savedSolves.includes(solve)) return false;
  const ok = await askUser(
    "Smazat solve",
    `Opravdu smazat čas ${formatCasRelace(Number(solve.time))} s? Zmizí i z grafu a statistik relace.`,
    "danger", "Smazat"
  );
  if (!ok || isSolving) return false;
  const next = withoutSolveDetail(pokusyRelace, savedSolves, solve);
  if (!next.removed) return false;
  try {
    persistSessionPair(next.rows, next.details);
  } catch (error) {
    console.error("Mazání detailu selhalo:", error);
    showNotice("Mazání se nepodařilo", "Čas se nepodařilo bezpečně uložit. Zkus to znovu po uvolnění místa.", "danger", "!");
    return false;
  }
  if (activeDetailSolve === solve) closeSolveDetail();
  vykresliStatistikyRelace();
  refreshAll();
  sessionHistoryUI?.refresh();
  return true;
}

closeDetailBtn.onclick = closeSolveDetail;
if (deleteDetailBtn) {
  deleteDetailBtn.onclick = async () => {
    const solve = activeDetailSolve;
    if (!solve || deleteDetailBtn.disabled) return;
    deleteDetailBtn.disabled = true;
    try {
      await deleteDetailSolve(solve);
    } finally {
      deleteDetailBtn.disabled = isSolving;
    }
  };
}

solveDetail.onclick = e => {
  if (e.target === solveDetail) closeSolveDetail();
};

window.onresize = () => {
  resizeGraphCanvas(canvas);
  syncStateMessagePlacement();
};
resizeGraphCanvas(canvas);

function syncStateMessagePlacement() {
  if (!stateMsg || !tpsDiv || !algorithmCardWrap) return;

  const desktop = window.matchMedia("(min-width: 900px)").matches;

  if (desktop) {
    if (stateMsg.parentElement !== algorithmCardWrap) {
      algorithmCardWrap.appendChild(stateMsg);
    }
    stateMsg.classList.add("state-msg-in-card");
    return;
  }

  const appRoot = tpsDiv.parentElement;
  if (appRoot && (stateMsg.parentElement !== appRoot || stateMsg.nextElementSibling !== tpsDiv)) {
    appRoot.insertBefore(stateMsg, tpsDiv);
  }
  stateMsg.classList.remove("state-msg-in-card");
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  const isLocal =
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if (isLocal) {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(reg => reg.unregister());
    });
    return;
  }

  navigator.serviceWorker.register("./sw.js");
}

function initApp() {
  hideTrainerDashboard();
  isConnected = false;
  wcaScrambleReady = false;

  if (status) status.innerText = "Disconnected";
  if (stateMsg) stateMsg.innerText = "Connect the cube";

  updateModeLabel();
  syncStateMessagePlacement();
  try {
    migrateSessionHistory();
  } catch (error) {
    console.warn("Migrace historie se nepodařila:", error);
    showNotice("Historie", "Starší časy se nepodařilo propojit. Původní uložená historie zůstala zachována.", "info", "i");
  }
  vytvorPanelRelace();
  aplikujZobrazeniSessionPanelu();

  setupTrainingButtons();
  setupCompactControls();
  setupDevButtons();
  setupNavigation();
  setupAoPanel();
  setupHistoryPanel();
  setupImportExport();
  setupCubeButtons();
  setupAlgorithmButtons();
  setupGlobalControls();
  setupProfileButtons();

  if (GAMIFICATION_ENABLED) {
    updateDailyTasks(dailyList);

    updateXPUI(
      playerProfile,
      playerLevel,
      xpText,
      xpFill
    );
  }
  applyColorPreset();

if (colorPresetBtn) {
  colorPresetBtn.onclick = toggleColorPreset;
}

if (settingsCubeModeBtn) {
  settingsCubeModeBtn.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    if (cubeMode === "normal") {
      // Klik je skutečný uživatelský gesture, takže Bluetooth dialog má šanci projít.
      if (btn && typeof btn.onclick === "function") {
        btn.onclick({ stopPropagation() {} });
      }
    } else {
      switchToNormalCubeMode();
    }

    updateSettingsCubeModeButton();
  };
}

updateLowTpsSoundSetting();
updateAlgorithmVoiceSetting();

if (settingsLowTpsSoundBtn) {
  settingsLowTpsSoundBtn.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    lowTpsSoundEnabled = !lowTpsSoundEnabled;
    localStorage.setItem("lowTpsSoundEnabled", lowTpsSoundEnabled ? "1" : "0");
    updateLowTpsSoundSetting();
  };
}

if (settingsAlgorithmVoiceBtn) {
  settingsAlgorithmVoiceBtn.onclick = e => {
    e.preventDefault();
    e.stopPropagation();

    algorithmVoiceEnabled = !algorithmVoiceEnabled;
    localStorage.setItem("algorithmVoiceEnabled", algorithmVoiceEnabled ? "1" : "0");
    updateAlgorithmVoiceSetting();

    if (algorithmVoiceEnabled) {
      // Tohle je přímo uživatelský klik, takže zároveň bezpečně aktivuje TTS na mobilu.
      rekniTrainerText("Hlas zapnutý", { key: "voice-enabled" });
    } else if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };
}

if (openOllStats) {
  openOllStats.onclick = () => {
    renderAlgorithmStatsScreen("oll");
    showScreen("algstats");
  };
}

if (openPllStats) {
  openPllStats.onclick = () => {
    renderAlgorithmStatsScreen("pll");
    showScreen("algstats");
  };
}

if (backToStatsBtn) {
  backToStatsBtn.onclick = () => showScreen("stats");
}

updateSettingsCubeModeButton();
updateScreenTopBar();
  refreshAll();
  registerServiceWorker();
}

initVariantPicker();
initApp();

const editAlgVariantBtn = document.getElementById("editAlgVariantBtn");

if (editAlgVariantBtn) {
  editAlgVariantBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentAlgorithmName || currentAlgorithmName === "Nevybráno") return;

    aktualizujTlacitkoSmazatAlgoritmus();
    openVariantPicker(currentAlgorithmName, (newAlg) => {
      selectedAlg.dataset.algText = newAlg;
      selectedAlg.innerText = "Algoritmus: " + newAlg;

      if (puzzleMode === "pll" && currentAlgorithmName) {
        primaryPllName = currentAlgorithmName;
        primaryPllAlg = newAlg;
      }

      prepareNext();
      renderAlgorithmPreview(selectedAlg);
      vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
    });
  });   
}

if (deleteAlgorithmBtn) {
  deleteAlgorithmBtn.addEventListener("click", async e => {
    e.preventDefault();
    e.stopPropagation();

    const name = currentAlgorithmName;
    if (!jeTestovaciPll(name)) return;

    const ok = await askUser(
      "Smazat testovací PLL",
      `Opravdu odstranit „${name}“ z výběru PLL na tomto zařízení?`,
      "danger",
      "Smazat"
    );
    if (!ok) return;

    const hidden = nactiSkrytaPll();
    hidden.add(name);
    ulozSkrytaPll(hidden);

    try {
      localStorage.removeItem("pllVariant:" + name);
      localStorage.removeItem("algorithmImage:" + name);
    } catch {}

    if (pllErrorRepeatTarget === name) resetPllErrorRepeatQueue();
    resetPllSequence();

    const variantModal = document.getElementById("algVariantModal");
    if (variantModal) variantModal.classList.add("hidden");

    const dalsi = Object.keys(ziskejViditelnaPllAlgs())[0] || "";
    if (dalsi) {
      const dalsiAlg = getActivePllAlg(dalsi);
      currentAlgorithmName = dalsi;
      selectedAlg.dataset.algName = dalsi;
      selectedAlg.dataset.algText = dalsiAlg;
      selectedAlg.innerText = "Algoritmus: " + dalsiAlg;
      primaryPllName = dalsi;
      primaryPllAlg = dalsiAlg;
      prepareNext();
      renderAlgorithmPreview(selectedAlg);
      setTrainerPaused(false);
    } else {
      currentAlgorithmName = "Nevybráno";
      selectedAlg.dataset.algName = "";
      selectedAlg.dataset.algText = "";
      selectedAlg.innerText = "Vyber PLL";
      prepareNext();
    }

    if ((trainingMode === "random" || trainingMode === "sequence") && puzzleMode === "pll") {
      resetPllErrorRepeatQueue();
      pickNextPLL();
    }

    vycistiTrainerDoNuly({ cekatNaSlozeni: false, text: "PŘIPRAVEN" });
  });
}
/* KONEC APP.JS */