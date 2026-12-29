import { ITEM_DEFS } from '../config/constants.js';

export function drawRoundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

function drawPlushCatMouth(c, cx, cy, scale = 1) {
  c.save();
  c.strokeStyle = '#2B2320';
  c.lineWidth = 2.4 * scale;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(cx - 4.5 * scale, cy + 3 * scale);
  c.lineTo(cx, cy - 1 * scale);
  c.lineTo(cx + 4.5 * scale, cy + 3 * scale);
  c.stroke();
  c.restore();
}

export function drawWholeWatermelon(c, x, y, radius = 14) {
  c.save();
  c.translate(x, y);
  const wmGrad = c.createRadialGradient(-radius * 0.3, -radius * 0.35, 2, 0, 0, radius);
  wmGrad.addColorStop(0, '#86efac');
  wmGrad.addColorStop(0.45, '#22c55e');
  wmGrad.addColorStop(1, '#15803d');
  c.fillStyle = wmGrad;
  c.strokeStyle = '#14532d';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  c.save();
  c.beginPath();
  c.arc(0, 0, radius - 0.8, 0, Math.PI * 2);
  c.clip();
  c.strokeStyle = '#14532d';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  [-radius * 0.5, 0, radius * 0.5].forEach(offsetX => {
    c.beginPath();
    c.moveTo(offsetX, -radius);
    c.lineTo(offsetX - 2, -radius * 0.5);
    c.lineTo(offsetX + 2, 0);
    c.lineTo(offsetX - 2, radius * 0.5);
    c.lineTo(offsetX, radius);
    c.stroke();
  });
  c.fillStyle = 'rgba(255, 255, 255, 0.42)';
  c.beginPath();
  c.ellipse(-radius * 0.35, -radius * 0.4, radius * 0.28, radius * 0.16, -0.5, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.strokeStyle = '#15803d';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -radius);
  c.quadraticCurveTo(3.5, -radius - 5, 7, -radius - 2);
  c.stroke();
  c.restore();
}

export function drawItemBadge(c, type, x, y, baseRadius = 13) {
  const def = ITEM_DEFS[type];
  if (!def) return;
  const isHeavy = !!def.heavy;
  if (type === 'watermelon') {
    drawWholeWatermelon(c, x, y, baseRadius + 4.5);
    return;
  }
  const r = isHeavy ? baseRadius + 4.5 : baseRadius;
  c.save();
  c.fillStyle = '#ffffff';
  c.strokeStyle = def.color;
  c.lineWidth = isHeavy ? 3.2 : 2.2;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  c.font = isHeavy ? '24px sans-serif' : '17px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(def.emoji, x, y + 1);
  c.restore();
}

export function drawCrawlingCharacter(c, type, x, y, opts = {}) {
  const { walkPhase = 0, hasWallet = false, scale = 1, facingRight = true } = opts;
  const outline = '#4A3B35';
  const legSwing = Math.sin(walkPhase) * 5;
  const bob = Math.abs(Math.sin(walkPhase)) * 1.8;

  c.save();
  c.translate(x, y + 6);
  c.scale(scale * (facingRight ? 1 : -1), scale);

  c.fillStyle = 'rgba(74, 59, 53, 0.16)';
  c.beginPath();
  c.ellipse(0, 12, 24, 6, 0, 0, Math.PI * 2);
  c.fill();

  c.translate(0, -bob);

  const palette = {
    chokon: { main: '#EAE8E4', sub: '#EAE8E4' },
    okoge: { main: '#FBF8F3', sub: '#8D583B' },
    chip: { main: '#F9D5DB', sub: '#FCE7EB' },
    torakun: { main: '#F6E28D', sub: '#5C3A24' },
    koro: { main: '#F8FAFC', sub: '#E6C29F' },
    miton: { main: '#E8A856', sub: '#FAF3DC' }
  }[type] || { main: '#EAE8E4', sub: '#EAE8E4' };

  c.fillStyle = palette.main;
  c.strokeStyle = outline;
  c.lineWidth = 2.2;
  c.beginPath();
  c.ellipse(-12 - legSwing, 8, 4.5, 5.5, 0.25, 0, Math.PI * 2);
  c.fill(); c.stroke();
  c.beginPath();
  c.ellipse(8 + legSwing, 8, 4.5, 5.5, -0.25, 0, Math.PI * 2);
  c.fill(); c.stroke();

  c.beginPath();
  c.ellipse(-4, 1, 16, 11.5, 0, 0, Math.PI * 2);
  c.fill(); c.stroke();

  if (type === 'miton') {
    c.fillStyle = '#FAF3DC';
    c.beginPath();
    c.ellipse(-4, 8, 9.5, 4.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#E8A856';
    c.strokeStyle = outline;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(-20, -4, 4.5, 0, Math.PI * 2);
    c.fill(); c.stroke();
  }
  if (type === 'koro') {
    c.fillStyle = '#F8FAFC';
    c.beginPath();
    c.ellipse(-4, 8, 10, 4.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (type === 'chokon' && hasWallet) {
    c.fillStyle = '#FACC15';
    c.strokeStyle = outline;
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(-4, 3, 5.5, 0, Math.PI * 2);
    c.fill(); c.stroke();
  }

  c.fillStyle = palette.main;
  c.strokeStyle = outline;
  c.lineWidth = 2.2;
  c.beginPath();
  c.ellipse(-12 + legSwing, 9, 4.8, 5.8, -0.2, 0, Math.PI * 2);
  c.fill(); c.stroke();
  c.beginPath();
  c.ellipse(9 - legSwing, 9, 4.8, 5.8, 0.2, 0, Math.PI * 2);
  c.fill(); c.stroke();

  c.beginPath();
  c.ellipse(13, -4, 15.5, 14, 0, 0, Math.PI * 2);
  c.fill(); c.stroke();

  if (type === 'miton') {
    c.save();
    c.beginPath();
    c.ellipse(13, -4, 15.5, 14, 0, 0, Math.PI * 2);
    c.fillStyle = '#FAF3DC';
    c.fill();
    c.clip();
    if (!facingRight) {
      c.fillStyle = '#E8A856';
      c.beginPath();
      c.ellipse(15, -8, 12.5, 13.5, 0.25, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = '#E8A856';
      c.beginPath();
      c.ellipse(2, -16, 7.5, 8.5, -0.35, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.strokeStyle = outline;
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(13, -4, 15.5, 14, 0, 0, Math.PI * 2);
    c.stroke();
  }

  if (type === 'chokon' || type === 'okoge') {
    c.fillStyle = type === 'okoge' ? '#3B2E2A' : palette.main;
    c.beginPath();
    c.moveTo(6, -15); c.lineTo(3, -24); c.lineTo(13, -17);
    c.closePath(); c.fill(); c.stroke();
  } else if (type === 'miton') {
    c.fillStyle = '#E8A856';
    c.beginPath();
    c.moveTo(5, -15);
    c.quadraticCurveTo(3, -24, 9, -24);
    c.quadraticCurveTo(14, -23, 14, -16);
    c.closePath(); c.fill(); c.stroke();
  } else if (type === 'chip' || type === 'koro') {
    c.fillStyle = palette.main;
    c.beginPath();
    c.arc(8, -16.5, 4.2, 0, Math.PI * 2);
    c.fill(); c.stroke();
  } else if (type === 'torakun') {
    c.fillStyle = '#5C3A24';
    c.beginPath();
    c.arc(7.5, -17, 5.4, 0, Math.PI * 2);
    c.fill(); c.stroke();
    c.fillStyle = '#F6E28D';
    c.beginPath();
    c.arc(8, -16.5, 2.8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#5C3A24';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(14, -15); c.lineTo(18, -12.5);
    c.moveTo(12, -12.5); c.lineTo(15.5, -10.5);
    c.stroke();
  }

  if (type === 'koro') {
    c.fillStyle = '#1E1B18';
    c.beginPath();
    c.ellipse(18.5, -4, 2.5, 2.0, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(25.5, -4.5, 1.6, 0, Math.PI * 2);
    c.fill();
    drawPlushCatMouth(c, 25.5, -2.5, 0.75);
  } else {
    c.fillStyle = '#2B2320';
    c.beginPath();
    c.arc(19, -5, 2.2, 0, Math.PI * 2);
    c.fill();
  }

  if (type === 'chip') {
    c.fillStyle = '#FCE7EB';
    c.strokeStyle = outline;
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(26, -3, 3.8, 2.8, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();
  } else if (type === 'torakun') {
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = outline;
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(25, -2, 4.5, 3.2, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();
    c.fillStyle = '#2B2320';
    c.beginPath();
    c.arc(27, -3, 1.8, 0, Math.PI * 2);
    c.fill();
  } else if (type !== 'koro') {
    c.fillStyle = '#2B2320';
    c.beginPath();
    c.arc(27, -3.5, 1.6, 0, Math.PI * 2);
    c.fill();
    if (type === 'okoge') {
      c.strokeStyle = '#2B2320';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(21, -2); c.lineTo(17, -3);
      c.moveTo(21, 0.5); c.lineTo(17, 0.5);
      c.stroke();
    }
  }

  c.restore();
}

export function drawCharacter(c, type, x, y, opts = {}) {
  const {
    walkPhase = 0,
    hasWallet = false,
    sleeping = false,
    scale = 1,
    crawling = false,
    facingRight = true
  } = opts;

  if (crawling) {
    drawCrawlingCharacter(c, type, x, y, { walkPhase, hasWallet, scale, facingRight });
    return;
  }

  const sinW = Math.sin(walkPhase);
  const bob = sleeping ? 0 : Math.abs(sinW) * 3.5;
  const footSwing = sleeping ? 0 : sinW * 4;
  const outline = '#4A3B35';

  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  c.fillStyle = 'rgba(74, 59, 53, 0.14)';
  c.beginPath();
  if (sleeping) c.ellipse(0, 12, 26, 9, 0, 0, Math.PI * 2);
  else c.ellipse(0, 22, 18, 6.5, 0, 0, Math.PI * 2);
  c.fill();

  if (type === 'chokon') {
    const fur = '#EAE8E4';
    if (sleeping) {
      c.fillStyle = fur;
      c.strokeStyle = outline;
      c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(6, 4, 17, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(-10, 2, 17, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-22, -8); c.lineTo(-24, -19); c.lineTo(-13, -12); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-6, -11); c.lineTo(-1, -21); c.lineTo(4, -10); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#2B2320'; c.lineWidth = 2;
      c.beginPath(); c.arc(-16, 3, 2.5, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(-6, 3, 2.5, 0, Math.PI); c.stroke();
      c.fillStyle = '#2B2320'; c.beginPath(); c.arc(-11, 4.8, 1.5, 0, Math.PI * 2); c.fill();
      drawPlushCatMouth(c, -11, 6.5, 0.85);
      c.restore();
      return;
    }
    c.translate(0, -bob);
    c.fillStyle = fur; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-7, 17 + footSwing * 0.4, 5.5, 6.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7, 17 - footSwing * 0.4, 5.5, 6.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 7, 15, 13.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-15, 6 - footSwing * 0.3, 4.8, 6, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(15, 6 + footSwing * 0.3, 4.8, 6, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    if (hasWallet) {
      c.save();
      c.strokeStyle = '#D97706'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-11, -3); c.lineTo(7, 11); c.stroke();
      c.fillStyle = '#FACC15'; c.strokeStyle = outline; c.lineWidth = 2;
      c.beginPath(); c.arc(8, 12, 6.8, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#FEF08A';
      c.beginPath(); c.arc(8, 10, 3.2, 0, Math.PI); c.fill();
      c.restore();
    }
    c.fillStyle = fur; c.strokeStyle = outline; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, -13, 21.5, 18.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-18, -22); c.quadraticCurveTo(-20, -35, -15, -36); c.quadraticCurveTo(-9, -35, -6, -28); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(18, -22); c.quadraticCurveTo(20, -35, 15, -36); c.quadraticCurveTo(9, -35, 6, -28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(244, 114, 182, 0.32)';
    c.beginPath(); c.ellipse(-12.5, -9, 4.2, 2.6, 0, 0, Math.PI * 2); c.ellipse(12.5, -9, 4.2, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2B2320';
    c.beginPath(); c.arc(-8.5, -12, 2.6, 0, Math.PI * 2); c.arc(8.5, -12, 2.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, -11, 1.8, 0, Math.PI * 2); c.fill();
    drawPlushCatMouth(c, 0, -9, 1.0);
  } else if (type === 'okoge') {
    const cream = '#FBF8F3';
    const darkPatch = '#3B2E2A';
    const brownPatch = '#8D583B';
    if (sleeping) {
      c.fillStyle = cream; c.strokeStyle = outline; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(6, 4, 16, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.save();
      c.beginPath(); c.ellipse(-9, 2, 16, 14, 0, 0, Math.PI * 2); c.fillStyle = cream; c.fill(); c.clip();
      c.fillStyle = darkPatch; c.beginPath(); c.ellipse(-18, -6, 11, 9, -0.35, 0, Math.PI * 2); c.fill();
      c.fillStyle = brownPatch; c.beginPath(); c.ellipse(3, 0, 9, 11, 0.25, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = outline; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(-9, 2, 16, 14, 0, 0, Math.PI * 2); c.stroke();
      c.fillStyle = darkPatch;
      c.beginPath(); c.moveTo(-22, -5); c.quadraticCurveTo(-23, -16, -19, -17); c.quadraticCurveTo(-14, -16, -12, -10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = brownPatch;
      c.beginPath(); c.moveTo(4, -5); c.quadraticCurveTo(5, -16, 1, -17); c.quadraticCurveTo(-4, -16, -6, -10); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#2B2320'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(-14, 3, 2.2, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(-4, 3, 2.2, 0, Math.PI); c.stroke();
      c.fillStyle = '#2B2320'; c.beginPath(); c.arc(-9, 4.5, 1.4, 0, Math.PI * 2); c.fill();
      drawPlushCatMouth(c, -9, 6.2, 0.8);
      c.beginPath();
      c.moveTo(-21, 2); c.lineTo(-18.5, 3); c.moveTo(-21.5, 5); c.lineTo(-19, 5.5);
      c.moveTo(3, 2); c.lineTo(0.5, 3); c.moveTo(3.5, 5); c.lineTo(1, 5.5);
      c.stroke();
      c.restore();
      return;
    }
    c.translate(0, -bob);
    c.fillStyle = cream; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-7, 17 + footSwing * 0.4, 5.5, 6.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7, 17 - footSwing * 0.4, 5.5, 6.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 7, 15, 13.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-14, 6 - footSwing * 0.3, 3.8, 4.8, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(14, 6 + footSwing * 0.3, 3.8, 4.8, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#F9A8D4'; c.strokeStyle = outline; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-9, -2); c.quadraticCurveTo(0, 1, 9, -2); c.quadraticCurveTo(10, 9, 0, 10); c.quadraticCurveTo(-10, 9, -9, -2); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.beginPath(); c.ellipse(0, -13, 21.5, 18.5, 0, 0, Math.PI * 2); c.fillStyle = cream; c.fill(); c.clip();
    c.fillStyle = darkPatch; c.beginPath(); c.ellipse(-14, -21, 13, 11.5, -0.32, 0, Math.PI * 2); c.fill();
    c.fillStyle = brownPatch; c.beginPath(); c.ellipse(14, -21, 13, 11.5, 0.32, 0, Math.PI * 2); c.fill();
    c.restore();
    c.strokeStyle = outline; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, -13, 21.5, 18.5, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = darkPatch;
    c.beginPath(); c.moveTo(-18, -22); c.quadraticCurveTo(-20, -35, -15, -36); c.quadraticCurveTo(-9, -35, -6, -28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = brownPatch;
    c.beginPath(); c.moveTo(18, -22); c.quadraticCurveTo(20, -35, 15, -36); c.quadraticCurveTo(9, -35, 6, -28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#2B2320';
    c.beginPath(); c.arc(-8.5, -12, 2.6, 0, Math.PI * 2); c.arc(8.5, -12, 2.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, -11, 1.8, 0, Math.PI * 2); c.fill();
    drawPlushCatMouth(c, 0, -9, 1.0);
    c.strokeStyle = '#2B2320'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-17.5, -13.5); c.lineTo(-14.5, -12); c.moveTo(-18.5, -10); c.lineTo(-15.2, -9);
    c.moveTo(17.5, -13.5); c.lineTo(14.5, -12); c.moveTo(18.5, -10); c.lineTo(15.2, -9);
    c.stroke();
  } else if (type === 'chip') {
    const pigPink = '#F9D5DB';
    if (sleeping) {
      c.fillStyle = pigPink; c.strokeStyle = outline; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(6, 4, 15, 11.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(-19, -9, 4.2, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(-3, -11, 4.2, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(-10, 2, 15, 13.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#2B2320'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(-15, 3, 2, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(-5, 3, 2, 0, Math.PI); c.stroke();
      c.fillStyle = '#FCE7EB'; c.strokeStyle = outline; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(-10, 5.5, 4.2, 3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#2B2320'; c.fillRect(-11.8, 4.5, 1.3, 2.2); c.fillRect(-9.2, 4.5, 1.3, 2.2);
      c.restore();
      return;
    }
    c.translate(0, -bob);
    c.fillStyle = pigPink; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-6.5, 17 + footSwing * 0.4, 5.2, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(6.5, 17 - footSwing * 0.4, 5.2, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 7, 14.5, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-13.5, 6 - footSwing * 0.3, 3.6, 4.6, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(13.5, 6 + footSwing * 0.3, 3.6, 4.6, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#FDE047'; c.strokeStyle = outline; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-8.5, -2); c.quadraticCurveTo(0, 1, 8.5, -2); c.quadraticCurveTo(9.5, 8.5, 0, 9.5); c.quadraticCurveTo(-9.5, 8.5, -8.5, -2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = pigPink; c.strokeStyle = outline; c.lineWidth = 2.2;
    c.beginPath(); c.arc(-14.5, -25.5, 4.6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.arc(14.5, -25.5, 4.6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -13, 20.5, 17.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = 'rgba(244, 114, 182, 0.3)';
    c.beginPath(); c.ellipse(-12, -9, 3.8, 2.3, 0, 0, Math.PI * 2); c.ellipse(12, -9, 3.8, 2.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2B2320';
    c.beginPath(); c.arc(-8.5, -12, 2.4, 0, Math.PI * 2); c.arc(8.5, -12, 2.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FCE7EB'; c.strokeStyle = outline; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(0, -10.5, 5.2, 3.8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#2B2320'; c.fillRect(-2.2, -11.7, 1.5, 2.5); c.fillRect(0.8, -11.7, 1.5, 2.5);
  } else if (type === 'torakun') {
    const tigerYellow = '#F6E28D';
    const tigerBrown = '#5C3A24';
    if (sleeping) {
      c.fillStyle = tigerYellow; c.strokeStyle = outline; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(6, 4, 17, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = tigerBrown; c.lineWidth = 2.6; c.lineCap = 'round';
      [0, 5.5, 11].forEach(sx => { c.beginPath(); c.moveTo(sx, -5); c.lineTo(sx + 1, 5); c.stroke(); });
      [[-21, -8], [-4, -10]].forEach(([ex, ey]) => {
        c.fillStyle = tigerBrown; c.strokeStyle = outline; c.lineWidth = 2;
        c.beginPath(); c.arc(ex, ey, 5.2, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = tigerYellow; c.beginPath(); c.arc(ex, ey + 0.5, 2.6, 0, Math.PI * 2); c.fill();
      });
      c.fillStyle = tigerYellow; c.strokeStyle = outline; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(-10, 2, 16.5, 14.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = tigerBrown; c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-14, -6.5); c.lineTo(-7, -7.2); c.moveTo(-14.5, -3.5); c.lineTo(-6.5, -4.2); c.moveTo(-10.5, -9.5); c.lineTo(-10, -1.5);
      c.stroke();
      c.strokeStyle = '#2B2320'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(-16.5, 3.5, 2, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(-4.5, 3.5, 2, 0, Math.PI); c.stroke();
      c.fillStyle = '#FFFFFF'; c.strokeStyle = outline; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(-10.5, 6, 5, 3.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#2B2320'; c.beginPath(); c.ellipse(-10.5, 4.8, 2, 1.4, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      return;
    }
    c.translate(0, -bob);
    c.fillStyle = tigerYellow; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-7, 17 + footSwing * 0.4, 5.5, 6.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7, 17 - footSwing * 0.4, 5.5, 6.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 7, 15.5, 13.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-15, 6 - footSwing * 0.3, 4.8, 6, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(15, 6 + footSwing * 0.3, 4.8, 6, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    [-14.5, 14.5].forEach(ex => {
      c.fillStyle = tigerBrown; c.strokeStyle = outline; c.lineWidth = 2.2;
      c.beginPath(); c.arc(ex, -25.5, 6.8, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = tigerYellow; c.beginPath(); c.arc(ex, -25, 3.6, 0, Math.PI * 2); c.fill();
    });
    c.fillStyle = tigerYellow; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(0, -13, 21, 18, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = tigerBrown; c.lineWidth = 2.8; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-4.5, -24.5); c.lineTo(4.5, -25.5); c.moveTo(-5.5, -20.5); c.lineTo(5.5, -21.5); c.moveTo(-0.5, -28); c.lineTo(0.5, -17.5);
    c.stroke();
    c.fillStyle = '#FFFFFF'; c.strokeStyle = outline; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(0, -7.5, 6.8, 4.8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#2B2320';
    c.beginPath(); c.ellipse(0, -9, 2.5, 1.8, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(-10, -9.5, 2.5, 0, Math.PI * 2); c.arc(10, -9.5, 2.5, 0, Math.PI * 2); c.fill();
  } else if (type === 'koro') {
    const pureWhite = '#F8FAFC';
    c.translate(0, -bob);
    c.fillStyle = pureWhite; c.strokeStyle = outline; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(-6.5, 16 + footSwing * 0.4, 5, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(6.5, 16 - footSwing * 0.4, 5, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 6, 14, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#F9A8D4'; c.strokeStyle = outline; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 4, 9.5, 7, 0, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = pureWhite; c.strokeStyle = outline; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(-14, 5 - footSwing * 0.3, 4.2, 5.5, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(14, 5 + footSwing * 0.3, 4.2, 5.5, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.arc(-15, -23, 4.6, 0, Math.PI * 2); c.arc(15, -23, 4.6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -12, 20, 18, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#1E1B18';
    c.beginPath();
    c.ellipse(-5.5, -10.5, 2.5, 2.0, 0, 0, Math.PI * 2);
    c.ellipse(5.5, -10.5, 2.5, 2.0, 0, 0, Math.PI * 2);
    c.arc(0, -10.8, 1.5, 0, Math.PI * 2);
    c.fill();
    drawPlushCatMouth(c, 0, -8.8, 0.78);
  } else if (type === 'miton') {
    const orangePatch = '#E8A856';
    const creamBase = '#FAF3DC';
    c.translate(0, -bob);
    c.fillStyle = orangePatch; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-7, 17 + footSwing * 0.4, 5.6, 6.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7, 17 - footSwing * 0.4, 5.6, 6.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 7, 15.5, 13.8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = creamBase; c.beginPath(); c.ellipse(0, 8, 9.8, 8.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = orangePatch; c.strokeStyle = outline; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(-15.5, 6 - footSwing * 0.3, 4.8, 6, 0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(15.5, 6 + footSwing * 0.3, 4.8, 6, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = creamBase;
    c.beginPath(); c.moveTo(-19, -20); c.quadraticCurveTo(-21, -33, -15, -34); c.quadraticCurveTo(-9, -33, -6, -26); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = orangePatch;
    c.beginPath(); c.moveTo(19, -20); c.quadraticCurveTo(21, -33, 15, -34); c.quadraticCurveTo(9, -33, 6, -26); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.beginPath(); c.ellipse(0, -13, 21.8, 18.8, 0, 0, Math.PI * 2); c.fillStyle = creamBase; c.fill(); c.clip();
    c.fillStyle = orangePatch; c.beginPath(); c.ellipse(12.5, -18, 17.5, 16.5, 0.38, 0, Math.PI * 2); c.fill();
    c.restore();
    c.strokeStyle = outline; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, -13, 21.8, 18.8, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#2B2320';
    c.beginPath(); c.arc(-8.5, -10.5, 2.6, 0, Math.PI * 2); c.arc(8.5, -10.5, 2.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, -10, 1.8, 0, Math.PI * 2); c.fill();
    drawPlushCatMouth(c, 0, -8, 0.95);
  } else if (type === 'mama') {
    c.translate(0, -bob * 0.6);
    const hairBrown = '#6D4C41';
    const skin = '#FFE0BD';
    c.fillStyle = hairBrown; c.strokeStyle = outline; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, -24, 19, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(19, -8); c.quadraticCurveTo(0, -4, -19, -8); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#FDE68A'; drawRoundRect(c, -15, -8, 30, 28, 10); c.fill(); c.stroke();
    c.fillStyle = '#FDA4AF'; drawRoundRect(c, -11, -4, 22, 23, 7); c.fill(); c.stroke();
    c.fillStyle = skin; c.beginPath(); c.ellipse(0, -22, 14.5, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = hairBrown;
    c.beginPath(); c.moveTo(-15, -23); c.quadraticCurveTo(-13, -37, 0, -37); c.quadraticCurveTo(13, -37, 15, -23); c.quadraticCurveTo(6, -28, 0, -25); c.quadraticCurveTo(-6, -28, -15, -23); c.fill(); c.stroke();
    c.fillStyle = '#EF4444'; drawRoundRect(c, 6, -30, 6, 2.8, 1.4); c.fill();
    c.strokeStyle = '#3E2723'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.arc(-5.5, -21, 2.3, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.beginPath(); c.arc(5.5, -21, 2.3, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.fillStyle = 'rgba(244, 114, 182, 0.35)';
    c.beginPath(); c.ellipse(-8.5, -18, 3.2, 2, 0, 0, Math.PI * 2); c.ellipse(8.5, -18, 3.2, 2, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#E11D48'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(0, -16.5, 3, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  }

  c.restore();
}

export function drawClerkSprite2D(c, x, y, opts = {}) {
  const {
    apronColor = '#38bdf8',
    hairColor = '#4a3525',
    isStunned = false,
    isSurprised = false,
    scale = 1
  } = opts;
  const outline = '#3e2723';

  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  c.fillStyle = 'rgba(62, 39, 35, 0.18)';
  c.beginPath();
  c.ellipse(0, 22, 17, 6.5, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#334155';
  c.strokeStyle = outline;
  c.lineWidth = 2;
  drawRoundRect(c, -10, 10, 8, 12, 3);
  c.fill(); c.stroke();
  drawRoundRect(c, 2, 10, 8, 12, 3);
  c.fill(); c.stroke();

  c.fillStyle = '#ffffff';
  drawRoundRect(c, -14, -8, 28, 22, 8);
  c.fill(); c.stroke();

  c.fillStyle = apronColor;
  drawRoundRect(c, -11, -4, 22, 18, 5);
  c.fill(); c.stroke();

  c.fillStyle = isStunned ? '#e0f2fe' : '#ffe0bd';
  c.beginPath();
  c.ellipse(0, -21, 13.5, 13, 0, 0, Math.PI * 2);
  c.fill(); c.stroke();

  c.fillStyle = hairColor;
  c.beginPath();
  c.arc(0, -23, 14, Math.PI, Math.PI * 2);
  c.fill(); c.stroke();

  c.fillStyle = '#ffffff';
  drawRoundRect(c, -13, -29, 26, 5, 2.5);
  c.fill(); c.stroke();

  if (isStunned || isSurprised) {
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#1e293b';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(-4.8, -20.5, 3.5, 0, Math.PI * 2);
    c.arc(4.8, -20.5, 3.5, 0, Math.PI * 2);
    c.fill(); c.stroke();

    c.fillStyle = '#1e293b';
    c.beginPath();
    c.arc(-4.8, -20.5, 1.4, 0, Math.PI * 2);
    c.arc(4.8, -20.5, 1.4, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#be123c';
    c.beginPath();
    c.ellipse(0, -14.5, 2.6, 3.2, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();
  } else {
    c.fillStyle = '#1e293b';
    c.beginPath();
    c.arc(-4.5, -20, 2, 0, Math.PI * 2);
    c.arc(4.5, -20, 2, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = '#be123c';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, -16, 3, 0.1 * Math.PI, 0.9 * Math.PI);
    c.stroke();
  }

  c.restore();
}