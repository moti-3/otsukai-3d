import * as THREE from 'three';

const SPRITE_SIZE = 160;

export class CharacterFactory {
  constructor({ drawCharacter, drawClerkSprite2D, drawItemBadge }) {
    this.drawCharacter = drawCharacter;
    this.drawClerkSprite2D = drawClerkSprite2D;
    this.drawItemBadge = drawItemBadge;

    this.spriteTexCache = new Map();
    this.clerkTexCache = new Map();
    this.itemTexCache = new Map();
    this.labelTexCache = new Map();

    this.offscreen = document.createElement('canvas');
    this.offscreen.width = SPRITE_SIZE;
    this.offscreen.height = SPRITE_SIZE;
    this.octx = this.offscreen.getContext('2d');
  }

  getSpriteTexture(type, { sleeping = false, crawling = false, facingRight = true } = {}) {
    const mode = sleeping ? 'sleep' : crawling ? 'crawl' : 'stand';
    const key = `${type}_${mode}_${facingRight ? 'R' : 'L'}`;
    if (this.spriteTexCache.has(key)) return this.spriteTexCache.get(key);

    const ctx = this.octx;
    ctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

    const cx = SPRITE_SIZE * 0.5;
    const cy = sleeping ? SPRITE_SIZE * 0.64 : SPRITE_SIZE * 0.62;
    this.drawCharacter(ctx, type, cx, cy, {
      walkPhase: 0,
      hasWallet: type === 'chokon',
      sleeping,
      crawling,
      facingRight,
      scale: crawling ? 1.55 : 1.75
    });

    const texCanvas = document.createElement('canvas');
    texCanvas.width = SPRITE_SIZE;
    texCanvas.height = SPRITE_SIZE;
    texCanvas.getContext('2d').drawImage(this.offscreen, 0, 0);

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    this.spriteTexCache.set(key, texture);
    return texture;
  }

  getClerkTexture({ apronColor, hairColor, isStunned = false, isSurprised = false }) {
    const key = `${apronColor}_${hairColor}_${isStunned ? 'S' : isSurprised ? 'E' : 'N'}`;
    if (this.clerkTexCache.has(key)) return this.clerkTexCache.get(key);

    const ctx = this.octx;
    ctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    this.drawClerkSprite2D(ctx, SPRITE_SIZE * 0.5, SPRITE_SIZE * 0.62, {
      apronColor,
      hairColor,
      isStunned,
      isSurprised,
      scale: 1.85
    });

    const texCanvas = document.createElement('canvas');
    texCanvas.width = SPRITE_SIZE;
    texCanvas.height = SPRITE_SIZE;
    texCanvas.getContext('2d').drawImage(this.offscreen, 0, 0);

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    this.clerkTexCache.set(key, texture);
    return texture;
  }

  getItemTexture(itemType) {
    if (this.itemTexCache.has(itemType)) return this.itemTexCache.get(itemType);
    const c = document.createElement('canvas');
    c.width = 72;
    c.height = 72;
    const ictx = c.getContext('2d');
    this.drawItemBadge(ictx, itemType, 36, 36, 20);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.itemTexCache.set(itemType, tex);
    return tex;
  }

  getLabelTexture(text, isSelected = false) {
    const key = `${isSelected ? 'SEL' : 'STD'}_${text}`;
    if (this.labelTexCache.has(key)) return this.labelTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 56;
    const lctx = c.getContext('2d');
    lctx.font = '900 24px "M PLUS Rounded 1c", sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.lineJoin = 'round';
    lctx.strokeStyle = '#ffffff';
    lctx.lineWidth = 7;
    lctx.strokeText(text, 128, 28);
    lctx.fillStyle = isSelected ? '#c2410c' : '#451a03';
    lctx.fillText(text, 128, 28);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.labelTexCache.set(key, tex);
    return tex;
  }

  createPlayerRig(config) {
    const group = new THREE.Group();
    group.userData = { charId: config.id, type: config.type };

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(config.radius * 1.15, 24),
      new THREE.MeshBasicMaterial({ color: '#451a03', transparent: true, opacity: 0.18, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.6;
    group.add(shadow);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(config.radius * 1.18, config.radius * 1.42, 28),
      new THREE.MeshBasicMaterial({ color: '#f97316', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.0;
    ring.visible = false;
    group.add(ring);

    // とらくん威嚇波紋リング
    const roarRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 36),
      new THREE.MeshBasicMaterial({ color: '#f97316', side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    roarRing.rotation.x = -Math.PI / 2;
    roarRing.position.y = 1.4;
    roarRing.visible = false;
    group.add(roarRing);

    const bodyPivot = new THREE.Group();
    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.getSpriteTexture(config.type),
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide
    });
    const bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), spriteMat);
    bodyMesh.position.y = 24;
    bodyPivot.add(bodyMesh);
    group.add(bodyPivot);

    const holdGroup = new THREE.Group();
    holdGroup.position.set(0, 56, 0);
    const slot1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05 }));
    const slot2 = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05 }));
    slot1.visible = false;
    slot2.visible = false;
    holdGroup.add(slot1, slot2);
    group.add(holdGroup);

    // 警戒度ゲージ（発見メーター）
    const alertGroup = new THREE.Group();
    alertGroup.position.set(0, 64, 0);
    alertGroup.visible = false;
    const alertBg = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 6),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    const alertFill = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 4.2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    alertFill.position.z = 0.2;
    alertGroup.add(alertBg, alertFill);
    group.add(alertGroup);

    const labelMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(56, 12.5), labelMat);
    labelMesh.position.set(0, 74, 0);
    group.add(labelMesh);

    return {
      group,
      shadow,
      ring,
      roarRing,
      bodyPivot,
      bodyMesh,
      spriteMat,
      holdGroup,
      slot1,
      slot2,
      alertGroup,
      alertFill,
      labelMesh,
      labelMat
    };
  }

  updatePlayerRig(rig, player, { isSelected, cameraYaw, elapsed, labelText }) {
    const isSleeping = player.lostState === 'in_center';
    const isCrawling = !!player.inTunnel && !isSleeping && player.lostState === 'none';
    const isTumbling = (player.cartHitTimer || 0) > 0 && !isSleeping;
    const facingRight = (player.dirX ?? 1) >= 0;

    const walkBob = isSleeping ? 0 : Math.abs(Math.sin(player.walkPhase || 0)) * 3.2;
    rig.group.position.set(player.x, isSleeping ? 2 : 0, player.y);

    rig.bodyPivot.rotation.y = cameraYaw;
    rig.holdGroup.rotation.y = cameraYaw;
    rig.alertGroup.rotation.y = cameraYaw;
    rig.labelMesh.rotation.y = cameraYaw;

    const nextTex = this.getSpriteTexture(player.type, {
      sleeping: isSleeping,
      crawling: isCrawling,
      facingRight
    });
    if (rig.spriteMat.map !== nextTex) {
      rig.spriteMat.map = nextTex;
      rig.spriteMat.needsUpdate = true;
    }

    const scale = player.drawScale || 1;
    rig.bodyMesh.scale.set(scale, scale, 1);
    rig.bodyMesh.position.y = (isSleeping ? 14 : 24) + walkBob;
    rig.bodyMesh.rotation.z = isTumbling ? Math.sin(elapsed * 22) * 0.55 : 0;

    rig.ring.visible = !!isSelected && !isSleeping;
    if (player.type === 'torakun' && (player.roarCooldown || 0) <= 0 && !isSleeping) {
      rig.ring.visible = true;
      rig.ring.material.color.set('#facc15');
      const pulse = 1 + Math.sin(elapsed * 6) * 0.12;
      rig.ring.scale.set(pulse, pulse, 1);
    } else {
      rig.ring.material.color.set('#f97316');
      rig.ring.scale.set(1, 1, 1);
    }

    if ((player.roarAnimTimer || 0) > 0) {
      const prog = 1 - player.roarAnimTimer / 0.85;
      const r = 18 + prog * 135;
      rig.roarRing.visible = true;
      rig.roarRing.scale.set(r, r, 1);
      rig.roarRing.material.opacity = Math.max(0, 1 - prog);
    } else {
      rig.roarRing.visible = false;
    }

    const items = [player.holding, player.holding2].filter(Boolean);
    [rig.slot1, rig.slot2].forEach((slot, idx) => {
      const itemType = items[idx];
      if (!itemType || isSleeping) {
        slot.visible = false;
        return;
      }
      slot.visible = true;
      slot.material.map = this.getItemTexture(itemType);
      slot.material.needsUpdate = true;
      const offsetX = (idx - (items.length - 1) * 0.5) * 18;
      slot.position.set(offsetX, 0, 0);
    });

    if (player.alertGauge > 0.05 && player.lostState === 'none') {
      rig.alertGroup.visible = true;
      const ratio = Math.min(1, player.alertGauge);
      rig.alertFill.scale.x = Math.max(0.05, ratio);
      rig.alertFill.position.x = -(1 - ratio) * 16;
      rig.alertFill.material.color.set(ratio > 0.65 ? '#ef4444' : '#f59e0b');
    } else {
      rig.alertGroup.visible = false;
    }

    const nextLabel = this.getLabelTexture(labelText, isSelected);
    if (rig.labelMat.map !== nextLabel) {
      rig.labelMat.map = nextLabel;
      rig.labelMat.needsUpdate = true;
    }
  }

  createClerkRig(clerkCfg) {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(17, 24),
      new THREE.MeshBasicMaterial({ color: '#3e2723', transparent: true, opacity: 0.2, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.6;
    group.add(shadow);

    // 床面視界コーン（扇形メッシュ）
    const coneGeo = new THREE.CircleGeometry(
      clerkCfg.viewDist,
      28,
      -clerkCfg.viewAngle * 0.5,
      clerkCfg.viewAngle
    );
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.rotation.x = -Math.PI / 2;
    coneMesh.position.y = 0.8;
    group.add(coneMesh);

    // 停電ナイト用スポットライト
    const spotLight = new THREE.SpotLight('#fef08a', 0, clerkCfg.viewDist * 1.45, clerkCfg.viewAngle * 0.65, 0.5, 1.2);
    spotLight.position.set(0, 32, 0);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(clerkCfg.viewDist * 0.8, 0, 0);
    group.add(spotLight, spotTarget);
    spotLight.target = spotTarget;

    const bodyPivot = new THREE.Group();
    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.getClerkTexture(clerkCfg),
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide
    });
    const bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), spriteMat);
    bodyMesh.position.y = 24;
    bodyPivot.add(bodyMesh);
    group.add(bodyPivot);

    return { group, coneMesh, spotLight, bodyPivot, bodyMesh, spriteMat };
  }

  updateClerkRig(rig, clerk, { cameraYaw, isNight, elapsed }) {
    const isStunned = (clerk.stunTimer || 0) > 0;
    const isSurprised = !isStunned && (clerk.surpriseTimer || 0) > 0;
    const walkBob = (isStunned || isSurprised) ? 0 : Math.abs(Math.sin(clerk.walkPhase || 0)) * 2.8;
    const shakeX = isStunned ? Math.sin(elapsed * 45) * 2.5 : 0;

    rig.group.position.set(clerk.x + shakeX, 0, clerk.y);
    rig.bodyPivot.rotation.y = cameraYaw;
    rig.bodyMesh.position.y = 24 + walkBob;

    // 視界コーンの向き（2Dの facing は +X が 0、+Y が +PI/2）
    rig.coneMesh.rotation.z = -(clerk.facing || 0);
    rig.coneMesh.visible = clerk.carryingCharId === null && !isStunned;

    if (isNight && !isStunned && clerk.carryingCharId === null) {
      rig.spotLight.intensity = 4.2;
      rig.spotLight.target.position.set(
        Math.cos(clerk.facing) * clerk.viewDist * 0.8,
        0,
        Math.sin(clerk.facing) * clerk.viewDist * 0.8
      );
    } else {
      rig.spotLight.intensity = 0;
    }

    const nextTex = this.getClerkTexture({
      apronColor: clerk.apronColor,
      hairColor: clerk.hairColor,
      isStunned,
      isSurprised
    });
    if (rig.spriteMat.map !== nextTex) {
      rig.spriteMat.map = nextTex;
      rig.spriteMat.needsUpdate = true;
    }
  }
}