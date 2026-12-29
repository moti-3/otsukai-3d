import * as THREE from 'three';
import { CHIBI_GAP, ITEM_DEFS, TUNNELS } from '../config/constants.js';

function createSignTexture(text, bgColor, textColor = '#ffffff', borderColor = null) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 64);
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 56);
  }
  ctx.font = '900 24px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StationMeshBuilder {
  constructor({ scene, occluders, characterFactory }) {
    this.scene = scene;
    this.occluders = occluders;
    this.cf = characterFactory;
    this.stationNodes = new Map();
    this.staticBuilt = false;
  }

  buildStaticTunnels() {
    if (this.staticBuilt) return;
    this.staticBuilt = true;

    TUNNELS.forEach(t => {
      const group = new THREE.Group();
      group.position.set(t.x + t.w * 0.5, 0, t.y + t.h * 0.5);

      if (t.kind === 'tasting_tent') {
        const bodyMat = new THREE.MeshStandardMaterial({
          color: '#fecaca',
          transparent: true,
          opacity: 0.78,
          roughness: 0.6
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(t.w - 4, 34, t.h - 4), bodyMat);
        body.position.y = 17;
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(t.w * 0.72, 22, 4),
          new THREE.MeshStandardMaterial({ color: '#ef4444' })
        );
        roof.position.y = 44;
        roof.rotation.y = Math.PI / 4;
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(t.w + 8, 12),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🍴試食テント', '#fef3c7', '#92400e', '#d97706'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 56, 0);
        group.add(body, roof, sign);
        this.occluders.push(body, roof);
      } else if (t.kind === 'gift_booth') {
        const boxMat = new THREE.MeshStandardMaterial({
          color: '#fde68a',
          transparent: true,
          opacity: 0.82
        });
        const box = new THREE.Mesh(new THREE.BoxGeometry(t.w - 2, 36, t.h - 2), boxMat);
        box.position.y = 18;
        const ribbon1 = new THREE.Mesh(
          new THREE.BoxGeometry(6, 37, t.h),
          new THREE.MeshStandardMaterial({ color: '#ec4899' })
        );
        ribbon1.position.y = 18.5;
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(t.w + 8, 12),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🎁ギフト箱', '#ec4899', '#ffffff'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 44, 0);
        group.add(box, ribbon1, sign);
        this.occluders.push(box);
      } else {
        // くぐり棚（上部天板＋4本脚）
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(t.w, 6, t.h),
          new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.3, roughness: 0.5 })
        );
        top.position.y = 26;
        group.add(top);
        const legGeo = new THREE.CylinderGeometry(2, 2, 26, 8);
        const legMat = new THREE.MeshStandardMaterial({ color: '#64748b' });
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          const leg = new THREE.Mesh(legGeo, legMat);
          leg.position.set(sx * (t.w * 0.45), 13, sz * (t.h * 0.4));
          group.add(leg);
        });
        this.occluders.push(top);
      }

      this.scene.add(group);
    });

    // ちびっこ通路（ハムスターケージ風アーチ）
    const gapGroup = new THREE.Group();
    gapGroup.position.set(CHIBI_GAP.x + CHIBI_GAP.w * 0.5, 0, CHIBI_GAP.y + CHIBI_GAP.h * 0.5);
    const dome = new THREE.Mesh(
      new THREE.BoxGeometry(CHIBI_GAP.w, 26, CHIBI_GAP.h),
      new THREE.MeshStandardMaterial({ color: '#fbcfe8', transparent: true, opacity: 0.42 })
    );
    dome.position.y = 13;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(CHIBI_GAP.w + 8, 13),
      new THREE.MeshBasicMaterial({ map: createSignTexture('🐹ちびっこ通路', '#ec4899', '#ffffff'), side: THREE.DoubleSide })
    );
    badge.position.set(0, 32, 0);
    gapGroup.add(dome, badge);
    this.scene.add(gapGroup);
  }

  rebuildForStage(activeStations) {
    this.stationNodes.forEach(node => {
      this.scene.remove(node.group);
      node.meshes.forEach(m => {
        const idx = this.occluders.indexOf(m);
        if (idx !== -1) this.occluders.splice(idx, 1);
      });
    });
    this.stationNodes.clear();

    activeStations.forEach(st => {
      const group = new THREE.Group();
      group.position.set(st.x + st.w * 0.5, 0, st.y + st.h * 0.5);
      const meshes = [];
      let stockSlots = [];
      let chipHalo = null;
      let progressBar = null;
      let mamaMesh = null;

      if (st.kind === 'mama_goal') {
        const mat = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, st.h),
          new THREE.MeshBasicMaterial({ color: '#fbcfe8', side: THREE.DoubleSide })
        );
        mat.rotation.x = -Math.PI / 2;
        mat.position.y = 0.7;

        const mamaTex = this.cf.getSpriteTexture('mama', { facingRight: true });
        mamaMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(54, 54),
          new THREE.MeshBasicMaterial({ map: mamaTex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
        );
        mamaMesh.position.set(0, 26, -6);

        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, 16),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🏠 ママにお届け', '#fbcfe8', '#9d174d', '#db2777'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 56, -6);
        group.add(mat, mamaMesh, sign);
      } else if (st.kind === 'dispenser') {
        const baseMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.65 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(st.w, 28, st.h), baseMat);
        box.position.y = 14;
        box.castShadow = true;
        box.receiveShadow = true;
        meshes.push(box);
        this.occluders.push(box);

        const top = new THREE.Mesh(
          new THREE.BoxGeometry(st.w + 2, 4, st.h + 2),
          new THREE.MeshStandardMaterial({ color: '#fef3c7' })
        );
        top.position.y = 29;
        group.add(box, top);

        // ちっぷ用ハイライト枠
        chipHalo = new THREE.Mesh(
          new THREE.RingGeometry(st.w * 0.48, st.w * 0.56, 24),
          new THREE.MeshBasicMaterial({ color: '#f472b6', side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
        );
        chipHalo.rotation.x = -Math.PI / 2;
        chipHalo.position.y = 1.2;
        chipHalo.visible = false;
        group.add(chipHalo);

        const maxS = st.maxStock || 3;
        for (let i = 0; i < maxS; i++) {
          const itemMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(20, 20),
            new THREE.MeshBasicMaterial({ map: this.cf.getItemTexture(st.itemType), transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
          );
          const ox = -st.w * 0.5 + (st.w / (maxS + 1)) * (i + 1);
          itemMesh.position.set(ox, 41, 0);
          group.add(itemMesh);
          stockSlots.push(itemMesh);
        }

        const label = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, 14),
          new THREE.MeshBasicMaterial({ map: createSignTexture(st.label, '#fffbeb', '#78350f', '#d97706'), side: THREE.DoubleSide })
        );
        label.position.set(0, 14, st.h * 0.5 + 0.6);
        group.add(label);
      } else if (st.kind === 'counter') {
        const table = new THREE.Mesh(
          new THREE.BoxGeometry(st.w, 22, st.h),
          new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.7 })
        );
        table.position.y = 11;
        table.castShadow = true;
        meshes.push(table);
        this.occluders.push(table);
        group.add(table);

        const cap = st.capacity || Math.max(1, Math.floor(st.w / 48));
        for (let i = 0; i < cap; i++) {
          const slotMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(20, 20),
            new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
          );
          const ox = -st.w * 0.5 + (st.w / (cap + 1)) * (i + 1);
          slotMesh.position.set(ox, 33, 0);
          slotMesh.visible = false;
          group.add(slotMesh);
          stockSlots.push(slotMesh);
        }
      } else if (st.kind === 'lost_center') {
        const floorZone = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, st.h),
          new THREE.MeshBasicMaterial({ color: '#ffe4e6', side: THREE.DoubleSide })
        );
        floorZone.rotation.x = -Math.PI / 2;
        floorZone.position.y = 0.7;

        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, 16),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🚨 迷子センター', '#f43f5e', '#ffffff'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 34, -st.h * 0.45);
        group.add(floorZone, sign);
      } else if (st.kind === 'register') {
        const counter = new THREE.Mesh(
          new THREE.BoxGeometry(st.w, 26, st.h),
          new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.5 })
        );
        counter.position.y = 13;
        const posBox = new THREE.Mesh(
          new THREE.BoxGeometry(26, 18, 22),
          new THREE.MeshStandardMaterial({ color: '#334155' })
        );
        posBox.position.set(-st.w * 0.25, 34, 0);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, 15),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🧾 おかいけいレジ', '#e0f2fe', '#075985', '#0284c7'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 14, st.h * 0.5 + 0.6);
        meshes.push(counter);
        this.occluders.push(counter);
        group.add(counter, posBox, sign);
      } else if (st.kind === 'bagging') {
        const table = new THREE.Mesh(
          new THREE.BoxGeometry(st.w, 26, st.h),
          new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.55 })
        );
        table.position.y = 13;
        const barBg = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w - 20, 8),
          new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
        );
        barBg.position.set(0, 36, 0);
        progressBar = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w - 22, 6),
          new THREE.MeshBasicMaterial({ color: '#16a34a', side: THREE.DoubleSide })
        );
        progressBar.position.set(0, 36, 0.3);
        progressBar.visible = false;

        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(st.w, 15),
          new THREE.MeshBasicMaterial({ map: createSignTexture('🛍️ マイバッグ袋詰め台', '#d1fae5', '#065f46', '#10b981'), side: THREE.DoubleSide })
        );
        sign.position.set(0, 14, st.h * 0.5 + 0.6);
        meshes.push(table);
        this.occluders.push(table);
        group.add(table, barBg, progressBar, sign);
      }

      this.scene.add(group);
      this.stationNodes.set(st.id, { st, group, meshes, stockSlots, chipHalo, progressBar, mamaMesh });
    });
  }

  updateStations(state, controlledCharType, cameraYaw, elapsed) {
    this.stationNodes.forEach(({ st, stockSlots, chipHalo, progressBar, mamaMesh }) => {
      if (st.kind === 'mama_goal' && mamaMesh) {
        mamaMesh.rotation.y = cameraYaw;
        mamaMesh.position.y = state.mamaHappyTimer > 0
          ? 26 + Math.abs(Math.sin(elapsed * 14)) * 5
          : 26;
      } else if (st.kind === 'dispenser') {
        const curS = typeof state.shelfStocks[st.id] === 'number' ? state.shelfStocks[st.id] : (st.maxStock || 3);
        stockSlots.forEach((mesh, idx) => {
          mesh.visible = idx < curS;
          mesh.rotation.y = cameraYaw;
        });
        if (chipHalo) {
          const isChipTarget =
            controlledCharType === 'chip' &&
            curS > 0 &&
            state.order.some(o => !o.scanned && o.type === st.itemType);
          chipHalo.visible = isChipTarget;
          if (isChipTarget) {
            const s = 1 + Math.sin(elapsed * 6) * 0.08;
            chipHalo.scale.set(s, s, 1);
          }
        }
      } else if (st.kind === 'counter') {
        const raw = state.counterItems[st.id];
        const slots = Array.isArray(raw) ? raw : (raw ? [raw] : []);
        stockSlots.forEach((mesh, idx) => {
          const itemType = slots[idx];
          if (itemType) {
            mesh.visible = true;
            mesh.rotation.y = cameraYaw;
            mesh.material.map = this.cf.getItemTexture(itemType);
            mesh.material.needsUpdate = true;
          } else {
            mesh.visible = false;
          }
        });
      } else if (st.kind === 'bagging' && progressBar) {
        if (state.bagging.status === 'ready' || state.bagging.status === 'done') {
          progressBar.visible = true;
          progressBar.rotation.y = cameraYaw;
          const ratio = state.bagging.status === 'done' ? 1 : Math.max(0.04, state.bagging.progress);
          progressBar.scale.x = ratio;
        } else {
          progressBar.visible = false;
        }
      }
    });
  }
}