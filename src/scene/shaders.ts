import * as THREE from 'three';

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uNightFactor: { value: number };
    uCloudOpacity: { value: number };
  };
  update: (timeSec: number, sunPos: THREE.Vector3, nightFactor?: number) => void;
}

/**
 * Real-world GPU GLSL atmospheric sky dome with:
 *  - Rayleigh vertical gradient + warm horizon scattering band
 *  - Mie solar aureole & crisp sun disc aligned to physical sun direction
 *  - Animated procedural FBM volumetric cloud wisps
 *  - Subtle twinkling night starfield fading in at twilight/evening
 */
export function createPhysicalSkyDome(): SkyDomeHandle {
  const uniforms = {
    uTopColor: { value: new THREE.Color('#5a8ec0') },
    uHorizonColor: { value: new THREE.Color('#dce6ef') },
    uSunColor: { value: new THREE.Color('#fff5e4') },
    uSunDir: { value: new THREE.Vector3(11, 18, 13).normalize() },
    uTime: { value: 0 },
    uNightFactor: { value: 0 },
    uCloudOpacity: { value: 0.54 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uCloudOpacity;

      varying vec3 vWorldDir;

      // Fast 2D hash & value noise for procedural drifting clouds
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2(p);
          p = rot * p * 2.06 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.1, 1.0);

        // Rayleigh atmospheric curve
        float gradT = pow(smoothstep(-0.04, 0.68, h), 0.78);
        vec3 sky = mix(uHorizonColor, uTopColor, gradT);

        // Warm Mie scattering halo toward sun azimuth/elevation
        vec3 sunD = normalize(uSunDir);
        float mu = max(dot(dir, sunD), 0.0);
        float horizonGlow = exp(-abs(h - 0.02) * 7.5) * pow(mu, 2.2) * 0.42;
        float mieHalo = pow(mu, 18.0) * 0.28 + pow(mu, 160.0) * 0.55;
        float sunDisc = smoothstep(0.9986, 0.9995, mu) * (1.0 - uNightFactor * 0.92);

        sky += uSunColor * (horizonGlow * (1.0 - uNightFactor * 0.65) + mieHalo * (1.0 - uNightFactor * 0.85));
        sky += uSunColor * sunDisc * 2.4;

        // Subtle volumetric cloud layer projected onto sky plane
        if (dir.y > 0.03) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22);
          cloudUv *= 1.45;
          vec2 drift = vec2(uTime * 0.011, uTime * 0.004);
          float n = fbm(cloudUv + drift);
          float cMask = smoothstep(0.46, 0.78, n);
          float fadeEdge = smoothstep(0.03, 0.24, dir.y);
          vec3 cloudLit = mix(vec3(0.96, 0.97, 0.99), uSunColor * 1.05, 0.35 + pow(mu, 4.0) * 0.45);
          vec3 cloudShadow = mix(uTopColor * 0.82, uHorizonColor * 0.9, 0.45);
          float density = cMask * fadeEdge * uCloudOpacity * (1.0 - uNightFactor * 0.72);
          vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.35, 0.85, n));
          sky = mix(sky, cloudCol, density);
        }

        // Delicate pinpoint starfield emerging smoothly during twilight & night
        if (uNightFactor > 0.05 && dir.y > 0.02) {
          vec2 scaled = dir.xz / (dir.y + 0.35) * 235.0;
          vec2 starCell = floor(scaled);
          vec2 cellUv = fract(scaled) - 0.5;
          float s = hash21(starCell);
          float isStar = step(0.992, s);
          float dotMask = smoothstep(0.26, 0.05, length(cellUv));
          float twinkle = 0.68 + 0.32 * sin(uTime * 2.2 + s * 95.0);
          float vis = smoothstep(0.02, 0.28, dir.y) * smoothstep(0.05, 0.85, uNightFactor);
          sky += vec3(0.9, 0.93, 1.0) * isStar * dotMask * twinkle * vis * 0.95;
        }

        // Ground-bounce darkening gently below horizon
        if (h < 0.0) {
          sky = mix(sky, uHorizonColor * 0.55, smoothstep(0.0, -0.1, h));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 28), material);
  mesh.name = 'PhysicalSkyDome';
  mesh.renderOrder = -10;

  return {
    mesh,
    material,
    uniforms,
    update(timeSec: number, sunPos: THREE.Vector3, nightFactor?: number) {
      uniforms.uTime.value = timeSec;
      uniforms.uSunDir.value.copy(sunPos).normalize();
      if (typeof nightFactor === 'number') {
        uniforms.uNightFactor.value = nightFactor;
      }
    },
  };
}

/**
 * Injects real GPU vertex-shader wind sway into foliage MeshStandardMaterial.
 * Zero CPU loop overhead — runs completely in parallel on the GPU vertex stage.
 */
export function applyWindShader(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  amplitude = 0.075,
  freq = 1.6
): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindAmp = { value: amplitude };
    shader.uniforms.uWindFreq = { value: freq };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform float uWindTime;
      uniform float uWindAmp;
      uniform float uWindFreq;
      `
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float worldPhase = 0.0;
      #ifdef USE_INSTANCING
        worldPhase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.37;
      #else
        worldPhase = modelMatrix[3][0] * 0.28 + modelMatrix[3][2] * 0.31;
      #endif
      float swayMask = clamp((transformed.y + 0.35) * 0.85, 0.0, 1.4);
      float gust = sin(uWindTime * uWindFreq + worldPhase + transformed.y * 0.9) * 0.65
                 + sin(uWindTime * uWindFreq * 2.15 + worldPhase * 1.4) * 0.35;
      transformed.x += gust * uWindAmp * swayMask;
      transformed.z += cos(uWindTime * uWindFreq * 0.85 + worldPhase) * uWindAmp * 0.6 * swayMask;
      `
    );
  };
  mat.customProgramCacheKey = () => `wind_${amplitude.toFixed(3)}_${freq.toFixed(2)}`;
  return mat;
}

export interface SunPathOverlayHandle {
  group: THREE.Group;
  update: (hour: number, dayOfYear: number, sunPos: THREE.Vector3, isEvening: boolean) => void;
}

function makeCardinalSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(20, 19, 18, 0.78)';
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 152, 102, 0.78)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#f6f1ea';
  ctx.font = '600 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 67);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.95, 0.95, 1);
  sp.renderOrder = 12;
  return sp;
}

/**
 * 3D architectural Heliodon / Sun-Path Arc & ground Compass Rose.
 * Visualizes solar azimuth, seasonal altitude curve, and current sun marker.
 */
export function createSunPathOverlay(
  computeSunPos: (hour: number, dayOfYear: number) => [number, number, number]
): SunPathOverlayHandle {
  const group = new THREE.Group();
  group.name = 'SunPathOverlay';
  group.visible = false;

  const arcRadius = 11.2;

  // Ground compass ring
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * arcRadius, 0.08, Math.sin(a) * arcRadius));
  }
  const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
  const ringMat = new THREE.LineBasicMaterial({
    color: '#e5ddd2',
    transparent: true,
    opacity: 0.48,
  });
  group.add(new THREE.Line(ringGeo, ringMat));

  // Cross cardinal lines
  const axisMat = new THREE.LineBasicMaterial({
    color: '#d8c9b8',
    transparent: true,
    opacity: 0.25,
  });
  for (const pts of [
    [new THREE.Vector3(-arcRadius, 0.08, 0), new THREE.Vector3(arcRadius, 0.08, 0)],
    [new THREE.Vector3(0, 0.08, -arcRadius), new THREE.Vector3(0, 0.08, arcRadius)],
  ]) {
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), axisMat));
  }

  // Cardinal badges (House front faces South (+Z))
  const cardinals: [string, number, number][] = [
    ['N', 0, -arcRadius - 0.8],
    ['S', 0, arcRadius + 0.8],
    ['E', -arcRadius - 0.8, 0],
    ['W', arcRadius + 0.8, 0],
  ];
  for (const [label, x, z] of cardinals) {
    const sp = makeCardinalSprite(label);
    sp.position.set(x, 0.6, z);
    group.add(sp);
  }

  // Seasonal solar trajectory arc (recomputed when dayOfYear shifts)
  const arcLineGeo = new THREE.BufferGeometry();
  const arcLineMat = new THREE.LineBasicMaterial({
    color: '#eba568',
    transparent: true,
    opacity: 0.9,
  });
  const arcLine = new THREE.Line(arcLineGeo, arcLineMat);
  group.add(arcLine);

  // Hour tick markers along the trajectory
  const tickGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const tickMat = new THREE.MeshBasicMaterial({ color: '#f3d2a8' });
  const hourTicks: THREE.Mesh[] = [];
  for (let h = 6; h <= 19; h += 2) {
    const m = new THREE.Mesh(tickGeo, tickMat);
    group.add(m);
    hourTicks.push(m);
  }

  // Glowing current sun orb + vertical ray to ground
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#ffd182' })
  );
  group.add(sunOrb);

  const sunRayGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  ]);
  const sunRayMat = new THREE.LineDashedMaterial({
    color: '#ffbe70',
    dashSize: 0.4,
    gapSize: 0.3,
    transparent: true,
    opacity: 0.72,
  });
  const sunRay = new THREE.Line(sunRayGeo, sunRayMat);
  group.add(sunRay);

  let lastDay = -1;

  return {
    group,
    update(_hour, dayOfYear, sunPos, isEvening) {
      // Scale unit vector onto visual heliodon dome
      const project = (p: [number, number, number]) => {
        const v = new THREE.Vector3(p[0], p[1], p[2]).normalize().multiplyScalar(arcRadius);
        v.y = Math.max(0.15, v.y);
        return v;
      };

      if (Math.abs(dayOfYear - lastDay) > 0.5) {
        lastDay = dayOfYear;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 48; i++) {
          const hh = 5.5 + (i / 48) * 14.0;
          pts.push(project(computeSunPos(hh, dayOfYear)));
        }
        arcLineGeo.setFromPoints(pts);

        let ti = 0;
        for (let h = 6; h <= 19; h += 2) {
          hourTicks[ti].position.copy(project(computeSunPos(h, dayOfYear)));
          ti++;
        }
      }

      const cur = sunPos.clone().normalize().multiplyScalar(arcRadius);
      cur.y = Math.max(0.18, cur.y);
      sunOrb.position.copy(cur);
      (sunOrb.material as THREE.MeshBasicMaterial).color.set(isEvening ? '#8aa9db' : '#ffd182');
      sunRayGeo.setFromPoints([new THREE.Vector3(0, 0.35, 0), cur]);
      sunRay.computeLineDistances();
    },
  };
}
