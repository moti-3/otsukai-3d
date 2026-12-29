import { CHAR_CONFIGS, GAME_H, GAME_W, STAGE_CONFIGS } from './config/constants.js';
import {
  getActiveStations,
  getCurrentStageConfig,
  getMyControlledCharIdx,
  net,
  setupStage,
  state
} from './state/gameState.js';
import { sfx } from './audio/sfx.js';
import { SceneManager } from './render3d/sceneManager.js';
import { PeerSyncController } from './net/peerSync.js';
import { applySmartAimAssist, dist, ShoppingSimulator } from './sim/shoppingSim.js';
import { HudController } from './ui/hud.js';

const canvas = document.getElementById('gameCanvas');
const sceneManager = new SceneManager(canvas, { gameW: GAME_W, gameH: GAME_H });
const ui = new HudController();

const peerSync = new PeerSyncController({
  sceneManager,
  onLobbyUpdated: () => ui.renderLobbyUI(),
  onGameStarted: (startStage) => {
    startStageWith3D(startStage, false, false);
  },
  onSnapshotApplied: (prevStage, prevGameOver, curGameOver) => {
    if (prevStage !== state.stage) {
      sceneManager.rebuildStageMeshes(getActiveStations());
    }
    ui.updateHeaderHUD();
    ui.updateOrderHUD();
    ui.updatePracticeBtnUI();
    ui.updateSkillButtonUI();
    ui.renderCharCardsHUD();
    if (!prevGameOver && curGameOver) {
      ui.showResultModal();
    } else if (prevGameOver && !curGameOver) {
      state.rankingRecordedForStage = false;
      document.getElementById('resultModal').classList.add('hidden');
    }
  },
  onSfx: (name) => {
    if (sfx[name]) sfx[name]();
  },
  onBanner: (text, type) => ui.setNetBanner(text, type),
  onShowScreen: (scr) => ui.showScreen(scr)
});

ui.attachPeerSync(peerSync);

const sim = new ShoppingSimulator({
  sceneManager,
  peerSync,
  emitSfx: (name) => peerSync.emitSfxBoth(name),
  ui
});

peerSync.attachSimulator(sim);

function startStageWith3D(stageNum, isSolo = true, keepScore = false) {
  setupStage(stageNum, isSolo, keepScore, {
    resolveTeamMeta: (solo) => ui.resolveMatchTeamNameAndCount(solo),
    onOrderUpdated: () => ui.updateOrderHUD(),
    onStageSetupDone: () => {
      sceneManager.rebuildStageMeshes(getActiveStations());
      document.getElementById('resultModal').classList.add('hidden');
      const rankBadge = document.getElementById('rankingSaveStatusBadge');
      if (rankBadge) rankBadge.classList.add('hidden');
      ui.updateHeaderHUD();
      ui.updateSkillButtonUI();
      ui.renderCharCardsHUD();
      ui.renderMultiPlayersStatus();
    }
  });
}

// --- バーチャルスティック初期化 ---
window.virtualStickState = { active: false, dx: 0, dy: 0, pointerId: null };
function initVirtualStick() {
  const stickZone = document.getElementById('virtualStickZone');
  const stickBase = document.getElementById('virtualStickBase');
  const stickKnob = document.getElementById('virtualStickKnob');
  const titleOverlay = document.getElementById('titleOverlay');
  const lobbyOverlay = document.getElementById('lobbyOverlay');
  const resultModal = document.getElementById('resultModal');
  if (!stickZone || !stickBase || !stickKnob) return;

  const syncVisibility = () => {
    const isPlaying =
      titleOverlay.classList.contains('hidden') &&
      lobbyOverlay.classList.contains('hidden') &&
      resultModal.classList.contains('hidden');
    stickZone.classList.toggle('hidden', !isPlaying);
  };
  const obs = new MutationObserver(syncVisibility);
  [titleOverlay, lobbyOverlay, resultModal].forEach(el => obs.observe(el, { attributes: true, attributeFilter: ['class'] }));

  const updateStick = (clientX, clientY) => {
    const rect = stickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let rx = clientX - cx;
    let ry = clientY - cy;
    const d = Math.hypot(rx, ry);
    if (d > maxR && d > 0) {
      rx = (rx / d) * maxR;
      ry = (ry / d) * maxR;
    }
    stickKnob.style.transition = 'none';
    stickKnob.style.transform = `translate(${rx}px, ${ry}px)`;
    const nx = maxR > 0 ? rx / maxR : 0;
    const ny = maxR > 0 ? ry / maxR : 0;
    window.virtualStickState.dx = Math.abs(nx) >= 0.2 ? nx : 0;
    window.virtualStickState.dy = Math.abs(ny) >= 0.2 ? ny : 0;
  };

  const resetStick = () => {
    window.virtualStickState.active = false;
    window.virtualStickState.dx = 0;
    window.virtualStickState.dy = 0;
    window.virtualStickState.pointerId = null;
    stickKnob.style.transition = 'transform 0.1s ease-out';
    stickKnob.style.transform = 'translate(0px, 0px)';
  };

  stickZone.addEventListener('pointerdown', e => {
    if (window.virtualStickState.pointerId !== null) return;
    e.preventDefault();
    window.virtualStickState.active = true;
    window.virtualStickState.pointerId = e.pointerId;
    stickZone.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  stickZone.addEventListener('pointermove', e => {
    if (e.pointerId === window.virtualStickState.pointerId) {
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    }
  });
  stickZone.addEventListener('pointerup', e => { if (e.pointerId === window.virtualStickState.pointerId) resetStick(); });
  stickZone.addEventListener('pointercancel', e => { if (e.pointerId === window.virtualStickState.pointerId) resetStick(); });
}

// --- TPSカメラ旋回＆レイキャストポインタ入力 ---
let cameraDragPointerId = null;
let lastDragX = 0;
let lastDragY = 0;

function updatePointerNdc(e) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  state.touchInput.ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  state.touchInput.ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  state.touchInput.pointerAimActive = true;
}

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', e => {
  if (net.mode !== 'playing') return;
  updatePointerNdc(e);

  // PC右ボタン、またはタッチ（エイム中でない画面ドラッグ）でTPSカメラ旋回
  if (e.button === 2 || (e.pointerType !== 'mouse' && !state.touchInput.chargingThrow)) {
    cameraDragPointerId = e.pointerId;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  // 左クリックでキャラ切替（ソロ時）
  if (e.button === 0 && net.role === 'solo' && !state.touchInput.chargingThrow) {
    const aim = sim.updateAimForPlayer(state.players[state.activeCharIdx], 0.016);
    if (aim) {
      for (const p of state.players) {
        if (p.activeInMatch && dist(aim.dirX * 10 + state.players[state.activeCharIdx].x, aim.dirY * 10 + state.players[state.activeCharIdx].y, p.x, p.y) < 34) {
          state.activeCharIdx = p.id;
          sfx.pick();
          ui.updateSkillButtonUI();
          ui.renderCharCardsHUD();
          return;
        }
      }
    }
  }
});

canvas.addEventListener('pointermove', e => {
  if (e.pointerId === cameraDragPointerId) {
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    sceneManager.rotateCamera(-dx * 0.0085, dy * 0.005);
    return;
  }
  if (e.pointerType === 'mouse' || state.touchInput.chargingThrow) {
    updatePointerNdc(e);
  }
});

function endCameraDrag(e) {
  if (e.pointerId === cameraDragPointerId) {
    cameraDragPointerId = null;
  }
}
canvas.addEventListener('pointerup', endCameraDrag);
canvas.addEventListener('pointercancel', endCameraDrag);

// --- キーボード操作 ---
window.addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();

  if (!state.keys[e.code]) {
    state.keys[e.code] = true;
    if (net.mode === 'playing') {
      if (e.code === 'Space') {
        sim.triggerMainAction(getMyControlledCharIdx());
      } else if (e.code === 'KeyQ') {
        sim.triggerTorakunRoar(getMyControlledCharIdx());
      } else if (e.code === 'KeyC') {
        sceneManager.resetCamera();
      } else if (e.code === 'KeyE') {
        state.touchInput.chargingThrow = true;
        state.touchInput.throwChargeTime = 0.25;
        const p = state.players[getMyControlledCharIdx()];
        if (p && (p.holding || p.holding2)) applySmartAimAssist(p);
      } else if (net.role === 'solo') {
        const numMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 };
        if (e.code in numMap) {
          state.activeCharIdx = numMap[e.code];
          ui.updateSkillButtonUI();
          ui.renderCharCardsHUD();
        } else if (e.code === 'Tab') {
          e.preventDefault();
          state.activeCharIdx = (state.activeCharIdx + 1) % CHAR_CONFIGS.length;
          ui.updateSkillButtonUI();
          ui.renderCharCardsHUD();
        }
      }
    }
  }
});

window.addEventListener('keyup', e => {
  state.keys[e.code] = false;
  if (e.code === 'KeyE' && state.touchInput.chargingThrow) {
    const charge = state.touchInput.throwChargeTime;
    state.touchInput.chargingThrow = false;
    state.touchInput.throwChargeTime = 0;
    const p = state.players[getMyControlledCharIdx()];
    sim.releaseThrow(getMyControlledCharIdx(), charge, p ? { dirX: p.dirX, dirY: p.dirY } : null);
  }
});

// --- UIボタンバインド ---
const btnMain = document.getElementById('btnActionMain');
const btnThrow = document.getElementById('btnActionThrow');
const btnSkill = document.getElementById('btnActionSkill');

btnMain.addEventListener('pointerdown', e => {
  e.preventDefault();
  btnMain.classList.add('is-pressed');
  state.touchInput.holdMain = true;
  sim.triggerMainAction(getMyControlledCharIdx());
});

btnThrow.addEventListener('pointerdown', e => {
  e.preventDefault();
  btnThrow.classList.add('is-pressed');
  state.touchInput.chargingThrow = true;
  state.touchInput.throwChargeTime = 0.25;
  const p = state.players[getMyControlledCharIdx()];
  if (p && (p.holding || p.holding2)) applySmartAimAssist(p);
});

btnSkill.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (btnSkill.disabled) return;
  btnSkill.classList.add('is-pressed');
  sim.triggerTorakunRoar(getMyControlledCharIdx());
});

window.addEventListener('pointerup', () => {
  btnMain.classList.remove('is-pressed');
  btnThrow.classList.remove('is-pressed');
  btnSkill.classList.remove('is-pressed');
  state.touchInput.holdMain = false;
  if (state.touchInput.chargingThrow) {
    const charge = state.touchInput.throwChargeTime;
    state.touchInput.chargingThrow = false;
    state.touchInput.throwChargeTime = 0;
    const p = state.players[getMyControlledCharIdx()];
    sim.releaseThrow(getMyControlledCharIdx(), charge, p ? { dirX: p.dirX, dirY: p.dirY } : null);
  }
});

document.getElementById('cameraResetBtn').addEventListener('click', () => {
  sfx.pick();
  sceneManager.resetCamera();
});

const SAMPLE_WORDS = ['おつかい123', 'ちょこん456', 'とらくん777', 'おこげ888', 'ちっぷ999'];
document.getElementById('passphraseInput').value = SAMPLE_WORDS[Math.floor(Math.random() * SAMPLE_WORDS.length)];
document.getElementById('playerNameInput').value = 'プレイヤー' + (Math.floor(Math.random() * 90) + 10);

document.getElementById('randomPassBtn').addEventListener('click', () => {
  document.getElementById('passphraseInput').value = SAMPLE_WORDS[Math.floor(Math.random() * SAMPLE_WORDS.length)];
  ui.setNetBanner('');
});

document.getElementById('copyPassBtn').addEventListener('click', () => {
  const val = document.getElementById('passphraseInput').value.trim();
  if (val) {
    navigator.clipboard?.writeText(val);
    ui.setNetBanner(`あいことば「${val}」をコピーしました！`, 'ok');
  }
});

document.getElementById('lobbyCopyBtn').addEventListener('click', () => {
  if (net.passphrase) {
    navigator.clipboard?.writeText(net.passphrase);
    sfx.pick();
  }
});

document.getElementById('btnOpenRulesTitle').addEventListener('click', () => { sfx.pick(); ui.openRulesModal(); });
document.getElementById('btnCloseRules').addEventListener('click', () => { sfx.pick(); ui.closeRulesModal(); });
document.getElementById('btnRulesPrev').addEventListener('click', () => { if (ui.rulesPage > 0) { sfx.pick(); ui.rulesPage--; ui.renderRulesModalUI(); } });
document.getElementById('btnRulesNext').addEventListener('click', () => {
  if (ui.rulesPage < 2) { sfx.pick(); ui.rulesPage++; ui.renderRulesModalUI(); }
  else { sfx.pick(); ui.closeRulesModal(); }
});

document.getElementById('btnCreateRoom').addEventListener('click', () => {
  const pass = document.getElementById('passphraseInput').value.trim();
  peerSync.startAsHost(pass, ui.getMyName());
});
document.getElementById('btnJoinRoom').addEventListener('click', () => {
  const pass = document.getElementById('passphraseInput').value.trim();
  peerSync.startAsGuest(pass, ui.getMyName());
});

document.getElementById('btnOpenRankingTitle').addEventListener('click', () => { sfx.pick(); ui.openRankingModal(1); });
document.getElementById('btnOpenRankingResult').addEventListener('click', () => { sfx.pick(); ui.openRankingModal(state.stage || 1); });
document.getElementById('btnCloseRanking').addEventListener('click', () => { sfx.pick(); ui.closeRankingModal(); });
document.getElementById('btnRefreshRanking').addEventListener('click', () => { sfx.pick(); ui.fetchStageRankings(ui.rankingState.selectedStage || 1); });
document.getElementById('rankingFilterTabs').querySelectorAll('button[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    sfx.pick();
    ui.rankingState.filterMode = btn.getAttribute('data-filter') || 'all';
    ui.renderRankingModalUI();
  });
});

document.getElementById('lobbyStageSelect').addEventListener('change', e => {
  if (net.role !== 'host') return;
  net.lobbyStartStage = Number(e.target.value) || 1;
  sfx.pick();
  peerSync.broadcastLobbyState();
  ui.renderLobbyUI();
});

document.getElementById('lobbyTeamNameInput').addEventListener('input', e => {
  if (net.role !== 'host') return;
  net.lobbyTeamName = e.target.value.slice(0, 14);
  peerSync.broadcastLobbyState();
  ui.renderLobbyUI();
});

document.getElementById('btnLeaveLobby').addEventListener('click', () => {
  if (net.transport === 'broadcast' && net.bc) {
    try { net.bc.postMessage({ to: 'host', from: net.myPeerId, type: 'bc_leave' }); } catch (e) {}
  }
  peerSync.destroyPeer();
  net.role = 'solo';
  ui.setNetBanner('');
  ui.showScreen('title');
});

document.getElementById('btnToggleReady').addEventListener('click', () => {
  sfx.pick();
  if (net.role === 'host') {
    const me = net.members[net.myPeerId];
    if (me) {
      me.ready = !me.ready;
      peerSync.broadcastLobbyState();
      ui.renderLobbyUI();
    }
  } else if (net.role === 'guest') {
    peerSync.sendToHost({ type: 'toggle_ready' });
  }
});

document.getElementById('btnStartMultiGame').addEventListener('click', () => {
  if (net.role !== 'host') return;
  sfx.deliver();
  const startStage = net.lobbyStartStage || 1;
  startStageWith3D(startStage, false, false);
  peerSync.broadcastToGuests({
    type: 'start_game',
    startStage,
    lobbyTeamName: net.lobbyTeamName,
    members: net.members,
    snapshot: null
  });
  sim.broadcastSnapshot();
  ui.showScreen('playing');
});

document.getElementById('backToLobbyBtn').addEventListener('click', () => {
  if (net.role === 'solo') ui.showScreen('title');
  else if (net.role === 'host') {
    Object.values(net.members).forEach(m => { m.ready = false; });
    peerSync.broadcastLobbyState();
    ui.showScreen('lobby');
  } else ui.showScreen('lobby');
});

document.getElementById('practiceToggleBtn').addEventListener('click', () => {
  if (net.role === 'guest') return;
  state.practiceMode = !state.practiceMode;
  ui.updatePracticeBtnUI();
  ui.updateHeaderHUD();
  if (net.role === 'host') {
    peerSync.broadcastLobbyState();
    if (net.mode === 'playing') sim.broadcastSnapshot();
  }
});

document.getElementById('nextStageBtn').addEventListener('click', () => {
  if (net.role === 'guest') return;
  const nextStageNum = Math.min(STAGE_CONFIGS.length, state.stage + 1);
  sfx.deliver();
  startStageWith3D(nextStageNum, net.role === 'solo', true);
  if (net.role === 'host') sim.broadcastSnapshot();
});

document.getElementById('playAgainBtn').addEventListener('click', () => {
  if (net.role === 'solo') startStageWith3D(1, true, false);
  else if (net.role === 'host') {
    startStageWith3D(1, false, false);
    peerSync.broadcastToGuests({
      type: 'start_game',
      startStage: 1,
      lobbyTeamName: net.lobbyTeamName,
      members: net.members
    });
    sim.broadcastSnapshot();
  }
});

document.getElementById('resultToLobbyBtn').addEventListener('click', () => {
  if (net.role === 'solo') ui.showScreen('title');
  else if (net.role === 'host') {
    Object.values(net.members).forEach(m => { m.ready = false; });
    peerSync.broadcastLobbyState();
    ui.showScreen('lobby');
  } else ui.showScreen('lobby');
});

['pointerdown', 'keydown'].forEach(ev => {
  window.addEventListener(ev, () => { if (sfx.isBgmEnabled()) sfx.startBgm(); }, { once: true });
});

document.getElementById('bgmToggleBtn').addEventListener('click', () => {
  const on = sfx.toggleBgm();
  document.getElementById('bgmToggleBtn').textContent = on ? '🎵 BGM: ON' : '🔇 BGM: OFF';
});

const toggleFullscreenAndLandscape = async () => {
  try {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      if (screen.orientation?.lock) { try { await screen.orientation.lock('landscape'); } catch (e) {} }
    } else {
      if (screen.orientation?.unlock) { try { screen.orientation.unlock(); } catch (e) {} }
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    }
  } catch (e) {}
};
document.getElementById('fullscreenToggleBtn').addEventListener('click', toggleFullscreenAndLandscape);
document.getElementById('titleFullscreenBtn').addEventListener('click', toggleFullscreenAndLandscape);

function handleResize() {
  const rect = canvas.getBoundingClientRect();
  sceneManager.resize(rect.width || GAME_W, rect.height || GAME_H);
}
window.addEventListener('resize', handleResize);

// --- メインループ ---
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // J / L キーでのカメラ旋回サポート
  if (net.mode === 'playing') {
    if (state.keys['KeyJ']) sceneManager.rotateCamera(2.1 * dt, 0);
    if (state.keys['KeyL']) sceneManager.rotateCamera(-2.1 * dt, 0);
  }

  sim.update(dt);
  ui.updateCountdownOverlay();
  sceneManager.syncAndRender(
    state,
    net,
    getMyControlledCharIdx(),
    getCurrentStageConfig(),
    dt,
    now * 0.001
  );
  requestAnimationFrame(loop);
}

// 起動処理
initVirtualStick();
handleResize();
ui.renderTitleMascotShowcase();
startStageWith3D(1, true, false);
ui.showScreen('title');
requestAnimationFrame(loop);