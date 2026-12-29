import * as THREE from 'three';

const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

export function computeThrowAimFromPointer(camera, ndcX, ndcY, player, itemDef, gameW, gameH) {
  raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
  const hit = raycaster.ray.intersectPlane(aimPlane, hitPoint);
  if (!hit) return null;

  const clampedX = Math.max(40, Math.min(gameW - 40, hitPoint.x));
  const clampedZ = Math.max(100, Math.min(gameH - 36, hitPoint.z));

  const dx = clampedX - player.x;
  const dz = clampedZ - player.y;
  const d = Math.hypot(dx, dz);
  if (d < 6) return null;

  const dirX = dx / d;
  const dirY = dz / d;

  const itemThrowMult = itemDef?.throwMult || 1.0;
  const basePower = Math.max(1, player.throwPower * itemThrowMult);
  const g = 420;
  const z0 = 18;
  const vz = itemDef?.heavy ? 95 : 115;
  const flightTime = (vz + Math.sqrt(vz * vz + 2 * g * z0)) / g;

  const requiredSpeed = d / flightTime;
  const rawRatio = (requiredSpeed / basePower - 0.5) / 0.55;
  const chargeRatio = Math.max(0.12, Math.min(1.0, rawRatio));

  return { dirX, dirY, chargeRatio, targetX: clampedX, targetY: clampedZ };
}