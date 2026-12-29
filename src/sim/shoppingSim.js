import {
  CHIBI_GAP,
  GAME_H,
  GAME_W,
  ITEM_DEFS,
  STAGE_CONFIGS,
  STATIONS,
  TUNNELS
} from '../config/constants.js';
import {
  createGameSnapshot,
  generateNewOrder,
  getActiveStations,
  getCurrentStageConfig,
  getMyControlledCharIdx,
  net,
  spawnParticles,
  state
} from '../state/gameState.js';
import { computeThrowAimFromPointer } from '../render3d/aimRaycast.js';

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function distPointToRect(px, py, rx, ry, rw, rh) {
  const cx = Math.max(rx, Math.min(px, rx + rw));
  const cy = Math.max(ry, Math.min(py, ry + rh));
  return Math.hypot(px - cx, py - cy);
}

export function circleRectOverlap(cx, cy, cr, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) < (cr * cr);
}

function resolvePlayerObstacles(p, nextX, nextY) {
  let x = Math.max(28 + p.radius, Math.min(GAME_W - 28 - p.radius, nextX));
  let y = Math.max(92, Math.min(GAME_H - 22 - p.radius, nextY));

  const rects = [];
  for (const st of getActiveStations()) {
    if (st.solid) rects.push({ x: st.x, y: st.y, w: st.w, h: st.h });
  }
  if (!p.canUseChibiGap) {
    rects.push({ ...CHIBI_GAP });
  }

  for (let iter = 0; iter < 2; iter++) {
    for (const r of rects) {
      const closestX = Math.max(r.x, Math.min(x, r.x + r.w));
      const closestY = Math.max(r.y, Math.min(y, r.y + r.h));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < p.radius * p.radius) {
        if (distSq > 0.0001) {
          const d = Math.sqrt(distSq);
          const overlap = p.radius - d;
          x += (dx / d) * overlap;
          y += (dy / d) * overlap;
        } else {
          const dLeft = Math.abs(x - r.x);
          const dRight = Math.abs(r.x + r.w - x);
          const dTop = Math.abs(y - r.y);
          const dBottom = Math.abs(y + r.h - y);
          const minD = Math.min(dLeft, dRight, dTop, dBottom);
          if (minD === dLeft) x = r.x - p.radius;
          else if (minD === dRight) x = r.x + r.w + p.radius;
          else if (minD === dTop) y = r.y - p.radius;
          else y = r.y + r.h + p.radius;
        }
      }
    }
    x = Math.max(28 + p.radius, Math.min(GAME_W - 28 - p.radius, x));
    y = Math.max(92, Math.min(GAME_H - 22 - p.radius, y));
  }

  return { x, y };
}

function isInsideTunnel(x, y) {
  for (const t of TUNNELS) {
    if (x >= t.x - 4 && x <= t.x + t.w + 4 && y >= t.y - 6 && y <= t.y + t.h + 6) {
      return true;
    }
  }
  if (x >= CHIBI_GAP.x - 4 && x <= CHIBI_GAP.x + CHIBI_GAP.w + 4 &&
      y >= CHIBI_GAP.y - 8 && y <= CHIBI_GAP.y + CHIBI_GAP.h + 8) {
    return true;
  }
  return false;
}

export function sanitizeFloorDropPos(rawX, rawY) {
  let x = Math.max(46, Math.min(GAME_W - 46, rawX));
  let y = Math.max(108, Math.min(GAME_H - 42, rawY));

  if (y < 168 && (x < 325 || x > 475)) y = 176;
  if (x < 162 && y > 105 && y < 416) {
    if (y < 205) y = 180;
    else if (y < 268) y = 248;
    else x = 166;
  }
  if (y >= 254 && y <= 332) {
    const inDeadGap = (x < 185) || (x > 251 && x < 345) || (x > 455 && x < 513) || (x > 671);
    if (inDeadGap) y = (y < 293) ? 250 : 336;
  }
  if (y >= 404) {
    if (x < 176) { x = 178; y = 432; }
    else if (x > 212 && x < 462 && state.stage >= 3) y = 424;
    else if (x >= 456) {
      if (y >= 426 || (x > 602 && x < 622) || x > 748) {
        y = 424;
        if (x > 744) x = 738;
      }
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    for (const st of getActiveStations()) {
      if (!st.solid) continue;
      const pad = 16;
      if (x >= st.x - pad && x <= st.x + st.w + pad && y >= st.y - pad && y <= st.y + st.h + pad) {
        const dLeft = Math.abs(x - (st.x - pad));
        const dRight = Math.abs((st.x + st.w + pad) - x);
        const dTop = Math.abs(y - (st.y - pad));
        const dBottom = Math.abs((st.y + st.h + pad) - y);
        const minD = Math.min(dLeft, dRight, dTop, dBottom);
        if (minD === dTop && st.y - pad >= 106) y = st.y - pad;
        else if (minD === dBottom && st.y + st.h + pad <= GAME_H - 36) y = st.y + st.h + pad;
        else if (minD === dLeft && st.x - pad >= 44) x = st.x - pad;
        else if (st.x + st.w + pad <= GAME_W - 44) x = st.x + st.w + pad;
        else y = Math.max(106, st.y - pad);
      }
    }
  }

  return {
    x: Math.max(46, Math.min(GAME_W - 46, x)),
    y: Math.max(108, Math.min(GAME_H - 42, y))
  };
}

function getNearestStation(p, maxDist = 42) {
  let best = null;
  let bestD = maxDist;
  for (const st of getActiveStations()) {
    const edgeDist = distPointToRect(p.x, p.y, st.x, st.y, st.w, st.h) - p.radius;
    if (edgeDist < bestD) {
      bestD = edgeDist;
      best = st;
    }
  }
  return best;
}

function getNearestFloorItem(p, maxDist = 64) {
  let bestIdx = -1;
  let bestD = maxDist;
  state.floorItems.forEach((fi, idx) => {
    const d = dist(p.x, p.y, fi.x, fi.y);
    if (d < bestD) {
      bestD = d;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function isClerkBlocked(cx, cy, r = 11, ignoreLostCenter = false) {
  if (cx < 28 + r || cx > GAME_W - 28 - r || cy < 92 || cy > GAME_H - 22 - r) return true;
  for (const st of getActiveStations()) {
    if (!st.solid) continue;
    if (ignoreLostCenter && st.kind === 'lost_center') continue;
    if (circleRectOverlap(cx, cy, r, st.x, st.y, st.w, st.h)) return true;
  }
  if (circleRectOverlap(cx, cy, r, CHIBI_GAP.x, CHIBI_GAP.y, CHIBI_GAP.w, CHIBI_GAP.h)) return true;
  for (const t of TUNNELS) {
    if (circleRectOverlap(cx, cy, r, t.x, t.y, t.w, t.h)) return true;
  }
  return false;
}

function moveClerkAvoidingObstacles(clerk, dirX, dirY, stepDist, ignoreLostCenter = false) {
  const r = 11;
  const dx = dirX * stepDist;
  const dy = dirY * stepDist;
  const nextX = clerk.x + dx;
  const nextY = clerk.y + dy;

  if (!isClerkBlocked(nextX, nextY, r, ignoreLostCenter)) {
    clerk.x = nextX;
    clerk.y = nextY;
    return;
  }
  let moved = false;
  if (Math.abs(dx) > 0.001 && !isClerkBlocked(nextX, clerk.y, r, ignoreLostCenter)) {
    clerk.x = nextX;
    moved = true;
  }
  if (Math.abs(dy) > 0.001 && !isClerkBlocked(clerk.x, nextY, r, ignoreLostCenter)) {
    clerk.y = nextY;
    moved = true;
  }
  if (moved) return;

  const perpAngles = [Math.PI / 2, -Math.PI / 2, Math.PI * 0.75, -Math.PI * 0.75];
  const baseAng = Math.atan2(dirY, dirX);
  for (const offset of perpAngles) {
    const ang = baseAng + offset;
    const sx = clerk.x + Math.cos(ang) * stepDist;
    const sy = clerk.y + Math.sin(ang) * stepDist;
    if (!isClerkBlocked(sx, sy, r, ignoreLostCenter)) {
      clerk.x = sx;
      clerk.y = sy;
      return;
    }
  }
}

function buildClerkToLostCenterRoute(clerk) {
  const narrowLaneX = 166.5;
  const lowerLaneX = 188;
  const upperCorridorY = 215;
  const lowerCorridorY = 342;
  const route = [];
  if (clerk.y < 293) {
    route.push({ x: clerk.x, y: upperCorridorY });
    route.push({ x: narrowLaneX, y: upperCorridorY });
    route.push({ x: narrowLaneX, y: lowerCorridorY });
  } else {
    route.push({ x: clerk.x, y: lowerCorridorY });
  }
  route.push({ x: lowerLaneX, y: lowerCorridorY });
  route.push({ x: lowerLaneX, y: 468 });
  return route;
}

function buildClerkReturnToPatrolRoute(clerk) {
  const wp = clerk.waypoints[clerk.wpIndex] || clerk.waypoints[0];
  const narrowLaneX = 166.5;
  const lowerLaneX = 188;
  const upperCorridorY = 215;
  const lowerCorridorY = 342;
  const route = [
    { x: lowerLaneX, y: 416 },
    { x: lowerLaneX, y: lowerCorridorY }
  ];
  if (wp.y < 293) {
    route.push({ x: narrowLaneX, y: lowerCorridorY });
    route.push({ x: narrowLaneX, y: upperCorridorY });
    route.push({ x: wp.x, y: upperCorridorY });
  } else {
    route.push({ x: wp.x, y: lowerCorridorY });
  }
  route.push({ x: wp.x, y: wp.y });
  return route;
}

function givePlayerItem(p, itemType) {
  if (!p.holding) { p.holding = itemType; return true; }
  if (p.maxCarry >= 2 && !p.holding2 && itemType !== 'bag' && p.holding !== 'bag') {
    p.holding2 = itemType;
    return true;
  }
  return false;
}

function takePlayerItem(p) {
  if (p.holding2) { const item = p.holding2; p.holding2 = null; return item; }
  if (p.holding) { const item = p.holding; p.holding = null; return item; }
  return null;
}

export function hasPlayerSpace(p, itemType = 'milk') {
  if (!p.holding) return true;
  if (p.maxCarry >= 2 && !p.holding2 && itemType !== 'bag' && p.holding !== 'bag') return true;
  return false;
}

export function applySmartAimAssist(p) {
  if (!p) return;
  const curAng = Math.atan2(p.dirY || 0, p.dirX || 1);
  const thrownType = p.holding2 || p.holding;
  const itemThrowMult = ITEM_DEFS[thrownType]?.throwMult || 1.0;
  const maxReach = p.throwPower * itemThrowMult * 0.72;
  const maxCone = (36 * Math.PI) / 180;

  let bestTarget = null;
  let bestScore = Infinity;

  state.players.forEach(mate => {
    if (!mate.activeInMatch || mate.id === p.id || mate.lostState !== 'none') return;
    if (thrownType && !hasPlayerSpace(mate, thrownType)) return;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 24 || d > maxReach + 45) return;
    let diff = Math.atan2(dy, dx) - curAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= maxCone) {
      const score = Math.abs(diff) * 140 + d * 0.25;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = { x: mate.x, y: mate.y };
      }
    }
  });

  if (!bestTarget) {
    getActiveStations().forEach(st => {
      if (st.kind !== 'counter') return;
      const cap = st.capacity || Math.max(1, Math.floor(st.w / 48));
      const raw = state.counterItems[st.id];
      const slots = Array.isArray(raw) ? raw : (raw ? [raw] : []);
      for (let i = 0; i < cap; i++) {
        if (slots[i]) continue;
        const sx = st.x + (st.w / (cap + 1)) * (i + 1);
        const sy = st.y + st.h * 0.5;
        const dx = sx - p.x;
        const dy = sy - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 24 || d > maxReach + 35) continue;
        let diff = Math.atan2(dy, dx) - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= maxCone * 0.85) {
          const score = Math.abs(diff) * 160 + d * 0.3;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = { x: sx, y: sy };
          }
        }
      }
    });
  }

  if (bestTarget) {
    const targetAng = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
    let diff = targetAng - curAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const snappedAng = curAng + diff * 0.78;
    p.dirX = Math.cos(snappedAng);
    p.dirY = Math.sin(snappedAng);
  }
}

export class ShoppingSimulator {
  constructor({ sceneManager, peerSync, emitSfx, ui }) {
    this.sceneManager = sceneManager;
    this.peerSync = peerSync;
    this.emitSfx = emitSfx;
    this.ui = ui;
  }

  getLocalScreenInput() {
    let sx = 0;
    let sy = 0;
    if (state.keys['ArrowLeft'] || state.keys['KeyA']) sx -= 1;
    if (state.keys['ArrowRight'] || state.keys['KeyD']) sx += 1;
    if (state.keys['ArrowUp'] || state.keys['KeyW']) sy -= 1;
    if (state.keys['ArrowDown'] || state.keys['KeyS']) sy += 1;

    if (sx !== 0 && sy !== 0) {
      const inv = 1 / Math.SQRT2;
      sx *= inv;
      sy *= inv;
    }

    if (sx === 0 && sy === 0 && window.virtualStickState?.active) {
      sx = window.virtualStickState.dx;
      sy = window.virtualStickState.dy;
      const len = Math.hypot(sx, sy);
      if (len > 1) {
        sx /= len;
        sy /= len;
      }
    }
    return { sx, sy };
  }

  screenToWorldMove(sx, sy) {
    if (sx === 0 && sy === 0) return { mx: 0, my: 0 };
    const { forward, right } = this.sceneManager.getCameraBasisXZ();
    let wx = right.x * sx - forward.x * sy;
    let wy = right.z * sx - forward.z * sy;
    const len = Math.hypot(wx, wy);
    if (len > 1) {
      wx /= len;
      wy /= len;
    }
    return { mx: wx, my: wy };
  }

  updateAimForPlayer(p, dt) {
    if (!p) return null;
    const thrownType = p.holding2 || p.holding;
    const itemDef = ITEM_DEFS[thrownType];

    if (state.touchInput.pointerAimActive) {
      const aim = computeThrowAimFromPointer(
        this.sceneManager.camera,
        state.touchInput.ndcX,
        state.touchInput.ndcY,
        p,
        itemDef,
        GAME_W,
        GAME_H
      );
      if (aim) {
        p.dirX = aim.dirX;
        p.dirY = aim.dirY;
        state.touchInput.throwChargeTime = aim.chargeRatio;
        applySmartAimAssist(p);
        return {
          dirX: p.dirX,
          dirY: p.dirY,
          chargeRatio: state.touchInput.throwChargeTime
        };
      }
    }

    if (window.virtualStickState?.active) {
      const { sx, sy } = this.getLocalScreenInput();
      const { mx, my } = this.screenToWorldMove(sx, sy);
      if (mx !== 0 || my !== 0) {
        const turnSpeed = 2.1;
        const targetAng = Math.atan2(my, mx);
        let curAng = Math.atan2(p.dirY || 0, p.dirX || 1);
        let diff = targetAng - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const step = turnSpeed * dt;
        curAng = Math.abs(diff) <= step ? targetAng : curAng + Math.sign(diff) * step;
        p.dirX = Math.cos(curAng);
        p.dirY = Math.sin(curAng);
        return { dirX: p.dirX, dirY: p.dirY, chargeRatio: state.touchInput.throwChargeTime };
      }
    }

    applySmartAimAssist(p);
    return { dirX: p.dirX, dirY: p.dirY, chargeRatio: state.touchInput.throwChargeTime };
  }

  triggerMainAction(charIdx) {
    if (state.gameOver || net.mode !== 'playing' || (state.countdownTimer || 0) > 0) return;

    if (net.role === 'guest') {
      this.peerSync.sendToHost({ type: 'guest_action_main' });
      return;
    }

    const p = state.players[charIdx];
    if (!p || !p.activeInMatch || p.lostState !== 'none') return;

    const st = getNearestStation(p, 38);

    // 1) 迷子センター救出
    if (st && st.kind === 'lost_center') {
      const trapped = state.players.filter(other => other.activeInMatch && other.lostState === 'in_center');
      if (trapped.length > 0) {
        trapped.forEach((t, idx) => {
          t.lostState = 'none';
          t.lostTimer = 0;
          t.alertGauge = 0;
          t.vx = 0;
          t.vy = 0;
          t.x = 194;
          t.y = 432 + idx * 14;
          spawnParticles(t.x, t.y - 12, '#34d399', 12, 'たすかった！');
        });
        if (p.type === 'koro') {
          state.score += 30;
          p.rescueBoostTimer = 6.0;
          if (!state.practiceMode) state.timeLeft = Math.min(180, state.timeLeft + 3);
          this.ui.updateHeaderHUD();
          spawnParticles(p.x, p.y - 26, '#f472b6', 14, 'レスキュー+30点＆+3秒！');
        }
        this.emitSfx('rescue');
        this.ui.renderCharCardsHUD();
        return;
      }
    }

    // 2) ママへ納品
    if (st && st.kind === 'mama_goal' && p.holding === 'bag') {
      p.holding = null;
      state.deliveries += 1;
      state.stageDeliveries += 1;
      const chokonBonus = p.type === 'chokon' ? 30 : 0;
      const bonusScore = 100 + state.order.length * 30 + chokonBonus;
      state.score += bonusScore;
      if (!state.practiceMode) {
        const extraSec = p.type === 'chokon' ? 18 : 12;
        state.timeLeft = Math.min(180, state.timeLeft + extraSec);
      }
      state.mamaHappyTimer = 2.4;
      const label = chokonBonus > 0 ? `おさいふ+${bonusScore}点＆+18秒！` : `+${bonusScore}点！`;
      spawnParticles(st.x + st.w / 2, st.y + 20, '#f59e0b', 16, label);
      this.emitSfx('deliver');

      if (state.stageDeliveries >= state.stageQuota) {
        const timeBonus = state.practiceMode ? 100 : Math.ceil(state.timeLeft) * 15;
        state.score += timeBonus;
        state.gameOver = true;
        state.resultKind = state.stage >= STAGE_CONFIGS.length ? 'all_clear' : 'stage_clear';
        this.ui.updateHeaderHUD();
        this.ui.renderCharCardsHUD();
        this.ui.showResultModal();
        if (net.role === 'host') this.broadcastSnapshot();
        return;
      }

      generateNewOrder(() => this.ui.updateOrderHUD());
      this.ui.updateHeaderHUD();
      this.ui.renderCharCardsHUD();
      return;
    }

    // 3) レジスキャン
    if (st && st.kind === 'register' && (p.holding || p.holding2) && p.holding !== 'bag') {
      let scannedAny = false;
      ['holding2', 'holding'].forEach(slotKey => {
        const heldItem = p[slotKey];
        if (!heldItem || heldItem === 'bag') return;
        const targetSlot = state.order.find(o => !o.scanned && o.type === heldItem);
        if (targetSlot) {
          targetSlot.scanned = true;
          p[slotKey] = null;
          scannedAny = true;
          if (p.type === 'chip') {
            state.score += 10;
            this.ui.updateHeaderHUD();
          }
        }
      });
      if (!p.holding && p.holding2) {
        p.holding = p.holding2;
        p.holding2 = null;
      }

      if (scannedAny) {
        this.emitSfx('scan');
        const scanText = p.type === 'chip' ? 'おトク鼻ピッ！+10点' : 'ピッ！';
        spawnParticles(st.x + st.w / 2, st.y + 20, '#38bdf8', 10, scanText);

        if (state.order.every(o => o.scanned)) {
          state.bagging.status = 'ready';
          state.bagging.progress = 0;
          state.bagging.items = state.order.map(o => o.type);
          spawnParticles(685, 455, '#10b981', 12, '袋詰めOK！');
        }
        this.ui.updateOrderHUD();
        this.ui.renderCharCardsHUD();
        return;
      } else {
        spawnParticles(st.x + st.w / 2, st.y + 20, '#f43f5e', 6, 'メモにないよ！');
        return;
      }
    }

    // 4) 完成お買い物袋を取る
    if (st && st.kind === 'bagging' && !p.holding && !p.holding2 && state.bagging.status === 'done') {
      p.holding = 'bag';
      state.bagging.status = 'empty';
      state.bagging.progress = 0;
      state.bagging.items = [];
      this.emitSfx('pick');
      spawnParticles(p.x, p.y - 24, '#10b981', 10, 'ママへ運ぼう！');
      this.ui.updateOrderHUD();
      this.ui.renderCharCardsHUD();
      return;
    }

    // 5) カウンター置き・取り
    if (st && st.kind === 'counter') {
      const cap = st.capacity || Math.max(1, Math.floor(st.w / 48));
      if (!Array.isArray(state.counterItems[st.id])) {
        const oldVal = state.counterItems[st.id];
        state.counterItems[st.id] = new Array(cap).fill(null);
        if (oldVal) state.counterItems[st.id][0] = oldVal;
      }
      const slots = state.counterItems[st.id];
      const getSlotX = idx => st.x + (st.w / (cap + 1)) * (idx + 1);

      let bestFilled = -1;
      let bestFilledD = Infinity;
      let bestEmpty = -1;
      let bestEmptyD = Infinity;
      for (let i = 0; i < cap; i++) {
        const d = Math.abs(p.x - getSlotX(i));
        if (slots[i]) {
          if (d < bestFilledD) { bestFilledD = d; bestFilled = i; }
        } else {
          if (d < bestEmptyD) { bestEmptyD = d; bestEmpty = i; }
        }
      }

      const canPickSecondFromTable =
        p.maxCarry >= 2 && p.holding && !p.holding2 && (p.justDroppedTimer || 0) <= 0 &&
        bestFilled !== -1 && hasPlayerSpace(p, slots[bestFilled]);

      if ((!p.holding && !p.holding2) || canPickSecondFromTable) {
        if (bestFilled !== -1 && hasPlayerSpace(p, slots[bestFilled])) {
          const pickedType = slots[bestFilled];
          givePlayerItem(p, pickedType);
          slots[bestFilled] = null;
          this.emitSfx('pick');
          if (p.maxCarry >= 2 && p.holding2) {
            spawnParticles(p.x, p.y - 22, ITEM_DEFS[pickedType].color, 6, '2個目ゲット！');
          }
          this.ui.renderCharCardsHUD();
          return;
        }
      } else if (p.holding || p.holding2) {
        if (bestEmpty !== -1) {
          slots[bestEmpty] = takePlayerItem(p);
          p.justDroppedTimer = 0.45;
          this.emitSfx('place');
          this.ui.renderCharCardsHUD();
          return;
        }
      }
    }

    // 6) 床アイテム拾い
    const fIdx = getNearestFloorItem(p, 64);
    const canPickFromFloor =
      (!p.holding && !p.holding2) ||
      (p.maxCarry >= 2 && p.holding && !p.holding2 && (p.justDroppedTimer || 0) <= 0);
    if (fIdx !== -1 && canPickFromFloor && hasPlayerSpace(p, state.floorItems[fIdx].type)) {
      const pickedType = state.floorItems[fIdx].type;
      givePlayerItem(p, pickedType);
      state.floorItems.splice(fIdx, 1);
      this.emitSfx('pick');
      if (p.maxCarry >= 2 && p.holding2) {
        spawnParticles(p.x, p.y - 22, ITEM_DEFS[pickedType].color, 6, '2個目ゲット！');
      }
      this.ui.renderCharCardsHUD();
      return;
    }

    // 7) 棚から取る
    if (st && st.kind === 'dispenser' && hasPlayerSpace(p, st.itemType)) {
      const curStock = typeof state.shelfStocks[st.id] === 'number'
        ? state.shelfStocks[st.id]
        : (st.maxStock || 3);
      if (curStock <= 0) {
        spawnParticles(st.x + st.w / 2, st.y + 16, '#94a3b8', 6, '補充中だよ！');
        return;
      }
      state.shelfStocks[st.id] = curStock - 1;
      givePlayerItem(p, st.itemType);
      this.emitSfx('pick');
      const isHeavy = !!ITEM_DEFS[st.itemType].heavy;
      const msg = isHeavy
        ? `ずっしり重い！(残り${state.shelfStocks[st.id]})`
        : (p.maxCarry >= 2 && p.holding2)
          ? `2個目！(残り${state.shelfStocks[st.id]})`
          : `残り${state.shelfStocks[st.id]}個`;
      spawnParticles(p.x, p.y - 22, ITEM_DEFS[st.itemType].color, 6, msg);
      this.ui.renderCharCardsHUD();
      return;
    }

    // 8) 床へ置く
    if (p.holding || p.holding2) {
      const dropItem = takePlayerItem(p);
      const offsetSide = (!p.holding && !p.holding2) ? -10 : 10;
      const perpX = -p.dirY * (offsetSide * 0.5);
      const perpY = p.dirX * (offsetSide * 0.5);
      const safePos = sanitizeFloorDropPos(p.x + p.dirX * 20 + perpX, p.y + p.dirY * 20 + perpY);
      state.floorItems.push({ type: dropItem, x: safePos.x, y: safePos.y });
      p.justDroppedTimer = 0.45;
      this.emitSfx('place');
      this.ui.renderCharCardsHUD();
    }
  }

  releaseThrow(charIdx, chargeRatio, overrideDir = null) {
    if (net.mode !== 'playing' || (state.countdownTimer || 0) > 0) return;

    if (net.role === 'guest') {
      this.peerSync.sendGuestThrowRelease(chargeRatio, overrideDir);
      return;
    }

    const p = state.players[charIdx];
    if (!p || !p.activeInMatch || (!p.holding && !p.holding2) || p.lostState !== 'none') return;

    if (overrideDir && typeof overrideDir.dirX === 'number' && typeof overrideDir.dirY === 'number') {
      p.dirX = overrideDir.dirX;
      p.dirY = overrideDir.dirY;
    }

    const thrownType = takePlayerItem(p);
    const itemThrowMult = ITEM_DEFS[thrownType]?.throwMult || 1.0;
    const power = p.throwPower * itemThrowMult * (0.5 + Math.min(1, chargeRatio) * 0.55);
    const len = Math.hypot(p.dirX, p.dirY) || 1;
    const nx = p.dirX / len;
    const ny = p.dirY / len;

    state.flyingItems.push({
      type: thrownType,
      throwerId: p.id,
      x: p.x + nx * 14,
      y: p.y + ny * 14,
      z: 18,
      vx: nx * power,
      vy: ny * power,
      vz: ITEM_DEFS[thrownType]?.heavy ? 95 : 115
    });

    this.emitSfx('throwItem');
    this.ui.renderCharCardsHUD();
  }

  triggerTorakunRoar(charIdx) {
    if (state.gameOver || net.mode !== 'playing' || (state.countdownTimer || 0) > 0) return;

    if (net.role === 'guest') {
      this.peerSync.sendToHost({ type: 'guest_action_roar' });
      return;
    }

    const p = state.players[charIdx];
    if (!p || !p.activeInMatch || p.type !== 'torakun' || p.lostState !== 'none') return;
    if ((p.roarCooldown || 0) > 0) return;

    p.roarCooldown = 10.0;
    p.roarAnimTimer = 0.85;
    this.emitSfx('caughtLost');
    spawnParticles(p.x, p.y - 26, '#f59e0b', 18, '🦁 ガオーーーッ！！');

    let scaredCount = 0;
    state.clerks.forEach(clerk => {
      if (dist(p.x, p.y, clerk.x, clerk.y) <= 155) {
        clerk.stunTimer = 3.2;
        clerk.lookAroundTimer = 0;
        scaredCount++;
        if (clerk.carryingCharId !== null) {
          const victim = state.players[clerk.carryingCharId];
          if (victim) {
            victim.lostState = 'none';
            victim.carrierClerkId = null;
            victim.alertGauge = 0;
            spawnParticles(victim.x, victim.y - 16, '#34d399', 10, 'たすかった！');
          }
          clerk.carryingCharId = null;
        }
        spawnParticles(clerk.x, clerk.y - 34, '#38bdf8', 12, '😱 ﾋﾞｸｯ!!');
      }
    });

    if (scaredCount === 0) {
      spawnParticles(p.x, p.y - 10, '#fbbf24', 6, '店員さんが遠いよ！');
    }

    this.ui.updateSkillButtonUI();
    this.ui.renderCharCardsHUD();
  }

  broadcastSnapshot() {
    this.peerSync.broadcastToGuests({
      type: 'game_state',
      snapshot: createGameSnapshot()
    });
  }

  update(dt) {
    if (net.mode !== 'playing') return;

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mamaHappyTimer > 0) state.mamaHappyTimer = Math.max(0, state.mamaHappyTimer - dt);
    if ((state.countdownGoTimer || 0) > 0) state.countdownGoTimer = Math.max(0, state.countdownGoTimer - dt);

    if ((state.countdownTimer || 0) > 0) {
      const prevSec = Math.ceil(state.countdownTimer);
      if (prevSec !== state.lastCountdownSec && prevSec >= 1 && prevSec <= 3) {
        state.lastCountdownSec = prevSec;
        if (net.role !== 'guest') this.emitSfx('pick');
      }
      state.countdownTimer = Math.max(0, state.countdownTimer - dt);
      if (state.countdownTimer === 0) {
        state.countdownGoTimer = 0.8;
        state.lastCountdownSec = 0;
        if (net.role !== 'guest') this.emitSfx('bagDone');
      }
      if (net.role === 'host') {
        net.syncTimer += dt;
        if (net.syncTimer >= 0.05) {
          net.syncTimer = 0;
          this.broadcastSnapshot();
        }
      }
      return;
    }

    // ゲスト側：カメラYaw基準の入力変換＋スナップショット補間
    if (net.role === 'guest') {
      const myP = state.players[getMyControlledCharIdx()];
      const isAiming = !!(state.touchInput.chargingThrow && myP && (myP.holding || myP.holding2));
      let aimRes = null;
      if (isAiming) {
        aimRes = this.updateAimForPlayer(myP, dt);
      } else if (state.touchInput.chargingThrow && !state.touchInput.pointerAimActive) {
        state.touchInput.throwChargeTime = Math.min(1.0, state.touchInput.throwChargeTime + dt * 1.4);
      }

      const { sx, sy } = this.getLocalScreenInput();
      const holdMain = !!(state.keys['Space'] || state.touchInput.holdMain);
      this.peerSync.sendGuestInput(dt, {
        moveX: sx,
        moveY: sy,
        holdMain,
        chargingThrow: state.touchInput.chargingThrow,
        aiming: isAiming,
        chargeRatio: state.touchInput.throwChargeTime
      }, aimRes);

      this.peerSync.updateInterpolation(dt);
      return;
    }

    if (state.gameOver) return;

    if (net.role === 'host') {
      this.peerSync.decayStaleRemoteInputs();
    }

    // 棚在庫自動補充
    for (const st of getActiveStations()) {
      if (st.kind !== 'dispenser') continue;
      const maxS = st.maxStock || 3;
      const curS = typeof state.shelfStocks[st.id] === 'number' ? state.shelfStocks[st.id] : maxS;
      if (curS < maxS) {
        state.shelfRestockTimers[st.id] = (state.shelfRestockTimers[st.id] || 0) + dt;
        if (state.shelfRestockTimers[st.id] >= 7.5) {
          state.shelfRestockTimers[st.id] = 0;
          state.shelfStocks[st.id] = curS + 1;
          spawnParticles(st.x + st.w / 2, st.y + 4, '#34d399', 5, '補充完了！');
        }
      } else {
        state.shelfRestockTimers[st.id] = 0;
      }
    }

    // タイマー進行
    if (!state.practiceMode) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.gameOver = true;
        state.resultKind = 'time_up';
        this.ui.updateHeaderHUD();
        this.ui.showResultModal();
        if (net.role === 'host') this.broadcastSnapshot();
        return;
      }
      this.ui.updateHeaderHUD();
    }

    if (state.touchInput.chargingThrow && !state.touchInput.pointerAimActive) {
      state.touchInput.throwChargeTime = Math.min(1.0, state.touchInput.throwChargeTime + dt * 1.4);
    }

    // プレイヤー更新
    state.players.forEach(p => {
      if (!p.activeInMatch) return;
      p.baggingNow = false;

      if (p.lostState === 'carried') {
        const clerk = state.clerks.find(c => c.id === p.carrierClerkId);
        if (clerk) {
          const backX = Math.cos(clerk.facing);
          const backY = Math.sin(clerk.facing);
          p.x = clerk.x - backX * 16;
          p.y = clerk.y - backY * 14 - 4;
          p.dirX = backX;
          p.dirY = backY;
          p.walkPhase = clerk.walkPhase;
        }
        return;
      }

      if (p.lostState === 'in_center') {
        p.lostTimer -= dt;
        if (p.lostTimer <= 0) {
          p.lostState = 'none';
          p.alertGauge = 0;
          p.vx = 0;
          p.vy = 0;
          p.x = 194;
          p.y = 446;
          spawnParticles(p.x, p.y - 12, '#34d399', 10, 'ふっき！');
          this.emitSfx('rescue');
          this.ui.renderCharCardsHUD();
        }
        return;
      }

      let mx = 0;
      let my = 0;
      let holdMain = false;
      let isAiming = false;

      if (net.role === 'solo') {
        if (p.id === state.activeCharIdx) {
          isAiming = !!(state.touchInput.chargingThrow && (p.holding || p.holding2));
          if (isAiming) {
            this.updateAimForPlayer(p, dt);
          } else {
            const { sx, sy } = this.getLocalScreenInput();
            const wv = this.screenToWorldMove(sx, sy);
            mx = wv.mx;
            my = wv.my;
          }
          holdMain = !!(state.keys['Space'] || state.touchInput.holdMain);
        }
      } else {
        const owner = Object.values(net.members).find(m => m.charIdx === p.id);
        if (owner) {
          if (owner.peerId === net.myPeerId) {
            isAiming = !!(state.touchInput.chargingThrow && (p.holding || p.holding2));
            if (isAiming) {
              this.updateAimForPlayer(p, dt);
            } else {
              const { sx, sy } = this.getLocalScreenInput();
              const wv = this.screenToWorldMove(sx, sy);
              mx = wv.mx;
              my = wv.my;
            }
            holdMain = !!(state.keys['Space'] || state.touchInput.holdMain);
          } else if (net.remoteInputs[owner.peerId]) {
            const ri = net.remoteInputs[owner.peerId];
            isAiming = !!(ri.aiming && (p.holding || p.holding2));
            if (isAiming) {
              mx = 0;
              my = 0;
              if (typeof ri.dirX === 'number' && typeof ri.dirY === 'number') {
                p.dirX = ri.dirX;
                p.dirY = ri.dirY;
              }
            } else {
              mx = ri.mx;
              my = ri.my;
            }
            holdMain = ri.holdMain;
          }
        }
      }

      // 袋詰め台長押し進行
      const nearSt = getNearestStation(p, 38);
      if (holdMain && nearSt && nearSt.kind === 'bagging' && state.bagging.status === 'ready') {
        p.baggingNow = true;
        state.bagging.progress += dt * 0.42 * p.bagSpeed;
        if (Math.random() < 0.25) {
          spawnParticles(nearSt.x + nearSt.w / 2, nearSt.y + 18, '#34d399', 2);
        }
        if (state.bagging.progress >= 1) {
          state.bagging.progress = 1;
          state.bagging.status = 'done';
          this.emitSfx('bagDone');
          spawnParticles(nearSt.x + nearSt.w / 2, nearSt.y + 16, '#10b981', 14, '袋詰め完了！');
          this.ui.updateOrderHUD();
        }
      }

      if (p.rescueBoostTimer > 0) p.rescueBoostTimer = Math.max(0, p.rescueBoostTimer - dt);
      if (p.chibiBoostTimer > 0) p.chibiBoostTimer = Math.max(0, p.chibiBoostTimer - dt);
      if ((p.roarCooldown || 0) > 0) {
        const prevCeil = Math.ceil(p.roarCooldown);
        p.roarCooldown = Math.max(0, p.roarCooldown - dt);
        if (Math.ceil(p.roarCooldown) !== prevCeil) {
          this.ui.updateSkillButtonUI();
          this.ui.renderCharCardsHUD();
        }
      }
      if ((p.roarAnimTimer || 0) > 0) p.roarAnimTimer = Math.max(0, p.roarAnimTimer - dt);
      if (p.justDroppedTimer > 0) p.justDroppedTimer = Math.max(0, p.justDroppedTimer - dt);

      // 暴走カート吹き飛び
      if ((p.cartHitTimer || 0) > 0) {
        p.cartHitTimer = Math.max(0, p.cartHitTimer - dt);
        const damping = Math.pow(0.08, dt);
        p.cartKnockVx *= damping;
        p.cartKnockVy *= damping;

        let nextX = Math.max(28 + p.radius, Math.min(GAME_W - 28 - p.radius, p.x + p.cartKnockVx * dt));
        let nextY = Math.max(92, Math.min(GAME_H - 22 - p.radius, p.y + p.cartKnockVy * dt));
        for (const st of getActiveStations()) {
          if (!st.solid) continue;
          if (circleRectOverlap(nextX, p.y, p.radius, st.x, st.y, st.w, st.h)) {
            nextX = p.x;
            p.cartKnockVx *= -0.3;
          }
          if (circleRectOverlap(nextX, nextY, p.radius, st.x, st.y, st.w, st.h)) {
            nextY = p.y;
            p.cartKnockVy *= -0.3;
          }
        }
        p.x = nextX;
        p.y = nextY;
        p.walkPhase += dt * 18;
        return;
      }

      const isSlippery = !!getCurrentStageConfig().slipperyFloor;
      const shoppingSpeedMult = 0.78;
      const tunnelSlow = p.inTunnel ? (p.tunnelSlowMult || 0.72) : 1.0;
      const boostMult = (p.rescueBoostTimer > 0 ? 1.25 : 1.0) * (p.chibiBoostTimer > 0 ? 1.22 : 1.0);
      const rawM1 = p.holding ? (ITEM_DEFS[p.holding]?.speedMult || 0.84) : 1.0;
      const rawM2 = p.holding2 ? (ITEM_DEFS[p.holding2]?.speedMult || 0.84) : 1.0;
      const m1 = (p.heavyResist && ITEM_DEFS[p.holding]?.heavy) ? 0.84 : rawM1;
      const m2 = (p.heavyResist && ITEM_DEFS[p.holding2]?.heavy) ? 0.84 : rawM2;
      const carryWeightMult = Math.min(m1, m2) * (m1 < 1 && m2 < 1 ? 0.82 : 1.0);
      const maxSpd = p.speed * shoppingSpeedMult * tunnelSlow * boostMult * carryWeightMult;

      if (isSlippery) {
        const targetVx = mx * maxSpd * 1.12;
        const targetVy = my * maxSpd * 1.12;
        const hasInput = (mx !== 0 || my !== 0);
        const accelRate = hasInput ? 3.6 : 1.55;
        const blend = 1 - Math.exp(-accelRate * dt);
        p.vx += (targetVx - p.vx) * blend;
        p.vy += (targetVy - p.vy) * blend;

        if (Math.hypot(p.vx, p.vy) < 4 && !hasInput) {
          p.vx = 0;
          p.vy = 0;
        }
        if (hasInput) {
          p.dirX = mx;
          p.dirY = my;
        }

        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd > 2) {
          const rawNextX = p.x + p.vx * dt;
          const rawNextY = p.y + p.vy * dt;
          if (rawNextX < 28 + p.radius || rawNextX > GAME_W - 28 - p.radius) p.vx *= -0.25;
          if (rawNextY < 92 || rawNextY > GAME_H - 22 - p.radius) p.vy *= -0.25;
          const resolved = resolvePlayerObstacles(p, rawNextX, rawNextY);
          if (Math.abs(resolved.x - rawNextX) > 0.5) p.vx *= 0.45;
          if (Math.abs(resolved.y - rawNextY) > 0.5) p.vy *= 0.45;

          if (p.canUseChibiGap && p.type === 'chip' &&
              circleRectOverlap(resolved.x, resolved.y, p.radius, CHIBI_GAP.x, CHIBI_GAP.y, CHIBI_GAP.w, CHIBI_GAP.h)) {
            if ((p.chibiBoostTimer || 0) <= 0.2) {
              spawnParticles(p.x, p.y - 16, '#f472b6', 6, 'すいすい加速！');
            }
            p.chibiBoostTimer = 3.5;
          }

          p.x = resolved.x;
          p.y = resolved.y;
          p.walkPhase += dt * (hasInput ? 13 : 6);
          if (curSpd > 65 && Math.random() < 0.28) {
            spawnParticles(p.x, p.y + 18, '#bae6fd', 1);
          }
        } else {
          p.walkPhase *= Math.pow(0.05, dt);
          if (Math.abs(p.walkPhase) < 0.05) p.walkPhase = 0;
        }
      } else {
        p.vx = 0;
        p.vy = 0;
        if (mx !== 0 || my !== 0) {
          p.dirX = mx;
          p.dirY = my;
          const rawNextX = p.x + mx * maxSpd * dt;
          const rawNextY = p.y + my * maxSpd * dt;
          const resolved = resolvePlayerObstacles(p, rawNextX, rawNextY);

          if (p.canUseChibiGap && p.type === 'chip' &&
              circleRectOverlap(resolved.x, resolved.y, p.radius, CHIBI_GAP.x, CHIBI_GAP.y, CHIBI_GAP.w, CHIBI_GAP.h)) {
            if ((p.chibiBoostTimer || 0) <= 0.2) {
              spawnParticles(p.x, p.y - 16, '#f472b6', 6, 'すいすい加速！');
            }
            p.chibiBoostTimer = 3.5;
          }

          p.x = resolved.x;
          p.y = resolved.y;
          p.walkPhase += dt * 13;
        } else {
          p.walkPhase *= Math.pow(0.05, dt);
          if (Math.abs(p.walkPhase) < 0.05) p.walkPhase = 0;
        }
      }

      const wasInTunnel = p.inTunnel;
      p.inTunnel = isInsideTunnel(p.x, p.y);
      if (p.type === 'chip' && p.inTunnel && !wasInTunnel) {
        p.chibiBoostTimer = 3.5;
        spawnParticles(p.x, p.y - 14, '#f472b6', 6, 'すいすい加速！');
      }
    });

    // 暴走カート更新
    state.carts.forEach(cart => {
      cart.x += cart.vx * dt;
      if (cart.x <= cart.minX) {
        cart.x = cart.minX;
        cart.vx = Math.abs(cart.vx);
      } else if (cart.x >= cart.maxX) {
        cart.x = cart.maxX;
        cart.vx = -Math.abs(cart.vx);
      }

      state.players.forEach(p => {
        if (!p.activeInMatch || p.lostState !== 'none' || (p.cartHitTimer || 0) > 0) return;
        const dx = p.x - cart.x;
        const dy = p.y - cart.y;
        const d = Math.hypot(dx, dy);
        const minDist = p.radius + cart.radius;
        if (d < minDist && d > 0.01) {
          const cartDir = cart.vx >= 0 ? 1 : -1;
          const rawNy = dy / d;
          const pushNy = Math.abs(rawNy) < 0.35 ? (rawNy >= 0 ? 0.65 : -0.65) : rawNy;
          const nLen = Math.hypot(cartDir * 0.85, pushNy) || 1;
          const kx = (cartDir * 0.85) / nLen;
          const ky = pushNy / nLen;

          p.x = Math.max(46, Math.min(GAME_W - 46, cart.x + kx * (minDist + 8)));
          p.y = Math.max(108, Math.min(GAME_H - 42, cart.y + ky * (minDist + 8)));
          p.cartHitTimer = 0.85;
          p.cartKnockVx = kx * 270;
          p.cartKnockVy = ky * 270;
          p.vx = 0;
          p.vy = 0;

          const dropped = takePlayerItem(p);
          if (dropped) {
            const safePos = sanitizeFloorDropPos(p.x + kx * 22, p.y + ky * 22);
            state.floorItems.push({ type: dropped, x: safePos.x, y: safePos.y });
            this.ui.renderCharCardsHUD();
            spawnParticles(p.x, p.y - 26, '#ef4444', 12, '🛒 おっとっと！転んで落としちゃった！');
          } else {
            spawnParticles(p.x, p.y - 24, '#f97316', 10, '🛒 わわっ！ころんじゃった！');
          }
          this.emitSfx('cartHit');
        }
      });
    });

    // 飛翔アイテム更新
    for (let i = state.flyingItems.length - 1; i >= 0; i--) {
      const fi = state.flyingItems[i];
      fi.x += fi.vx * dt;
      fi.y += fi.vy * dt;
      fi.z += fi.vz * dt;
      fi.vz -= 420 * dt;

      let caught = false;
      for (const p of state.players) {
        if (!p.activeInMatch || p.id === fi.throwerId || p.lostState !== 'none') continue;
        if (!hasPlayerSpace(p, fi.type)) continue;
        if (dist(fi.x, fi.y, p.x, p.y) < p.radius + 18) {
          givePlayerItem(p, fi.type);
          caught = true;
          this.emitSfx('catchItem');
          spawnParticles(p.x, p.y - 24, '#38bdf8', 10, 'ナイスキャッチ！');
          this.ui.renderCharCardsHUD();
          break;
        }
      }
      if (caught) {
        state.flyingItems.splice(i, 1);
        continue;
      }
      if (fi.z <= 0) {
        const safePos = sanitizeFloorDropPos(fi.x, fi.y);
        state.floorItems.push({ type: fi.type, x: safePos.x, y: safePos.y });
        state.flyingItems.splice(i, 1);
        this.emitSfx('place');
      }
    }

    // 店員AI更新
    state.players.forEach(p => { p._alertIncrementedThisFrame = false; });

    state.clerks.forEach(clerk => {
      if ((clerk.stunTimer || 0) > 0) {
        clerk.stunTimer = Math.max(0, clerk.stunTimer - dt);
        clerk.surpriseTimer = 0;
        clerk.chaseTargetId = null;
        clerk.chaseTimer = 0;
        clerk.walkPhase = 0;
        return;
      }

      if ((clerk.surpriseTimer || 0) > 0) {
        clerk.surpriseTimer = Math.max(0, clerk.surpriseTimer - dt);
        clerk.walkPhase = 0;
        if (clerk.chaseTargetId !== null) {
          const targetP = state.players[clerk.chaseTargetId];
          if (targetP && targetP.activeInMatch && targetP.lostState === 'none' && !targetP.inTunnel) {
            clerk.facing = Math.atan2(targetP.y - clerk.y, targetP.x - clerk.x);
          }
        }
      }

      if (clerk.carryingCharId !== null) {
        clerk.surpriseTimer = 0;
        clerk.chaseTargetId = null;
        clerk.chaseTimer = 0;
        clerk.walkPhase += dt * 9;
        if (!clerk.navQueue || clerk.navQueue.length === 0) {
          clerk.navQueue = buildClerkToLostCenterRoute(clerk);
        }
        const target = clerk.navQueue[0];
        const dx = target.x - clerk.x;
        const dy = target.y - clerk.y;
        const d = Math.hypot(dx, dy);

        if (d < 12) {
          clerk.navQueue.shift();
          clerk.stuckTimer = 0;
          if (clerk.navQueue.length === 0) {
            const victim = state.players[clerk.carryingCharId];
            if (victim) {
              victim.lostState = 'in_center';
              victim.lostTimer = 8.0;
              victim.carrierClerkId = null;
              victim.x = 68 + (victim.id % 2) * 44;
              victim.y = 472;
              if (!state.practiceMode) {
                state.timeLeft = Math.max(0, state.timeLeft - 5);
                this.ui.updateHeaderHUD();
                spawnParticles(victim.x, victim.y - 16, '#f43f5e', 12, '迷子センター… (-5秒！)');
                if (state.timeLeft <= 0) {
                  state.gameOver = true;
                  state.resultKind = 'time_up';
                  this.ui.showResultModal();
                }
              } else {
                spawnParticles(victim.x, victim.y - 16, '#f43f5e', 10, '迷子センター…');
              }
            }
            clerk.carryingCharId = null;
            clerk.returningToPatrol = true;
            clerk.navQueue = buildClerkReturnToPatrolRoute(clerk);
            this.ui.renderCharCardsHUD();
          }
        } else {
          const prevX = clerk.x;
          const prevY = clerk.y;
          clerk.facing = Math.atan2(dy, dx);
          moveClerkAvoidingObstacles(clerk, dx / d, dy / d, clerk.speed * 1.25 * dt, true);
          if (Math.hypot(clerk.x - prevX, clerk.y - prevY) < 0.25) {
            clerk.stuckTimer = (clerk.stuckTimer || 0) + dt;
            if (clerk.stuckTimer > 1.2 && clerk.navQueue.length > 1) {
              clerk.navQueue.shift();
              clerk.stuckTimer = 0;
            }
          } else {
            clerk.stuckTimer = 0;
          }
        }
        return;
      }

      const isComplexPatrol = state.stage >= 3;
      const canPersistentChase = state.stage >= 4;
      if ((clerk.surpriseTimer || 0) > 0) {
        // 発見直後硬直
      } else if (clerk.returningToPatrol) {
        clerk.chaseTargetId = null;
        clerk.chaseTimer = 0;
        clerk.walkPhase += dt * 9;
        if (!clerk.navQueue || clerk.navQueue.length === 0) {
          clerk.returningToPatrol = false;
        } else {
          const target = clerk.navQueue[0];
          const dx = target.x - clerk.x;
          const dy = target.y - clerk.y;
          const d = Math.hypot(dx, dy);
          if (d < 12) {
            clerk.navQueue.shift();
            clerk.stuckTimer = 0;
            if (clerk.navQueue.length === 0) clerk.returningToPatrol = false;
          } else {
            const prevX = clerk.x;
            const prevY = clerk.y;
            clerk.facing = Math.atan2(dy, dx);
            moveClerkAvoidingObstacles(clerk, dx / d, dy / d, clerk.speed * 1.1 * dt, false);
            if (Math.hypot(clerk.x - prevX, clerk.y - prevY) < 0.25) {
              clerk.stuckTimer = (clerk.stuckTimer || 0) + dt;
              if (clerk.stuckTimer > 1.2) {
                clerk.navQueue.shift();
                clerk.stuckTimer = 0;
                if (clerk.navQueue.length === 0) clerk.returningToPatrol = false;
              }
            } else {
              clerk.stuckTimer = 0;
            }
          }
        }
      } else {
        let isChasing = false;
        if (canPersistentChase && clerk.chaseTargetId !== null && (clerk.chaseTimer || 0) > 0) {
          const targetP = state.players[clerk.chaseTargetId];
          if (targetP && targetP.activeInMatch && targetP.lostState === 'none' && !targetP.inTunnel) {
            const cdx = targetP.x - clerk.x;
            const cdy = targetP.y - clerk.y;
            const cdist = Math.hypot(cdx, cdy);
            if (cdist <= clerk.viewDist * 1.65) {
              isChasing = true;
              clerk.chaseTimer = Math.max(0, clerk.chaseTimer - dt);
              clerk.lookAroundTimer = 0;
              clerk.walkPhase += dt * 11;
              clerk.facing = Math.atan2(cdy, cdx);
              if (cdist > 20) {
                moveClerkAvoidingObstacles(clerk, cdx / cdist, cdy / cdist, clerk.speed * 0.88 * dt, false);
              }
              if (clerk.chaseTimer <= 0) clerk.chaseTargetId = null;
            } else {
              clerk.chaseTargetId = null;
              clerk.chaseTimer = 0;
            }
          } else {
            clerk.chaseTargetId = null;
            clerk.chaseTimer = 0;
          }
        }

        if (!isChasing) {
          if (isComplexPatrol && clerk.lookAroundTimer > 0) {
            clerk.lookAroundTimer -= dt;
            clerk.lookPhase += dt * 4.2;
            clerk.facing = clerk.lookBaseFacing + Math.sin(clerk.lookPhase) * 0.85;
            clerk.walkPhase *= Math.pow(0.05, dt);
          } else {
            clerk.walkPhase += dt * 9;
            const wp = clerk.waypoints[clerk.wpIndex];
            const dx = wp.x - clerk.x;
            const dy = wp.y - clerk.y;
            const d = Math.hypot(dx, dy);

            if (d < 10) {
              if (isComplexPatrol) {
                if (Math.random() < 0.30) {
                  clerk.lookAroundTimer = 1.1 + Math.random() * 0.9;
                  clerk.lookBaseFacing = clerk.facing;
                  clerk.lookPhase = 0;
                }
                const len = clerk.waypoints.length;
                if (clerk.id !== 2 && Math.random() < 0.28) clerk.patrolDir *= -1;
                clerk.wpIndex = (clerk.wpIndex + clerk.patrolDir + len * 4) % len;
              } else {
                clerk.wpIndex = (clerk.wpIndex + 1) % clerk.waypoints.length;
              }
            } else {
              const prevX = clerk.x;
              const prevY = clerk.y;
              clerk.facing = Math.atan2(dy, dx);
              const paceMult = isComplexPatrol
                ? (0.88 + 0.24 * Math.sin(clerk.walkPhase * 0.18 + clerk.id * 2))
                : 1.0;
              moveClerkAvoidingObstacles(clerk, dx / d, dy / d, clerk.speed * paceMult * dt, false);
              if (Math.hypot(clerk.x - prevX, clerk.y - prevY) < 0.2) {
                clerk.stuckTimer = (clerk.stuckTimer || 0) + dt;
                if (clerk.stuckTimer > 0.9) {
                  const len = clerk.waypoints.length;
                  clerk.wpIndex = (clerk.wpIndex + clerk.patrolDir + len * 4) % len;
                  clerk.stuckTimer = 0;
                }
              } else {
                clerk.stuckTimer = 0;
              }
            }
          }
        }
      }

      // 視界判定
      state.players.forEach(p => {
        if (!p.activeInMatch || p.lostState !== 'none') return;
        if (p.inTunnel || (clerk.stunTimer || 0) > 0) return;

        const pdx = p.x - clerk.x;
        const pdy = p.y - clerk.y;
        const pdist = Math.hypot(pdx, pdy);
        const halfAngle = clerk.viewAngle * 0.5;
        const hitR = p.radius * 0.85;

        let angleDiff = Math.atan2(pdy, pdx) - clerk.facing;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        let inSight = false;
        if (pdist <= hitR) {
          inSight = true;
        } else if (pdist <= clerk.viewDist + hitR) {
          if (Math.abs(angleDiff) <= halfAngle) {
            inSight = true;
          } else {
            const edgeAng = clerk.facing + (angleDiff >= 0 ? halfAngle : -halfAngle);
            const ex = Math.cos(edgeAng);
            const ey = Math.sin(edgeAng);
            const proj = Math.max(0, Math.min(clerk.viewDist, pdx * ex + pdy * ey));
            const closestX = clerk.x + ex * proj;
            const closestY = clerk.y + ey * proj;
            if (Math.hypot(p.x - closestX, p.y - closestY) <= hitR) inSight = true;
          }
        }

        if (inSight) {
          p._spottedThisFrame = true;
          if (canPersistentChase && !clerk.returningToPatrol && clerk.carryingCharId === null) {
            const wasNotChasing = (clerk.chaseTargetId === null || (clerk.chaseTimer || 0) <= 0);
            if (wasNotChasing && (clerk.surpriseTimer || 0) <= 0) {
              clerk.surpriseTimer = 2.0;
              clerk.lookAroundTimer = 0;
              clerk.facing = Math.atan2(pdy, pdx);
              this.emitSfx('caughtLost');
            }
            clerk.chaseTargetId = p.id;
            clerk.chaseTimer = 2.6;
          }
          if (!clerk.returningToPatrol && isComplexPatrol && clerk.carryingCharId === null && p.alertGauge > 0.15) {
            clerk.facing = Math.atan2(pdy, pdx);
            if (!canPersistentChase && pdist > 24 && (clerk.surpriseTimer || 0) <= 0) {
              moveClerkAvoidingObstacles(clerk, pdx / pdist, pdy / pdist, clerk.speed * 0.55 * dt, false);
            }
          }
          if (!p._alertIncrementedThisFrame) {
            p.alertGauge += dt * 0.42 * (p.alertMult || 1.0);
            p._alertIncrementedThisFrame = true;
          }
          if (p.alertGauge >= 1 && clerk.carryingCharId === null) {
            p.alertGauge = 0;
            p.vx = 0;
            p.vy = 0;
            p.lostState = 'carried';
            p.carrierClerkId = clerk.id;
            clerk.carryingCharId = p.id;
            clerk.surpriseTimer = 0;
            clerk.chaseTargetId = null;
            clerk.chaseTimer = 0;
            clerk.returningToPatrol = false;
            clerk.navQueue = buildClerkToLostCenterRoute(clerk);
            clerk.stuckTimer = 0;
            clerk.lookAroundTimer = 0;
            if (p.holding) {
              const sp1 = sanitizeFloorDropPos(p.x, p.y);
              state.floorItems.push({ type: p.holding, x: sp1.x, y: sp1.y });
              p.holding = null;
            }
            if (p.holding2) {
              const sp2 = sanitizeFloorDropPos(p.x + 12, p.y);
              state.floorItems.push({ type: p.holding2, x: sp2.x, y: sp2.y });
              p.holding2 = null;
            }
            this.emitSfx('caughtLost');
            spawnParticles(p.x, p.y - 20, '#ef4444', 12, '迷子発見！');
            this.ui.renderCharCardsHUD();
          }
        }
      });
    });

    state.players.forEach(p => {
      if (!p.activeInMatch || p.lostState !== 'none') return;
      if (p.inTunnel) p.alertGauge = Math.max(0, p.alertGauge - dt * 0.8);
      else if (!p._spottedThisFrame) p.alertGauge = Math.max(0, p.alertGauge - dt * 0.42);
      p._spottedThisFrame = false;
    });

    if (net.role === 'host') {
      net.syncTimer += dt;
      if (net.syncTimer >= 0.05) {
        net.syncTimer = 0;
        this.broadcastSnapshot();
      }
    }
  }
}