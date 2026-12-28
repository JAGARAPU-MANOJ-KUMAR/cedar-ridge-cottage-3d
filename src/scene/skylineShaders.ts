import * as THREE from 'three';

export interface AnimatedWaterHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  update: (timeSec: number, sunDir: THREE.Vector3, sunColor: THREE.Color) => void;
}

/**
 * Custom GLSL animated architectural water shader for Marina Crest harbor
 * and Solstice Villa infinity lap pool. Computes animated capillary ripples,
 * Fresnel sky reflection, and directional solar specular glints.
 */
export function createAnimatedWater(
  width: number,
  depth: number,
  opts: { deep?: string; shallow?: string; opacity?: number } = {}
): AnimatedWaterHandle {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(opts.deep ?? '#1e4259') },
    uShallowColor: { value: new THREE.Color(opts.shallow ?? '#3d7c91') },
    uSunDir: { value: new THREE.Vector3(12, 18, 14).normalize() },
    uSunColor: { value: new THREE.Color('#fff5e4') },
    uOpacity: { value: opts.opacity ?? 0.92 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.x * 0.65 + uTime * 1.1) * 0.035 + cos(p.y * 0.8 + uTime * 0.9) * 0.028;
        p.z += wave;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vWorldPos.xz;
        float r1 = sin(p.x * 1.7 + uTime * 1.2) * cos(p.y * 1.4 - uTime * 0.95);
        float r2 = sin((p.x + p.y) * 2.9 - uTime * 1.65) * 0.5;
        float r3 = cos((p.x * 0.8 - p.y * 1.6) * 3.8 + uTime * 1.1) * 0.35;
        float h = (r1 + r2 + r3) * 0.09;

        vec3 N = normalize(vec3(h * 1.2, 1.0, (r2 - r3) * 0.14));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 base = mix(uDeepColor, uShallowColor, 0.35 + fresnel * 0.55);
        vec3 skyTint = mix(vec3(0.55, 0.72, 0.84), uSunColor * 0.9, 0.25);
        vec3 col = mix(base, skyTint, fresnel * 0.55);

        float spec = pow(max(dot(N, H), 0.0), 96.0) * 0.95;
        col += uSunColor * spec;

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(width, depth, 28, 28);
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.name = 'AnimatedWater';

  return {
    mesh,
    material,
    uniforms,
    update(timeSec: number, sunDir: THREE.Vector3, sunColor: THREE.Color) {
      uniforms.uTime.value = timeSec;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSunColor.value.copy(sunColor);
    },
  };
}

/**
 * Generates crisp procedural glass curtain-wall facade textures (albedo + emissive night map)
 * so high-rise towers display believable mullion grids, interior blinds, and warm evening windows.
 */
export function createFacadeTextureSet(
  variant: 'curtain' | 'diagrid' | 'residential' | 'context'
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = w;
  cEm.height = h;
  const em = cEm.getContext('2d')!;

  const cRo = document.createElement('canvas');
  cRo.width = w;
  cRo.height = h;
  const ro = cRo.getContext('2d')!;

  // Deterministic pseudo-random helper
  let seed = variant === 'curtain' ? 11 : variant === 'diagrid' ? 23 : variant === 'residential' ? 37 : 53;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  ctx.fillStyle = variant === 'context' ? '#2c3540' : '#1e2c38';
  ctx.fillRect(0, 0, w, h);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, w, h);
  ro.fillStyle = '#c8c8c8';
  ro.fillRect(0, 0, w, h);

  const cols = variant === 'context' ? 8 : 10;
  const rows = variant === 'context' ? 14 : 12;
  const cw = w / cols;
  const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      const padX = variant === 'curtain' ? 3 : 4;
      const padY = variant === 'curtain' ? 6 : 7;

      const shade = rand();
      // Subtle interior curtain / sky reflection variation per pane
      const bR = Math.round(variant === 'context' ? 58 + shade * 38 : 66 + shade * 46);
      const bG = Math.round(variant === 'context' ? 72 + shade * 42 : 94 + shade * 52);
      const bB = Math.round(variant === 'context' ? 86 + shade * 44 : 114 + shade * 54);
      ctx.fillStyle = `rgb(${bR},${bG},${bB})`;
      ctx.fillRect(x + padX, y + padY, cw - padX * 2, rh - padY * 2);

      // Glossy glass roughness vs matte mullion/spandrel
      ro.fillStyle = '#242424';
      ro.fillRect(x + padX, y + padY, cw - padX * 2, rh - padY * 2);

      // Warm lit interior window pockets at twilight/night
      const litChance = variant === 'context' ? 0.34 : 0.44;
      if (rand() < litChance) {
        const warm = rand();
        const eR = Math.round(235 + warm * 20);
        const eG = Math.round(188 + warm * 38);
        const eB = Math.round(115 + warm * 52);
        em.fillStyle = `rgb(${eR},${eG},${eB})`;
        em.fillRect(x + padX + 1, y + padY + 1, cw - padX * 2 - 2, rh - padY * 2 - 2);
      }

      // Spandrel horizontal slab band
      ctx.fillStyle = variant === 'residential' ? '#a6adb4' : '#303b46';
      ctx.fillRect(x, y, cw, padY);
    }
  }

  // Optional architectural diagrid steel overlay for Vertex Plaza
  if (variant === 'diagrid') {
    ctx.strokeStyle = '#cad3dc';
    ctx.lineWidth = 8;
    const step = w / 2;
    for (let x = -w; x <= w * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + h, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  const mkTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: mkTex(cMap, true),
    emissiveMap: mkTex(cEm, true),
    roughnessMap: mkTex(cRo, false),
  };
}
