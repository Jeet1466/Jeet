import * as THREE from 'three';

// Deterministic pseudo-random helper so procedural textures look identical across renders
function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Unified realistic engineered European oak flooring (albedo + bump + roughness).
 * Balanced mid-warm tone so the exact same floor reads rich & moody under moonlight/lamps
 * at night, and warm & sunlit under golden morning daylight.
 */
export function createWoodFloorTextures(anisotropy: number): WoodTextureSet {
  const size = 512;
  const rand = seededRand(1042);

  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  const plankRows = 8;
  const plankH = size / plankRows;

  // Natural smoked-warm medium oak planks
  const baseColors = ['#8a6f52', '#7e6448', '#947859', '#775e44', '#866b4e', '#8e7255'];
  const seamColor = '#3a2d20';

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const offset = Math.floor(rand() * 440) + 120;
    const segments = [
      { x: 0, w: offset },
      { x: offset, w: size - offset }
    ];

    for (const seg of segments) {
      if (seg.w <= 4) continue;
      const base = baseColors[Math.floor(rand() * baseColors.length)];
      actx.fillStyle = base;
      actx.fillRect(seg.x, y, seg.w, plankH);

      // Subtle lengthwise tonal variation across each board
      const grad = actx.createLinearGradient(seg.x, y, seg.x + seg.w, y);
      grad.addColorStop(0, 'rgba(30,20,12,0.08)');
      grad.addColorStop(0.5, 'rgba(255,235,205,0.05)');
      grad.addColorStop(1, 'rgba(30,20,12,0.09)');
      actx.fillStyle = grad;
      actx.fillRect(seg.x, y, seg.w, plankH);

      const baseB = 132 + Math.floor(rand() * 28);
      bctx.fillStyle = `rgb(${baseB},${baseB},${baseB})`;
      bctx.fillRect(seg.x, y, seg.w, plankH);

      // Natural satin-matte oiled oak roughness (~0.42–0.62)
      const baseR = 112 + Math.floor(rand() * 42);
      rctx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
      rctx.fillRect(seg.x, y, seg.w, plankH);

      // Fine organic wood grain streaks
      const streakCount = 16 + Math.floor(rand() * 10);
      for (let g = 0; g < streakCount; g++) {
        const gy = y + rand() * plankH;
        const dark = rand() > 0.42;
        const alpha = 0.04 + rand() * 0.14;
        actx.strokeStyle = dark
          ? `rgba(48,32,18,${alpha})`
          : `rgba(212,182,146,${alpha * 0.72})`;
        actx.lineWidth = 0.8 + rand() * 2.6;
        actx.beginPath();
        actx.moveTo(seg.x, gy);
        const wave = (rand() - 0.5) * 6;
        actx.bezierCurveTo(
          seg.x + seg.w * 0.33,
          gy + wave,
          seg.x + seg.w * 0.66,
          gy - wave,
          seg.x + seg.w,
          gy + (rand() - 0.5) * 3
        );
        actx.stroke();

        bctx.strokeStyle = dark ? 'rgba(84,84,84,0.22)' : 'rgba(182,182,182,0.16)';
        bctx.lineWidth = 1.1;
        bctx.stroke();

        rctx.strokeStyle = dark ? 'rgba(186,186,186,0.2)' : 'rgba(92,92,92,0.18)';
        rctx.lineWidth = 1.4;
        rctx.stroke();
      }

      // Subtle cathedral grain ring / organic knot
      if (rand() > 0.55 && seg.w > 120) {
        const kx = seg.x + 50 + rand() * (seg.w - 100);
        const ky = y + 22 + rand() * (plankH - 44);
        const kr = 6 + rand() * 9;
        const kg = actx.createRadialGradient(kx, ky, 1, kx, ky, kr * 2.4);
        kg.addColorStop(0, 'rgba(42,26,14,0.48)');
        kg.addColorStop(0.6, 'rgba(72,48,28,0.18)');
        kg.addColorStop(1, 'rgba(0,0,0,0)');
        actx.fillStyle = kg;
        actx.beginPath();
        actx.ellipse(kx, ky, kr * 2.4, kr * 0.85, 0, 0, Math.PI * 2);
        actx.fill();

        const rg = rctx.createRadialGradient(kx, ky, 1, kx, ky, kr * 2);
        rg.addColorStop(0, 'rgba(220,220,220,0.45)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        rctx.fillStyle = rg;
        rctx.beginPath();
        rctx.ellipse(kx, ky, kr * 2, kr * 0.8, 0, 0, Math.PI * 2);
        rctx.fill();
      }

      // Micro-beveled vertical butt joint
      actx.fillStyle = seamColor;
      actx.fillRect(seg.x, y, 3, plankH);
      bctx.fillStyle = '#181818';
      bctx.fillRect(seg.x, y, 3, plankH);
      rctx.fillStyle = '#eaeaea';
      rctx.fillRect(seg.x, y, 3, plankH);
    }

    // Micro-beveled horizontal plank joint
    actx.fillStyle = seamColor;
    actx.fillRect(0, y, size, 3);
    actx.fillStyle = 'rgba(255,235,205,0.08)';
    actx.fillRect(0, y + 3, size, 2);
    bctx.fillStyle = '#121212';
    bctx.fillRect(0, y, size, 3);
    rctx.fillStyle = '#efefef';
    rctx.fillRect(0, y, size, 3);
  }

  return {
    map: finalizeTexture(albedo, 4.0, 4.0, true, anisotropy),
    bumpMap: finalizeTexture(bump, 4.0, 4.0, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 4.0, 4.0, false, anisotropy)
  };
}

/**
 * Unified realistic oiled American walnut grain for desk, acoustic slats, shelves & credenza
 */
export function createWalnutGrainTextures(anisotropy: number): WoodTextureSet {
  const size = 512;
  const rand = seededRand(3031);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  // Rich true oiled walnut (warm chocolate-brown, never painted black or bleached white)
  actx.fillStyle = '#6b4d34';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#808080';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const y = rand() * size;
    const isDark = rand() > 0.36;
    const alpha = 0.05 + rand() * 0.16;
    actx.strokeStyle = isDark
      ? `rgba(34,20,10,${alpha})`
      : `rgba(154,114,78,${alpha * 0.72})`;
    actx.lineWidth = 0.7 + rand() * 3.4;
    actx.beginPath();
    actx.moveTo(0, y);
    actx.bezierCurveTo(
      size * 0.3,
      y + (rand() - 0.5) * 14,
      size * 0.7,
      y + (rand() - 0.5) * 14,
      size,
      y + (rand() - 0.5) * 6
    );
    actx.stroke();

    bctx.strokeStyle = isDark ? 'rgba(60,60,60,0.24)' : 'rgba(182,182,182,0.16)';
    bctx.lineWidth = 1.1;
    bctx.stroke();

    rctx.strokeStyle = isDark ? 'rgba(176,176,176,0.22)' : 'rgba(84,84,84,0.2)';
    rctx.lineWidth = 1.4;
    rctx.stroke();
  }

  return {
    map: finalizeTexture(albedo, 1, 1, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1, 1, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 1, 1, false, anisotropy)
  };
}

/**
 * Generates clean, modern architectural matte micro-cement / gallery concrete wall panels
 * with subtle hairline vertical reveal seams (zero blotchy stucco or dirty noise).
 * Reads as calm velvety slate in night shadows and crisp soft architectural stone in daylight.
 */
export function createPlasterWallTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = seededRand(5052);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  // Warm clean architectural gallery stone (matches sunlit light-mode warmth without blinding white)
  actx.fillStyle = '#bab6ac';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#848484';
  bctx.fillRect(0, 0, size, size);

  // Very subtle architectural large-format panel tonal variation (2 panels wide)
  const panelCount = 2;
  const panelW = size / panelCount;
  for (let p = 0; p < panelCount; p++) {
    const px = p * panelW;
    const toneShift = p === 0 ? 'rgba(255,255,252,0.025)' : 'rgba(60,62,66,0.025)';
    actx.fillStyle = toneShift;
    actx.fillRect(px, 0, panelW, size);

    // Subtle vertical light falloff gradient per panel
    const grad = actx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.03)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(38,40,42,0.045)');
    actx.fillStyle = grad;
    actx.fillRect(px, 0, panelW, size);
  }

  // Ultra-fine silky mineral micro-grain (almost invisible — prevents sterile CG plastic look)
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const lighter = rand() > 0.5;
    actx.fillStyle = lighter ? 'rgba(255,255,255,0.022)' : 'rgba(50,52,55,0.018)';
    actx.fillRect(x, y, 2, 2);
    bctx.fillStyle = lighter ? 'rgba(142,142,142,0.16)' : 'rgba(118,118,118,0.16)';
    bctx.fillRect(x, y, 2, 2);
  }

  // Crisp subtle vertical architectural reveal joint seams
  for (let p = 0; p < panelCount; p++) {
    const sx = p * panelW;
    actx.fillStyle = 'rgba(42, 44, 46, 0.22)';
    actx.fillRect(sx, 0, 3, size);
    actx.fillStyle = 'rgba(255, 255, 252, 0.14)';
    actx.fillRect(sx + 3, 0, 2, size);

    bctx.fillStyle = '#363636';
    bctx.fillRect(sx, 0, 3, size);
  }

  return {
    map: finalizeTexture(albedo, 1.5, 1.0, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1.5, 1.0, false, anisotropy)
  };
}

/**
 * Unified woven charcoal-heather wool area rug with understated architectural border
 */
export function createRugTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = seededRand(7074);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  actx.fillStyle = '#5c5b57';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Tactile woven bouclé cross-weave fibers
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const jitter = rand();
      const alt = ((x + y) / 4) % 2 === 0;
      const base = alt ? 84 : 74;
      const v = Math.floor(base + jitter * 26);
      actx.fillStyle = `rgb(${v},${v - 1},${v - 4})`;
      actx.fillRect(x, y, 3, 3);

      const bv = Math.floor(88 + jitter * 86);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 3, 3);
    }
  }

  // Subtle woven linen/stone inset border
  actx.strokeStyle = 'rgba(222, 216, 198, 0.34)';
  actx.lineWidth = 5;
  actx.strokeRect(22, 22, size - 44, size - 44);

  actx.strokeStyle = 'rgba(30, 32, 34, 0.28)';
  actx.lineWidth = 2;
  actx.strokeRect(38, 38, size - 76, size - 76);

  // Understated minimalist woven grid
  actx.strokeStyle = 'rgba(222, 216, 198, 0.1)';
  actx.lineWidth = 1.5;
  actx.beginPath();
  for (let i = 72; i < size - 60; i += 64) {
    actx.moveTo(i, 42);
    actx.lineTo(i, size - 42);
    actx.moveTo(42, i);
    actx.lineTo(size - 42, i);
  }
  actx.stroke();

  return {
    map: finalizeTexture(albedo, 1, 1, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1, 1, false, anisotropy)
  };
}

/**
 * Architectural honed slate/basalt exterior balcony pavers (albedo + bump + roughness)
 */
export function createStoneTileTextures(anisotropy: number): WoodTextureSet {
  const size = 512;
  const rand = seededRand(8181);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  const tiles = 4;
  const tileSize = size / tiles;
  actx.fillStyle = '#36393c';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e5e5e5';
  rctx.fillRect(0, 0, size, size);

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 86 + Math.floor(rand() * 20);
      actx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      actx.fillRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);

      const bv = 135 + Math.floor(rand() * 22);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);

      const rv = 158 + Math.floor(rand() * 34);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);

      for (let s = 0; s < 140; s++) {
        const px = tx * tileSize + 4 + rand() * (tileSize - 8);
        const py = ty * tileSize + 4 + rand() * (tileSize - 8);
        const light = rand() > 0.5;
        actx.fillStyle = light ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
        actx.fillRect(px, py, 2 + rand() * 3, 2 + rand() * 3);
      }
    }
  }

  return {
    map: finalizeTexture(albedo, 5, 1.2, true, anisotropy),
    bumpMap: finalizeTexture(bump, 5, 1.2, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 5, 1.2, false, anisotropy)
  };
}

/**
 * Woven architectural sheer linen texture for curtains
 */
export function createLinenCurtainTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rand = seededRand(6161);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  // Subtle warm sand-linen weave (calm opaque architectural drape tone)
  actx.fillStyle = '#aba698';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 3) {
    const a = 0.05 + rand() * 0.08;
    actx.fillStyle = `rgba(122,116,102,${a})`;
    actx.fillRect(i, 0, 1, size);
    actx.fillStyle = `rgba(212,206,192,${a * 0.8})`;
    actx.fillRect(0, i, size, 1);

    bctx.fillStyle = 'rgba(165,165,165,0.22)';
    bctx.fillRect(i, 0, 1, size);
    bctx.fillStyle = 'rgba(95,95,95,0.22)';
    bctx.fillRect(0, i, size, 1);
  }

  return {
    map: finalizeTexture(albedo, 3, 6, true, anisotropy),
    bumpMap: finalizeTexture(bump, 3, 6, false, anisotropy)
  };
}

/**
 * Generates ultra-detailed breathable Pellicle elastomeric monofilament mesh textures (512x512)
 * with curved woven diamond filaments, specular crest ridges, micro-weft cross threads, and natural sheen variation.
 */
export function createChairMeshTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = bump.width = rough.width = alpha.width = size;
  albedo.height = bump.height = rough.height = alpha.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;

  // Clean open-air perforations so the daylight window & rear white Y-frame softly show through
  actx.clearRect(0, 0, size, size);
  actx.fillStyle = '#2c3035';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#080808';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, size, size);
  alctx.fillStyle = '#242424'; // airy translucent open grid pores matching reference photo
  alctx.fillRect(0, 0, size, size);

  const rand = seededRand(8419);
  const cell = 16;

  // Vertical warp monofilament strands (paired architectural weave)
  for (let x = 0; x < size; x += cell) {
    const shade = 104 + Math.round(rand() * 14);
    for (const off of [2, 9]) {
      const vg = actx.createLinearGradient(x + off, 0, x + off + 3.4, 0);
      vg.addColorStop(0, `rgb(${shade - 26},${shade - 24},${shade - 20})`);
      vg.addColorStop(0.5, `rgb(${shade + 22},${shade + 24},${shade + 28})`);
      vg.addColorStop(1, `rgb(${shade - 28},${shade - 26},${shade - 22})`);
      actx.fillStyle = vg;
      actx.fillRect(x + off, 0, 3.4, size);

      bctx.fillStyle = '#9c9c9c';
      bctx.fillRect(x + off, 0, 3.4, size);
      rctx.fillStyle = '#e0e0e0';
      rctx.fillRect(x + off, 0, 3.4, size);
      alctx.fillStyle = '#ececec';
      alctx.fillRect(x + off, 0, 3.4, size);
    }
  }

  // Horizontal elastomeric tension weft ribs (crisp matte charcoal-grey interlaced pairs)
  for (let y = 0; y < size; y += cell) {
    const shade = 116 + Math.round(rand() * 16);
    const hg = actx.createLinearGradient(0, y + 2, 0, y + 10);
    hg.addColorStop(0, `rgb(${shade - 30},${shade - 28},${shade - 24})`);
    hg.addColorStop(0.38, `rgb(${shade + 32},${shade + 34},${shade + 38})`);
    hg.addColorStop(0.7, `rgb(${shade + 6},${shade + 8},${shade + 12})`);
    hg.addColorStop(1, `rgb(${shade - 34},${shade - 32},${shade - 28})`);
    actx.fillStyle = hg;
    actx.fillRect(0, y + 2.2, size, 7.2);

    const bg = bctx.createLinearGradient(0, y + 2.2, 0, y + 9.4);
    bg.addColorStop(0, '#444444');
    bg.addColorStop(0.46, '#f6f6f6');
    bg.addColorStop(1, '#343434');
    bctx.fillStyle = bg;
    bctx.fillRect(0, y + 2.2, size, 7.2);

    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(0, y + 2.2, size, 7.2);

    alctx.fillStyle = '#ffffff';
    alctx.fillRect(0, y + 2.2, size, 6.8);

    // Subtle crisp alternating interlacing highlight ticks
    const rowShift = ((y / cell) & 1) * 8;
    for (let x = 0; x < size; x += cell) {
      const ix = (x + rowShift) % size;
      actx.fillStyle = 'rgba(218,224,232,0.22)';
      actx.fillRect(ix + 1.5, y + 3.2, 3.0, 2.2);
      actx.fillStyle = 'rgba(10,12,15,0.42)';
      actx.fillRect(ix + 1.0, y + 8.0, 4.0, 1.4);
    }
  }

  return {
    map: finalizeTexture(albedo, 1.6, 1.6, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1.6, 1.6, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 1.6, 1.6, false, anisotropy),
    alphaMap: finalizeTexture(alpha, 1.6, 1.6, false, anisotropy)
  };
}

/**
 * Generates soft radial contact shadow disk texture
 */
export function createContactShadowTexture(opacity = 0.55): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 122);
  g.addColorStop(0, `rgba(0,0,0,${opacity})`);
  g.addColorStop(0.55, `rgba(0,0,0,${opacity * 0.4})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface NycTower {
  x: number; // fraction of canvas width
  w: number; // fraction of canvas width
  top: number; // fraction of canvas height (smaller = taller)
  layer: 0 | 1 | 2; // 0 = far, 1 = mid, 2 = near foreground
  style: 'glass' | 'artdeco' | 'wtc' | 'box' | 'setback';
  spire?: number; // extra spire height fraction
  beacon?: boolean; // red aviation light at night
  tone: number; // subtle architectural tint variation 0..1
  seed: number;
}

// Shared exact Downtown Manhattan skyline geometry used in BOTH Day & Night modes
// so every skyscraper, setback, and spire aligns pixel-for-pixel during transitions.
const NYC_TOWERS: NycTower[] = [
  // Layer 0: Far Midtown / Hudson haze silhouettes (background depth)
  { x: 0.04, w: 0.042, top: 0.56, layer: 0, style: 'box', tone: 0.4, seed: 11 },
  { x: 0.09, w: 0.036, top: 0.49, layer: 0, style: 'setback', spire: 0.04, tone: 0.5, seed: 12 },
  { x: 0.14, w: 0.045, top: 0.53, layer: 0, style: 'glass', tone: 0.6, seed: 13 },
  { x: 0.20, w: 0.034, top: 0.44, layer: 0, style: 'artdeco', spire: 0.06, tone: 0.35, seed: 14 },
  { x: 0.25, w: 0.042, top: 0.50, layer: 0, style: 'glass', tone: 0.7, seed: 15 },
  { x: 0.30, w: 0.038, top: 0.46, layer: 0, style: 'box', tone: 0.45, seed: 16 },
  { x: 0.39, w: 0.044, top: 0.45, layer: 0, style: 'glass', tone: 0.55, seed: 17 },
  { x: 0.44, w: 0.036, top: 0.41, layer: 0, style: 'setback', spire: 0.05, tone: 0.4, seed: 18 },
  { x: 0.50, w: 0.042, top: 0.47, layer: 0, style: 'glass', tone: 0.65, seed: 19 },
  { x: 0.55, w: 0.038, top: 0.42, layer: 0, style: 'artdeco', spire: 0.07, beacon: true, tone: 0.5, seed: 20 },
  { x: 0.60, w: 0.046, top: 0.49, layer: 0, style: 'box', tone: 0.42, seed: 21 },
  { x: 0.66, w: 0.038, top: 0.43, layer: 0, style: 'glass', tone: 0.6, seed: 22 },
  { x: 0.72, w: 0.044, top: 0.47, layer: 0, style: 'setback', tone: 0.48, seed: 23 },
  { x: 0.78, w: 0.036, top: 0.45, layer: 0, style: 'artdeco', spire: 0.05, tone: 0.52, seed: 24 },
  { x: 0.84, w: 0.048, top: 0.52, layer: 0, style: 'glass', tone: 0.58, seed: 25 },
  { x: 0.90, w: 0.042, top: 0.48, layer: 0, style: 'box', tone: 0.4, seed: 26 },
  { x: 0.95, w: 0.048, top: 0.54, layer: 0, style: 'setback', tone: 0.5, seed: 27 },

  // Layer 1: Mid Financial District dense cluster
  { x: 0.01, w: 0.052, top: 0.58, layer: 1, style: 'box', tone: 0.3, seed: 31 },
  { x: 0.07, w: 0.048, top: 0.52, layer: 1, style: 'glass', tone: 0.7, seed: 32 },
  { x: 0.13, w: 0.044, top: 0.47, layer: 1, style: 'setback', tone: 0.4, seed: 33 },
  { x: 0.19, w: 0.050, top: 0.54, layer: 1, style: 'box', tone: 0.5, seed: 34 },
  { x: 0.24, w: 0.046, top: 0.42, layer: 1, style: 'glass', tone: 0.8, seed: 35 },
  { x: 0.295, w: 0.040, top: 0.34, layer: 1, style: 'artdeco', spire: 0.06, beacon: true, tone: 0.55, seed: 36 },
  { x: 0.405, w: 0.048, top: 0.39, layer: 1, style: 'glass', tone: 0.75, seed: 37 },
  { x: 0.46, w: 0.042, top: 0.46, layer: 1, style: 'setback', tone: 0.38, seed: 38 },
  { x: 0.515, w: 0.046, top: 0.41, layer: 1, style: 'glass', tone: 0.65, seed: 39 },
  { x: 0.575, w: 0.048, top: 0.44, layer: 1, style: 'box', tone: 0.48, seed: 40 },
  { x: 0.635, w: 0.044, top: 0.37, layer: 1, style: 'setback', spire: 0.055, beacon: true, tone: 0.52, seed: 41 },
  { x: 0.69, w: 0.050, top: 0.46, layer: 1, style: 'glass', tone: 0.72, seed: 42 },
  { x: 0.755, w: 0.044, top: 0.39, layer: 1, style: 'glass', tone: 0.62, seed: 43 },
  { x: 0.81, w: 0.048, top: 0.49, layer: 1, style: 'box', tone: 0.35, seed: 44 },
  { x: 0.87, w: 0.052, top: 0.53, layer: 1, style: 'setback', tone: 0.46, seed: 45 },
  { x: 0.935, w: 0.056, top: 0.56, layer: 1, style: 'glass', tone: 0.6, seed: 46 },

  // Layer 2: Hero Foreground Downtown NYC Skyline (framed cleanly across panoramic window)
  { x: 0.16, w: 0.048, top: 0.57, layer: 2, style: 'box', tone: 0.36, seed: 51 },
  { x: 0.215, w: 0.044, top: 0.49, layer: 2, style: 'setback', tone: 0.44, seed: 52 },
  { x: 0.265, w: 0.042, top: 0.43, layer: 2, style: 'glass', tone: 0.78, seed: 53 },
  // Iconic One World Trade Center–inspired glass monolith on left-center (unobstructed in window!)
  { x: 0.34, w: 0.048, top: 0.26, layer: 2, style: 'wtc', spire: 0.11, beacon: true, tone: 0.92, seed: 54 },
  { x: 0.392, w: 0.036, top: 0.50, layer: 2, style: 'box', tone: 0.4, seed: 55 },
  // Center-right stepped Wall Street Art Deco tower rising cleanly behind the monitors
  { x: 0.48, w: 0.038, top: 0.36, layer: 2, style: 'artdeco', spire: 0.06, beacon: true, tone: 0.6, seed: 56 },
  { x: 0.56, w: 0.044, top: 0.48, layer: 2, style: 'glass', tone: 0.72, seed: 57 },
  // Prominent right-side glass supertall visible through the right window bay
  { x: 0.618, w: 0.052, top: 0.31, layer: 2, style: 'glass', spire: 0.045, beacon: true, tone: 0.85, seed: 58 },
  { x: 0.678, w: 0.040, top: 0.44, layer: 2, style: 'artdeco', spire: 0.04, tone: 0.5, seed: 59 },
  { x: 0.728, w: 0.048, top: 0.51, layer: 2, style: 'setback', tone: 0.42, seed: 60 },
  { x: 0.785, w: 0.046, top: 0.56, layer: 2, style: 'box', tone: 0.38, seed: 61 }
];

/**
 * Draws the shared Downtown Manhattan skyline for both Night and Morning lighting.
 */
function drawDowntownNycSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'night' | 'morning'
) {
  const isDay = mode === 'morning';
  const baseLine = h * 0.78;

  // Far / Mid / Near palette
  const layerPalettes = isDay
    ? [
        { face: '#8ea8be', side: '#6d8aa2', lit: '#b8d0e2', win: 'rgba(225,240,252,0.34)', winDark: 'rgba(64,88,112,0.22)' },
        { face: '#677e94', side: '#465c72', lit: '#a4bfd6', win: 'rgba(218,236,250,0.44)', winDark: 'rgba(42,58,76,0.32)' },
        { face: '#485a6c', side: '#2c3c4c', lit: '#8ca9c2', win: 'rgba(226,242,255,0.52)', winDark: 'rgba(26,38,52,0.42)' }
      ]
    : [
        { face: '#0d1522', side: '#080e18', lit: '#182436', win: 'rgba(255,212,146,0.42)', winDark: 'rgba(14,22,36,0.65)' },
        { face: '#0b121e', side: '#060a12', lit: '#152133', win: 'rgba(255,220,160,0.72)', winDark: 'rgba(10,16,28,0.72)' },
        { face: '#090e18', side: '#04070d', lit: '#131d2e', win: 'rgba(255,226,172,0.88)', winDark: 'rgba(8,12,20,0.8)' }
      ];

  for (let layer = 0; layer <= 2; layer++) {
    const pal = layerPalettes[layer];
    const towers = NYC_TOWERS.filter(t => t.layer === layer);

    for (const t of towers) {
      const rand = seededRand(t.seed * 101);
      const bx = Math.round(t.x * w);
      const bw = Math.round(t.w * w);
      const by = Math.round(t.top * h);
      const bh = Math.round(baseLine - by);
      const sideW = Math.max(4, Math.round(bw * 0.22)); // right sunlit/rim face

      // 1. Building silhouette body
      if (t.style === 'wtc') {
        const taper = Math.round(bw * 0.14);
        // Main tapered front face
        ctx.fillStyle = isDay ? '#6d8ca8' : '#101c2d';
        ctx.beginPath();
        ctx.moveTo(bx, baseLine);
        ctx.lineTo(bx + taper, by);
        ctx.lineTo(bx + bw - taper, by);
        ctx.lineTo(bx + bw, baseLine);
        ctx.closePath();
        ctx.fill();

        // Diagonal chamfer glass reflection facet (right side catches morning sun!)
        ctx.fillStyle = isDay ? '#b8d4ea' : '#1d324d';
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, by);
        ctx.lineTo(bx + bw - taper, by);
        ctx.lineTo(bx + bw, baseLine);
        ctx.closePath();
        ctx.fill();

        // Left shaded triangular facet
        ctx.fillStyle = isDay ? '#4e6982' : '#0b1422';
        ctx.beginPath();
        ctx.moveTo(bx + taper, by);
        ctx.lineTo(bx + bw * 0.5, by);
        ctx.lineTo(bx, baseLine);
        ctx.closePath();
        ctx.fill();

        // Subtle roof mechanical collar
        ctx.fillStyle = isDay ? '#c9dbe8' : '#263952';
        ctx.fillRect(bx + taper - 2, by - 4, bw - taper * 2 + 4, 5);
      } else if (t.style === 'artdeco') {
        // Classic stepped Manhattan Art Deco limestone/steel setbacks
        const s1H = Math.round(bh * 0.16);
        const s2H = Math.round(bh * 0.14);
        const s1W = Math.round(bw * 0.72);
        const s2W = Math.round(bw * 0.44);
        const s1X = bx + Math.round((bw - s1W) * 0.5);
        const s2X = bx + Math.round((bw - s2W) * 0.5);

        ctx.fillStyle = pal.face;
        ctx.fillRect(bx, by + s1H + s2H, bw, bh - s1H - s2H);
        ctx.fillRect(s1X, by + s2H, s1W, s1H + 4);
        ctx.fillRect(s2X, by, s2W, s2H + 4);

        // Right sunlit/rim vertical strip
        ctx.fillStyle = isDay ? pal.lit : pal.side;
        ctx.fillRect(bx + bw - sideW, by + s1H + s2H, sideW, bh - s1H - s2H);
        ctx.fillRect(s1X + s1W - Math.round(sideW * 0.7), by + s2H, Math.round(sideW * 0.7), s1H + 2);
        ctx.fillRect(s2X + s2W - Math.round(sideW * 0.5), by, Math.round(sideW * 0.5), s2H + 2);
      } else if (t.style === 'setback') {
        const capH = Math.round(bh * 0.18);
        const capW = Math.round(bw * 0.68);
        const capX = bx + Math.round((bw - capW) * 0.5);

        ctx.fillStyle = pal.face;
        ctx.fillRect(bx, by + capH, bw, bh - capH);
        ctx.fillRect(capX, by, capW, capH + 4);

        ctx.fillStyle = isDay ? pal.lit : pal.side;
        ctx.fillRect(bx + bw - sideW, by + capH, sideW, bh - capH);
        ctx.fillRect(capX + capW - Math.round(sideW * 0.65), by, Math.round(sideW * 0.65), capH + 2);
      } else {
        // Modern glass curtain wall or rectangular high-rise
        ctx.fillStyle = pal.face;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = isDay ? pal.lit : pal.side;
        ctx.fillRect(bx + bw - sideW, by, sideW, bh);

        // Rooftop mechanical penthouse
        if (t.layer >= 1) {
          const phW = Math.round(bw * 0.52);
          ctx.fillStyle = isDay ? '#516578' : '#0a101b';
          ctx.fillRect(bx + Math.round(bw * 0.18), by - 6, phW, 7);
        }
      }

      // 2. Spire & aviation beacon
      if (t.spire) {
        const spireX = Math.round(bx + bw * 0.5);
        const spireH = Math.round(t.spire * h);
        const spireTop = by - spireH;

        ctx.strokeStyle = isDay ? '#b8ccd9' : '#647892';
        ctx.lineWidth = t.style === 'wtc' ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(spireX, by);
        ctx.lineTo(spireX, spireTop);
        ctx.stroke();

        // Subtle aviation light at night (and glowing WTC ring)
        if (!isDay && t.beacon) {
          const glow = ctx.createRadialGradient(spireX, spireTop, 1, spireX, spireTop, 14);
          glow.addColorStop(0, 'rgba(255, 72, 72, 0.95)');
          glow.addColorStop(0.35, 'rgba(255, 50, 50, 0.35)');
          glow.addColorStop(1, 'rgba(255, 30, 30, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(spireX, spireTop, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!isDay && t.style === 'wtc') {
          const mastGlow = ctx.createLinearGradient(0, spireTop, 0, by);
          mastGlow.addColorStop(0, 'rgba(180, 224, 255, 0.95)');
          mastGlow.addColorStop(0.5, 'rgba(110, 178, 255, 0.6)');
          mastGlow.addColorStop(1, 'rgba(180, 224, 255, 0.9)');
          ctx.strokeStyle = mastGlow;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(spireX, by);
          ctx.lineTo(spireX, spireTop);
          ctx.stroke();
        }
      }

      // 3. Architectural window grid (reflective glass in daytime, illuminated offices at night)
      const cols = Math.max(4, Math.floor((bw - 12) / 8));
      const rows = Math.max(10, Math.floor((bh - 18) / 9));
      const padX = t.style === 'wtc' ? Math.round(bw * 0.16) : 5;
      const usableW = Math.max(8, bw - padX * 2);
      const cellW = usableW / cols;
      const cellH = (bh - 18) / rows;
      const winStart = t.style === 'artdeco' ? by + Math.round(bh * 0.3) : by + 12;

      for (let r = 0; r < rows; r++) {
        const wy = winStart + r * cellH;
        if (wy > baseLine - 8) break;
        const floorLitProb = isDay ? 0.35 : 0.2 + rand() * 0.48;
        const isWholeFloorLit = !isDay && rand() < 0.08;
        const coolOffice = rand() < 0.32;

        for (let c = 0; c < cols; c++) {
          const wx = bx + padX + c * cellW;
          if (isDay) {
            // Subtle sunlit sky reflection bands across glass curtain walls
            const band = Math.sin(r * 0.25 + t.seed) * 0.5 + 0.5;
            if (t.style === 'glass' || t.style === 'wtc') {
              ctx.fillStyle = band > 0.48 ? pal.win : pal.winDark;
              ctx.fillRect(wx + 1, wy + 1, Math.max(2, cellW - 2.5), Math.max(2, cellH - 3.5));
            } else if (rand() < floorLitProb) {
              ctx.fillStyle = pal.winDark;
              ctx.fillRect(wx + 1.5, wy + 1.5, Math.max(2, cellW - 3.5), Math.max(2, cellH - 4));
            }
          } else {
            // Authentic Manhattan night office windows (clustered warm amber & cool white)
            const lit = isWholeFloorLit ? rand() < 0.82 : rand() < floorLitProb * (layer === 0 ? 0.65 : 1);
            if (lit) {
              const bright = 0.42 + rand() * 0.58;
              ctx.fillStyle = coolOffice
                ? `rgba(186, 222, 255, ${bright * (layer === 0 ? 0.55 : 0.85)})`
                : `rgba(255, 212, 138, ${bright * (layer === 0 ? 0.55 : 0.92)})`;
              ctx.fillRect(wx + 1.5, wy + 1.5, Math.max(2, cellW - 3), Math.max(2, cellH - 4.2));
            }
          }
        }
      }

      // 4. Subtle illuminated crown strip on hero towers at night
      if (!isDay && (t.style === 'artdeco' || (t.layer === 2 && t.style === 'glass'))) {
        ctx.fillStyle = t.style === 'artdeco' ? 'rgba(255, 224, 168, 0.55)' : 'rgba(148, 208, 255, 0.42)';
        const cw = t.style === 'artdeco' ? Math.round(bw * 0.44) : bw - 4;
        const cx = t.style === 'artdeco' ? bx + Math.round((bw - cw) * 0.5) : bx + 2;
        ctx.fillRect(cx, by + 2, cw, 3);
      }
    }

    // Subtle aerial depth haze veil between skyline layers (gives real NYC urban atmosphere)
    if (layer < 2) {
      const haze = ctx.createLinearGradient(0, h * 0.34, 0, baseLine);
      if (isDay) {
        haze.addColorStop(0, 'rgba(182, 214, 238, 0)');
        haze.addColorStop(0.65, `rgba(202, 222, 236, ${layer === 0 ? 0.26 : 0.14})`);
        haze.addColorStop(1, `rgba(226, 224, 214, ${layer === 0 ? 0.42 : 0.22})`);
      } else {
        haze.addColorStop(0, 'rgba(20, 34, 58, 0)');
        haze.addColorStop(0.7, `rgba(28, 44, 72, ${layer === 0 ? 0.22 : 0.12})`);
        haze.addColorStop(1, `rgba(38, 52, 76, ${layer === 0 ? 0.36 : 0.2})`);
      }
      ctx.fillStyle = haze;
      ctx.fillRect(0, h * 0.34, w, baseLine - h * 0.34);
    }
  }

  // Waterfront / Harbor band reflecting city glow across the lower base
  const riverGrad = ctx.createLinearGradient(0, baseLine, 0, h);
  if (isDay) {
    riverGrad.addColorStop(0, '#5a7890');
    riverGrad.addColorStop(0.45, '#466278');
    riverGrad.addColorStop(1, '#2f4556');
  } else {
    riverGrad.addColorStop(0, '#121b2c');
    riverGrad.addColorStop(0.4, '#0a101b');
    riverGrad.addColorStop(1, '#04070d');
  }
  ctx.fillStyle = riverGrad;
  ctx.fillRect(0, baseLine, w, h - baseLine);

  // Shimmering waterfront reflections at night / sunlit ripples in morning
  const reflRand = seededRand(8808);
  for (let i = 0; i < 160; i++) {
    const rx = reflRand() * w;
    const ry = baseLine + 4 + reflRand() * (h - baseLine - 8);
    const rw = 6 + reflRand() * 26;
    if (isDay) {
      ctx.fillStyle = `rgba(220, 236, 248, ${0.08 + reflRand() * 0.12})`;
    } else {
      const warm = reflRand() > 0.3;
      ctx.fillStyle = warm
        ? `rgba(255, 206, 128, ${0.08 + reflRand() * 0.24})`
        : `rgba(148, 202, 255, ${0.08 + reflRand() * 0.18})`;
    }
    ctx.fillRect(rx, ry, rw, 2);
  }
}

/**
 * Shared wisps of high-altitude clouds lit appropriately for night vs morning
 */
function drawSharedClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'night' | 'morning'
) {
  const rand = seededRand(7744);
  const bands = [
    { cx: w * 0.24, cy: h * 0.22, cw: 460, ch: 38, alpha: 0.48 },
    { cx: w * 0.52, cy: h * 0.26, cw: 380, ch: 34, alpha: 0.38 },
    { cx: w * 0.78, cy: h * 0.2, cw: 420, ch: 40, alpha: 0.42 },
    { cx: w * 0.14, cy: h * 0.36, cw: 340, ch: 30, alpha: 0.32 }
  ];

  for (const b of bands) {
    for (let i = 0; i < 14; i++) {
      const ox = (rand() - 0.5) * b.cw;
      const oy = (rand() - 0.5) * b.ch;
      const rx = 50 + rand() * 115;
      const ry = 14 + rand() * 28;
      const cg = ctx.createRadialGradient(b.cx + ox, b.cy + oy - 6, 4, b.cx + ox, b.cy + oy, rx);
      if (mode === 'morning') {
        cg.addColorStop(0, `rgba(248, 245, 238, ${b.alpha * 0.72})`);
        cg.addColorStop(0.55, `rgba(242, 230, 212, ${b.alpha * 0.36})`);
        cg.addColorStop(1, 'rgba(242, 230, 212, 0)');
      } else {
        cg.addColorStop(0, `rgba(42, 60, 92, ${b.alpha * 0.32})`);
        cg.addColorStop(0.55, `rgba(24, 36, 62, ${b.alpha * 0.16})`);
        cg.addColorStop(1, 'rgba(12, 20, 36, 0)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(b.cx + ox, b.cy + oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Lightweight atmospheric night fallback (immediately replaced by bundled DSLR NYC skyline photo)
 */
export function createNightSkyTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#02050c');
  bg.addColorStop(0.5, '#071022');
  bg.addColorStop(0.76, '#1f3148');
  bg.addColorStop(1, '#09101a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Lightweight atmospheric morning fallback (immediately replaced by bundled DSLR NYC skyline photo)
 */
export function createMorningSkyTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#3c82c4');
  bg.addColorStop(0.45, '#8ac6ea');
  bg.addColorStop(0.75, '#ebe4d2');
  bg.addColorStop(1.0, '#d8be9e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Generates an all-edge-feathered diagonal volumetric sunbeam texture (no hard plane edges)
 */
export function createSunBeamTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(255, 238, 198, 0.0)');
  vGrad.addColorStop(0.18, 'rgba(255, 240, 200, 0.42)');
  vGrad.addColorStop(0.58, 'rgba(255, 228, 176, 0.16)');
  vGrad.addColorStop(1.0, 'rgba(255, 224, 170, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.28, 'rgba(0,0,0,0.85)');
  hGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
  hGrad.addColorStop(0.72, 'rgba(0,0,0,0.85)');
  hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates minimalist framed architectural Bauhaus art print for the left studio wall
 */
export function createMinimalPrintTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1ece0';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(18, 20, 20, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  ctx.fillStyle = '#1b2024';
  ctx.fillRect(92, 310, 148, 210);

  ctx.fillStyle = '#c5c9ac';
  ctx.beginPath();
  ctx.arc(330, 240, 88, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f6a73';
  ctx.beginPath();
  ctx.arc(240, 420, 100, Math.PI, 0, false);
  ctx.lineTo(340, 520);
  ctx.lineTo(140, 520);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#c8df00';
  ctx.fillRect(92, 118, 92, 12);

  ctx.fillStyle = '#1b2024';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText('STUDIO // 01', 92, 158);
  ctx.font = '13px "JetBrains Mono", monospace';
  ctx.fillStyle = '#5c6464';
  ctx.fillText('FORM · LIGHT · SYSTEMS', 92, 182);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Generates high-resolution realistic lunar surface texture (albedo + bump)
 */
export function createMoonTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const rand = seededRand(1969);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = w;
  albedo.height = bump.height = h;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  const hg = actx.createLinearGradient(0, 0, w, 0);
  hg.addColorStop(0, '#c8cfd6');
  hg.addColorStop(0.5, '#b6bec6');
  hg.addColorStop(1, '#9fa8b2');
  actx.fillStyle = hg;
  actx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);

  const maria = [
    { x: 340, y: 195, rx: 118, ry: 78, a: -0.2 },
    { x: 492, y: 168, rx: 72, ry: 54, a: 0.1 },
    { x: 625, y: 192, rx: 58, ry: 48, a: 0.05 },
    { x: 675, y: 256, rx: 64, ry: 52, a: 0.15 },
    { x: 735, y: 312, rx: 52, ry: 40, a: -0.1 },
    { x: 424, y: 295, rx: 56, ry: 46, a: -0.15 },
    { x: 505, y: 342, rx: 42, ry: 30, a: 0.0 }
  ];
  for (const m of maria) {
    const mg = actx.createRadialGradient(m.x, m.y, 8, m.x, m.y, Math.max(m.rx, m.ry));
    mg.addColorStop(0, 'rgba(64,70,78,0.82)');
    mg.addColorStop(0.6, 'rgba(78,84,92,0.58)');
    mg.addColorStop(1, 'rgba(110,118,128,0)');
    actx.fillStyle = mg;
    actx.beginPath();
    actx.ellipse(m.x, m.y, m.rx, m.ry, m.a, 0, Math.PI * 2);
    actx.fill();

    const bg = bctx.createRadialGradient(m.x, m.y, 8, m.x, m.y, Math.max(m.rx, m.ry));
    bg.addColorStop(0, 'rgba(95,95,95,0.45)');
    bg.addColorStop(1, 'rgba(136,136,136,0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.ellipse(m.x, m.y, m.rx, m.ry, m.a, 0, Math.PI * 2);
    bctx.fill();
  }

  for (let c = 0; c < 260; c++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const cr = 1.4 + Math.pow(rand(), 2.2) * 14;
    actx.fillStyle = `rgba(38,44,52,${0.12 + rand() * 0.25})`;
    actx.beginPath();
    actx.arc(cx - cr * 0.14, cy, cr, 0, Math.PI * 2);
    actx.fill();

    actx.strokeStyle = `rgba(240,246,252,${0.18 + rand() * 0.2})`;
    actx.lineWidth = Math.max(0.8, cr * 0.16);
    actx.beginPath();
    actx.arc(cx, cy, cr * 1.04, -0.7, 0.9);
    actx.stroke();

    bctx.fillStyle = 'rgba(42,42,42,0.55)';
    bctx.beginPath();
    bctx.arc(cx, cy, cr * 0.9, 0, Math.PI * 2);
    bctx.fill();
    bctx.strokeStyle = 'rgba(218,218,218,0.5)';
    bctx.lineWidth = Math.max(1, cr * 0.2);
    bctx.beginPath();
    bctx.arc(cx, cy, cr, 0, Math.PI * 2);
    bctx.stroke();
  }

  for (let a = 0; a < 20; a++) {
    const ang = (a / 20) * Math.PI * 2;
    const len = 70 + rand() * 140;
    actx.strokeStyle = 'rgba(235,242,250,0.16)';
    actx.lineWidth = 1.4;
    actx.beginPath();
    actx.moveTo(520, 380);
    actx.lineTo(520 + Math.cos(ang) * len, 380 + Math.sin(ang) * len);
    actx.stroke();
  }

  const term = actx.createLinearGradient(0, 0, w, 0);
  term.addColorStop(0, 'rgba(255,255,255,0.1)');
  term.addColorStop(0.56, 'rgba(0,0,0,0)');
  term.addColorStop(0.75, 'rgba(2,5,12,0.78)');
  term.addColorStop(1, 'rgba(2,4,10,0.97)');
  actx.fillStyle = term;
  actx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * Generates realistic veined & fenestrated botanical Monstera leaf textures (albedo, bump, alpha)
 */
export function createMonsteraLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 320;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = bump.width = alpha.width = w;
  albedo.height = bump.height = alpha.height = h;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;

  actx.clearRect(0, 0, w, h);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, w, h);
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, w, h);

  // Heart-shaped Monstera leaf silhouette helper
  const traceLeaf = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.94);
    ctx.bezierCurveTo(w * 0.16, h * 0.96, w * 0.04, h * 0.66, w * 0.08, h * 0.42);
    ctx.bezierCurveTo(w * 0.12, h * 0.2, w * 0.34, h * 0.07, w * 0.5, h * 0.03);
    ctx.bezierCurveTo(w * 0.66, h * 0.07, w * 0.88, h * 0.2, w * 0.92, h * 0.42);
    ctx.bezierCurveTo(w * 0.96, h * 0.66, w * 0.84, h * 0.96, w * 0.5, h * 0.94);
    ctx.closePath();
  };

  // Rich organic emerald chlorophyll gradient
  const leafGrad = actx.createRadialGradient(w * 0.5, h * 0.55, 18, w * 0.5, h * 0.5, h * 0.52);
  leafGrad.addColorStop(0, '#2a6b3d');
  leafGrad.addColorStop(0.55, '#1d5630');
  leafGrad.addColorStop(1, '#154223');
  traceLeaf(actx);
  actx.fillStyle = leafGrad;
  actx.fill();

  traceLeaf(bctx);
  bctx.fillStyle = '#909090';
  bctx.fill();

  traceLeaf(alctx);
  alctx.fillStyle = '#ffffff';
  alctx.fill();

  // Subtle organic mottling speckles
  const rand = seededRand(8821);
  for (let i = 0; i < 60; i++) {
    const mx = w * (0.15 + rand() * 0.7);
    const my = h * (0.12 + rand() * 0.75);
    actx.fillStyle = rand() > 0.5 ? 'rgba(92,158,92,0.12)' : 'rgba(10,32,16,0.14)';
    actx.beginPath();
    actx.ellipse(mx, my, 4 + rand() * 12, 3 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2);
    actx.fill();
  }

  // Prominent central midrib & curved lateral botanical veins
  actx.strokeStyle = '#3f8a4f';
  actx.lineWidth = 4.5;
  actx.lineCap = 'round';
  actx.beginPath();
  actx.moveTo(w * 0.5, h * 0.93);
  actx.quadraticCurveTo(w * 0.51, h * 0.5, w * 0.5, h * 0.06);
  actx.stroke();

  bctx.strokeStyle = '#e8e8e8';
  bctx.lineWidth = 5;
  bctx.beginPath();
  bctx.moveTo(w * 0.5, h * 0.93);
  bctx.quadraticCurveTo(w * 0.51, h * 0.5, w * 0.5, h * 0.06);
  bctx.stroke();

  // Lateral veins
  const veinYs = [0.22, 0.34, 0.46, 0.58, 0.7, 0.81];
  veinYs.forEach((vy, vi) => {
    [-1, 1].forEach(side => {
      const span = (0.36 - Math.abs(vy - 0.52) * 0.42) * w;
      actx.strokeStyle = 'rgba(72, 146, 84, 0.72)';
      actx.lineWidth = 2.2;
      actx.beginPath();
      actx.moveTo(w * 0.5, h * vy);
      actx.quadraticCurveTo(w * 0.5 + side * span * 0.55, h * (vy - 0.04), w * 0.5 + side * span, h * (vy - 0.09));
      actx.stroke();

      bctx.strokeStyle = '#c8c8c8';
      bctx.lineWidth = 2.5;
      bctx.beginPath();
      bctx.moveTo(w * 0.5, h * vy);
      bctx.quadraticCurveTo(w * 0.5 + side * span * 0.55, h * (vy - 0.04), w * 0.5 + side * span, h * (vy - 0.09));
      bctx.stroke();

      // Authentic Monstera side split cutouts (fenestrations) etched cleanly into alpha map
      if (vi >= 1 && vi <= 4) {
        const slitY = vy - 0.045;
        alctx.save();
        alctx.strokeStyle = '#000000';
        alctx.lineWidth = 10 + (vi === 2 ? 3 : 0);
        alctx.lineCap = 'round';
        alctx.beginPath();
        alctx.moveTo(w * 0.5 + side * span * 0.48, h * (slitY + 0.025));
        alctx.quadraticCurveTo(w * 0.5 + side * span * 0.78, h * (slitY - 0.02), w * 0.5 + side * (span + 18), h * (slitY - 0.055));
        alctx.stroke();
        alctx.restore();
      }
    });
  });

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.anisotropy = anisotropy;

  return { map, bumpMap, alphaMap };
}

/**
 * Generates an organic curved botanical leaf geometry with normalized [0..1] UVs
 */
export function createOrganicLeafGeometry(scale = 1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.42 * scale, 0.54 * scale, 10, 14);
  geo.translate(0, 0.27 * scale, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ny = y / (0.54 * scale);
    const fold = Math.abs(x) * 0.22;
    const wave = Math.sin(ny * Math.PI * 2.2) * 0.012 * scale;
    const droop = -(ny * ny) * 0.14 * scale;
    pos.setZ(i, fold + wave + droop);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic veined Fiddle-Leaf Fig (Ficus lyrata) botanical leaf textures
 */
export function createFiddleLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 384;
  const h = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = bump.width = alpha.width = w;
  albedo.height = bump.height = alpha.height = h;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;

  actx.clearRect(0, 0, w, h);
  bctx.fillStyle = '#383838';
  bctx.fillRect(0, 0, w, h);
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, w, h);

  // Iconic broad violin / lyre silhouette of Ficus lyrata with subtly wavy lobes
  const traceFiddle = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.95);
    // Left lower lobe -> narrow waist -> broad upper shoulder -> soft blunt tip
    ctx.bezierCurveTo(w * 0.28, h * 0.97, w * 0.16, h * 0.80, w * 0.20, h * 0.68);
    ctx.bezierCurveTo(w * 0.23, h * 0.59, w * 0.18, h * 0.54, w * 0.12, h * 0.44);
    ctx.bezierCurveTo(w * 0.04, h * 0.30, w * 0.08, h * 0.14, w * 0.24, h * 0.07);
    ctx.bezierCurveTo(w * 0.36, h * 0.02, w * 0.45, h * 0.04, w * 0.50, h * 0.025);
    // Mirror right side with slight natural asymmetry
    ctx.bezierCurveTo(w * 0.56, h * 0.04, w * 0.66, h * 0.025, w * 0.77, h * 0.08);
    ctx.bezierCurveTo(w * 0.93, h * 0.15, w * 0.95, h * 0.31, w * 0.87, h * 0.46);
    ctx.bezierCurveTo(w * 0.82, h * 0.55, w * 0.76, h * 0.60, w * 0.80, h * 0.69);
    ctx.bezierCurveTo(w * 0.84, h * 0.81, w * 0.71, h * 0.97, w * 0.50, h * 0.95);
    ctx.closePath();
  };

  const leafGrad = actx.createRadialGradient(w * 0.48, h * 0.42, 24, w * 0.5, h * 0.5, h * 0.55);
  leafGrad.addColorStop(0.0, '#2d6833');
  leafGrad.addColorStop(0.45, '#1f4f27');
  leafGrad.addColorStop(0.85, '#153a1d');
  leafGrad.addColorStop(1.0, '#102c16');
  traceFiddle(actx);
  actx.fillStyle = leafGrad;
  actx.fill();

  traceFiddle(bctx);
  bctx.fillStyle = '#8e8e8e';
  bctx.fill();

  traceFiddle(alctx);
  alctx.fillStyle = '#ffffff';
  alctx.fill();

  // Clip organic mottling and venation inside the blade
  actx.save();
  traceFiddle(actx);
  actx.clip();
  const rand = seededRand(4419);

  // Subtle pillowed leaf quilting shading between lateral veins
  const veinYs = [0.83, 0.72, 0.61, 0.50, 0.39, 0.28, 0.18];
  veinYs.forEach((vy) => {
    const shadeGrad = actx.createLinearGradient(0, h * (vy - 0.08), 0, h * (vy + 0.04));
    shadeGrad.addColorStop(0, 'rgba(84,132,68,0.12)');
    shadeGrad.addColorStop(0.5, 'rgba(8,22,10,0.08)');
    shadeGrad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = shadeGrad;
    actx.fillRect(0, h * (vy - 0.08), w, h * 0.12);
  });

  // Natural cellular chlorophyll mottling
  for (let i = 0; i < 120; i++) {
    const mx = w * (0.08 + rand() * 0.84);
    const my = h * (0.05 + rand() * 0.9);
    actx.fillStyle = rand() > 0.45 ? 'rgba(92,148,74,0.08)' : 'rgba(8,24,12,0.12)';
    actx.beginPath();
    actx.ellipse(mx, my, 6 + rand() * 18, 4 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
    actx.fill();
  }

  // Prominent pale yellow-green central midrib
  actx.strokeStyle = '#739f4e';
  actx.lineWidth = 7;
  actx.lineCap = 'round';
  actx.beginPath();
  actx.moveTo(w * 0.5, h * 0.94);
  actx.quadraticCurveTo(w * 0.49, h * 0.52, w * 0.5, h * 0.06);
  actx.stroke();

  bctx.strokeStyle = '#efefef';
  bctx.lineWidth = 8;
  bctx.beginPath();
  bctx.moveTo(w * 0.5, h * 0.94);
  bctx.quadraticCurveTo(w * 0.49, h * 0.52, w * 0.5, h * 0.06);
  bctx.stroke();

  // Herringbone lateral veins curving upward toward edges
  veinYs.forEach((vy, idx) => {
    const spread = idx === 0 ? 0.25 : idx === 2 ? 0.24 : idx === 4 ? 0.39 : 0.34;
    [-1, 1].forEach((side) => {
      const targetX = w * (0.5 + side * spread);
      const targetY = h * (vy - 0.09);
      actx.strokeStyle = 'rgba(116, 160, 78, 0.72)';
      actx.lineWidth = 2.8 - idx * 0.14;
      actx.beginPath();
      actx.moveTo(w * 0.5, h * vy);
      actx.quadraticCurveTo(w * (0.5 + side * spread * 0.55), h * (vy - 0.02), targetX, targetY);
      actx.stroke();

      bctx.strokeStyle = '#d4d4d4';
      bctx.lineWidth = 3.2;
      bctx.beginPath();
      bctx.moveTo(w * 0.5, h * vy);
      bctx.quadraticCurveTo(w * (0.5 + side * spread * 0.55), h * (vy - 0.02), targetX, targetY);
      bctx.stroke();

      // Secondary fine sub-veins
      for (let s = 1; s <= 2; s++) {
        const fx = w * (0.5 + side * spread * (0.4 + s * 0.22));
        const fy = h * (vy - 0.02 - s * 0.025);
        actx.strokeStyle = 'rgba(104, 148, 70, 0.32)';
        actx.lineWidth = 1.2;
        actx.beginPath();
        actx.moveTo(fx, fy);
        actx.lineTo(fx + side * 22, fy - 18);
        actx.stroke();
      }
    });
  });

  // Subtle rim edge highlight/warmth
  traceFiddle(actx);
  actx.strokeStyle = 'rgba(18, 44, 20, 0.55)';
  actx.lineWidth = 6;
  actx.stroke();
  actx.restore();

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.anisotropy = anisotropy;

  return { map, bumpMap, alphaMap };
}

/**
 * Generates realistic sculpted wavy Fiddle-Leaf Fig blade geometry
 */
export function createFiddleLeafGeometry(scale = 1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.46 * scale, 0.62 * scale, 14, 18);
  geo.translate(0, 0.30 * scale, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (0.23 * scale);
    const ny = y / (0.62 * scale);
    // Natural cupped V-fold along midrib, slight downward bow along length, and organic wavy rim
    const cup = Math.abs(nx) * 0.048 * scale * Math.sin(ny * Math.PI);
    const ruffle = Math.sin(ny * Math.PI * 5.2) * Math.pow(Math.abs(nx), 1.6) * 0.022 * scale;
    const arch = Math.sin(ny * Math.PI * 0.85) * 0.065 * scale - ny * ny * 0.145 * scale;
    pos.setZ(i, cup + ruffle + arch);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic pinnate Areca / Kentia Palm frond textures (feathered leaflets on rachis)
 */
export function createPalmFrondTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 384;
  const h = 512;
  const albedo = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = alpha.width = w;
  albedo.height = alpha.height = h;

  const actx = albedo.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;
  actx.clearRect(0, 0, w, h);
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, w, h);

  // Central stem (rachis)
  actx.strokeStyle = '#3b6b33';
  actx.lineWidth = 4.5;
  actx.beginPath();
  actx.moveTo(w * 0.5, h * 0.99);
  actx.lineTo(w * 0.5, h * 0.04);
  actx.stroke();

  alctx.strokeStyle = '#ffffff';
  alctx.lineWidth = 5;
  alctx.beginPath();
  alctx.moveTo(w * 0.5, h * 0.99);
  alctx.lineTo(w * 0.5, h * 0.04);
  alctx.stroke();

  // Pairs of slender arching lance-shaped leaflets tapering smoothly toward tip & base
  const pairs = 19;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const yBase = h * (0.90 - t * 0.82);
    const lenFactor = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96 + 0.14);
    const leafletLen = w * (0.14 + lenFactor * 0.34);
    const angleRise = h * (0.045 + t * 0.085);
    const widthHalf = 4.8 + lenFactor * 3.8;

    [-1, 1].forEach((side) => {
      const tipX = w * 0.5 + side * leafletLen;
      const tipY = yBase - angleRise;
      const midX = w * 0.5 + side * leafletLen * 0.52;
      const midY = yBase - angleRise * 0.62;

      const drawLeaflet = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        ctx.moveTo(w * 0.5, yBase);
        ctx.quadraticCurveTo(midX, midY - widthHalf, tipX, tipY);
        ctx.quadraticCurveTo(midX, midY + widthHalf * 0.8, w * 0.5, yBase + 3);
        ctx.closePath();
      };

      const g = actx.createLinearGradient(w * 0.5, yBase, tipX, tipY);
      g.addColorStop(0, '#234c26');
      g.addColorStop(0.55, '#346e34');
      g.addColorStop(1, '#588c43');
      drawLeaflet(actx);
      actx.fillStyle = g;
      actx.fill();

      drawLeaflet(alctx);
      alctx.fillStyle = '#ffffff';
      alctx.fill();
    });
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.anisotropy = anisotropy;
  return { map, alphaMap };
}

/**
 * Generates gracefully arching palm frond geometry
 */
export function createPalmFrondGeometry(scale = 1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.46 * scale, 0.82 * scale, 8, 16);
  geo.translate(0, 0.41 * scale, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ny = y / (0.82 * scale);
    const vFold = Math.abs(x) * 0.24;
    const arch = Math.sin(ny * Math.PI * 0.72) * 0.08 * scale - ny * ny * 0.34 * scale;
    pos.setZ(i, vFold + arch);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates authentic variegated Snake Plant (Sansevieria Laurentii) sword-blade texture
 */
export function createSnakePlantTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 384;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = w;
  albedo.height = bump.height = h;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  // Base deep emerald jade body
  actx.fillStyle = '#254a2e';
  actx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Horizontal mottled tiger-striping characteristic of Sansevieria
  const rand = seededRand(6029);
  for (let y = 0; y < h; y += 10) {
    const bandH = 4 + rand() * 8;
    const lightBand = rand() > 0.32;
    actx.fillStyle = lightBand ? 'rgba(116, 158, 108, 0.42)' : 'rgba(18, 42, 24, 0.48)';
    actx.beginPath();
    actx.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) {
      actx.lineTo(x, y + Math.sin(x * 0.09 + y * 0.05) * 4);
    }
    actx.lineTo(w, y + bandH);
    actx.lineTo(0, y + bandH);
    actx.closePath();
    actx.fill();
  }

  // Subtle vertical fibrous striations
  for (let x = 0; x < w; x += 4) {
    actx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    actx.fillRect(x, 0, 2, h);
    bctx.fillStyle = x % 8 === 0 ? '#989898' : '#6e6e6e';
    bctx.fillRect(x, 0, 2, h);
  }

  // Iconic warm golden-chartreuse outer edges
  const leftMargin = actx.createLinearGradient(0, 0, w * 0.16, 0);
  leftMargin.addColorStop(0, '#c8b84c');
  leftMargin.addColorStop(0.65, '#9fad42');
  leftMargin.addColorStop(1, 'rgba(37,74,46,0)');
  actx.fillStyle = leftMargin;
  actx.fillRect(0, 0, w * 0.16, h);

  const rightMargin = actx.createLinearGradient(w, 0, w * 0.84, 0);
  rightMargin.addColorStop(0, '#c8b84c');
  rightMargin.addColorStop(0.65, '#9fad42');
  rightMargin.addColorStop(1, 'rgba(37,74,46,0)');
  actx.fillStyle = rightMargin;
  actx.fillRect(w * 0.84, 0, w * 0.16, h);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;
  return { map, bumpMap };
}

/**
 * Generates curved tapering upright Snake Plant sword-blade geometry
 */
export function createSnakeLeafGeometry(height = 0.22, width = 0.036): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, 0.0045, 4, 14, 1);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = y / height;
    // Taper smoothly to a crisp lance point at the top
    const taper = ny < 0.72 ? 0.82 + Math.sin((ny / 0.72) * Math.PI * 0.5) * 0.24 : Math.max(0.03, (1 - ny) / 0.28) * 1.06;
    const twist = ny * 0.42;
    const cup = (x / (width * 0.5)) ** 2 * 0.005;
    const bend = ny * ny * 0.022;
    const tx = x * taper;
    const tz = z + cup + bend;
    const rx = tx * Math.cos(twist) - tz * Math.sin(twist);
    const rz = tx * Math.sin(twist) + tz * Math.cos(twist);
    pos.setXYZ(i, rx, y, rz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates matte speckled artisan ceramic stoneware / travertine planter texture
 */
export function createCeramicPlanterTextures(
  baseHex: string,
  speckleDarkHex: string,
  anisotropy: number
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle horizontal wheel-thrown ceramic rings
  for (let y = 0; y < size; y += 6) {
    actx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    actx.fillRect(0, y, size, 3);
    bctx.fillStyle = y % 12 === 0 ? '#929292' : '#707070';
    bctx.fillRect(0, y, size, 3);
  }

  // Organic mineral iron speckles
  const rand = seededRand(2991);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    actx.fillStyle = speckleDarkHex;
    actx.globalAlpha = 0.16 + rand() * 0.25;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }
  actx.globalAlpha = 1;

  return {
    map: finalizeTexture(albedo, 2, 1, true, anisotropy),
    bumpMap: finalizeTexture(bump, 2, 1, false, anisotropy)
  };
}

/**
 * Generates airy Mediterranean Olive (Olea europaea) twig & silvery sage-green leaf spray textures
 */
export function createOliveBranchTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 384;
  const h = 384;
  const albedo = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = alpha.width = w;
  albedo.height = alpha.height = h;
  const actx = albedo.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;
  actx.clearRect(0, 0, w, h);
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, w, h);

  const rand = seededRand(5117);
  // Helper to paint an opposite pair of narrow lanceolate silvery olive leaves
  const drawOliveLeaf = (x: number, y: number, ang: number, len: number, wid: number, tone: number) => {
    const shadeColors = ['#5c7056', '#72886b', '#879c80', '#4f624b'];
    const col = shadeColors[tone % shadeColors.length];
    const drawShape = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.closePath();
      ctx.restore();
    };
    drawShape(actx);
    actx.fillStyle = col;
    actx.fill();
    drawShape(alctx);
    alctx.fillStyle = '#ffffff';
    alctx.fill();

    // Pale central vein highlight
    actx.save();
    actx.translate(x, y);
    actx.rotate(ang);
    actx.strokeStyle = 'rgba(202, 214, 194, 0.52)';
    actx.lineWidth = 1.2;
    actx.beginPath();
    actx.moveTo(2, 0);
    actx.lineTo(len * 0.85, 0);
    actx.stroke();
    actx.restore();
  };

  // Draw forked woody olive stems
  const twigs = [
    { x0: w * 0.5, y0: h * 0.96, x1: w * 0.48, y1: h * 0.14, lw: 5 },
    { x0: w * 0.49, y0: h * 0.72, x1: w * 0.16, y1: h * 0.34, lw: 3.5 },
    { x0: w * 0.49, y0: h * 0.68, x1: w * 0.84, y1: h * 0.32, lw: 3.5 },
    { x0: w * 0.48, y0: h * 0.44, x1: w * 0.24, y1: h * 0.16, lw: 2.8 },
    { x0: w * 0.48, y0: h * 0.42, x1: w * 0.76, y1: h * 0.14, lw: 2.8 }
  ];

  twigs.forEach((tw, ti) => {
    actx.strokeStyle = '#6c6356';
    actx.lineWidth = tw.lw;
    actx.lineCap = 'round';
    actx.beginPath();
    actx.moveTo(tw.x0, tw.y0);
    actx.lineTo(tw.x1, tw.y1);
    actx.stroke();

    alctx.strokeStyle = '#ffffff';
    alctx.lineWidth = tw.lw + 1;
    alctx.lineCap = 'round';
    alctx.beginPath();
    alctx.moveTo(tw.x0, tw.y0);
    alctx.lineTo(tw.x1, tw.y1);
    alctx.stroke();

    const baseAng = Math.atan2(tw.y1 - tw.y0, tw.x1 - tw.x0);
    const nodes = ti === 0 ? 7 : 5;
    for (let i = 1; i <= nodes; i++) {
      const t = i / (nodes + 0.3);
      const px = tw.x0 + (tw.x1 - tw.x0) * t;
      const py = tw.y0 + (tw.y1 - tw.y0) * t;
      [-1, 1].forEach((side) => {
        const len = 34 + rand() * 26;
        const wid = 7 + rand() * 4.5;
        const ang = baseAng + side * (0.58 + rand() * 0.45);
        drawOliveLeaf(px, py, ang, len, wid, Math.floor(rand() * 4));
      });
    }
    // Terminal leaf tip
    drawOliveLeaf(tw.x1, tw.y1, baseAng + (rand() - 0.5) * 0.25, 38, 8, Math.floor(rand() * 4));
  });

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.anisotropy = anisotropy;
  return { map, alphaMap };
}

/**
 * Generates crisp slender arching Dracaena marginata blade textures with authentic fibrous striations & burgundy/cream edge
 */
export function createDracaenaLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = w;
  albedo.height = bump.height = rough.height = h;
  const ctx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, h, 0, 0);
  bg.addColorStop(0.0, '#1e381d');
  bg.addColorStop(0.22, '#2d5228');
  bg.addColorStop(0.65, '#3b6a30');
  bg.addColorStop(0.92, '#5a843d');
  bg.addColorStop(1.0, '#725038'); // slightly toasted natural tip
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#6e6e6e'; // waxy living leaf sheen
  rctx.fillRect(0, 0, w, h);

  // Subtle parallel monocot veins
  const rand = seededRand(8412);
  for (let x = 10; x < w - 10; x += 4) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(130, 174, 90, 0.14)' : 'rgba(16, 36, 16, 0.16)';
    ctx.fillRect(x, 0, 1.5, h);
    bctx.fillStyle = rand() > 0.5 ? '#969696' : '#6c6c6c';
    bctx.fillRect(x, 0, 1.5, h);
    rctx.fillStyle = rand() > 0.5 ? '#5c5c5c' : '#808080';
    rctx.fillRect(x, 0, 1.5, h);
  }

  // Deep crimson-burgundy outer margin + warm pale gold-lime sub-stripe
  ctx.fillStyle = '#6c2426';
  ctx.fillRect(0, 0, 9, h);
  ctx.fillRect(w - 9, 0, 9, h);
  ctx.fillStyle = 'rgba(202, 186, 102, 0.52)';
  ctx.fillRect(9, 0, 5, h);
  ctx.fillRect(w - 14, 0, 5, h);

  // Raised center midrib
  ctx.fillStyle = 'rgba(165, 198, 118, 0.48)';
  ctx.fillRect(w * 0.5 - 3, 0, 6, h);
  bctx.fillStyle = '#dadada';
  bctx.fillRect(w * 0.5 - 3, 0, 6, h);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = anisotropy;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates authentic fine-grain semi-aniline matte black leather textures for ergonomic seat cushion
 */
export function createLeatherTextures(anisotropy: number): WoodTextureSet {
  const size = 256;
  const rand = seededRand(9317);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  actx.fillStyle = '#1b1d21';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#6c6c6c';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#8c8c8c'; // ~0.55 base satin leather roughness
  rctx.fillRect(0, 0, size, size);

  // Subtle organic hide tonal mottling (center slightly smoother/burnished from sitting)
  const wear = actx.createRadialGradient(size * 0.5, size * 0.52, 16, size * 0.5, size * 0.5, size * 0.48);
  wear.addColorStop(0, 'rgba(54,58,64,0.22)');
  wear.addColorStop(0.65, 'rgba(26,28,32,0.08)');
  wear.addColorStop(1, 'rgba(8,9,11,0.26)');
  actx.fillStyle = wear;
  actx.fillRect(0, 0, size, size);

  const wearR = rctx.createRadialGradient(size * 0.5, size * 0.52, 12, size * 0.5, size * 0.5, size * 0.46);
  wearR.addColorStop(0, 'rgba(110,110,110,0.45)'); // slightly glossier satin center
  wearR.addColorStop(1, 'rgba(182,182,182,0.35)');
  rctx.fillStyle = wearR;
  rctx.fillRect(0, 0, size, size);

  // Fine semi-aniline full-grain leather micro-pebble texture (fast fillRect, zero main-thread ellipse stall)
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 1.0 + rand() * 1.4;
    const ry = 0.9 + rand() * 1.3;
    const hi = rand() > 0.4;

    actx.fillStyle = hi ? `rgba(46,50,56,${0.08 + rand() * 0.09})` : `rgba(12,14,17,${0.12 + rand() * 0.1})`;
    actx.fillRect(x, y, rx, ry);

    bctx.fillStyle = hi ? `rgba(154,154,154,${0.18 + rand() * 0.16})` : `rgba(74,74,74,${0.2 + rand() * 0.16})`;
    bctx.fillRect(x, y, rx, ry);

    rctx.fillStyle = hi ? 'rgba(132,132,132,0.16)' : 'rgba(176,176,176,0.18)';
    rctx.fillRect(x, y, rx, ry);
  }

  // Subtle organic comfort creases radiating near center and bolsters
  actx.strokeStyle = 'rgba(8,10,12,0.18)';
  bctx.strokeStyle = 'rgba(56,56,56,0.32)';
  actx.lineWidth = 1.4;
  bctx.lineWidth = 1.6;
  for (let c = 0; c < 26; c++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const len = 22 + rand() * 52;
    const a = (rand() - 0.5) * 0.4;
    actx.beginPath();
    actx.moveTo(sx, sy);
    actx.quadraticCurveTo(sx + Math.cos(a) * len * 0.5, sy + Math.sin(a) * len * 0.5 + 3, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    actx.stroke();
    bctx.beginPath();
    bctx.moveTo(sx, sy);
    bctx.quadraticCurveTo(sx + Math.cos(a) * len * 0.5, sy + Math.sin(a) * len * 0.5 + 3, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    bctx.stroke();
  }

  return {
    map: finalizeTexture(albedo, 1.5, 1.5, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1.5, 1.5, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 1.5, 1.5, false, anisotropy)
  };
}

/**
 * Subtle micro-stipple texture for molded glass-filled nylon & anodized polymer chair parts
 */
export function createPolymerStippleTextures(anisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const rand = seededRand(3344);
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  bump.width = rough.width = size;
  bump.height = rough.height = size;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#868686';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 96 + Math.floor(rand() * 68);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
    const rv = 94 + Math.floor(rand() * 76);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 2, 2);
  }

  return {
    bumpMap: finalizeTexture(bump, 4, 4, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 4, 4, false, anisotropy)
  };
}

/**
 * Photorealistic aged Tuscan terracotta clay PBR texture with mineral efflorescence & wheel-thrown ridges
 */
export function createTerracottaTextures(anisotropy: number): WoodTextureSet {
  const size = 256;
  const rand = seededRand(4129);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  // Sun-baked natural clay vertical variation (slightly darker damp lower base)
  const baseGrad = actx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#b57655');
  baseGrad.addColorStop(0.35, '#a66848');
  baseGrad.addColorStop(0.78, '#8d5338');
  baseGrad.addColorStop(1.0, '#6e402a');
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  // Wheel-thrown horizontal lathe ridges
  for (let y = 0; y < size; y += 5) {
    const a = 0.03 + rand() * 0.05;
    actx.fillStyle = rand() > 0.5 ? `rgba(245,212,186,${a})` : `rgba(60,30,18,${a})`;
    actx.fillRect(0, y, size, 2.5);
    bctx.fillStyle = rand() > 0.5 ? 'rgba(165,165,165,0.28)' : 'rgba(90,90,90,0.28)';
    bctx.fillRect(0, y, size, 2.5);
  }

  // Pale chalky calcium salt efflorescence blooming organically on aged clay
  for (let i = 0; i < 48; i++) {
    const cx = rand() * size;
    const cy = size * (0.28 + rand() * 0.68);
    const rx = 18 + rand() * 54;
    const ry = 8 + rand() * 24;
    const eg = actx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    eg.addColorStop(0, `rgba(222,208,192,${0.09 + rand() * 0.14})`);
    eg.addColorStop(1, 'rgba(222,208,192,0)');
    actx.fillStyle = eg;
    actx.beginPath();
    actx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    actx.fill();

    rctx.fillStyle = 'rgba(250,250,250,0.25)';
    rctx.beginPath();
    rctx.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
    rctx.fill();
  }

  // Fine mineral grit & tiny clay pores
  for (let i = 0; i < 800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const light = rand() > 0.55;
    actx.fillStyle = light ? 'rgba(228,186,154,0.16)' : 'rgba(64,34,20,0.22)';
    actx.fillRect(x, y, r, r);
    bctx.fillStyle = light ? 'rgba(170,170,170,0.22)' : 'rgba(55,55,55,0.32)';
    bctx.fillRect(x, y, r, r);
  }

  return {
    map: finalizeTexture(albedo, 2, 1, true, anisotropy),
    bumpMap: finalizeTexture(bump, 2, 1, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 2, 1, false, anisotropy)
  };
}

/**
 * Generates deeply furrowed silvery-grey ancient Mediterranean olive bark PBR textures
 */
export function createBarkTextures(anisotropy: number): WoodTextureSet {
  const size = 512;
  const rand = seededRand(6421);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  actx.fillStyle = '#6c6558';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e6e6e6';
  rctx.fillRect(0, 0, size, size);

  // Twisted vertical bark fissures characteristic of old olive trunks
  for (let i = 0; i < 190; i++) {
    const x0 = rand() * size;
    const isCrevice = rand() > 0.42;
    const lw = isCrevice ? 1.5 + rand() * 5.2 : 2 + rand() * 6;
    actx.strokeStyle = isCrevice
      ? `rgba(48,43,36,${0.25 + rand() * 0.4})`
      : `rgba(148,142,128,${0.18 + rand() * 0.25})`;
    actx.lineWidth = lw;
    actx.beginPath();
    actx.moveTo(x0, 0);
    const wave1 = (rand() - 0.5) * 28;
    const wave2 = (rand() - 0.5) * 28;
    actx.bezierCurveTo(x0 + wave1, size * 0.35, x0 + wave2, size * 0.7, x0 + (rand() - 0.5) * 18, size);
    actx.stroke();

    bctx.strokeStyle = isCrevice ? 'rgba(26,26,26,0.55)' : 'rgba(218,218,218,0.42)';
    bctx.lineWidth = lw;
    bctx.stroke();

    rctx.strokeStyle = isCrevice ? '#f8f8f8' : '#c8c8c8';
    rctx.lineWidth = lw;
    rctx.stroke();
  }

  // Subtle pale sage lichen patches
  for (let l = 0; l < 24; l++) {
    const lx = rand() * size;
    const ly = rand() * size;
    const lr = 6 + rand() * 14;
    actx.fillStyle = 'rgba(154,162,138,0.16)';
    actx.beginPath();
    actx.ellipse(lx, ly, lr, lr * 0.7, rand() * Math.PI, 0, Math.PI * 2);
    actx.fill();
  }

  return {
    map: finalizeTexture(albedo, 1, 2.5, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1, 2.5, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 1, 2.5, false, anisotropy)
  };
}

/**
 * Generates authentic ringed Dracaena marginata woody cane texture with diagonal leaf-scar rings
 */
export function createDracaenaBarkTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rand = seededRand(7205);
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  actx.fillStyle = '#756654';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Characteristic chevron leaf-scar rings stacked up the cane
  for (let y = 0; y < size; y += 11) {
    actx.strokeStyle = 'rgba(46,38,30,0.48)';
    actx.lineWidth = 2.2;
    actx.beginPath();
    actx.moveTo(0, y);
    actx.quadraticCurveTo(size * 0.5, y + (rand() > 0.5 ? 5 : -4), size, y);
    actx.stroke();

    actx.strokeStyle = 'rgba(166,152,130,0.34)';
    actx.lineWidth = 1.6;
    actx.beginPath();
    actx.moveTo(0, y + 2.4);
    actx.quadraticCurveTo(size * 0.5, y + 2.4 + (rand() > 0.5 ? 5 : -4), size, y + 2.4);
    actx.stroke();

    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 2.4;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.quadraticCurveTo(size * 0.5, y + 3, size, y);
    bctx.stroke();

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 1.8;
    bctx.beginPath();
    bctx.moveTo(0, y + 2.6);
    bctx.quadraticCurveTo(size * 0.5, y + 5.6, size, y + 2.6);
    bctx.stroke();
  }

  return {
    map: finalizeTexture(albedo, 1, 3, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1, 3, false, anisotropy)
  };
}

/**
 * Generates realistic single 3D curved lanceolate Olive leaf geometry (with petiole, arch & V-fold midrib)
 * Designed for THREE.InstancedMesh (zero billboard planes!)
 */
export function createOliveLeafBladeGeometry(): THREE.BufferGeometry {
  const w = 0.025;
  const len = 0.078;
  // Lean 2x2 grid? No, 1x2 = 4 tris per leaf (5x faster than 2x5!) — keeps arched lanceolate curve
  const positions = new Float32Array([
    // base petiole vertex (0)
    0, 0, 0,
    // lower-mid left (1) & right (2)
    -w * 0.52, len * 0.42, 0.0052,
     w * 0.52, len * 0.42, 0.0052,
    // upper-mid left (3) & right (4)
    -w * 0.34, len * 0.78, 0.001,
     w * 0.34, len * 0.78, 0.001,
    // tapered tip (5)
    0, len, -0.014
  ]);
  const uvs = new Float32Array([
    0.5, 0.0,
    0.0, 0.42,
    1.0, 0.42,
    0.15, 0.78,
    0.85, 0.78,
    0.5, 1.0
  ]);
  const indices = [
    0, 2, 1,
    1, 2, 3,
    2, 4, 3,
    3, 4, 5
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates organic tapered variable-radius tubular branch geometry along a 3D CatmullRomCurve3
 * with subtle radial fluting/gnarl variation for ancient olive trunks and ringed canes.
 */
export function createTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 14,
  radialSegments = 8,
  gnarlAmp = 0.0,
  gnarlFreq = 3.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.82));
    // Root flare swell near bottom 12%
    const flare = t < 0.14 ? (1 - t / 0.14) ** 2 * radiusStart * 0.55 : 0;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const flute = gnarlAmp > 0 ? Math.sin(theta * gnarlFreq + t * 5.2) * gnarlAmp * (1 - t * 0.65) : 0;
      const r = Math.max(0.002, baseR + flare + baseR * flute);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      n.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();

      positions.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      uvs.push(u, t * 2.0);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic sculpted ergonomic leather saddle seat cushion geometry
 * with thigh bolsters, recessed pelvis cradle, chamfered rear taper & waterfall front lip
 */
export function createContouredSeatGeometry(w = 0.525, d = 0.485, h = 0.088): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 24, 6, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / (w * 0.5); // -1..1 left/right
    const nz = z / (d * 0.5); // -1 front edge .. +1 rear edge
    const ny = y / (h * 0.5); // -1 bottom .. +1 top

    // Organic rounded squircle planform (slightly narrower rear, generous rounded front corners)
    const cornerPow = nz < 0 ? 4.2 : 3.2;
    const cornerPull = Math.pow(Math.abs(nx), cornerPow) * Math.pow(Math.abs(nz), cornerPow);
    const rearTaper = nz > 0 ? 1 - nz * 0.08 : 1.0;
    const sx = x * rearTaper * (1 - cornerPull * 0.14);
    const sz = z * (1 - cornerPull * 0.12);

    // Rounded pillow cross-section edge roll (smooth leather bolster wrapping downward)
    const edgeDist = Math.max(0, Math.sqrt(nx * nx * 0.78 + nz * nz * 0.78) - 0.58) / 0.56;
    const pillowRoll = ny > 0 ? -Math.pow(edgeDist, 2.2) * h * 0.34 : Math.pow(edgeDist, 2.2) * h * 0.22;

    // Ergonomic saddle: raised side bolsters, dipped central seat pocket, subtle leg divider ridge
    const bolster = Math.pow(Math.abs(nx), 2.1) * 0.015 * (1 - Math.max(0, -nz - 0.65) * 2.2);
    const pelvisPocket = -0.014 * Math.exp(-(nx * nx * 2.8 + (nz - 0.18) * (nz - 0.18) * 3.2));
    const frontWaterfall = nz < -0.45 ? -Math.pow((-nz - 0.45) / 0.55, 2.15) * 0.044 : 0;

    // Apply subtle bolster/cradle primarily to upper cushion face so underside mates flush to seat shell
    const topWeight = Math.max(0, (ny + 1) * 0.5);
    const sy = y + pillowRoll + (bolster + pelvisPocket) * topWeight + frontWaterfall * (0.45 + 0.55 * topWeight);

    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic single Olive (Olea europaea) leaf PBR textures (midrib, silvery-sage mottling, subtle veins)
 */
export function createOliveLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = w;
  albedo.height = bump.height = rough.height = h;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  const grad = actx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, '#627a57');
  grad.addColorStop(0.24, '#7d9573');
  grad.addColorStop(0.47, '#89a17e');
  grad.addColorStop(0.5, '#c4d1b6');
  grad.addColorStop(0.53, '#89a17e');
  grad.addColorStop(0.76, '#718967');
  grad.addColorStop(1.0, '#5a7050');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, w, h);

  // Subtle tip-to-base color shift (brighter younger tip)
  const vGrad = actx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(202, 222, 168, 0.28)');
  vGrad.addColorStop(0.65, 'rgba(120, 140, 110, 0.0)');
  vGrad.addColorStop(1, 'rgba(55, 70, 48, 0.24)');
  actx.fillStyle = vGrad;
  actx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#8c8c8c';
  rctx.fillRect(0, 0, w, h);

  // Crisp raised pale central midrib
  bctx.strokeStyle = '#d4d4d4';
  bctx.lineWidth = 5;
  bctx.beginPath();
  bctx.moveTo(w / 2, h);
  bctx.lineTo(w / 2, 0);
  bctx.stroke();

  rctx.strokeStyle = '#b4b4b4';
  rctx.lineWidth = 6;
  rctx.beginPath();
  rctx.moveTo(w / 2, h);
  rctx.lineTo(w / 2, 0);
  rctx.stroke();

  // Subtle organic speckles & lateral veins
  const rand = seededRand(8123);
  for (let y = 16; y < h - 12; y += 16) {
    actx.strokeStyle = 'rgba(208, 220, 196, 0.22)';
    actx.lineWidth = 1.4;
    bctx.strokeStyle = 'rgba(190,190,190,0.4)';
    bctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      actx.beginPath();
      actx.moveTo(w / 2, y);
      actx.quadraticCurveTo(w / 2 + s * w * 0.26, y - 6, w / 2 + s * w * 0.48, y - 18);
      actx.stroke();
      bctx.beginPath();
      bctx.moveTo(w / 2, y);
      bctx.quadraticCurveTo(w / 2 + s * w * 0.26, y - 6, w / 2 + s * w * 0.48, y - 18);
      bctx.stroke();
    }
  }
  for (let i = 0; i < 40; i++) {
    actx.fillStyle = rand() > 0.5 ? 'rgba(215, 228, 204, 0.08)' : 'rgba(50, 68, 42, 0.08)';
    actx.beginPath();
    actx.arc(rand() * w, rand() * h, 4 + rand() * 8, 0, Math.PI * 2);
    actx.fill();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = anisotropy;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = anisotropy;
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates lush glossy Bird of Paradise (Strelitzia nicolai) paddle leaf PBR textures
 * with crisp central midrib, fine parallel pinnate venation, and natural subtle wind-splits.
 */
export function createBirdOfParadiseLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  albedo.width = bump.width = rough.width = alpha.width = w;
  albedo.height = bump.height = rough.height = alpha.height = h;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;

  // Rich glossy tropical emerald-to-olive gradient
  const grad = actx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, '#1f4421');
  grad.addColorStop(0.18, '#2d622b');
  grad.addColorStop(0.45, '#357131');
  grad.addColorStop(0.5, '#729c53');
  grad.addColorStop(0.55, '#336c2e');
  grad.addColorStop(0.82, '#285826');
  grad.addColorStop(1.0, '#1b3d1d');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, w, h);

  const lGrad = actx.createLinearGradient(0, 0, 0, h);
  lGrad.addColorStop(0.0, 'rgba(138, 178, 72, 0.28)');
  lGrad.addColorStop(0.45, 'rgba(40, 80, 35, 0.0)');
  lGrad.addColorStop(1.0, 'rgba(18, 38, 18, 0.34)');
  actx.fillStyle = lGrad;
  actx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  // Waxy lower roughness across leaf face
  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, w, h);

  // Clean smooth paddle leaf alpha silhouette
  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, w, h);
  alctx.fillStyle = '#ffffff';
  alctx.beginPath();
  alctx.moveTo(w * 0.5, h * 0.99);
  alctx.bezierCurveTo(w * 0.16, h * 0.94, w * 0.02, h * 0.72, w * 0.03, h * 0.42);
  alctx.bezierCurveTo(w * 0.04, h * 0.18, w * 0.25, h * 0.025, w * 0.5, h * 0.01);
  alctx.bezierCurveTo(w * 0.75, h * 0.025, w * 0.96, h * 0.18, w * 0.97, h * 0.42);
  alctx.bezierCurveTo(w * 0.98, h * 0.72, w * 0.84, h * 0.94, w * 0.5, h * 0.99);
  alctx.closePath();
  alctx.fill();

  // Authentic wind-split notches (2 subtle natural splits on side margin)
  alctx.globalCompositeOperation = 'destination-out';
  alctx.fillStyle = '#000000';
  const cuts = [
    { side: -1, y: h * 0.33, len: w * 0.28 },
    { side: 1, y: h * 0.54, len: w * 0.24 },
    { side: -1, y: h * 0.68, len: w * 0.16 }
  ];
  cuts.forEach(c => {
    alctx.beginPath();
    if (c.side < 0) {
      alctx.moveTo(0, c.y - 4);
      alctx.quadraticCurveTo(c.len * 0.55, c.y + 4, c.len, c.y + 16);
      alctx.quadraticCurveTo(c.len * 0.55, c.y + 9, 0, c.y + 5);
    } else {
      alctx.moveTo(w, c.y - 4);
      alctx.quadraticCurveTo(w - c.len * 0.55, c.y + 4, w - c.len, c.y + 16);
      alctx.quadraticCurveTo(w - c.len * 0.55, c.y + 9, w, c.y + 5);
    }
    alctx.closePath();
    alctx.fill();
  });
  alctx.globalCompositeOperation = 'source-over';

  // Crisp parallel pinnate lateral venation characteristic of Strelitzia
  const rand = seededRand(4481);
  for (let y = 14; y < h - 18; y += 5.5) {
    const bright = 0.08 + rand() * 0.09;
    actx.strokeStyle = rand() > 0.3 ? `rgba(148, 194, 102, ${bright.toFixed(2)})` : `rgba(16, 42, 16, ${(bright * 1.1).toFixed(2)})`;
    actx.lineWidth = 1.25;
    bctx.strokeStyle = rand() > 0.5 ? '#9f9f9f' : '#686868';
    bctx.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      actx.beginPath();
      actx.moveTo(w * 0.5, y);
      actx.quadraticCurveTo(w * 0.5 + s * w * 0.25, y - 4, w * 0.5 + s * w * 0.49, y - 13);
      actx.stroke();
      bctx.beginPath();
      bctx.moveTo(w * 0.5, y);
      bctx.quadraticCurveTo(w * 0.5 + s * w * 0.25, y - 4, w * 0.5 + s * w * 0.49, y - 13);
      bctx.stroke();
    }
  }

  // Prominent pale yellow-green central midrib
  const midGrad = actx.createLinearGradient(w * 0.46, 0, w * 0.54, 0);
  midGrad.addColorStop(0, 'rgba(62, 112, 46, 0)');
  midGrad.addColorStop(0.5, 'rgba(154, 190, 98, 0.92)');
  midGrad.addColorStop(1, 'rgba(62, 112, 46, 0)');
  actx.fillStyle = midGrad;
  actx.fillRect(w * 0.46, 0, w * 0.08, h);

  bctx.fillStyle = '#ececec';
  bctx.fillRect(w * 0.485, 0, w * 0.03, h);
  rctx.fillStyle = '#929292';
  rctx.fillRect(w * 0.475, 0, w * 0.05, h);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = anisotropy;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.anisotropy = anisotropy;
  return { map, bumpMap, roughnessMap, alphaMap };
}

/**
 * Generates curved sculpted opaque 3D Bird of Paradise (Strelitzia nicolai) paddle leaf blade
 * shaped directly via vertex envelope (zero alphaTest overdraw, crisp edges, seamless petiole collar!).
 */
export function createBirdOfParadiseLeafGeometry(width = 0.28, length = 0.64): THREE.BufferGeometry {
  const segX = 4;
  const segY = 8;
  const geo = new THREE.PlaneGeometry(width, length, segX, segY);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5); // -1..1
    const ny = Math.max(0, Math.min(1, y / length)); // 0 (base at petiole tip) .. 1 (apex)

    // Authentic Strelitzia oblong-paddle width envelope:
    // Narrow collar attaching flush to petiole -> broad rounded lower shoulder -> full oblong blade -> smooth tapered tip
    let env: number;
    if (ny < 0.08) {
      env = 0.055 + (ny / 0.08) * 0.42;
    } else if (ny < 0.24) {
      env = 0.475 + Math.sin(((ny - 0.08) / 0.16) * Math.PI * 0.5) * 0.505;
    } else if (ny < 0.72) {
      env = 0.98 + Math.sin(((ny - 0.24) / 0.48) * Math.PI) * 0.06;
    } else {
      const t = (ny - 0.72) / 0.28;
      env = Math.cos(t * Math.PI * 0.5) * 0.98;
    }
    const sx = x * env;

    // Slight natural margin curl & pronounced V-fold along midrib (catches real specular sky highlight!)
    const vFold = Math.abs(nx) * 0.036 * env * Math.sin(Math.pow(ny, 0.72) * Math.PI * 0.96);
    const edgeDroop = Math.pow(Math.abs(nx), 2.4) * -0.018 * env;
    // Graceful botanical arch curving forward & downward toward tip
    const arch = Math.sin(ny * Math.PI * 0.65) * 0.042 - Math.pow(ny, 2.05) * 0.24;
    // Gentle organic wind ripple along outer margins (never boxy/plastic!)
    const ripple = Math.sin(ny * Math.PI * 4.2 + nx * 1.1) * 0.008 * Math.abs(nx) * env;
    // Slight natural longitudinal foreshortening as leaf arches downward
    const sy = y - Math.pow(ny, 2.4) * 0.055;

    pos.setXYZ(i, sx, sy, vFold + edgeDroop + arch + ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates compact opaque 3D curved heart/3-lobed English Ivy leaf geometry (zero alphaTest!)
 * Only 10 triangles per leaf — ultra-fast InstancedMesh rendering with crisp natural silhouette.
 */
export function createHeartIvyLeafGeometry(size = 0.068): THREE.BufferGeometry {
  const hs = size * 0.5;
  const positions = new Float32Array([
    // 0: center midrib vein anchor
    0, 0, -0.002,
    // 1: stem notch base
    0, -hs * 0.42, 0.002,
    // 2: bottom-right lobe
    hs * 0.58, -hs * 0.64, 0.006,
    // 3: outer-right lobe tip
    hs * 0.96, -hs * 0.04, 0.009,
    // 4: upper-right shoulder
    hs * 0.48, hs * 0.46, 0.004,
    // 5: apex pointed tip
    0, hs * 1.02, -0.011,
    // 6: upper-left shoulder
    -hs * 0.48, hs * 0.46, 0.004,
    // 7: outer-left lobe tip
    -hs * 0.96, -hs * 0.04, 0.009,
    // 8: bottom-left lobe
    -hs * 0.58, -hs * 0.64, 0.006
  ]);
  const uvs = new Float32Array([
    0.5, 0.5,
    0.5, 0.25,
    0.78, 0.14,
    0.96, 0.48,
    0.74, 0.72,
    0.5, 0.98,
    0.26, 0.72,
    0.04, 0.48,
    0.22, 0.14
  ]);
  const indices = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 5,
    0, 5, 6,
    0, 6, 7,
    0, 7, 8,
    0, 8, 1
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic 3-lobed cascading English Ivy (Hedera helix) leaf PBR textures
 */
export function createIvyLeafTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const s = 128;
  const albedo = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = alpha.width = bump.width = s;
  albedo.height = alpha.height = bump.height = s;
  const actx = albedo.getContext('2d')!;
  const alctx = alpha.getContext('2d')!;
  const bctx = bump.getContext('2d')!;

  actx.fillStyle = '#2d5827';
  actx.fillRect(0, 0, s, s);
  const rGrad = actx.createRadialGradient(s * 0.5, s * 0.62, 6, s * 0.5, s * 0.52, s * 0.55);
  rGrad.addColorStop(0, '#4f823b');
  rGrad.addColorStop(0.55, '#35662d');
  rGrad.addColorStop(1, '#1e3e1b');
  actx.fillStyle = rGrad;
  actx.fillRect(0, 0, s, s);

  alctx.fillStyle = '#000000';
  alctx.fillRect(0, 0, s, s);
  alctx.fillStyle = '#ffffff';
  alctx.beginPath();
  alctx.moveTo(s * 0.5, s * 0.06); // center tip
  alctx.quadraticCurveTo(s * 0.62, s * 0.36, s * 0.92, s * 0.44); // right lobe
  alctx.quadraticCurveTo(s * 0.80, s * 0.66, s * 0.72, s * 0.88);
  alctx.quadraticCurveTo(s * 0.56, s * 0.84, s * 0.5, s * 0.74); // base notch
  alctx.quadraticCurveTo(s * 0.44, s * 0.84, s * 0.28, s * 0.88);
  alctx.quadraticCurveTo(s * 0.20, s * 0.66, s * 0.08, s * 0.44); // left lobe
  alctx.quadraticCurveTo(s * 0.38, s * 0.36, s * 0.5, s * 0.06);
  alctx.closePath();
  alctx.fill();

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);

  // Characteristic pale palmate veins
  actx.strokeStyle = 'rgba(176, 206, 134, 0.72)';
  actx.lineWidth = 2.2;
  bctx.strokeStyle = '#c8c8c8';
  bctx.lineWidth = 2.6;
  const tips = [
    [s * 0.5, s * 0.14],
    [s * 0.84, s * 0.48],
    [s * 0.16, s * 0.48],
    [s * 0.68, s * 0.80],
    [s * 0.32, s * 0.80]
  ];
  tips.forEach(([tx, ty]) => {
    actx.beginPath();
    actx.moveTo(s * 0.5, s * 0.68);
    actx.lineTo(tx, ty);
    actx.stroke();
    bctx.beginPath();
    bctx.moveTo(s * 0.5, s * 0.68);
    bctx.lineTo(tx, ty);
    bctx.stroke();
  });

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const alphaMap = new THREE.CanvasTexture(alpha);
  alphaMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = anisotropy;
  return { map, alphaMap, bumpMap };
}

/**
 * Generates linear micro-brushed satin die-cast aluminum PBR textures for the ergonomic chair frame & base.
 * Visually sharper than flat anodized metal AND faster than shader-heavy anisotropic MeshPhysicalMaterial.
 */
export function createBrushedAluminumTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const s = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = s;
  albedo.height = bump.height = rough.height = s;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  actx.fillStyle = '#c8cfd6';
  actx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#404040';
  rctx.fillRect(0, 0, s, s);

  const rand = seededRand(9907);
  for (let y = 0; y < s; y++) {
    const shade = 186 + Math.floor(rand() * 34);
    actx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
    actx.fillRect(0, y, s, 1);
    const bv = 108 + Math.floor(rand() * 44);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, s, 1);
    const rv = 48 + Math.floor(rand() * 36);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, s, 1);
  }

  const setup = (t: THREE.CanvasTexture, isColor: boolean) => {
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = anisotropy;
    return t;
  };
  return {
    map: setup(new THREE.CanvasTexture(albedo), true),
    bumpMap: setup(new THREE.CanvasTexture(bump), false),
    roughnessMap: setup(new THREE.CanvasTexture(rough), false)
  };
}

/**
 * Generates architectural board-formed / honed limestone concrete facade textures
 * with crisp horizontal panel reveal seams, tie-rod form holes, micro-pitting,
 * and subtle vertical rain-weathering for photorealistic exterior balcony walls.
 */
export function createBoardFormedConcreteTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const s = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = s;
  albedo.height = bump.height = rough.height = s;
  const actx = albedo.getContext('2d')!;
  const bctx = bump.getContext('2d')!;
  const rctx = rough.getContext('2d')!;

  const rand = seededRand(4409);

  // Warm honed architectural limestone-concrete base tone (realistic urban facade, never flat grey)
  actx.fillStyle = '#c5bfb5';
  actx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#8a8a8a';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#d6d6d6';
  rctx.fillRect(0, 0, s, s);

  // Subtle horizontal board-formed courses & per-band mineral variation
  const bands = 8;
  const bh = s / bands;
  for (let i = 0; i < bands; i++) {
    const y = i * bh;
    const delta = Math.round((rand() - 0.5) * 18);
    const r = 194 + delta;
    const g = 188 + delta;
    const b = 178 + delta;
    actx.fillStyle = `rgb(${r},${g},${b})`;
    actx.fillRect(0, y, s, bh);

    // Subtle organic wood-form grain lines impressed into concrete
    for (let gy = 0; gy < bh; gy += 2) {
      const a = 0.025 + rand() * 0.04;
      actx.fillStyle = rand() > 0.5 ? `rgba(70,64,58,${a})` : `rgba(240,235,225,${a * 0.7})`;
      actx.fillRect(0, y + gy, s, 1);
      const bv = 122 + Math.round((rand() - 0.5) * 28);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y + gy, s, 1);
    }

    // Crisp recessed formwork seam line
    actx.fillStyle = 'rgba(58,52,46,0.42)';
    actx.fillRect(0, y, s, 2);
    actx.fillStyle = 'rgba(245,240,232,0.22)';
    actx.fillRect(0, y + 2, s, 1.5);
    bctx.fillStyle = '#2a2a2a';
    bctx.fillRect(0, y, s, 2.5);
    rctx.fillStyle = '#ececec';
    rctx.fillRect(0, y, s, 2.5);

    // Authentic recessed tie-rod cone holes (2 per horizontal plank band)
    for (const tx of [s * 0.25, s * 0.75]) {
      const cx = tx + (rand() - 0.5) * 4;
      const cy = y + bh * 0.5;
      actx.fillStyle = 'rgba(42,38,34,0.58)';
      actx.beginPath();
      actx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      actx.fill();
      actx.fillStyle = 'rgba(92,86,80,0.28)';
      actx.beginPath();
      actx.arc(cx, cy + 5, 6.5, 0, Math.PI * 2);
      actx.fill();
      bctx.fillStyle = '#181818';
      bctx.beginPath();
      bctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Vertical architectural expansion joint
  for (const vx of [0, s / 2]) {
    actx.fillStyle = 'rgba(52,48,44,0.34)';
    actx.fillRect(vx, 0, 2, s);
    bctx.fillStyle = '#323232';
    bctx.fillRect(vx, 0, 2, s);
  }

  // Fine mineral pitting & subtle vertical atmospheric rain streaks
  for (let p = 0; p < 450; p++) {
    const px = rand() * s;
    const py = rand() * s;
    const pr = 0.6 + rand() * 1.6;
    const dark = rand() > 0.38;
    actx.fillStyle = dark ? 'rgba(65,60,55,0.14)' : 'rgba(248,244,238,0.12)';
    actx.fillRect(px, py, pr, pr);
    bctx.fillStyle = dark ? '#585858' : '#b2b2b2';
    bctx.fillRect(px, py, pr, pr);
  }
  for (let w = 0; w < 18; w++) {
    const wx = rand() * s;
    const wh = 40 + rand() * 180;
    const sg = actx.createLinearGradient(0, 0, 0, wh);
    sg.addColorStop(0, `rgba(52,48,44,${(0.05 + rand() * 0.08).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(52,48,44,0)');
    actx.fillStyle = sg;
    actx.fillRect(wx, 0, 2 + rand() * 6, wh);
  }

  return {
    map: finalizeTexture(albedo, 1.8, 1.8, true, anisotropy),
    bumpMap: finalizeTexture(bump, 1.8, 1.8, false, anisotropy),
    roughnessMap: finalizeTexture(rough, 1.8, 1.8, false, anisotropy)
  };
}
