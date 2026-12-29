import * as THREE from 'three';
import { CHAR_CONFIGS, CLERKS_CONFIG, ITEM_DEFS } from '../config/constants.js';
import { drawCharacter, drawClerkSprite2D, drawItemBadge } from './draw2dArt.js';
import { CharacterFactory } from './characterFactory.js';
import { StationMeshBuilder } from './stationMeshes.js';
import { dist, hasPlayerSpace } from '../sim/shoppingSim.js';

export class SceneManager {
  constructor(canvas, { gameW = 800, gameH = 540 } = {}) {
    this.canvas = canvas;
    this.gameW = gameW;
    this.gameH = gameH;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#fef3c7');

    this.camera = new THREE.PerspectiveCamera(52, gameW / gameH, 1, 2400);
    this.cameraYaw = 0;
    this.cameraPitch = 0.44;
    this.camDistance = 215;
    this.camHeightOffset = 26;
    this.currentCamPos = new THREE.Vector3(gameW * 0.5, 160, gameH * 0.75);
    this.currentLookAt = new THREE.Vector3(gameW * 0.5, 18, gameH * 0.5);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;

    this.occluders = [];
    this.fadedMaterials = new Map();
    this.raycaster = new THREE.Raycaster();
    this._tmpOrigin = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._tmpTarget = new THREE.Vector3();

    this.cf = new CharacterFactory({ drawCharacter, drawClerkSprite2D, drawItemBadge });
    this.stationBuilder = new StationMeshBuilder({
      scene: this.scene,
      occluders: this.occluders,
      characterFactory: this.cf
    });

    this.playerRigs = new Map();
    this.clerkRigs = new Map();
    this.cartMeshes = new Map();
    this.floorItemPool = [];
    this.flyingItemPool = [];
    this.particlePool = [];

    this._setupLights();
    this._setupFloorAndWalls();
    this._setupAimIndicator();
    this._initEntities();
  }

  _setupLights() {
    this.ambientLight = new THREE.AmbientLight('#fff7ed', 0.92);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight('#ffffff', 0.85);
    this.dirLight.position.set(260, 460, 220);
    this.dirLight.castShadow = true;
    this.scene.add(this.dirLight);

    this.playerTorch = new THREE.PointLight('#fef08a', 0, 270, 1.35);
    this.scene.add(this.playerTorch);
  }

  _setupFloorAndWalls() {
    this.floorMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.85 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.gameW, this.gameH), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(this.gameW * 0.5, 0, this.gameH * 0.5);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(this.gameW, 18, '#eab308', '#fde68a');
    grid.position.set(this.gameW * 0.5, 0.25, this.gameH * 0.5);
    grid.material.transparent = true;
    grid.material.opacity = 0.25;
    this.scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#fed7aa', roughness: 0.75 });
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(this.gameW, 64, 16), wallMat);
    northWall.position.set(this.gameW * 0.5, 32, 72);
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(16, 48, this.gameH - 72), wallMat);
    westWall.position.set(20, 24, (this.gameH + 72) * 0.5);
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(16, 48, this.gameH - 72), wallMat);
    eastWall.position.set(this.gameW - 20, 24, (this.gameH + 72) * 0.5);
    this.scene.add(northWall, westWall, eastWall);

    this.stationBuilder.buildStaticTunnels();
  }

  _setupAimIndicator() {
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(11, 15, 28),
      new THREE.MeshBasicMaterial({ color: '#0284c7', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 1.5;
    this.aimRing.visible = false;

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 2, 0),
      new THREE.Vector3(0, 2, 1)
    ]);
    this.aimLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: '#0284c7' })
    );
    this.aimLine.visible = false;
    this.scene.add(this.aimRing, this.aimLine);
  }

  _initEntities() {
    CHAR_CONFIGS.forEach(cfg => {
      const rig = this.cf.createPlayerRig(cfg);
      this.scene.add(rig.group);
      this.playerRigs.set(cfg.id, rig);
    });

    CLERKS_CONFIG.forEach(cfg => {
      const rig = this.cf.createClerkRig(cfg);
      this.scene.add(rig.group);
      this.clerkRigs.set(cfg.id, rig);
    });
  }

  rebuildStageMeshes(activeStations) {
    this.stationBuilder.rebuildForStage(activeStations);
  }

  rotateCamera(deltaYaw, deltaPitch = 0) {
    this.cameraYaw += deltaYaw;
    this.cameraPitch = Math.max(0.18, Math.min(1.05, this.cameraPitch + deltaPitch));
  }

  resetCamera() {
    this.cameraYaw = 0;
    this.cameraPitch = 0.44;
  }

  getCameraBasisXZ() {
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const forward = new THREE.Vector3(-sinY, 0, -cosY).normalize();
    const right = new THREE.Vector3(cosY, 0, -sinY).normalize();
    return { forward, right };
  }

  resize(width, height) {
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  _updateCameraAndOcclusion(targetPlayer, dt) {
    const targetPos = new THREE.Vector3(targetPlayer.x, 18, targetPlayer.y);
    const lookAtPos = new THREE.Vector3(
      targetPlayer.x,
      this.camHeightOffset,
      targetPlayer.y - 8
    );

    const horizDist = Math.cos(this.cameraPitch) * this.camDistance;
    const vertDist = Math.sin(this.cameraPitch) * this.camDistance;

    const desiredCamPos = new THREE.Vector3(
      targetPos.x + Math.sin(this.cameraYaw) * horizDist,
      Math.max(42, vertDist),
      targetPos.z + Math.cos(this.cameraYaw) * horizDist
    );

    this._tmpOrigin.copy(targetPos);
    this._tmpDir.subVectors(desiredCamPos, targetPos);
    const fullDist = this._tmpDir.length();
    this._tmpDir.normalize();

    this.raycaster.set(this._tmpOrigin, this._tmpDir);
    this.raycaster.far = fullDist;

    const hits = this.raycaster.intersectObjects(this.occluders, true);
    const hitMeshes = new Set();
    let clampedDist = fullDist;

    for (const hit of hits) {
      if (hit.object.userData?.ignoreOcclusion) continue;
      hitMeshes.add(hit.object);
      if (hit.distance < clampedDist) {
        clampedDist = Math.max(64, hit.distance - 16);
      }
    }

    for (const mesh of hitMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (!this.fadedMaterials.has(mat)) {
          this.fadedMaterials.set(mat, {
            opacity: mat.opacity,
            transparent: mat.transparent,
            depthWrite: mat.depthWrite
          });
        }
        mat.transparent = true;
        mat.opacity = 0.28;
        mat.depthWrite = false;
      }
    }
    for (const [mat, prev] of this.fadedMaterials.entries()) {
      const stillHit = [...hitMeshes].some(m =>
        (Array.isArray(m.material) ? m.material : [m.material]).includes(mat)
      );
      if (!stillHit) {
        mat.opacity = prev.opacity;
        mat.transparent = prev.transparent;
        mat.depthWrite = prev.depthWrite;
        this.fadedMaterials.delete(mat);
      }
    }

    const finalCamPos = this._tmpTarget
      .copy(targetPos)
      .addScaledVector(this._tmpDir, clampedDist);
    finalCamPos.y = Math.max(46, desiredCamPos.y * (clampedDist / Math.max(1, fullDist)));

    const lerpT = 1 - Math.exp(-10 * dt);
    this.currentCamPos.lerp(finalCamPos, lerpT);
    this.currentLookAt.lerp(lookAtPos, lerpT);

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);
  }

  _getOrCreateCartMesh(cart) {
    if (this.cartMeshes.has(cart.id)) return this.cartMeshes.get(cart.id);
    const group = new THREE.Group();
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(28, 16, 20),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.4, roughness: 0.3 })
    );
    basket.position.y = 12;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(4, 10, 20),
      new THREE.MeshStandardMaterial({ color: '#ef4444' })
    );
    handle.position.set(-15, 19, 0);
    group.add(basket, handle);
    this.scene.add(group);
    this.cartMeshes.set(cart.id, group);
    return group;
  }

  syncAndRender(state, net, activeCharIdx, stageConfig, dt, elapsed) {
    const isNight = !!stageConfig?.nightBlackout;
    const isSlippery = !!stageConfig?.slipperyFloor;

    if (isNight) {
      this.scene.background = new THREE.Color('#0f172a');
      this.floorMat.color.set('#334155');
      this.ambientLight.intensity = 0.2;
      this.dirLight.intensity = 0.16;
    } else if (isSlippery) {
      this.scene.background = new THREE.Color('#e0f2fe');
      this.floorMat.color.set('#e0f2fe');
      this.ambientLight.intensity = 0.95;
      this.dirLight.intensity = 0.88;
    } else {
      this.scene.background = new THREE.Color('#fef3c7');
      this.floorMat.color.set('#fef9c3');
      this.ambientLight.intensity = 0.92;
      this.dirLight.intensity = 0.85;
    }

    const controlledChar = CHAR_CONFIGS[activeCharIdx];
    this.stationBuilder.updateStations(state, controlledChar?.type, this.cameraYaw, elapsed);

    // プレイヤー同期
    state.players.forEach(p => {
      const rig = this.playerRigs.get(p.id);
      if (!rig) return;
      rig.group.visible = !!p.activeInMatch;
      if (!p.activeInMatch) return;

      if (p.lostState === 'carried') {
        const clerk = state.clerks.find(c => c.id === p.carrierClerkId);
        if (clerk) {
          const backX = Math.cos(clerk.facing);
          const backY = Math.sin(clerk.facing);
          p.x = clerk.x - backX * 16;
          p.y = clerk.y - backY * 14 - 4;
        }
      }

      const isSelected = (net.role === 'solo' && p.id === state.activeCharIdx) ||
                         (net.role !== 'solo' && p.id === activeCharIdx);
      const labelText = (net.role !== 'solo' && p.ownerName) ? p.ownerName : p.name;

      this.cf.updatePlayerRig(rig, p, {
        isSelected,
        cameraYaw: this.cameraYaw,
        elapsed,
        labelText
      });
    });

    // 店員同期
    this.clerkRigs.forEach((rig, id) => {
      const clerk = state.clerks.find(c => c.id === id);
      if (!clerk) {
        rig.group.visible = false;
        return;
      }
      rig.group.visible = true;
      this.cf.updateClerkRig(rig, clerk, {
        cameraYaw: this.cameraYaw,
        isNight,
        elapsed
      });
    });

    // 暴走カート同期
    this.cartMeshes.forEach((mesh, id) => {
      const cart = state.carts.find(c => c.id === id);
      mesh.visible = !!cart;
    });
    state.carts.forEach(cart => {
      const mesh = this._getOrCreateCartMesh(cart);
      mesh.visible = true;
      mesh.position.set(cart.x, 0, cart.y);
      mesh.rotation.y = cart.vx >= 0 ? 0 : Math.PI;
    });

    // 床アイテム同期
    while (this.floorItemPool.length < state.floorItems.length) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 20),
        new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
      );
      this.scene.add(m);
      this.floorItemPool.push(m);
    }
    this.floorItemPool.forEach((m, idx) => {
      const fi = state.floorItems[idx];
      if (!fi) {
        m.visible = false;
        return;
      }
      m.visible = true;
      m.position.set(fi.x, 11, fi.y);
      m.rotation.y = this.cameraYaw;
      m.material.map = this.cf.getItemTexture(fi.type);
      m.material.needsUpdate = true;
    });

    // 飛翔アイテム同期
    while (this.flyingItemPool.length < state.flyingItems.length) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 22),
        new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
      );
      this.scene.add(m);
      this.flyingItemPool.push(m);
    }
    this.flyingItemPool.forEach((m, idx) => {
      const fi = state.flyingItems[idx];
      if (!fi) {
        m.visible = false;
        return;
      }
      m.visible = true;
      m.position.set(fi.x, Math.max(8, fi.z), fi.y);
      m.rotation.y = this.cameraYaw;
      m.material.map = this.cf.getItemTexture(fi.type);
      m.material.needsUpdate = true;
    });

    // パーティクル同期
    while (this.particlePool.length < state.particles.length) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(2.5, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true })
      );
      this.scene.add(m);
      this.particlePool.push(m);
    }
    this.particlePool.forEach((m, idx) => {
      const pt = state.particles[idx];
      if (!pt) {
        m.visible = false;
        return;
      }
      m.visible = true;
      m.position.set(pt.x, 22 + (1 - pt.life / pt.maxLife) * 20, pt.y);
      m.material.color.set(pt.color);
      m.material.opacity = Math.max(0, pt.life / pt.maxLife);
    });

    // 投げるエイムリング表示
    const me = state.players[activeCharIdx];
    if (me && state.touchInput.chargingThrow && (me.holding || me.holding2)) {
      const ratio = Math.min(1, state.touchInput.throwChargeTime);
      const thrownType = me.holding2 || me.holding;
      const itemThrowMult = ITEM_DEFS[thrownType]?.throwMult || 1.0;
      const power = me.throwPower * itemThrowMult * (0.5 + ratio * 0.55);
      const vz = ITEM_DEFS[thrownType]?.heavy ? 95 : 115;
      const flightTime = (vz + Math.sqrt(vz * vz + 2 * 420 * 18)) / 420;
      const len = Math.hypot(me.dirX, me.dirY) || 1;
      const nx = me.dirX / len;
      const ny = me.dirY / len;
      const landX = Math.max(40, Math.min(this.gameW - 40, me.x + nx * 14 + nx * power * flightTime));
      const landZ = Math.max(100, Math.min(this.gameH - 36, me.y + ny * 14 + ny * power * flightTime));

      let willCatch = false;
      for (const mate of state.players) {
        if (!mate.activeInMatch || mate.id === me.id || mate.lostState !== 'none') continue;
        if (!hasPlayerSpace(mate, thrownType)) continue;
        if (dist(landX, landZ, mate.x, mate.y) < mate.radius + 22) {
          willCatch = true;
          break;
        }
      }

      const col = willCatch ? '#10b981' : '#0284c7';
      this.aimRing.visible = true;
      this.aimRing.position.set(landX, 1.5, landZ);
      this.aimRing.material.color.set(col);

      this.aimLine.visible = true;
      this.aimLine.material.color.set(col);
      this.aimLine.geometry.setFromPoints([
        new THREE.Vector3(me.x, 14, me.y),
        new THREE.Vector3(landX, 2, landZ)
      ]);
    } else {
      this.aimRing.visible = false;
      this.aimLine.visible = false;
    }

    if (me) {
      if (isNight) {
        this.playerTorch.intensity = me.type === 'chip' ? 3.5 : 2.5;
        this.playerTorch.position.set(me.x, 42, me.y);
      } else {
        this.playerTorch.intensity = 0;
      }
      this._updateCameraAndOcclusion(me, dt);
    }

    this.renderer.render(this.scene, this.camera);
  }
}