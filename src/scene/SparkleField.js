import * as THREE from 'three';
import { pastelColor } from '../config/presets.js';

const SPARKLE_SPECS = [
  // Left-side delicate stars & flecks
  { pos: [-1.45, 0.65, -0.35], size: 0.12, type: 0, phase: 0.2 },
  { pos: [-1.18, 0.48, 0.25], size: 0.10, type: 1, phase: 1.1 },
  { pos: [-1.24, 0.16, 0.62], size: 0.13, type: 0, phase: 2.4 },
  { pos: [-1.52, 0.08, 1.15], size: 0.11, type: 0, phase: 3.1 },
  { pos: [-1.10, 0.88, -0.82], size: 0.07, type: 1, phase: 0.7 },
  { pos: [-1.42, 0.96, -0.45], size: 0.08, type: 0, phase: 4.0 },
  // Upper-right sunlit sparkles
  { pos: [1.38, 0.72, -0.58], size: 0.11, type: 0, phase: 1.9 },
  { pos: [1.18, 0.56, -0.15], size: 0.13, type: 0, phase: 2.8 },
  { pos: [1.32, 0.34, 0.12], size: 0.075, type: 1, phase: 0.5 },
  { pos: [1.05, 0.22, 0.45], size: 0.11, type: 1, phase: 3.7 },
  { pos: [0.95, 0.82, -0.68], size: 0.07, type: 0, phase: 5.2 },
  // Lower-right ambient flecks
  { pos: [1.15, 0.12, 0.82], size: 0.085, type: 0, phase: 1.5 },
  { pos: [0.58, 0.15, 1.12], size: 0.065, type: 1, phase: 4.4 },
  // Subtle near-cup highlights
  { pos: [-0.88, 1.25, -0.18], size: 0.075, type: 1, phase: 2.1 },
  { pos: [0.85, 1.18, -0.22], size: 0.07, type: 1, phase: 3.3 }
];

export function createSparkleField(preset) {
  const count = SPARKLE_SPECS.length;
  const baseGeo = new THREE.PlaneGeometry(1, 1);

  const types = new Float32Array(count);
  const phases = new Float32Array(count);
  const scales = new Float32Array(count);
  const centers = new Float32Array(count * 3);

  SPARKLE_SPECS.forEach((s, i) => {
    types[i] = s.type;
    phases[i] = s.phase;
    scales[i] = s.size;
    centers[i * 3] = s.pos[0];
    centers[i * 3 + 1] = s.pos[1];
    centers[i * 3 + 2] = s.pos[2];
  });

  baseGeo.setAttribute('aType', new THREE.InstancedBufferAttribute(types, 1));
  baseGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  baseGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  baseGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));

  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uColor: { value: pastelColor(preset.sparkleColor) },
      uTime: { value: 0 },
      uBurst: { value: 0 }
    },
    vertexShader: /* glsl */ `
      in float aType;
      in float aPhase;
      in float aScale;
      in vec3 aCenter;

      uniform float uTime;
      uniform float uBurst;

      out vec2 vUv;
      out float vType;
      out float vPhase;
      out float vTwinkle;

      void main() {
        vUv = uv;
        vType = aType;
        vPhase = aPhase;

        float twinkle = 0.78 + 0.22 * sin(uTime * 1.4 + aPhase * 2.1);
        vTwinkle = twinkle + uBurst * 0.25;

        // Camera-facing billboard in view space
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float s = aScale * (0.9 + 0.18 * twinkle) * (1.0 + uBurst * 0.28);
        vec3 worldPos = aCenter + (right * position.x + up * position.y) * s;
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
        float rot = (fract(vPhase * 0.71) - 0.5) * 0.25;
        mat2 m = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        p = m * p;

        float alpha = 0.0;
        if (vType < 0.5) {
          // Organic 4-point painted star
          float dStar = pow(abs(p.x) + 0.001, 0.52) + pow(abs(p.y) + 0.001, 0.52);
          alpha = 1.0 - smoothstep(0.62, 0.92, dStar);
          // Soft center core
          alpha = max(alpha, 1.0 - smoothstep(0.18, 0.34, length(p)));
        } else {
          // Hand-dabbed pastel paint dot
          float wobble = 0.08 * sin(atan(p.y, p.x) * 3.0 + vPhase);
          alpha = 1.0 - smoothstep(0.45 + wobble, 0.68 + wobble, length(p));
        }

        alpha *= vTwinkle * 0.92;
        if (alpha < 0.02) discard;
        fragColor = vec4(uColor, alpha);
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

  return {
    mesh,
    material,
    updatePreset(nextPreset) {
      material.uniforms.uColor.value.copy(pastelColor(nextPreset.sparkleColor));
    },
    dispose() {
      baseGeo.dispose();
      material.dispose();
    }
  };
}
