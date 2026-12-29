import {
  CHAR_CONFIGS,
  CLERKS_CONFIG,
  GAME_W,
  ITEM_DEFS,
  STAGE_CONFIGS,
  STATIONS
} from '../config/constants.js';

export const state = {
  stage: 1,
  stageDeliveries: 0,
  stageQuota: 2,
  resultKind: 'none',
  score: 0,
  deliveries: 0,
  timeLeft: 90,
  practiceMode: false,
  gameOver: false,
  activeCharIdx: 0,
  matchPlayerCount: 1,
  matchTeamName: '',
  rankingRecordedForStage: false,
  order: [],
  bagging: { status: 'empty', progress: 0, items: [] },
  shelfStocks: {},
  shelfRestockTimers: {},
  counterItems: {},
  floorItems: [],
  flyingItems: [],
  particles: [],
  players: [],
  clerks: [],
  carts: [],
  mamaHappyTimer: 0,
  countdownTimer: 0,
  countdownGoTimer: 0,
  lastCountdownSec: 0,
  keys: {},
  touchInput: {
    holdMain: false,
    chargingThrow: false,
    throwChargeTime: 0,
    pointerAimActive: false,
    ndcX: 0,
    ndcY: 0,
    aimLandingX: 400,
    aimLandingY: 270
  }
};

export const net = {
  mode: 'title',
  lobbyStartStage: 1,
  lobbyTeamName: '',
  role: 'solo',
  transport: 'peerjs',
  passphrase: '',
  myName: 'プレイヤー',
  myPeerId: '',
  peer: null,
  bc: null,
  hostConn: null,
  guestConns: {},
  members: {},
  remoteInputs: {},
  syncTimer: 0,
  inputSendTimer: 0
};

export function getMyControlledCharIdx() {
  if (net.role === 'solo') return state.activeCharIdx;
  const me = net.members[net.myPeerId];
  return me ? me.charIdx : 0;
}

export function getCurrentStageConfig() {
  return STAGE_CONFIGS[Math.min(STAGE_CONFIGS.length - 1, Math.max(0, state.stage - 1))];
}

export function getActiveStations() {
  return STATIONS.filter(st => {
    const minOk = (st.minStage || 1) <= state.stage;
    const maxOk = !st.maxStage || state.stage <= st.maxStage;
    return minOk && maxOk;
  });
}

export function spawnParticles(x, y, color, count = 8, text = null) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 35 + Math.random() * 65;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
      color,
      size: 3.5 + Math.random() * 2.5,
      text: i === 0 ? text : null
    });
  }
}

export function generateNewOrder(onOrderUpdated) {
  const sCfg = getCurrentStageConfig();
  const pool = sCfg.items;
  const span = sCfg.maxOrderItems - sCfg.minOrderItems + 1;
  const count = sCfg.minOrderItems + Math.min(span - 1, state.stageDeliveries);
  const items = [];
  for (let i = 0; i < count; i++) {
    let type = pool[Math.floor(Math.random() * pool.length)];
    if (ITEM_DEFS[type]?.heavy && items.some(it => ITEM_DEFS[it.type]?.heavy)) {
      const lightPool = pool.filter(k => !ITEM_DEFS[k]?.heavy);
      if (lightPool.length > 0) type = lightPool[Math.floor(Math.random() * lightPool.length)];
    }
    items.push({ type, scanned: false });
  }
  state.order = items;
  state.bagging = { status: 'empty', progress: 0, items: [] };
  onOrderUpdated?.();
}

export function setupStage(stageNum, isSolo = true, keepScore = false, hooks = {}) {
  state.stage = stageNum;
  const sCfg = getCurrentStageConfig();

  if (!keepScore) {
    state.score = 0;
    state.deliveries = 0;
    if (hooks.resolveTeamMeta) {
      const meta = hooks.resolveTeamMeta(isSolo);
      state.matchPlayerCount = meta.playerCount;
      state.matchTeamName = meta.teamName;
    }
  }
  state.rankingRecordedForStage = false;
  state.stageDeliveries = 0;
  state.stageQuota = sCfg.quota;
  state.resultKind = 'none';
  state.timeLeft = sCfg.timeLimit;
  state.gameOver = false;
  state.shelfStocks = {};
  state.shelfRestockTimers = {};
  STATIONS.forEach(st => {
    if (st.kind === 'dispenser') {
      state.shelfStocks[st.id] = st.maxStock || 3;
      state.shelfRestockTimers[st.id] = 0;
    }
  });
  state.counterItems = {};
  state.floorItems = [];
  state.flyingItems = [];
  state.particles = [];
  state.carts = [];
  state.mamaHappyTimer = 0;

  if (sCfg.runawayCarts) {
    state.carts = [
      { id: 0, x: 185, y: 208, vx: 135, vy: 0, minX: 175, maxX: 625, radius: 17 },
      { id: 1, x: 615, y: 382, vx: -145, vy: 0, minX: 180, maxX: 625, radius: 17 }
    ];
  }

  const activeSet = new Set();
  if (isSolo) {
    CHAR_CONFIGS.forEach((_, i) => activeSet.add(i));
    if (!keepScore) state.activeCharIdx = 0;
  } else {
    Object.values(net.members).forEach(m => activeSet.add(m.charIdx));
    const me = net.members[net.myPeerId];
    if (me) state.activeCharIdx = me.charIdx;
  }

  state.players = CHAR_CONFIGS.map((cfg, idx) => {
    const owner = Object.values(net.members).find(m => m.charIdx === idx);
    return {
      ...cfg,
      activeInMatch: activeSet.has(idx),
      ownerName: owner ? owner.name : (isSolo ? '' : 'おやすみ'),
      x: cfg.startX,
      y: cfg.startY,
      vx: 0,
      vy: 0,
      dirX: 0,
      dirY: 1,
      walkPhase: 0,
      inTunnel: false,
      holding: null,
      holding2: null,
      justDroppedTimer: 0,
      cartHitTimer: 0,
      cartKnockVx: 0,
      cartKnockVy: 0,
      rescueBoostTimer: 0,
      chibiBoostTimer: 0,
      roarCooldown: 0,
      roarAnimTimer: 0,
      alertGauge: 0,
      lostState: 'none',
      lostTimer: 0,
      carrierClerkId: null,
      baggingNow: false
    };
  });

  state.clerks = CLERKS_CONFIG.slice(0, sCfg.clerkCount).map(cfg => ({
    ...cfg,
    speed: cfg.speed * sCfg.clerkSpeedMult,
    x: cfg.waypoints[0].x,
    y: cfg.waypoints[0].y,
    wpIndex: 1,
    patrolDir: 1,
    lookAroundTimer: 0,
    lookBaseFacing: 0,
    lookPhase: 0,
    stunTimer: 0,
    surpriseTimer: 0,
    facing: 0,
    walkPhase: 0,
    carryingCharId: null,
    chaseTargetId: null,
    chaseTimer: 0,
    navQueue: [],
    returningToPatrol: false,
    stuckTimer: 0
  }));

  generateNewOrder(hooks.onOrderUpdated);
  hooks.onStageSetupDone?.();

  const startMsg = sCfg.slipperyFloor
    ? `STAGE ${sCfg.stage}：${sCfg.title}（床がツルツル滑るよ！）`
    : sCfg.newItemLabels.length > 0
      ? `STAGE ${sCfg.stage}！新要素: ${sCfg.newItemLabels.join('・')}`
      : `STAGE ${sCfg.stage}：${sCfg.title}！`;
  spawnParticles(GAME_W / 2, 160, sCfg.slipperyFloor ? '#38bdf8' : '#f59e0b', 16, startMsg);
  state.countdownTimer = 3.0;
  state.countdownGoTimer = 0;
  state.lastCountdownSec = 4;
}

export function createGameSnapshot() {
  return {
    stage: state.stage,
    stageDeliveries: state.stageDeliveries,
    stageQuota: state.stageQuota,
    resultKind: state.resultKind,
    matchPlayerCount: state.matchPlayerCount,
    matchTeamName: state.matchTeamName,
    countdownTimer: state.countdownTimer || 0,
    countdownGoTimer: state.countdownGoTimer || 0,
    score: state.score,
    deliveries: state.deliveries,
    timeLeft: state.timeLeft,
    practiceMode: state.practiceMode,
    gameOver: state.gameOver,
    order: state.order,
    bagging: state.bagging,
    shelfStocks: state.shelfStocks,
    shelfRestockTimers: state.shelfRestockTimers,
    counterItems: state.counterItems,
    floorItems: state.floorItems,
    flyingItems: state.flyingItems,
    carts: state.carts,
    mamaHappyTimer: state.mamaHappyTimer,
    players: state.players.map(p => ({
      id: p.id,
      activeInMatch: p.activeInMatch,
      ownerName: p.ownerName,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      dirX: p.dirX,
      dirY: p.dirY,
      walkPhase: p.walkPhase,
      inTunnel: p.inTunnel,
      holding: p.holding,
      holding2: p.holding2,
      cartHitTimer: p.cartHitTimer || 0,
      rescueBoostTimer: p.rescueBoostTimer,
      chibiBoostTimer: p.chibiBoostTimer || 0,
      roarCooldown: p.roarCooldown || 0,
      roarAnimTimer: p.roarAnimTimer || 0,
      alertGauge: p.alertGauge,
      lostState: p.lostState,
      lostTimer: p.lostTimer,
      baggingNow: p.baggingNow
    })),
    clerks: state.clerks.map(c => ({
      id: c.id,
      apronColor: c.apronColor,
      hairColor: c.hairColor,
      viewDist: c.viewDist,
      viewAngle: c.viewAngle,
      x: Math.round(c.x * 10) / 10,
      y: Math.round(c.y * 10) / 10,
      facing: c.facing,
      walkPhase: c.walkPhase,
      lookAroundTimer: c.lookAroundTimer || 0,
      stunTimer: c.stunTimer || 0,
      surpriseTimer: c.surpriseTimer || 0,
      carryingCharId: c.carryingCharId
    }))
  };
}