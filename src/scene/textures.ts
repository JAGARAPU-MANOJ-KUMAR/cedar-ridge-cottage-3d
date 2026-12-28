import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    isColor = true,
    repeat = [1, 1] as [number, number],
    anisotropy = 4,
    wrap = THREE.RepeatWrapping as THREE.Wrapping,
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a real tangent-space PBR Normal Map from a grayscale height canvas
 * using a 3x3 Sobel convolution kernel. Gives crisp directional specular relief
 * on terracotta clay tiles, stucco plaster, pavers, oak flooring, and cedar planks.
 */
function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const i = (y * w + x) * 4;
      dst[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export interface TextureBundle {
  stuccoMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  stuccoNormal: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  terracottaBump: THREE.CanvasTexture;
  terracottaNormal: THREE.CanvasTexture;
  shingleMap: THREE.CanvasTexture;
  shingleBump: THREE.CanvasTexture;
  shingleNormal: THREE.CanvasTexture;
  paverMap: THREE.CanvasTexture;
  paverBump: THREE.CanvasTexture;
  paverNormal: THREE.CanvasTexture;
  oakFloorMap: THREE.CanvasTexture;
  oakFloorBump: THREE.CanvasTexture;
  oakFloorNormal: THREE.CanvasTexture;
  porchDeckMap: THREE.CanvasTexture;
  porchDeckBump: THREE.CanvasTexture;
  porchDeckNormal: THREE.CanvasTexture;
  tileFloorMap: THREE.CanvasTexture;
  tileFloorBump: THREE.CanvasTexture;
  tileFloorNormal: THREE.CanvasTexture;
  showerMosaicMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  foliageMap: THREE.CanvasTexture;
  foliageNormal: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
  woodGrainMap: THREE.CanvasTexture;
  artworkLivingMap: THREE.CanvasTexture;
  artworkBedroomMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  all: THREE.Texture[];
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };
  const aniso = Math.min(maxAnisotropy || 4, 8);

  // 1. Subtle architectural stucco (neutral luminance so finish tint colors multiply cleanly)
  const [stC, stCtx] = makeCanvas(512, 512);
  const [stBC, stBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(101);
    stCtx.fillStyle = '#eceae7';
    stCtx.fillRect(0, 0, 512, 512);
    stBCtx.fillStyle = '#808080';
    stBCtx.fillRect(0, 0, 512, 512);

    // Broad soft plaster mottling
    for (let i = 0; i < 420; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 14 + rng() * 44;
      const v = Math.floor(224 + rng() * 24);
      stCtx.fillStyle = `rgba(${v},${v},${v},0.09)`;
      stCtx.beginPath();
      stCtx.arc(x, y, r, 0, Math.PI * 2);
      stCtx.fill();

      const bv = Math.floor(110 + rng() * 38);
      stBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
      stBCtx.beginPath();
      stBCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      stBCtx.fill();
    }
    // Fine sand grain
    for (let i = 0; i < 6500; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const s = 1 + rng() * 1.8;
      const light = rng() > 0.5;
      stCtx.fillStyle = light ? 'rgba(255,255,255,0.12)' : 'rgba(130,125,118,0.1)';
      stCtx.fillRect(x, y, s, s);
      stBCtx.fillStyle = light ? 'rgba(210,210,210,0.28)' : 'rgba(65,65,65,0.28)';
      stBCtx.fillRect(x, y, s, s);
    }
  }
  const stuccoMap = track(finalizeTexture(stC, { isColor: true, repeat: [2, 2], anisotropy: aniso }));
  const stuccoBump = track(finalizeTexture(stBC, { isColor: false, repeat: [2, 2], anisotropy: aniso }));
  const stuccoNormal = track(finalizeTexture(heightCanvasToNormalCanvas(stBC, 1.8), { isColor: false, repeat: [2, 2], anisotropy: aniso }));

  // 2. Terracotta Spanish clay roof tiles (matches warm salmon/cedar-brown roof in photo)
  const [tcC, tcCtx] = makeCanvas(512, 512);
  const [tcBC, tcBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(202);
    tcCtx.fillStyle = '#8b5742';
    tcCtx.fillRect(0, 0, 512, 512);
    tcBCtx.fillStyle = '#202020';
    tcBCtx.fillRect(0, 0, 512, 512);

    const cols = 16;
    const rows = 10;
    const cw = 512 / cols;
    const rh = 512 / rows;

    const palette = [
      '#c57c5e',
      '#b76e53',
      '#d18c6e',
      '#aa634a',
      '#cb8567',
      '#b16b51',
      '#bc7559',
      '#9d5c45',
    ];

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const base = palette[Math.floor(rng() * palette.length)];

        // Barrel tile horizontal gradient (rounded highlight down center)
        const g = tcCtx.createLinearGradient(x, y, x + cw, y);
        g.addColorStop(0.0, '#6e3e2d');
        g.addColorStop(0.22, base);
        g.addColorStop(0.5, '#df9e7f');
        g.addColorStop(0.78, base);
        g.addColorStop(1.0, '#5a3224');

        tcCtx.fillStyle = g;
        tcCtx.fillRect(x, y, cw, rh - 2);

        // Subtle weathering tint variation
        tcCtx.fillStyle = `rgba(90,50,35,${(rng() * 0.16).toFixed(2)})`;
        tcCtx.fillRect(x, y, cw, rh - 2);

        // Overlapping bottom shadow lip of each tile row
        const lg = tcCtx.createLinearGradient(0, y + rh - 10, 0, y + rh);
        lg.addColorStop(0, 'rgba(40,18,12,0)');
        lg.addColorStop(1, 'rgba(38,18,10,0.68)');
        tcCtx.fillStyle = lg;
        tcCtx.fillRect(x, y + rh - 10, cw, 10);

        // Subtle top bevel highlight
        tcCtx.fillStyle = 'rgba(255,220,196,0.16)';
        tcCtx.fillRect(x + 2, y + 1, cw - 4, 2);

        // Bump map barrel arch
        const bg = tcBCtx.createLinearGradient(x, y, x + cw, y);
        bg.addColorStop(0.0, '#1e1e1e');
        bg.addColorStop(0.25, '#8a8a8a');
        bg.addColorStop(0.5, '#efefef');
        bg.addColorStop(0.75, '#8a8a8a');
        bg.addColorStop(1.0, '#1e1e1e');
        tcBCtx.fillStyle = bg;
        tcBCtx.fillRect(x, y, cw, rh - 2);

        tcBCtx.fillStyle = '#181818';
        tcBCtx.fillRect(x, y + rh - 4, cw, 4);
      }
    }
  }
  const terracottaMap = track(finalizeTexture(tcC, { isColor: true, repeat: [2.4, 1.8], anisotropy: aniso }));
  const terracottaBump = track(finalizeTexture(tcBC, { isColor: false, repeat: [2.4, 1.8], anisotropy: aniso }));
  const terracottaNormal = track(finalizeTexture(heightCanvasToNormalCanvas(tcBC, 3.6), { isColor: false, repeat: [2.4, 1.8], anisotropy: aniso }));

  // 3. Dimensional warm grey-taupe asphalt/slate shingles for the left gable roof
  const [shC, shCtx] = makeCanvas(512, 512);
  const [shBC, shBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(303);
    shCtx.fillStyle = '#5c534c';
    shCtx.fillRect(0, 0, 512, 512);
    shBCtx.fillStyle = '#404040';
    shBCtx.fillRect(0, 0, 512, 512);

    const rows = 14;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      let x = -(r % 2) * 32;
      while (x < 512) {
        const w = 52 + rng() * 38;
        const l = Math.floor(118 + rng() * 34);
        const warm = Math.floor(rng() * 14);
        shCtx.fillStyle = `rgb(${l + warm},${l + Math.floor(warm * 0.45)},${l - 4})`;
        shCtx.fillRect(x + 1, y + 1, w - 2, rh - 2);

        const bl = Math.floor(110 + rng() * 100);
        shBCtx.fillStyle = `rgb(${bl},${bl},${bl})`;
        shBCtx.fillRect(x + 1, y + 1, w - 2, rh - 2);

        // Course shadow
        shCtx.fillStyle = 'rgba(32,26,22,0.42)';
        shCtx.fillRect(x, y + rh - 4, w, 4);
        shBCtx.fillStyle = '#202020';
        shBCtx.fillRect(x, y + rh - 3, w, 3);
        x += w;
      }
    }
    // Mineral granule noise
    for (let i = 0; i < 4500; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      shCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(25,20,16,0.14)';
      shCtx.fillRect(x, y, 2, 2);
    }
  }
  const shingleMap = track(finalizeTexture(shC, { isColor: true, repeat: [2.2, 2.2], anisotropy: aniso }));
  const shingleBump = track(finalizeTexture(shBC, { isColor: false, repeat: [2.2, 2.2], anisotropy: aniso }));
  const shingleNormal = track(finalizeTexture(heightCanvasToNormalCanvas(shBC, 2.6), { isColor: false, repeat: [2.2, 2.2], anisotropy: aniso }));

  // 4. Interlocking grey-taupe stone pavers (matches front walkway & patio in photo)
  const [pvC, pvCtx] = makeCanvas(512, 512);
  const [pvBC, pvBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(404);
    pvCtx.fillStyle = '#5e5b55';
    pvCtx.fillRect(0, 0, 512, 512);
    pvBCtx.fillStyle = '#242424';
    pvBCtx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      let x = (r % 2) * -42;
      while (x < 512) {
        const w = 78 + Math.floor(rng() * 34);
        const shade = 132 + Math.floor(rng() * 44);
        const warm = Math.floor(rng() * 10);
        pvCtx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.65)},${shade - 4})`;
        pvCtx.fillRect(x + 3, y + 3, w - 6, rh - 6);

        // Soft stone texture speckles
        for (let s = 0; s < 18; s++) {
          const sx = x + 4 + rng() * (w - 8);
          const sy = y + 4 + rng() * (rh - 8);
          const sr = 2 + rng() * 5;
          pvCtx.fillStyle = rng() > 0.5 ? 'rgba(255,250,242,0.08)' : 'rgba(60,56,50,0.09)';
          pvCtx.beginPath();
          pvCtx.arc(sx, sy, sr, 0, Math.PI * 2);
          pvCtx.fill();
        }

        // Chamfered light top edge
        pvCtx.fillStyle = 'rgba(255,252,248,0.16)';
        pvCtx.fillRect(x + 4, y + 3, w - 8, 2);

        const bh = 165 + Math.floor(rng() * 50);
        pvBCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        pvBCtx.fillRect(x + 3, y + 3, w - 6, rh - 6);
        x += w;
      }
    }
  }
  const paverMap = track(finalizeTexture(pvC, { isColor: true, repeat: [2.2, 3.0], anisotropy: aniso }));
  const paverBump = track(finalizeTexture(pvBC, { isColor: false, repeat: [2.2, 3.0], anisotropy: aniso }));
  const paverNormal = track(finalizeTexture(heightCanvasToNormalCanvas(pvBC, 2.8), { isColor: false, repeat: [2.2, 3.0], anisotropy: aniso }));

  // 5. Honey oak wood plank interior floor
  const [okC, okCtx] = makeCanvas(512, 512);
  const [okBC, okBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(505);
    okCtx.fillStyle = '#c5a582';
    okCtx.fillRect(0, 0, 512, 512);
    okBCtx.fillStyle = '#909090';
    okBCtx.fillRect(0, 0, 512, 512);

    const planks = 8;
    const ph = 512 / planks;
    for (let r = 0; r < planks; r++) {
      const y = r * ph;
      const joint = Math.floor(rng() * 512);
      for (let seg = 0; seg < 2; seg++) {
        const x0 = seg === 0 ? 0 : joint;
        const x1 = seg === 0 ? joint : 512;
        const baseR = 186 + Math.floor(rng() * 28);
        const baseG = 152 + Math.floor(rng() * 24);
        const baseB = 116 + Math.floor(rng() * 22);
        okCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        okCtx.fillRect(x0, y, x1 - x0, ph);

        // Subtle horizontal grain lines
        for (let l = 0; l < 18; l++) {
          const ly = y + rng() * ph;
          okCtx.strokeStyle = rng() > 0.45 ? 'rgba(110,78,48,0.14)' : 'rgba(235,212,184,0.16)';
          okCtx.lineWidth = 0.8 + rng() * 1.4;
          okCtx.beginPath();
          okCtx.moveTo(x0, ly);
          okCtx.bezierCurveTo(
            x0 + (x1 - x0) * 0.35,
            ly + (rng() - 0.5) * 4,
            x0 + (x1 - x0) * 0.7,
            ly + (rng() - 0.5) * 4,
            x1,
            ly
          );
          okCtx.stroke();
        }
        // Plank seams
        okCtx.fillStyle = 'rgba(72,48,28,0.45)';
        okCtx.fillRect(x0, y, 2, ph);
        okBCtx.fillStyle = '#2a2a2a';
        okBCtx.fillRect(x0, y, 2, ph);
      }
      okCtx.fillStyle = 'rgba(72,48,28,0.45)';
      okCtx.fillRect(0, y, 512, 2);
      okBCtx.fillStyle = '#2a2a2a';
      okBCtx.fillRect(0, y, 512, 2);
    }
  }
  const oakFloorMap = track(finalizeTexture(okC, { isColor: true, repeat: [2.5, 2.5], anisotropy: aniso }));
  const oakFloorBump = track(finalizeTexture(okBC, { isColor: false, repeat: [2.5, 2.5], anisotropy: aniso }));
  const oakFloorNormal = track(finalizeTexture(heightCanvasToNormalCanvas(okBC, 1.8), { isColor: false, repeat: [2.5, 2.5], anisotropy: aniso }));

  // 6. Warm cedar/teak porch deck planks
  const [pdC, pdCtx] = makeCanvas(512, 512);
  const [pdBC, pdBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(606);
    pdCtx.fillStyle = '#8b6342';
    pdCtx.fillRect(0, 0, 512, 512);
    pdBCtx.fillStyle = '#969696';
    pdBCtx.fillRect(0, 0, 512, 512);

    const planks = 12;
    const ph = 512 / planks;
    for (let r = 0; r < planks; r++) {
      const y = r * ph;
      const rr = 148 + Math.floor(rng() * 34);
      const gg = 104 + Math.floor(rng() * 24);
      const bb = 68 + Math.floor(rng() * 18);
      pdCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      pdCtx.fillRect(0, y + 2, 512, ph - 4);
      for (let g = 0; g < 14; g++) {
        pdCtx.fillStyle = rng() > 0.5 ? 'rgba(65,38,18,0.16)' : 'rgba(218,176,128,0.12)';
        pdCtx.fillRect(0, y + 3 + rng() * (ph - 6), 512, 1.4);
      }
      // Deep deck gap
      pdCtx.fillStyle = '#2d1c10';
      pdCtx.fillRect(0, y, 512, 3);
      pdBCtx.fillStyle = '#181818';
      pdBCtx.fillRect(0, y, 512, 4);
    }
  }
  const porchDeckMap = track(finalizeTexture(pdC, { isColor: true, repeat: [2.2, 1.5], anisotropy: aniso }));
  const porchDeckBump = track(finalizeTexture(pdBC, { isColor: false, repeat: [2.2, 1.5], anisotropy: aniso }));
  const porchDeckNormal = track(finalizeTexture(heightCanvasToNormalCanvas(pdBC, 2.5), { isColor: false, repeat: [2.2, 1.5], anisotropy: aniso }));

  // 7. Light stone/ceramic tile floor (Kitchen & Bathroom)
  const [tlC, tlCtx] = makeCanvas(512, 512);
  const [tlBC, tlBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(707);
    tlCtx.fillStyle = '#c4beb5';
    tlCtx.fillRect(0, 0, 512, 512);
    tlBCtx.fillStyle = '#383838';
    tlBCtx.fillRect(0, 0, 512, 512);

    const n = 4;
    const s = 512 / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = 224 + Math.floor(rng() * 18);
        tlCtx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
        tlCtx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6);
        tlBCtx.fillStyle = '#d4d4d4';
        tlBCtx.fillRect(c * s + 3, r * s + 3, s - 6, s - 6);
        // Very light marble veining
        tlCtx.strokeStyle = 'rgba(170,164,154,0.18)';
        tlCtx.lineWidth = 2;
        tlCtx.beginPath();
        tlCtx.moveTo(c * s + 8, r * s + rng() * s);
        tlCtx.lineTo(c * s + s - 8, r * s + rng() * s);
        tlCtx.stroke();
      }
    }
  }
  const tileFloorMap = track(finalizeTexture(tlC, { isColor: true, repeat: [2.2, 2.2], anisotropy: aniso }));
  const tileFloorBump = track(finalizeTexture(tlBC, { isColor: false, repeat: [2.2, 2.2], anisotropy: aniso }));
  const tileFloorNormal = track(finalizeTexture(heightCanvasToNormalCanvas(tlBC, 1.6), { isColor: false, repeat: [2.2, 2.2], anisotropy: aniso }));

  // 8. Sky-blue shower mosaic tile (directly from the floor plan!)
  const [msC, msCtx] = makeCanvas(256, 256);
  {
    const rng = mulberry32(808);
    msCtx.fillStyle = '#dce8ee';
    msCtx.fillRect(0, 0, 256, 256);
    const n = 8;
    const s = 256 / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const pick = rng();
        msCtx.fillStyle = pick < 0.35 ? '#7ec3dc' : pick < 0.7 ? '#99d2e5' : '#b2dfee';
        msCtx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
      }
    }
  }
  const showerMosaicMap = track(finalizeTexture(msC, { isColor: true, repeat: [2, 2], anisotropy: aniso }));

  // 9. Natural lush lawn grass with organic tonal patches
  const [grC, grCtx] = makeCanvas(512, 512);
  const [grBC, grBCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(909);
    grCtx.fillStyle = '#5f773d';
    grCtx.fillRect(0, 0, 512, 512);
    grBCtx.fillStyle = '#707070';
    grBCtx.fillRect(0, 0, 512, 512);

    // Soft lawn color patches
    for (let i = 0; i < 240; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 18 + rng() * 52;
      grCtx.fillStyle = rng() > 0.45 ? 'rgba(118,142,68,0.16)' : 'rgba(68,88,42,0.18)';
      grCtx.beginPath();
      grCtx.arc(x, y, r, 0, Math.PI * 2);
      grCtx.fill();
    }
    // Fine grass blades
    for (let i = 0; i < 9000; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const g = 92 + Math.floor(rng() * 54);
      grCtx.fillStyle = `rgba(${Math.floor(g * 0.72)},${g},${Math.floor(g * 0.4)},0.45)`;
      grCtx.fillRect(x, y, 2, 3 + rng() * 3);
      const bv = Math.floor(90 + rng() * 90);
      grBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      grBCtx.fillRect(x, y, 2, 3);
    }
  }
  const grassMap = track(finalizeTexture(grC, { isColor: true, repeat: [18, 18], anisotropy: aniso }));
  const grassBump = track(finalizeTexture(grBC, { isColor: false, repeat: [18, 18], anisotropy: aniso }));

  // 9b. Lush botanical leaf-cluster albedo + Sobel normal map (replaces smooth plastic shrubs/trees!)
  const [flC, flCtx] = makeCanvas(256, 256);
  const [flBC, flBCtx] = makeCanvas(256, 256);
  {
    const rng = mulberry32(955);
    flCtx.fillStyle = '#384c2c';
    flCtx.fillRect(0, 0, 256, 256);
    flBCtx.fillStyle = '#303030';
    flBCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1900; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const rx = 3 + rng() * 5.5;
      const ry = 2 + rng() * 3.5;
      const rot = rng() * Math.PI;
      const shade = rng();
      const r = Math.floor(shade < 0.3 ? 48 : shade < 0.7 ? 78 : 112 + rng() * 20);
      const g = Math.floor(shade < 0.3 ? 68 : shade < 0.7 ? 106 : 142 + rng() * 24);
      const b = Math.floor(shade < 0.3 ? 34 : shade < 0.7 ? 50 : 66 + rng() * 14);
      flCtx.save();
      flCtx.translate(x, y);
      flCtx.rotate(rot);
      flCtx.fillStyle = `rgb(${r},${g},${b})`;
      flCtx.beginPath();
      flCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      flCtx.fill();
      flCtx.restore();

      const bv = Math.floor(85 + shade * 155);
      flBCtx.save();
      flBCtx.translate(x, y);
      flBCtx.rotate(rot);
      flBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      flBCtx.beginPath();
      flBCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      flBCtx.fill();
      flBCtx.restore();
    }
  }
  const foliageMap = track(finalizeTexture(flC, { isColor: true, repeat: [2.2, 2.2], anisotropy: aniso }));
  const foliageNormal = track(finalizeTexture(heightCanvasToNormalCanvas(flBC, 3.2), { isColor: false, repeat: [2.2, 2.2], anisotropy: aniso }));

  // 10. Tree bark
  const [bkC, bkCtx] = makeCanvas(256, 256);
  {
    const rng = mulberry32(1010);
    bkCtx.fillStyle = '#554538';
    bkCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const h = 18 + rng() * 52;
      bkCtx.fillStyle = rng() > 0.5 ? 'rgba(42,32,24,0.45)' : 'rgba(116,96,76,0.32)';
      bkCtx.fillRect(x, y, 2 + rng() * 4, h);
    }
  }
  const barkMap = track(finalizeTexture(bkC, { isColor: true, repeat: [1, 3], anisotropy: aniso }));

  // 11. Woven beige living room area rug
  const [rgC, rgCtx] = makeCanvas(512, 512);
  {
    const rng = mulberry32(1111);
    rgCtx.fillStyle = '#d3c5b2';
    rgCtx.fillRect(0, 0, 512, 512);
    // Subtle geometric border
    rgCtx.strokeStyle = '#9a8670';
    rgCtx.lineWidth = 10;
    rgCtx.strokeRect(24, 24, 464, 464);
    rgCtx.strokeStyle = '#b7a48e';
    rgCtx.lineWidth = 3;
    rgCtx.strokeRect(44, 44, 424, 424);
    // Horizontal weave lines
    for (let y = 0; y < 512; y += 3) {
      rgCtx.fillStyle = y % 6 === 0 ? 'rgba(255,250,242,0.16)' : 'rgba(105,88,70,0.1)';
      rgCtx.fillRect(0, y, 512, 1.5);
    }
    // Diamond center motif
    rgCtx.strokeStyle = 'rgba(128,110,92,0.32)';
    rgCtx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const cx = 136 + i * 120;
      rgCtx.beginPath();
      rgCtx.moveTo(cx, 180);
      rgCtx.lineTo(cx + 48, 256);
      rgCtx.lineTo(cx, 332);
      rgCtx.lineTo(cx - 48, 256);
      rgCtx.closePath();
      rgCtx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      rgCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(90,74,58,0.08)';
      rgCtx.fillRect(rng() * 512, rng() * 512, 2, 2);
    }
  }
  const rugMap = track(finalizeTexture(rgC, { isColor: true, repeat: [1, 1], anisotropy: aniso }));

  // 12. Warm walnut wood grain (furniture, cabinets, door)
  const [wdC, wdCtx] = makeCanvas(256, 256);
  {
    const rng = mulberry32(1212);
    wdCtx.fillStyle = '#8b6546';
    wdCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const y = (i / 60) * 256;
      wdCtx.strokeStyle = rng() > 0.5 ? 'rgba(54,34,20,0.22)' : 'rgba(196,154,116,0.16)';
      wdCtx.lineWidth = 1.5 + rng() * 2;
      wdCtx.beginPath();
      wdCtx.moveTo(0, y);
      wdCtx.bezierCurveTo(85, y + (rng() - 0.5) * 6, 170, y + (rng() - 0.5) * 6, 256, y);
      wdCtx.stroke();
    }
  }
  const woodGrainMap = track(finalizeTexture(wdC, { isColor: true, repeat: [1, 1], anisotropy: aniso }));

  // 13. Framed abstract landscape art (Living Room)
  const [a1C, a1Ctx] = makeCanvas(256, 192);
  {
    const g = a1Ctx.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#c8d6df');
    g.addColorStop(0.58, '#e8dfd1');
    g.addColorStop(1, '#a99781');
    a1Ctx.fillStyle = g;
    a1Ctx.fillRect(0, 0, 256, 192);
    a1Ctx.fillStyle = '#6c7c6d';
    a1Ctx.beginPath();
    a1Ctx.moveTo(0, 138);
    a1Ctx.quadraticCurveTo(80, 96, 162, 128);
    a1Ctx.quadraticCurveTo(212, 142, 256, 118);
    a1Ctx.lineTo(256, 192);
    a1Ctx.lineTo(0, 192);
    a1Ctx.closePath();
    a1Ctx.fill();
    a1Ctx.fillStyle = '#b48a6b';
    a1Ctx.beginPath();
    a1Ctx.arc(178, 62, 22, 0, Math.PI * 2);
    a1Ctx.fill();
  }
  const artworkLivingMap = track(
    finalizeTexture(a1C, { isColor: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: aniso })
  );

  // 14. Framed botanical minimalist art (Bedroom)
  const [a2C, a2Ctx] = makeCanvas(256, 192);
  {
    a2Ctx.fillStyle = '#ede7dc';
    a2Ctx.fillRect(0, 0, 256, 192);
    a2Ctx.fillStyle = '#6e7e68';
    a2Ctx.beginPath();
    a2Ctx.ellipse(98, 108, 42, 22, -0.5, 0, Math.PI * 2);
    a2Ctx.fill();
    a2Ctx.fillStyle = '#b48a70';
    a2Ctx.beginPath();
    a2Ctx.ellipse(158, 92, 36, 26, 0.4, 0, Math.PI * 2);
    a2Ctx.fill();
    a2Ctx.strokeStyle = '#3c3a36';
    a2Ctx.lineWidth = 3;
    a2Ctx.beginPath();
    a2Ctx.moveTo(76, 152);
    a2Ctx.quadraticCurveTo(126, 98, 178, 52);
    a2Ctx.stroke();
  }
  const artworkBedroomMap = track(
    finalizeTexture(a2C, { isColor: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: aniso })
  );

  // 15. Soft radial contact shadow decal for grounding the entire house footprint
  const [csC, csCtx] = makeCanvas(256, 256);
  {
    const g = csCtx.createRadialGradient(128, 128, 40, 128, 128, 124);
    g.addColorStop(0, 'rgba(18,22,16,0.62)');
    g.addColorStop(0.65, 'rgba(18,22,16,0.34)');
    g.addColorStop(1, 'rgba(18,22,16,0)');
    csCtx.fillStyle = g;
    csCtx.fillRect(0, 0, 256, 256);
  }
  const contactShadowMap = track(
    finalizeTexture(csC, { isColor: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 2 })
  );

  return {
    stuccoMap,
    stuccoBump,
    stuccoNormal,
    terracottaMap,
    terracottaBump,
    terracottaNormal,
    shingleMap,
    shingleBump,
    shingleNormal,
    paverMap,
    paverBump,
    paverNormal,
    oakFloorMap,
    oakFloorBump,
    oakFloorNormal,
    porchDeckMap,
    porchDeckBump,
    porchDeckNormal,
    tileFloorMap,
    tileFloorBump,
    tileFloorNormal,
    showerMosaicMap,
    grassMap,
    grassBump,
    foliageMap,
    foliageNormal,
    barkMap,
    rugMap,
    woodGrainMap,
    artworkLivingMap,
    artworkBedroomMap,
    contactShadowMap,
    all,
  };
}
