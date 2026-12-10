import * as THREE from 'three';
import { pastelColor } from '../config/presets.js';

// Type legend:
//   0 = Crisp 4-point concave sparkle star (✦)
//   1 = Soft hand-dabbed chalk bokeh orb (●)
//   2 = Fine pinprick stardust speck (·)

const AMBIENT_SPARKLES = [
  // Left & shadow-side sparkling halo (mirrors hand-painted reference scatter)
  { pos: [-1.52, 0.74, -0.30], size: 0.155, type: 0, phase: 0.2, speed: 1.5 },
  { pos: [-1.26, 0.52, 0.28], size: 0.105, type: 1, phase: 1.1, speed: 1.2 },
  { pos: [-1.54, 0.28, 0.62], size: 0.185, type: 0, phase: 2.4, speed: 1.8 },
  { pos: [-1.56, 0.09, 1.16], size: 0.148, type: 1, phase: 3.1, speed: 1.1 },
  { pos: [-1.14, 0.94, -0.78], size: 0.075, type: 1, phase: 0.7, speed: 1.3 },
  { pos: [-1.42, 1.12, -0.44], size: 0.130, type: 0, phase: 4.0, speed: 1.9 },
  { pos: [-1.62, 0.46, 0.08], size: 0.110, type: 0, phase: 5.1, speed: 2.2 },
  { pos: [-1.18, 0.12, 0.88], size: 0.048, type: 2, phase: 1.6, speed: 2.5 },
  { pos: [-1.36, 0.84, 0.16], size: 0.045, type: 2, phase: 3.9, speed: 2.3 },
  { pos: [-0.94, 0.06, 1.28], size: 0.052, type: 2, phase: 2.8, speed: 2.0 },
  { pos: [-1.48, 1.38, -0.58], size: 0.072, type: 1, phase: 4.6, speed: 1.4 },

  // Upper-right & right-side sunlit bokeh orbs, stars & fine stardust
  { pos: [1.44, 0.84, -0.54], size: 0.165, type: 0, phase: 1.9, speed: 1.7 },
  { pos: [1.26, 1.08, -0.42], size: 0.125, type: 1, phase: 0.9, speed: 1.1 },
  { pos: [1.46, 1.00, -0.34], size: 0.115, type: 0, phase: 3.6, speed: 2.4 },
  { pos: [1.24, 0.56, -0.10], size: 0.170, type: 0, phase: 2.8, speed: 1.6 },
  { pos: [1.38, 0.36, 0.14], size: 0.082, type: 1, phase: 0.5, speed: 1.3 },
  { pos: [1.08, 0.24, 0.46], size: 0.105, type: 1, phase: 3.7, speed: 1.2 },
  { pos: [0.98, 0.88, -0.66], size: 0.115, type: 0, phase: 5.2, speed: 2.1 },
  { pos: [1.56, 0.58, -0.02], size: 0.046, type: 2, phase: 1.4, speed: 2.6 },
  { pos: [1.34, 1.24, -0.26], size: 0.052, type: 2, phase: 4.2, speed: 2.2 },
  { pos: [1.14, 0.42, 0.68], size: 0.046, type: 2, phase: 2.1, speed: 2.7 },

  // Lower tabletop scatter
  { pos: [1.22, 0.11, 0.86], size: 0.128, type: 0, phase: 1.5, speed: 1.8 },
  { pos: [0.64, 0.13, 1.18], size: 0.078, type: 1, phase: 4.4, speed: 1.2 },
  { pos: [0.92, 0.08, 1.16], size: 0.046, type: 2, phase: 0.6, speed: 2.4 },
  { pos: [-0.42, 0.07, 1.36], size: 0.050, type: 2, phase: 3.2, speed: 2.3 },
  { pos: [0.18, 0.06, 1.44], size: 0.044, type: 2, phase: 5.5, speed: 2.6 }
];

// Cup-contour sparkles anchored cleanly around each glass's outer silhouette
const CUP_GLINT_SPECS = [
  // Lower-right curve jewel twinkle (signature bottom-right glass edge glint from reference)
  { angle: 1.06, hFrac: 0.14, offset: 0.035, size: 0.195, type: 0, phase: 0.4, speed: 2.0 },
  // Left rim edge twinkle
  { angle: 2.74, hFrac: 0.92, offset: 0.125, size: 0.155, type: 0, phase: 2.1, speed: 1.9 },
  // Upper-right rim shimmer
  { angle: 0.20, hFrac: 0.96, offset: 0.115, size: 0.135, type: 0, phase: 3.7, speed: 2.2 },
  // Upper-left airy highlight orb
  { angle: 2.95, hFrac: 1.08, offset: 0.22, size: 0.075, type: 1, phase: 1.3, speed: 1.4 },
  // Mid-left wall stardust flecks & mini-star
  { angle: 2.52, hFrac: 0.56, offset: 0.095, size: 0.058, type: 2, phase: 4.5, speed: 2.5 },
  { angle: 2.26, hFrac: 0.24, offset: 0.075, size: 0.115, type: 0, phase: 2.9, speed: 2.3 },
  // Mid-right wall micro-twinkle & stardust
  { angle: 0.56, hFrac: 0.66, offset: 0.095, size: 0.055, type: 2, phase: 5.0, speed: 2.6 },
  { angle: 0.34, hFrac: 0.38, offset: 0.11, size: 0.118, type: 0, phase: 1.8, speed: 2.1 },
  // Right-side rim chalk dot
  { angle: -0.05, hFrac: 0.80, offset: 0.16, size: 0.068, type: 1, phase: 3.4, speed: 1.5 },
  // Soft crown pinpoint above-right rim
  { angle: 0.72, hFrac: 1.12, offset: 0.15, size: 0.052, type: 2, phase: 0.8, speed: 2.4 }
];

export function createSparkleField(preset) {
  const ambientCount = AMBIENT_SPARKLES.length;
  const cupCount = CUP_GLINT_SPECS.length;
  const count = ambientCount + cupCount;
  const baseGeo = new THREE.PlaneGeometry(1, 1);

  const types = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const scales = new Float32Array(count);
  const cupFollows = new Float32Array(count);
  const centers = new Float32Array(count * 3);

  AMBIENT_SPARKLES.forEach((s, i) => {
    types[i] = s.type;
    phases[i] = s.phase;
    speeds[i] = s.speed ?? 1.6;
    scales[i] = s.size;
    cupFollows[i] = 0.0;
    centers[i * 3] = s.pos[0];
    centers[i * 3 + 1] = s.pos[1];
    centers[i * 3 + 2] = s.pos[2];
  });

  CUP_GLINT_SPECS.forEach((g, idx) => {
    const i = ambientCount + idx;
    types[i] = g.type;
    phases[i] = g.phase;
    speeds[i] = g.speed ?? 2.0;
    scales[i] = g.size;
    cupFollows[i] = 1.0;
    const fallbackR = 0.85 + g.offset;
    centers[i * 3] = Math.cos(g.angle) * fallbackR;
    centers[i * 3 + 1] = g.hFrac * 1.4;
    centers[i * 3 + 2] = Math.sin(g.angle) * fallbackR;
  });

  const centerAttr = new THREE.InstancedBufferAttribute(centers, 3);
  centerAttr.setUsage(THREE.DynamicDrawUsage);

  baseGeo.setAttribute('aType', new THREE.InstancedBufferAttribute(types, 1));
  baseGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  baseGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
  baseGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  baseGeo.setAttribute('aCupFollow', new THREE.InstancedBufferAttribute(cupFollows, 1));
  baseGeo.setAttribute('aCenter', centerAttr);

  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uColor: { value: pastelColor(preset.sparkleColor) },
      uTime: { value: 0 },
      uBurst: { value: 0 },
      uCupPos: { value: new THREE.Vector2() }
    },
    vertexShader: /* glsl */ `
      in float aType;
      in float aPhase;
      in float aSpeed;
      in float aScale;
      in float aCupFollow;
      in vec3 aCenter;

      uniform float uTime;
      uniform float uBurst;
      uniform vec2 uCupPos;

      out vec2 vUv;
      out float vType;
      out float vPhase;
      out float vTwinkle;

      void main() {
        vUv = uv;
        vType = aType;
        vPhase = aPhase;

        float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase * 2.1);
        float twinkle = 0.60 + 0.40 * pow(max(wave, 1e-4), 1.35);
        vTwinkle = twinkle + uBurst * 0.35;

        vec3 baseCenter = aCenter;
        baseCenter.x += uCupPos.x * aCupFollow;
        baseCenter.z += uCupPos.y * aCupFollow;
        baseCenter.y += sin(uTime * 0.9 + aPhase * 1.7) * 0.015;

        // Camera-facing billboard in view space
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 toCam = normalize(cameraPosition - baseCenter);
        float s = aScale * (0.86 + 0.24 * twinkle) * (1.0 + uBurst * 0.32);
        vec3 worldPos = baseCenter + (right * position.x + up * position.y) * s + toCam * (0.04 * aCupFollow);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      in vec2 vUv;
      in float vType;
      in float vPhase;
      in float vTwinkle;
      out vec4 fragColor;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;

        // Slight organic hand-drawn angle jitter per instance
        float rot = (fract(vPhase * 0.71) - 0.5) * 0.22;
        mat2 m = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        p = m * p;

        float ax = abs(p.x);
        float ay = abs(p.y);
        float r = length(p);
        float alpha = 0.0;

        if (vType < 0.5) {
          // Bold 4-point cross sparkle whose arms stay sharp & readable after LIC brushwork
          float hArm = (1.0 - smoothstep(0.055, 0.20 * (1.0 - ax * 0.58), ay)) * (1.0 - smoothstep(0.28, 0.96, ax));
          float vArm = (1.0 - smoothstep(0.055, 0.20 * (1.0 - ay * 0.58), ax)) * (1.0 - smoothstep(0.28, 0.96, ay));
          float dStar = pow(ax + 1e-4, 0.56) + pow(ay + 1e-4, 0.56);
          float body = 1.0 - smoothstep(0.60, 0.88, dStar);
          float core = exp(-r * 3.8) * 0.75;
          alpha = max(max(max(hArm, vArm) * 0.98, body), core);
        } else if (vType < 1.5) {
          // Soft hand-dabbed gouache bokeh orb
          float wobble = 0.07 * sin(atan(p.y, p.x) * 3.0 + vPhase);
          alpha = 1.0 - smoothstep(0.46 + wobble, 0.74 + wobble, r);
        } else {
          // Crisp micro stardust speck
          alpha = 1.0 - smoothstep(0.32, 0.58, r);
        }

        alpha = clamp(alpha * vTwinkle * 0.98, 0.0, 1.0);
        if (alpha < 0.02) discard;
        vec3 col = clamp(mix(uColor, vec3(1.0), 0.48), 0.0, 1.0);
        fragColor = vec4(col, alpha);
      }
    `
  });

  const mesh = new THREE.InstancedMesh(baseGeo, material, count);
  mesh.name = 'SparkleField';
  mesh.layers.set(4);
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;

  function updateCupCavity(cavity) {
    if (!cavity) return;
    const h = Math.max(0.2, cavity.height);
    const wallT = cavity.wallThickness ?? 0.025;
    for (let idx = 0; idx < cupCount; idx++) {
      const g = CUP_GLINT_SPECS[idx];
      const i = ambientCount + idx;
      const y = THREE.MathUtils.clamp(g.hFrac, 0.04, 1.15) * h;
      const sampleY = THREE.MathUtils.clamp(y, 0.02, h);
      const yNorm = sampleY / h;
      const poly = cavity.getPolygonScale ? cavity.getPolygonScale(g.angle, yNorm) : 1.0;
      const r = (cavity.getInnerRadius(sampleY) + wallT) * poly + g.offset;
      centers[i * 3] = Math.cos(g.angle) * r;
      centers[i * 3 + 1] = y;
      centers[i * 3 + 2] = Math.sin(g.angle) * r;
    }
    centerAttr.needsUpdate = true;
  }

  return {
    mesh,
    material,
    updateCupCavity,
    updatePreset(nextPreset) {
      material.uniforms.uColor.value.copy(pastelColor(nextPreset.sparkleColor));
    },
    dispose() {
      baseGeo.dispose();
      material.dispose();
    }
  };
}
