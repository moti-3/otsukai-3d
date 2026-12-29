import {
  CHAR_CONFIGS,
  DEFAULT_RANKING_GAS_URL,
  ITEM_DEFS,
  RANKING_SECRET_KEY,
  RANKING_STORAGE_KEY
} from '../config/constants.js';
import { getCurrentStageConfig, getMyControlledCharIdx, net, state } from '../state/gameState.js';
import { drawCharacter, drawClerkSprite2D, drawItemBadge, drawRoundRect } from '../render3d/draw2dArt.js';
import { sfx } from '../audio/sfx.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class HudController {
  constructor() {
    this.rulesPage = 0;
    this.rankingState = {
      selectedStage: 1,
      filterMode: 'all',
      recordsByStage: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      loading: false
    };
    this.peerSync = null;
  }

  attachPeerSync(peerSync) {
    this.peerSync = peerSync;
  }

  getMyName() {
    const inp = document.getElementById('playerNameInput');
    const val = inp ? inp.value.trim() : '';
    return (val || 'プレイヤー').slice(0, 10);
  }

  setNetBanner(text, type = 'info') {
    const el = document.getElementById('netStatusBanner');
    if (!el) return;
    if (!text) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.textContent = text;
    el.className = 'text-xs font-extrabold rounded-xl px-3 py-1.5 border relative z-10 ';
    if (type === 'error') el.className += 'bg-rose-50 border-rose-300 text-rose-700';
    else if (type === 'ok') el.className += 'bg-emerald-50 border-emerald-300 text-emerald-700';
    else el.className += 'bg-white border-indigo-200 text-indigo-700';
  }

  showScreen(screenName) {
    net.mode = screenName;
    const titleEl = document.getElementById('titleOverlay');
    const lobbyEl = document.getElementById('lobbyOverlay');
    const orderHud = document.getElementById('inGameOrderHud');
    const rightHud = document.getElementById('inGameRightHud');
    const shoppingBottomGuideEl = document.getElementById('shoppingBottomGuide');
    const bottomPanelEl = document.getElementById('bottomControlPanel');
    const actionBtnsEl = document.getElementById('bottomActionButtons');
    const resultEl = document.getElementById('resultModal');
    const roomBadge = document.getElementById('roomBadgeTop');
    const practiceBtn = document.getElementById('practiceToggleBtn');
    const backBtn = document.getElementById('backToLobbyBtn');
    const isPcDesktop = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)').matches;

    titleEl.classList.toggle('hidden', screenName !== 'title');
    lobbyEl.classList.toggle('hidden', screenName !== 'lobby');
    orderHud.classList.toggle('hidden', screenName !== 'playing');
    rightHud.classList.toggle('hidden', screenName !== 'playing');
    if (shoppingBottomGuideEl) {
      shoppingBottomGuideEl.classList.toggle('hidden', screenName !== 'playing' || !isPcDesktop);
    }
    if (bottomPanelEl) bottomPanelEl.classList.toggle('hidden', screenName !== 'playing');
    if (actionBtnsEl) actionBtnsEl.classList.toggle('hidden', screenName !== 'playing');
    if (screenName !== 'playing') resultEl.classList.add('hidden');

    if (net.role === 'solo') {
      if (roomBadge) roomBadge.classList.add('hidden');
      backBtn.textContent = 'タイトルへ';
      practiceBtn.disabled = false;
      practiceBtn.classList.remove('opacity-50');
    } else {
      if (roomBadge) {
        roomBadge.classList.remove('hidden');
        roomBadge.textContent = `🔑 ${net.passphrase} (${net.role === 'host' ? 'ホスト' : 'ゲスト'})`;
      }
      backBtn.textContent = 'ロビーへ';
      practiceBtn.disabled = net.role !== 'host';
      practiceBtn.classList.toggle('opacity-50', net.role !== 'host');
    }

    if (screenName === 'lobby') this.renderLobbyUI();
    this.renderCharCardsHUD();
    this.renderMultiPlayersStatus();
  }

  updateHeaderHUD() {
    document.getElementById('stageDisplay').textContent = `STAGE ${state.stage}`;
    document.getElementById('quotaDisplay').textContent = `${state.stageDeliveries}/${state.stageQuota}`;
    document.getElementById('scoreDisplay').textContent = state.score;
    document.getElementById('timerDisplay').textContent = state.practiceMode ? '∞' : Math.ceil(state.timeLeft);
  }

  updateCountdownOverlay() {
    const box = document.getElementById('countdownOverlay');
    const banner = document.getElementById('countdownStageBanner');
    const numEl = document.getElementById('countdownNumberText');
    if (!box || !banner || !numEl) return;

    const isCounting = (state.countdownTimer || 0) > 0;
    const isGo = (state.countdownGoTimer || 0) > 0;
    if (net.mode !== 'playing' || state.gameOver || (!isCounting && !isGo)) {
      box.classList.add('hidden');
      return;
    }

    box.classList.remove('hidden');
    const sCfg = getCurrentStageConfig();
    banner.textContent = `STAGE ${sCfg.stage}：${sCfg.title}`;
    if (isCounting) {
      const sec = Math.max(1, Math.min(3, Math.ceil(state.countdownTimer)));
      numEl.textContent = String(sec);
      numEl.className = 'text-6xl sm:text-7xl font-black text-orange-500 drop-shadow-[0_4px_0_#ffffff]';
    } else {
      numEl.textContent = 'スタート！';
      numEl.className = 'text-5xl sm:text-6xl font-black text-emerald-500 drop-shadow-[0_4px_0_#ffffff]';
    }
  }

  updatePracticeBtnUI() {
    const btn = document.getElementById('practiceToggleBtn');
    btn.textContent = state.practiceMode ? '練習: ON' : '練習: OFF';
    btn.className = state.practiceMode
      ? 'btn-push bg-emerald-500 text-white border border-emerald-600 rounded-xl px-2.5 py-1.5 text-xs font-extrabold cursor-pointer'
      : 'btn-push bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-extrabold cursor-pointer';
  }

  updateOrderHUD() {
    const list = document.getElementById('orderItemsList');
    const badge = document.getElementById('orderStepBadge');
    list.innerHTML = '';

    const isCompact = state.order.length >= 4;
    state.order.forEach(item => {
      const def = ITEM_DEFS[item.type];
      const chip = document.createElement('div');
      chip.className = isCompact
        ? `flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[10px] sm:text-[11px] font-black shadow-2xs whitespace-nowrap ${
            item.scanned
              ? 'bg-emerald-100 border-emerald-500 text-emerald-900 line-through opacity-80'
              : 'bg-white border-amber-400 text-amber-950'
          }`
        : `flex items-center gap-1 px-2 py-0.5 rounded-lg border-2 text-[11px] sm:text-xs font-black shadow-2xs whitespace-nowrap ${
            item.scanned
              ? 'bg-emerald-100 border-emerald-500 text-emerald-900 line-through opacity-80'
              : 'bg-white border-amber-400 text-amber-950'
          }`;
      chip.textContent = item.scanned ? `✅ ${def.emoji} ${def.name}` : `${def.emoji} ${def.name}`;
      list.appendChild(chip);
    });

    if (state.bagging.status === 'ready') {
      badge.textContent = '② 袋詰め台へ！';
      badge.className = 'text-[11px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-500 text-white shadow-2xs';
    } else if (state.bagging.status === 'done') {
      badge.textContent = '③ ママにお届け！';
      badge.className = 'text-[11px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-emerald-500 text-white shadow-2xs';
    } else {
      badge.textContent = '① 品物をレジへ';
      badge.className = 'text-[11px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-orange-500 text-white shadow-2xs';
    }
  }

  updateSkillButtonUI() {
    const btnSkill = document.getElementById('btnActionSkill');
    if (!btnSkill) return;
    const myIdx = getMyControlledCharIdx();
    const p = state.players[myIdx];
    if (!p || p.type !== 'torakun') {
      btnSkill.classList.add('hidden');
      return;
    }
    btnSkill.classList.remove('hidden');
    const cd = Math.ceil(p.roarCooldown || 0);
    if (cd > 0) {
      btnSkill.disabled = true;
      btnSkill.textContent = `⏳ 威嚇 (${cd}秒)`;
    } else {
      btnSkill.disabled = false;
      btnSkill.textContent = '🦁 ガオーッ！威嚇';
    }
  }

  renderMultiPlayersStatus() {
    const box = document.getElementById('multiPlayersStatusBox');
    if (net.role === 'solo') {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = '';
    Object.values(net.members).forEach(m => {
      const cfg = CHAR_CONFIGS[m.charIdx] || CHAR_CONFIGS[0];
      const row = document.createElement('div');
      row.textContent = `${m.isHost ? '👑' : '🐾'} ${m.name}：${cfg.name}`;
      box.appendChild(row);
    });
  }

  renderCharCardsHUD() {
    const container = document.getElementById('charCardsContainer');
    container.innerHTML = '';

    CHAR_CONFIGS.forEach((cfg, idx) => {
      const p = state.players[idx];
      const isActive = idx === state.activeCharIdx;
      const inMatch = p ? p.activeInMatch : true;
      const isLost = p && p.lostState !== 'none';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = net.role !== 'solo' || !inMatch;
      btn.className = `btn-push relative min-w-0 w-full overflow-hidden rounded-xl p-1 sm:p-1.5 border-2 flex items-center gap-1 text-left transition-all ${
        !inMatch
          ? 'bg-slate-100 border-slate-200 opacity-45 cursor-default'
          : isActive
            ? 'bg-amber-100 border-orange-500 ring-2 ring-orange-300 shadow-xs'
            : 'bg-white border-amber-200 hover:bg-amber-50'
      } ${net.role === 'solo' && inMatch ? 'cursor-pointer' : 'cursor-default'}`;

      const miniCanvas = document.createElement('canvas');
      miniCanvas.width = 40;
      miniCanvas.height = 40;
      miniCanvas.className = 'w-6 h-6 sm:w-8 sm:h-8 shrink-0 block overflow-hidden';
      const mctx = miniCanvas.getContext('2d');
      drawCharacter(mctx, cfg.type, 20, 27, {
        walkPhase: 0,
        hasWallet: cfg.type === 'chokon',
        scale: cfg.drawScale * 0.50
      });

      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1 overflow-hidden';
      const topLine = document.createElement('div');
      topLine.className = 'text-[10px] sm:text-xs font-black text-amber-950 truncate leading-tight';
      topLine.textContent = cfg.name;

      const subLine = document.createElement('div');
      subLine.className = 'text-[9px] sm:text-[10px] font-bold truncate leading-tight ' + (isLost ? 'text-rose-600' : 'text-amber-700');
      if (!inMatch) subLine.textContent = 'おやすみ中';
      else if (isLost) subLine.textContent = '🚨 迷子中！';
      else if (p && p.type === 'torakun') {
        const rcd = Math.ceil(p.roarCooldown || 0);
        subLine.textContent = rcd > 0 ? `⏳威嚇あと${rcd}秒` : '🦁ガオーッ！OK';
      } else if (p && (p.holding || p.holding2)) {
        const e1 = p.holding ? ITEM_DEFS[p.holding].emoji : '';
        const e2 = p.holding2 ? ITEM_DEFS[p.holding2].emoji : '';
        subLine.textContent = `持ち物: ${e1}${e2}`;
      } else if (net.role !== 'solo' && p && p.ownerName) {
        subLine.textContent = p.ownerName;
      } else {
        subLine.textContent = cfg.role;
      }

      info.appendChild(topLine);
      info.appendChild(subLine);
      btn.appendChild(miniCanvas);
      btn.appendChild(info);

      if (net.role === 'solo' && inMatch) {
        btn.addEventListener('click', () => {
          state.activeCharIdx = idx;
          sfx.pick();
          this.updateSkillButtonUI();
          this.renderCharCardsHUD();
        });
      }

      container.appendChild(btn);
    });
  }

  renderTitleMascotShowcase() {
    const box = document.getElementById('titleMascotShowcase');
    if (!box) return;
    box.innerHTML = '';
    CHAR_CONFIGS.forEach(cfg => {
      const item = document.createElement('div');
      item.className = 'flex flex-col items-center justify-center bg-white/85 border border-amber-200 rounded-xl py-1 px-0.5 shadow-2xs w-full';
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      c.className = 'w-9 h-9 sm:w-10 sm:h-10';
      const mctx = c.getContext('2d');
      drawCharacter(mctx, cfg.type, 24, 33, {
        walkPhase: 0,
        hasWallet: cfg.type === 'chokon',
        scale: cfg.drawScale * 0.74
      });
      const nm = document.createElement('div');
      nm.className = 'text-[9px] sm:text-[10px] font-black text-amber-950 truncate w-full text-center leading-tight';
      nm.textContent = cfg.name;
      item.appendChild(c);
      item.appendChild(nm);
      box.appendChild(item);
    });
  }

  computeDefaultTeamName() {
    const membersArr = Object.values(net.members);
    if (net.role === 'solo' || membersArr.length <= 1) {
      const hostMember = membersArr[0];
      return (hostMember ? hostMember.name : this.getMyName()).slice(0, 14);
    }
    const hostMember = membersArr.find(m => m.isHost) || membersArr[0];
    const hostChar = CHAR_CONFIGS[hostMember ? hostMember.charIdx : 0];
    const baseLabel = hostMember && hostMember.name && hostMember.name !== 'プレイヤー'
      ? hostMember.name
      : (hostChar ? hostChar.name : 'ちょこん');
    return `チーム${baseLabel}`.slice(0, 14);
  }

  resolveMatchTeamNameAndCount(isSolo) {
    const membersArr = Object.values(net.members);
    const count = isSolo ? 1 : Math.max(1, Math.min(4, membersArr.length));
    if (count <= 1) {
      const soloName = isSolo ? this.getMyName() : (membersArr[0]?.name || this.getMyName());
      return { playerCount: 1, teamName: (soloName || 'プレイヤー').slice(0, 14) };
    }
    const custom = (net.lobbyTeamName || '').trim();
    return { playerCount: count, teamName: (custom || this.computeDefaultTeamName()).slice(0, 14) };
  }

  renderLobbyUI() {
    document.getElementById('lobbyPassLabel').textContent = net.passphrase || '-';
    const membersArr = Object.values(net.members);
    document.getElementById('memberCountLabel').textContent = membersArr.length;

    const tBadge = document.getElementById('lobbyTransportBadge');
    if (tBadge) {
      tBadge.textContent = net.transport === 'peerjs'
        ? '🌐 オンライン通信OK'
        : '⚠️ 同一ブラウザ別タブ通信モード';
    }

    const membersListEl = document.getElementById('lobbyMembersList');
    membersListEl.innerHTML = '';
    membersArr.forEach(m => {
      const cfg = CHAR_CONFIGS[m.charIdx] || CHAR_CONFIGS[0];
      const badge = document.createElement('span');
      badge.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black border ${
        m.ready ? 'bg-emerald-100 border-emerald-400 text-emerald-800' : 'bg-white border-amber-300 text-amber-900'
      }`;
      badge.innerHTML = `${m.isHost ? '👑' : '🐾'} ${escapeHtml(m.name)} (${cfg.name}) ${m.ready ? '✅OK' : '…'}`;
      membersListEl.appendChild(badge);
    });

    const stageSel = document.getElementById('lobbyStageSelect');
    if (stageSel) {
      stageSel.value = String(net.lobbyStartStage || 1);
      stageSel.disabled = net.role !== 'host';
    }

    const teamInputEl = document.getElementById('lobbyTeamNameInput');
    const teamHintEl = document.getElementById('lobbyTeamNameHint');
    if (teamInputEl && teamHintEl) {
      if (document.activeElement !== teamInputEl) teamInputEl.value = net.lobbyTeamName || '';
      teamInputEl.disabled = net.role !== 'host';
      teamHintEl.textContent = `表示名: ${net.lobbyTeamName ? net.lobbyTeamName : this.computeDefaultTeamName()}`;
    }

    const grid = document.getElementById('lobbyCharGrid');
    grid.innerHTML = '';
    const myMember = net.members[net.myPeerId];

    CHAR_CONFIGS.forEach((cfg, idx) => {
      const owner = membersArr.find(m => m.charIdx === idx);
      const isMine = myMember && myMember.charIdx === idx;
      const isTakenByOther = owner && !isMine;

      const card = document.createElement('button');
      card.type = 'button';
      card.disabled = !!isTakenByOther;
      card.className = `btn-push rounded-2xl p-2 border-2 text-left flex flex-col items-center gap-1 transition-all ${
        isMine
          ? 'bg-amber-100 border-orange-500 ring-2 ring-orange-300 shadow-md cursor-pointer'
          : isTakenByOther
            ? 'bg-slate-100 border-slate-300 opacity-75 cursor-not-allowed'
            : 'bg-white hover:bg-amber-50 border-amber-200 cursor-pointer'
      }`;

      const iconCanvas = document.createElement('canvas');
      iconCanvas.width = 64;
      iconCanvas.height = 64;
      iconCanvas.className = 'w-11 h-11 sm:w-13 sm:h-13';
      drawCharacter(iconCanvas.getContext('2d'), cfg.type, 32, 42, {
        walkPhase: 0,
        hasWallet: cfg.type === 'chokon',
        scale: cfg.drawScale * 0.94
      });

      const title = document.createElement('div');
      title.className = 'text-xs font-black text-amber-950';
      title.textContent = cfg.name;

      const roleTag = document.createElement('div');
      roleTag.className = 'text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-200/80 text-amber-900';
      roleTag.textContent = cfg.role;

      const desc = document.createElement('div');
      desc.className = 'text-[9px] font-bold text-amber-800/85 text-center leading-tight min-h-[24px]';
      desc.textContent = cfg.desc;

      const status = document.createElement('div');
      status.className = `mt-0.5 w-full text-center text-[9px] font-black py-1 rounded-xl ${
        isMine ? 'bg-orange-500 text-white' : isTakenByOther ? 'bg-slate-300 text-slate-700' : 'bg-emerald-100 text-emerald-800'
      }`;
      status.textContent = isMine ? `★ ${owner.name}` : isTakenByOther ? `🔒 ${owner.name}` : 'えらべるよ！';

      card.append(iconCanvas, title, roleTag, desc, status);

      if (!isTakenByOther) {
        card.addEventListener('click', () => {
          sfx.pick();
          if (net.role === 'host') {
            const me = net.members[net.myPeerId];
            if (me) {
              me.charIdx = idx;
              me.ready = false;
              this.peerSync?.broadcastLobbyState();
              this.renderLobbyUI();
            }
          } else if (net.role === 'guest') {
            this.peerSync?.sendToHost({ type: 'select_char', charIdx: idx });
          }
        });
      }

      grid.appendChild(card);
    });

    const readyBtn = document.getElementById('btnToggleReady');
    if (myMember && myMember.ready) {
      readyBtn.textContent = '✅ じゅんび完了！(解除)';
      readyBtn.className = 'btn-push flex-1 sm:flex-initial bg-amber-500 hover:bg-amber-600 text-white font-black px-5 py-2 rounded-xl text-xs sm:text-sm shadow-md border-b-4 border-amber-700 cursor-pointer';
    } else {
      readyBtn.textContent = '✋ じゅんびOK！';
      readyBtn.className = 'btn-push flex-1 sm:flex-initial bg-emerald-500 hover:bg-emerald-600 text-white font-black px-5 py-2 rounded-xl text-xs sm:text-sm shadow-md border-b-4 border-emerald-700 cursor-pointer';
    }

    const startBtn = document.getElementById('btnStartMultiGame');
    if (net.role === 'host') {
      startBtn.classList.remove('hidden');
      const allReady = membersArr.length >= 1 && membersArr.every(m => m.ready);
      startBtn.disabled = !allReady;
      startBtn.textContent = allReady ? `🚀 STAGE ${net.lobbyStartStage || 1} 開始！` : '全員のじゅんび待ち…';
    } else {
      startBtn.classList.add('hidden');
    }
  }

  // --- ランキング管理 ---
  loadLocalRankings() {
    try {
      const raw = localStorage.getItem(RANKING_STORAGE_KEY);
      if (!raw) return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
      const parsed = JSON.parse(raw);
      const result = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
      for (let s = 1; s <= 6; s++) {
        if (Array.isArray(parsed[s])) result[s] = parsed[s];
      }
      return result;
    } catch (e) {
      return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    }
  }

  saveLocalRankings(data) {
    try { localStorage.setItem(RANKING_STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  async submitStageRankingRecord(stageNum, scoreVal, teamName, playerCount) {
    if (state.practiceMode || state.rankingRecordedForStage) return;
    state.rankingRecordedForStage = true;

    const record = {
      stage: stageNum,
      score: Math.max(0, Math.round(scoreVal)),
      teamName: (teamName || 'プレイヤー').slice(0, 16),
      playerCount: Math.min(4, Math.max(1, playerCount || 1)),
      createdAt: new Date().toISOString()
    };

    const all = this.loadLocalRankings();
    const list = all[record.stage] || [];
    list.push(record);
    list.sort((a, b) => b.score - a.score);
    all[record.stage] = list.slice(0, 30);
    this.saveLocalRankings(all);
    this.rankingState.recordsByStage[record.stage] = all[record.stage];

    const statusEl = document.getElementById('rankingSaveStatusBadge');
    if (net.role === 'guest') {
      if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = `🏆 ホストからランキング登録済み（${record.teamName} / ${record.score}点）`;
      }
      return;
    }

    const gasUrl = DEFAULT_RANKING_GAS_URL.trim();
    if (!gasUrl) return;

    if (statusEl) {
      statusEl.classList.remove('hidden');
      statusEl.textContent = '🌐 オンラインランキングへ送信中…';
    }

    try {
      await fetch(gasUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          secretKey: RANKING_SECRET_KEY,
          action: 'submit',
          stage: record.stage,
          score: record.score,
          teamName: record.teamName,
          playerCount: record.playerCount
        })
      });
      if (statusEl) {
        statusEl.textContent = `✅ オンライン登録完了！ ${record.teamName}（${record.playerCount}人 / ${record.score}点）`;
      }
    } catch (e) {
      if (statusEl) {
        statusEl.textContent = `📱 端末ランキングに記録しました（${record.teamName} / ${record.score}点）`;
      }
    }
  }

  async fetchStageRankings(stageNum) {
    const st = Math.min(6, Math.max(1, Number(stageNum) || 1));
    this.rankingState.selectedStage = st;
    const localAll = this.loadLocalRankings();
    this.rankingState.recordsByStage[st] = localAll[st] || [];

    const gasUrl = DEFAULT_RANKING_GAS_URL.trim();
    const sourceBadge = document.getElementById('rankingSourceBadge');
    this.rankingState.loading = true;
    if (sourceBadge) sourceBadge.textContent = '🌐 通信中…';
    this.renderRankingModalUI();

    try {
      const sep = gasUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${gasUrl}${sep}stage=${st}&t=${Date.now()}`, { cache: 'no-store' });
      const json = await res.json();
      if (json && Array.isArray(json.records)) {
        this.rankingState.recordsByStage[st] = json.records.map(r => ({
          stage: Number(r.stage) || st,
          score: Number(r.score) || 0,
          teamName: String(r.teamName || 'プレイヤー'),
          playerCount: Math.min(4, Math.max(1, Number(r.playerCount) || 1))
        }));
        if (sourceBadge) sourceBadge.textContent = '🌐 オンライン共有中';
      }
    } catch (e) {
      if (sourceBadge) sourceBadge.textContent = '📱 ローカル表示';
    } finally {
      this.rankingState.loading = false;
      this.renderRankingModalUI();
    }
  }

  openRankingModal(initialStage = null) {
    const targetStage = initialStage || state.stage || 1;
    document.getElementById('rankingModal').classList.remove('hidden');
    this.fetchStageRankings(targetStage);
  }

  closeRankingModal() {
    document.getElementById('rankingModal').classList.add('hidden');
  }

  renderRankingModalUI() {
    const tabsEl = document.getElementById('rankingStageTabs');
    const filterWrap = document.getElementById('rankingFilterTabs');
    const listEl = document.getElementById('rankingListContainer');
    if (!tabsEl || !filterWrap || !listEl) return;

    tabsEl.innerHTML = '';
    for (let s = 1; s <= 6; s++) {
      const active = this.rankingState.selectedStage === s;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-push py-1.5 px-1 rounded-xl text-[11px] font-black border-2 cursor-pointer ${
        active ? 'bg-orange-500 text-white border-orange-600' : 'bg-white text-amber-900 border-amber-200'
      }`;
      btn.textContent = `STAGE ${s}`;
      btn.addEventListener('click', () => { sfx.pick(); this.fetchStageRankings(s); });
      tabsEl.appendChild(btn);
    }

    filterWrap.querySelectorAll('button[data-filter]').forEach(btn => {
      const isAct = btn.getAttribute('data-filter') === this.rankingState.filterMode;
      btn.className = `btn-push px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer ${
        isAct ? 'bg-amber-500 text-white' : 'bg-white/90 text-amber-900'
      }`;
    });

    listEl.innerHTML = '';
    if (this.rankingState.loading) {
      listEl.innerHTML = '<div class="text-center py-8 text-xs font-black text-amber-800">🔄 読み込み中…</div>';
      return;
    }

    const rawList = this.rankingState.recordsByStage[this.rankingState.selectedStage] || [];
    const filtered = rawList
      .filter(item => {
        if (this.rankingState.filterMode === 'solo') return item.playerCount === 1;
        if (this.rankingState.filterMode === 'coop') return item.playerCount >= 2;
        return true;
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="text-center py-8 bg-white/80 rounded-2xl border-2 border-dashed border-amber-200 text-xs font-extrabold text-amber-800">STAGE ${this.rankingState.selectedStage} の記録はまだありません！</div>`;
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    filtered.forEach((rec, idx) => {
      const rankNum = idx + 1;
      const row = document.createElement('div');
      row.className = 'flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-2xl border-2 bg-white border-amber-200 text-xs font-black';
      const rankLabel = rankNum <= 3 ? `${medals[idx]} ${rankNum}位` : `${rankNum}位`;
      const modeLabel = rec.playerCount === 1 ? 'ソロ：1人🐾' : `${rec.playerCount}人協力👪`;
      row.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span>${rankLabel}</span>
          <span class="text-orange-600">${rec.score}点</span>
          <span class="truncate">${escapeHtml(rec.teamName)}</span>
        </div>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">${modeLabel}</span>
      `;
      listEl.appendChild(row);
    });
  }

  // --- ルール説明モーダル ---
  openRulesModal() {
    this.rulesPage = 0;
    document.getElementById('rulesModal').classList.remove('hidden');
    this.renderRulesModalUI();
  }

  closeRulesModal() {
    document.getElementById('rulesModal').classList.add('hidden');
  }

  renderRulesModalUI() {
    const pages = [
      {
        title: '① おつかいの基本の流れ（3ステップ！）',
        html: `<div class="bg-amber-50 border border-amber-200 rounded-xl p-2 flex flex-col gap-1 text-xs font-extrabold">
          <div><span class="text-orange-600 font-black">ステップ①：</span> 「おつかいメモ」の品物を棚から取り、<b>レジ</b>でピッ！</div>
          <div><span class="text-sky-600 font-black">ステップ②：</span> 全部ピッしたら<b>袋詰め台</b>でボタン長押し（Space長押し）！</div>
          <div><span class="text-pink-600 font-black">ステップ③：</span> 完成した<b>お買い物袋🛍️</b>を<b>ママ</b>へ届けるとクリア＆時間延長！</div>
        </div>`
      },
      {
        title: '② 店員さん＆TPSカメラの操作',
        html: `<div class="bg-rose-50/80 border border-rose-200 rounded-xl p-2 flex flex-col gap-1 text-xs font-extrabold">
          <div><span class="text-sky-700 font-black">🎥 視点操作：</span> マウス右ドラッグ（スマホは画面スワイプ）や J / L キーでカメラ旋回！</div>
          <div><span class="text-amber-600 font-black">👀 黄色い視界：</span> 店員さんのライトに入るとゲージ上昇！満タンで<b>迷子センター</b>へ（-5秒）。</div>
          <div><span class="text-pink-600 font-black">⛺ かくれ場所：</span> テント・ギフト箱・くぐり棚の中は見つかりません！</div>
        </div>`
      },
      {
        title: '③ 投げてパス ＆ 6ぴきの特技まとめ',
        html: `<div class="bg-indigo-50/80 border border-indigo-200 rounded-xl p-2 flex flex-col gap-1 text-xs font-extrabold">
          <div><span class="text-sky-700 font-black">💨 投げてパス：</span> 「投げる（Eキー）」長押しで床のターゲットリングを狙ってパス！</div>
          <div><span class="text-amber-800 font-black">✨ 6ぴきの特技：</span>
            <b>ちょこん</b>(納品ボーナス) / <b>とらくん</b>(Q威嚇＆怪力) / <b>ちっぷ</b>(メモが光る＆すき間通行) /
            <b>おこげ</b>(隠密) / <b>ころん</b>(俊足＆救出ボーナス) / <b>みとん</b>(2個持ち＆爆速袋詰め)
          </div>
        </div>`
      }
    ];

    const pIdx = Math.max(0, Math.min(pages.length - 1, this.rulesPage));
    this.rulesPage = pIdx;
    document.getElementById('rulesPageBadge').textContent = `${pIdx + 1} / ${pages.length} ページ`;
    document.getElementById('rulesPageContent').innerHTML = `
      <div class="text-xs sm:text-base font-black text-amber-950 border-b border-amber-200 pb-1">${pages[pIdx].title}</div>
      ${pages[pIdx].html}
    `;
    document.getElementById('btnRulesPrev').disabled = pIdx === 0;
    document.getElementById('btnRulesNext').textContent = pIdx === pages.length - 1 ? '✅ わかった！' : 'つぎへ →';

    const rc = document.getElementById('rulesIllustrationCanvas');
    if (rc) {
      const rctx = rc.getContext('2d');
      rctx.clearRect(0, 0, rc.width, rc.height);
      rctx.fillStyle = '#fef9c3';
      rctx.fillRect(0, 0, rc.width, rc.height);
      if (pIdx === 0) {
        drawCharacter(rctx, 'chokon', 70, 115, { scale: 0.9, hasWallet: true });
        drawCharacter(rctx, 'chip', 180, 115, { scale: 0.9 });
        drawCharacter(rctx, 'miton', 290, 115, { scale: 0.95 });
        drawCharacter(rctx, 'mama', 400, 115, { scale: 0.95 });
      } else if (pIdx === 1) {
        drawClerkSprite2D(rctx, 130, 115, { scale: 1.0 });
        drawCharacter(rctx, 'okoge', 280, 120, { scale: 0.95, crawling: true });
      } else {
        CHAR_CONFIGS.forEach((cfg, i) => {
          drawCharacter(rctx, cfg.type, 56 + i * 68, 120, { scale: cfg.drawScale * 0.85, hasWallet: cfg.type === 'chokon' });
        });
      }
    }
  }

  showResultModal() {
    const emojiEl = document.getElementById('resultEmoji');
    const titleEl = document.getElementById('resultTitle');
    const subEl = document.getElementById('resultSubtitle');
    const nextBtn = document.getElementById('nextStageBtn');
    const rankResultBtn = document.getElementById('btnOpenRankingResult');
    const againBtn = document.getElementById('playAgainBtn');

    document.getElementById('finalDeliveries').textContent = `${state.deliveries}回`;
    document.getElementById('finalScore').textContent = `${state.score}点`;
    if (rankResultBtn) rankResultBtn.textContent = `🏆 STAGE ${state.stage} のランキングを見る`;

    if (!state.practiceMode) {
      const teamLabel = state.matchTeamName || this.resolveMatchTeamNameAndCount(net.role === 'solo').teamName;
      const pCount = state.matchPlayerCount || (net.role === 'solo' ? 1 : Math.max(1, Object.keys(net.members).length));
      this.submitStageRankingRecord(state.stage, state.score, teamLabel, pCount);
    }

    if (state.resultKind === 'stage_clear') {
      emojiEl.textContent = '🎊✨🛍️✨🎊';
      titleEl.textContent = `STAGE ${state.stage} クリア！`;
      subEl.textContent = 'みんなで力を合わせてノルマ達成！';
      nextBtn.classList.remove('hidden');
      nextBtn.disabled = net.role === 'guest';
      nextBtn.textContent = net.role === 'guest' ? 'ホストの開始を待っています…' : `🚀 STAGE ${state.stage + 1} へすすむ！`;
      againBtn.classList.add('hidden');
    } else if (state.resultKind === 'all_clear') {
      emojiEl.textContent = '🏆🎉👑🎉🏆';
      titleEl.textContent = '全6ステージ完全クリア！';
      subEl.textContent = '6ぴきみんなで力を合わせておつかい大成功！';
      nextBtn.classList.add('hidden');
      againBtn.classList.remove('hidden');
      againBtn.disabled = net.role === 'guest';
      againBtn.textContent = net.role === 'guest' ? 'ホストの操作待ち…' : 'ステージ1からもういちど遊ぶ！';
    } else {
      emojiEl.textContent = '⏰💦🛍️💦⏰';
      titleEl.textContent = `STAGE ${state.stage} タイムアップ！`;
      subEl.textContent = `あと ${Math.max(0, state.stageQuota - state.stageDeliveries)}回 お届けでクリアだったよ！`;
      nextBtn.classList.add('hidden');
      againBtn.classList.remove('hidden');
      againBtn.disabled = net.role === 'guest';
      againBtn.textContent = net.role === 'guest' ? 'ホストの操作待ち…' : 'ステージ1からリトライ！';
    }

    document.getElementById('resultModal').classList.remove('hidden');
  }
}