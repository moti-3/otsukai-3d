import { CHAR_CONFIGS, PEER_CONFIG, ROOM_PREFIX } from '../config/constants.js';
import { createGameSnapshot, getMyControlledCharIdx, net, state } from '../state/gameState.js';

const INPUT_SEND_INTERVAL = 0.04;
const REMOTE_INPUT_TIMEOUT = 0.25;
const SNAP_DISTANCE_SQ = 140 * 140;

function isSandboxPeerBlocked() {
  try {
    if (window.location?.protocol === 'srcdoc:') return true;
    if (window.self !== window.top && (!window.location.hostname || window.location.hostname.includes('usercontent'))) {
      return true;
    }
  } catch (e) {
    return true;
  }
  return false;
}

function safeCreatePeer(peerIdOrOpts, maybeOpts) {
  if (typeof window.Peer === 'undefined' || isSandboxPeerBlocked()) return null;
  try {
    return maybeOpts !== undefined ? new window.Peer(peerIdOrOpts, maybeOpts) : new window.Peer(peerIdOrOpts);
  } catch (e) {
    return null;
  }
}

export function encodePassphraseToPeerId(pass) {
  const clean = pass.trim().toLowerCase();
  let hex = '';
  for (let i = 0; i < clean.length; i++) {
    hex += clean.charCodeAt(i).toString(16);
  }
  return ROOM_PREFIX + (hex || 'default');
}

export class PeerSyncController {
  constructor({ sceneManager, onLobbyUpdated, onGameStarted, onSnapshotApplied, onSfx, onBanner, onShowScreen }) {
    this.sceneManager = sceneManager;
    this.onLobbyUpdated = onLobbyUpdated;
    this.onGameStarted = onGameStarted;
    this.onSnapshotApplied = onSnapshotApplied;
    this.onSfx = onSfx;
    this.onBanner = onBanner;
    this.onShowScreen = onShowScreen;

    this.sim = null;
    this.inputSendTimer = 0;
    this.prevAimState = { chargingThrow: false, aiming: false };
    this.interpTargets = {
      players: new Map(),
      clerks: new Map(),
      carts: new Map()
    };
  }

  attachSimulator(sim) {
    this.sim = sim;
  }

  destroyPeer() {
    if (net.hostConn) { try { net.hostConn.close(); } catch (e) {} net.hostConn = null; }
    Object.values(net.guestConns).forEach(c => { try { c.close(); } catch (e) {} });
    net.guestConns = {};
    if (net.peer) { try { net.peer.destroy(); } catch (e) {} net.peer = null; }
    if (net.bc) { try { net.bc.close(); } catch (e) {} net.bc = null; }
    net.transport = 'peerjs';
    net.members = {};
    net.remoteInputs = {};
    this.interpTargets.players.clear();
    this.interpTargets.clerks.clear();
    this.interpTargets.carts.clear();
  }

  sendToHost(payload) {
    if (net.transport === 'broadcast') {
      if (net.bc) net.bc.postMessage({ to: 'host', from: net.myPeerId, ...payload });
    } else if (net.hostConn && net.hostConn.open) {
      net.hostConn.send(payload);
    }
  }

  broadcastToGuests(payload) {
    if (net.transport === 'broadcast') {
      if (net.bc) {
        try { net.bc.postMessage({ to: 'all', ...payload }); } catch (e) {}
      }
      return;
    }
    Object.values(net.guestConns).forEach(conn => {
      if (conn && conn.open) {
        try { conn.send(payload); } catch (e) {}
      }
    });
  }

  broadcastLobbyState() {
    if (net.role !== 'host') return;
    this.broadcastToGuests({
      type: 'lobby_state',
      lobbyStartStage: net.lobbyStartStage,
      lobbyTeamName: net.lobbyTeamName,
      members: net.members,
      practiceMode: state.practiceMode
    });
  }

  emitSfxBoth(sfxName) {
    this.onSfx?.(sfxName);
    if (net.role === 'host') {
      this.broadcastToGuests({ type: 'sfx', name: sfxName });
    }
  }

  startAsHost(pass, myName) {
    if (!pass) {
      this.onBanner?.('あいことばを入力してください（例: おつかい123）', 'error');
      return;
    }
    this.destroyPeer();
    net.role = 'host';
    net.lobbyTeamName = '';
    net.passphrase = pass;
    net.myName = myName;

    const hostPeerId = encodePassphraseToPeerId(pass);
    const peer = safeCreatePeer(hostPeerId, PEER_CONFIG);
    if (!peer) {
      this._setupBroadcastFallback('host', pass);
      return;
    }
    this.onBanner?.('へやを作成しています...', 'info');
    net.peer = peer;

    peer.on('open', id => {
      net.transport = 'peerjs';
      net.myPeerId = id;
      net.members = {
        [id]: { peerId: id, name: net.myName, charIdx: 0, ready: false, isHost: true }
      };
      this.onBanner?.('');
      this.onShowScreen?.('lobby');
    });

    peer.on('connection', conn => {
      conn.on('open', () => {
        if (Object.keys(net.members).length >= 4) {
          conn.send({ type: 'room_full' });
          setTimeout(() => conn.close(), 200);
          return;
        }
        net.guestConns[conn.peer] = conn;
        const taken = new Set(Object.values(net.members).map(m => m.charIdx));
        let freeChar = 0;
        for (let i = 0; i < CHAR_CONFIGS.length; i++) {
          if (!taken.has(i)) { freeChar = i; break; }
        }
        net.members[conn.peer] = {
          peerId: conn.peer,
          name: 'ともだち',
          charIdx: freeChar,
          ready: false,
          isHost: false
        };
        this.broadcastLobbyState();
        this.onLobbyUpdated?.();
      });

      conn.on('data', data => this.handleHostReceiveData(conn.peer, data));
      conn.on('close', () => {
        delete net.guestConns[conn.peer];
        delete net.members[conn.peer];
        delete net.remoteInputs[conn.peer];
        this.broadcastLobbyState();
        this.onLobbyUpdated?.();
      });
    });

    peer.on('error', err => {
      if (err && err.type === 'unavailable-id') {
        this.onBanner?.('この「あいことば」の部屋はすでに使われています。', 'error');
      } else {
        try { peer.destroy(); } catch (e) {}
        net.peer = null;
        this._setupBroadcastFallback('host', pass);
      }
    });
  }

  startAsGuest(pass, myName) {
    if (!pass) {
      this.onBanner?.('あいことばを入力してください（例: おつかい123）', 'error');
      return;
    }
    this.destroyPeer();
    net.role = 'guest';
    net.passphrase = pass;
    net.myName = myName;

    const peer = safeCreatePeer(PEER_CONFIG);
    if (!peer) {
      this._setupBroadcastFallback('guest', pass);
      return;
    }

    const targetHostId = encodePassphraseToPeerId(pass);
    this.onBanner?.(`「${pass}」のへやを探しています...`, 'info');
    net.peer = peer;

    peer.on('open', myId => {
      net.transport = 'peerjs';
      net.myPeerId = myId;
      let retryCount = 0;
      const maxRetries = 5;
      let connected = false;

      const tryConnect = () => {
        if (connected || net.role !== 'guest' || net.peer !== peer) return;
        if (net.hostConn) { try { net.hostConn.close(); } catch (e) {} }
        const conn = peer.connect(targetHostId, { reliable: true });
        net.hostConn = conn;

        const attemptTimer = setTimeout(() => {
          if (!connected && net.role === 'guest') {
            retryCount++;
            if (retryCount < maxRetries) {
              this.onBanner?.(`「${pass}」のへやを探しています... (${retryCount + 1}/${maxRetries})`, 'info');
              tryConnect();
            } else {
              this.onBanner?.('へやが見つかりませんでした。ホストが先に「へやをつくる」を押しているか確認してください。', 'error');
            }
          }
        }, 2200);

        conn.on('open', () => {
          connected = true;
          clearTimeout(attemptTimer);
          this.onBanner?.('');
          conn.send({ type: 'hello', name: net.myName });
          this.onShowScreen?.('lobby');
        });

        conn.on('data', data => this.handleGuestReceiveData(data));
        conn.on('close', () => {
          if (connected && net.mode !== 'title') {
            this.destroyPeer();
            net.role = 'solo';
            this.onShowScreen?.('title');
            this.onBanner?.('ホストとの接続が切れました。', 'error');
          }
        });
      };

      tryConnect();
    });

    peer.on('error', () => {
      try { peer.destroy(); } catch (e) {}
      net.peer = null;
      this._setupBroadcastFallback('guest', pass);
    });
  }

  _setupBroadcastFallback(role, pass) {
    net.transport = 'broadcast';
    const bc = new BroadcastChannel(encodePassphraseToPeerId(pass));
    net.bc = bc;
    const myId = 'bc-' + Math.random().toString(36).slice(2, 10);
    net.myPeerId = myId;

    if (role === 'host') {
      net.members = {
        [myId]: { peerId: myId, name: net.myName, charIdx: 0, ready: false, isHost: true }
      };
      bc.onmessage = ev => {
        const msg = ev.data;
        if (!msg || msg.to !== 'host') return;
        if (msg.type === 'bc_join') {
          if (Object.keys(net.members).length >= 4) {
            bc.postMessage({ to: msg.from, type: 'room_full' });
            return;
          }
          const taken = new Set(Object.values(net.members).map(m => m.charIdx));
          let freeChar = 0;
          for (let i = 0; i < CHAR_CONFIGS.length; i++) {
            if (!taken.has(i)) { freeChar = i; break; }
          }
          net.members[msg.from] = {
            peerId: msg.from,
            name: (msg.name || 'ともだち').slice(0, 10),
            charIdx: freeChar,
            ready: false,
            isHost: false
          };
          this.broadcastLobbyState();
          this.onLobbyUpdated?.();
        } else if (msg.type === 'bc_leave') {
          delete net.members[msg.from];
          delete net.remoteInputs[msg.from];
          this.broadcastLobbyState();
          this.onLobbyUpdated?.();
        } else {
          this.handleHostReceiveData(msg.from, msg);
        }
      };
      this.onBanner?.('※同一ブラウザ別タブ通信モードで起動しました', 'ok');
      this.onShowScreen?.('lobby');
    } else {
      let joined = false;
      const timeout = setTimeout(() => {
        if (!joined && net.mode === 'title') {
          this.onBanner?.('へやが見つかりませんでした。別タブで先に「へやをつくる」を押してください。', 'error');
        }
      }, 2500);

      bc.onmessage = ev => {
        const msg = ev.data;
        if (!msg || (msg.to && msg.to !== myId && msg.to !== 'all')) return;
        if (!joined && (msg.type === 'lobby_state' || msg.type === 'room_full')) {
          joined = true;
          clearTimeout(timeout);
          if (msg.type !== 'room_full') {
            this.onBanner?.('');
            this.onShowScreen?.('lobby');
          }
        }
        this.handleGuestReceiveData(msg);
      };
      bc.postMessage({ to: 'host', from: myId, type: 'bc_join', name: net.myName });
    }
  }

  sendGuestInput(dt, localInput, aimResult = null) {
    if (net.role !== 'guest' || net.mode !== 'playing') return;

    const { forward, right } = this.sceneManager.getCameraBasisXZ();
    const rawX = localInput.moveX || 0;
    const rawZ = localInput.moveY || 0;

    let worldX = right.x * rawX - forward.x * rawZ;
    let worldY = right.z * rawX - forward.z * rawZ;
    const len = Math.hypot(worldX, worldY);
    if (len > 1) {
      worldX /= len;
      worldY /= len;
    }

    const aiming = !!localInput.aiming;
    const chargingThrow = !!localInput.chargingThrow;
    const stateChanged =
      chargingThrow !== this.prevAimState.chargingThrow ||
      aiming !== this.prevAimState.aiming;

    this.inputSendTimer += dt;
    if (!stateChanged && this.inputSendTimer < INPUT_SEND_INTERVAL) return;
    this.inputSendTimer = 0;
    this.prevAimState = { chargingThrow, aiming };

    const myPlayer = state.players[getMyControlledCharIdx()];
    this.sendToHost({
      type: 'guest_input',
      mx: aiming ? 0 : worldX,
      my: aiming ? 0 : worldY,
      cameraYaw: this.sceneManager.cameraYaw,
      holdMain: !!localInput.holdMain,
      chargingThrow,
      aiming,
      dirX: aimResult?.dirX ?? (myPlayer ? myPlayer.dirX : 0),
      dirY: aimResult?.dirY ?? (myPlayer ? myPlayer.dirY : 1),
      aimCharge: aimResult?.chargeRatio ?? (localInput.chargeRatio || 0.25)
    });
  }

  sendGuestThrowRelease(chargeRatio, aimResult = null) {
    if (net.role !== 'guest') return;
    this.sendToHost({
      type: 'guest_action_throw_release',
      charge: chargeRatio,
      dirX: aimResult?.dirX,
      dirY: aimResult?.dirY
    });
    this.prevAimState = { chargingThrow: false, aiming: false };
  }

  handleHostReceiveData(peerId, data) {
    if (!data || !net.members[peerId]) return;
    const member = net.members[peerId];

    if (data.type === 'hello') {
      member.name = (data.name || 'ともだち').slice(0, 10);
      this.broadcastLobbyState();
      this.onLobbyUpdated?.();
    } else if (data.type === 'select_char') {
      const idx = data.charIdx;
      if (idx >= 0 && idx < CHAR_CONFIGS.length) {
        const occupied = Object.values(net.members).some(m => m.peerId !== peerId && m.charIdx === idx);
        if (!occupied) {
          member.charIdx = idx;
          member.ready = false;
          this.broadcastLobbyState();
          this.onLobbyUpdated?.();
        }
      }
    } else if (data.type === 'toggle_ready') {
      member.ready = !member.ready;
      this.broadcastLobbyState();
      this.onLobbyUpdated?.();
    } else if (data.type === 'guest_input') {
      const prev = net.remoteInputs[peerId] || {};
      net.remoteInputs[peerId] = {
        mx: Number(data.mx) || 0,
        my: Number(data.my) || 0,
        cameraYaw: Number(data.cameraYaw) || 0,
        holdMain: !!data.holdMain,
        chargingThrow: !!data.chargingThrow,
        aiming: !!data.aiming,
        dirX: typeof data.dirX === 'number' ? data.dirX : (prev.dirX ?? 0),
        dirY: typeof data.dirY === 'number' ? data.dirY : (prev.dirY ?? 1),
        aimCharge: typeof data.aimCharge === 'number' ? data.aimCharge : (prev.aimCharge ?? 0.25),
        lastUpdatedAt: performance.now()
      };
    } else if (data.type === 'guest_action_main') {
      this.sim?.triggerMainAction(member.charIdx);
    } else if (data.type === 'guest_action_throw_release') {
      const ri = net.remoteInputs[peerId];
      const overrideDir = (typeof data.dirX === 'number' && typeof data.dirY === 'number')
        ? { dirX: data.dirX, dirY: data.dirY }
        : (ri ? { dirX: ri.dirX, dirY: ri.dirY } : null);
      this.sim?.releaseThrow(member.charIdx, Number(data.charge) || (ri?.aimCharge ?? 0.3), overrideDir);
    } else if (data.type === 'guest_action_roar') {
      this.sim?.triggerTorakunRoar(member.charIdx);
    }
  }

  decayStaleRemoteInputs(now = performance.now()) {
    for (const inp of Object.values(net.remoteInputs)) {
      if (!inp || now - (inp.lastUpdatedAt || 0) <= REMOTE_INPUT_TIMEOUT * 1000) continue;
      inp.mx *= 0.6;
      inp.my *= 0.6;
      inp.holdMain = false;
      if (Math.hypot(inp.mx, inp.my) < 0.05) {
        inp.mx = 0;
        inp.my = 0;
      }
    }
  }

  handleGuestReceiveData(data) {
    if (!data) return;

    if (data.type === 'room_full') {
      this.destroyPeer();
      net.role = 'solo';
      this.onShowScreen?.('title');
      this.onBanner?.('このへやは満員（4人）です！', 'error');
    } else if (data.type === 'lobby_state') {
      net.members = data.members || {};
      if (typeof data.lobbyStartStage === 'number') net.lobbyStartStage = data.lobbyStartStage;
      if (typeof data.lobbyTeamName === 'string') net.lobbyTeamName = data.lobbyTeamName;
      if (typeof data.practiceMode === 'boolean') state.practiceMode = data.practiceMode;
      if (net.mode !== 'lobby') this.onShowScreen?.('lobby');
      else this.onLobbyUpdated?.();
    } else if (data.type === 'start_game') {
      net.members = data.members || net.members;
      if (typeof data.lobbyTeamName === 'string') net.lobbyTeamName = data.lobbyTeamName;
      const me = net.members[net.myPeerId];
      if (me) state.activeCharIdx = me.charIdx;
      this.onGameStarted?.(data.startStage || 1);
      if (data.snapshot) this.applyHostSnapshot(data.snapshot);
      this.onShowScreen?.('playing');
    } else if (data.type === 'game_state') {
      if (net.mode !== 'playing') this.onShowScreen?.('playing');
      if (data.snapshot) this.applyHostSnapshot(data.snapshot);
    } else if (data.type === 'sfx') {
      this.onSfx?.(data.name);
    }
  }

  applyHostSnapshot(snap) {
    if (!snap) return;
    const prevStage = state.stage;
    const prevGameOver = state.gameOver;
    const myCharIdx = getMyControlledCharIdx();

    Object.assign(state, {
      stage: snap.stage ?? state.stage,
      stageDeliveries: snap.stageDeliveries ?? state.stageDeliveries,
      stageQuota: snap.stageQuota ?? state.stageQuota,
      resultKind: snap.resultKind ?? state.resultKind,
      matchPlayerCount: snap.matchPlayerCount ?? state.matchPlayerCount,
      matchTeamName: snap.matchTeamName ?? state.matchTeamName,
      countdownTimer: snap.countdownTimer ?? 0,
      countdownGoTimer: snap.countdownGoTimer ?? 0,
      score: snap.score ?? state.score,
      deliveries: snap.deliveries ?? state.deliveries,
      timeLeft: snap.timeLeft ?? state.timeLeft,
      practiceMode: !!snap.practiceMode,
      gameOver: !!snap.gameOver,
      order: snap.order || [],
      bagging: snap.bagging || { status: 'empty', progress: 0, items: [] },
      shelfStocks: snap.shelfStocks || state.shelfStocks,
      shelfRestockTimers: snap.shelfRestockTimers || state.shelfRestockTimers,
      counterItems: snap.counterItems || {},
      floorItems: snap.floorItems || [],
      flyingItems: snap.flyingItems || [],
      mamaHappyTimer: snap.mamaHappyTimer || 0
    });

    (snap.players || []).forEach((sp, i) => {
      const cur = state.players[i];
      if (!cur) return;
      const { x, y, ...rest } = sp;
      Object.assign(cur, rest);

      const isSelf = i === myCharIdx;
      const snapped = isSelf || cur.lostState === 'in_center' || this._shouldSnap(cur.x, cur.y, x, y);
      if (snapped) {
        cur.x = x;
        cur.y = y;
        this.interpTargets.players.delete(i);
      } else {
        this.interpTargets.players.set(i, { x, y });
      }
    });

    (snap.clerks || []).forEach((sc, i) => {
      const cur = state.clerks[i];
      if (!cur) return;
      const { x, y, ...rest } = sc;
      Object.assign(cur, rest);
      if (this._shouldSnap(cur.x, cur.y, x, y)) {
        cur.x = x;
        cur.y = y;
        this.interpTargets.clerks.delete(sc.id ?? i);
      } else {
        this.interpTargets.clerks.set(sc.id ?? i, { x, y });
      }
    });

    state.carts = (snap.carts || []).map(sc => {
      const existing = state.carts.find(c => c.id === sc.id);
      const baseX = existing ? existing.x : sc.x;
      const baseY = existing ? existing.y : sc.y;
      if (this._shouldSnap(baseX, baseY, sc.x, sc.y)) {
        this.interpTargets.carts.delete(sc.id);
      } else {
        this.interpTargets.carts.set(sc.id, { x: sc.x, y: sc.y });
      }
      return { ...sc, x: baseX, y: baseY };
    });

    this.onSnapshotApplied?.(prevStage, prevGameOver, state.gameOver);
  }

  updateInterpolation(dt) {
    if (net.role !== 'guest') return;
    const alpha = 1 - Math.exp(-16 * dt);

    this.interpTargets.players.forEach((target, id) => {
      const p = state.players[id];
      if (!p || p.lostState === 'carried') return;
      p.x += (target.x - p.x) * alpha;
      p.y += (target.y - p.y) * alpha;
    });

    this.interpTargets.clerks.forEach((target, id) => {
      const c = state.clerks.find(cl => cl.id === id);
      if (!c) return;
      c.x += (target.x - c.x) * alpha;
      c.y += (target.y - c.y) * alpha;
    });

    this.interpTargets.carts.forEach((target, id) => {
      const cart = state.carts.find(ct => ct.id === id);
      if (!cart) return;
      cart.x += (target.x - cart.x) * alpha;
      cart.y += (target.y - cart.y) * alpha;
    });
  }

  _shouldSnap(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy > SNAP_DISTANCE_SQ;
  }
}