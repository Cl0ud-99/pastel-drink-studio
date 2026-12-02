import * as THREE from 'three';
import { pastelColor } from '../config/presets.js';

export function createPourStream(preset) {
  const radialSegments = 16;
  const heightSegments = 24;
  const cols = radialSegments + 1;

  const positions = [];
  const uvs = [];
  const angles = [];
  const vFracs = [];
  const indices = [];

  for (let i = 0; i <= heightSegments; i++) {
    const v = i / heightSegments;
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang), v, Math.sin(ang));
      uvs.push(u, v);
      angles.push(ang);
      vFracs.push(v);
    }
  }

  for (let i = 0; i < heightSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aAngle', new THREE.Float32BufferAttribute(angles, 1));
  geometry.setAttribute('aV', new THREE.Float32BufferAttribute(vFracs, 1));
  geometry.setIndex(indices);

  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    uniforms: {
      uPourColor: { value: pastelColor(preset.jelly.tintColor) },
      uStreamAlpha: { value: 0.0 },
      uSurfaceY: { value: 0.8 },
      uTopY: { value: 2.85 },
      uCupPos: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      in float aAngle;
      in float aV;

      uniform float uSurfaceY;
      uniform float uTopY;
      uniform vec2 uCupPos;
      uniform float uTime;

      out vec2 vUv;
      out vec3 vWorldNormal;
      out vec3 vWorldPos;
      out float vV;

      void main() {
        vUv = uv;
        vV = aV;

        float y = mix(uTopY, uSurfaceY, aV);
        // Gentle graceful pour arc from upper-right spout toward center of cup
        float arcX = mix(0.28, 0.02, smoothstep(0.0, 0.92, aV)) + uCupPos.x;
        float arcZ = mix(-0.14, 0.0, smoothstep(0.0, 0.92, aV)) + uCupPos.y;
        float wiggle = sin(aV * 9.0 - uTime * 13.0) * 0.012 * aV;

        float radius = mix(0.068, 0.036, smoothstep(0.0, 0.78, aV));
        // Flare slightly right at liquid impact
        radius += smoothstep(0.86, 1.0, aV) * 0.055;

        vec3 p = vec3(
          arcX + cos(aAngle) * radius + wiggle,
          y,
          arcZ + sin(aAngle) * radius
        );

        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorldPos = world.xyz;
        vWorldNormal = normalize(vec3(cos(aAngle), 0.12, sin(aAngle)));
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPourColor;
      uniform float uStreamAlpha;
      uniform float uTime;

      in vec2 vUv;
      in vec3 vWorldNormal;
      in vec3 vWorldPos;
      in float vV;
      out vec4 fragColor;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndotv, 2.0);

        float streak = 0.5 + 0.5 * sin(vV * 24.0 - uTime * 18.0 + vUv.x * 6.283);
        vec3 col = mix(uPourColor, vec3(0.99, 0.99, 0.97), 0.25 + streak * 0.26 + fresnel * 0.24);

        float topFade = smoothstep(0.0, 0.14, vV);
        float alpha = uStreamAlpha * topFade * mix(0.68, 0.92, fresnel + streak * 0.2);
        if (alpha < 0.01) discard;
        fragColor = vec4(col, alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PourStream';
  mesh.layers.set(2);
  mesh.visible = false;

  return {
    mesh,
    material,
    sync(drinkState, cavity, cupPos, elapsed, displacementBonus = 0) {
      const alpha = drinkState.pourStreamAlpha;
      mesh.visible = alpha > 0.01;
      if (!mesh.visible) return;

      const pouringId = drinkState.activePourLiquidId || drinkState.quickPourLiquidId || drinkState.activeBaseId;
      const surfaceY = Math.max(0.05, Math.min(0.89, drinkState.getFillLevel() + displacementBonus) * cavity.height);

      material.uniforms.uStreamAlpha.value = alpha;
      material.uniforms.uSurfaceY.value = surfaceY;
      material.uniforms.uTopY.value = cavity.height + 1.35;
      material.uniforms.uCupPos.value.copy(cupPos);
      material.uniforms.uTime.value = elapsed;

      const activeLayer = drinkState.layers.find((l) => l.liquidId === pouringId);
      if (activeLayer) {
        material.uniforms.uPourColor.value.setStyle(activeLayer.colorHex, THREE.LinearSRGBColorSpace);
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    }
  };
}
