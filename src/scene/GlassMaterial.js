import * as THREE from 'three';
import { pastelColor } from '../config/presets.js';

const SHARED_WOBBLE_VERT = /* glsl */ `
  in float aHeightNorm;
  in float aRimWeight;

  uniform vec2 uWobble;
  uniform vec2 uCupTilt;
  uniform float uTime;

  out vec3 vWorldPos;
  out vec3 vWorldNormal;
  out vec2 vUv;
  out float vHeightNorm;
  out float vRimWeight;

  vec3 applyCupMotion(vec3 pos, float hNorm) {
    // Tilt rigid cup slightly from drag physics
    float tiltAngleX = uCupTilt.y * 0.42;
    float tiltAngleZ = -uCupTilt.x * 0.42;
    vec3 p = pos;
    p.x += p.y * tiltAngleZ;
    p.z += p.y * tiltAngleX;

    // Subtle organic jelly coupling near mid-upper wall
    float flex = smoothstep(0.15, 0.95, hNorm) * 0.025;
    p.x += uWobble.x * flex;
    p.z += uWobble.y * flex;
    return p;
  }
`;

export function createCupBackMaterial(preset) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    customProgramCacheKey: () => 'atelier_cup_back_v2',
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    toneMapped: false,
    uniforms: {
      uGlassTint: { value: pastelColor(preset.glass.tint) },
      uRimColor: { value: pastelColor(preset.glass.rimHighlight) },
      uLightDir: { value: new THREE.Vector3(...preset.lightDir).normalize() },
      uGlassWeight: { value: 1.0 },
      uWobble: { value: new THREE.Vector2() },
      uCupTilt: { value: new THREE.Vector2() },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      ${SHARED_WOBBLE_VERT}
      void main() {
        vUv = uv;
        vHeightNorm = aHeightNorm;
        vRimWeight = aRimWeight;
        vec3 moved = applyCupMotion(position, aHeightNorm);
        vec4 world = modelMatrix * vec4(moved, 1.0);
        vWorldPos = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlassTint;
      uniform vec3 uRimColor;
      uniform vec3 uLightDir;
      uniform float uGlassWeight;
      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec2 vUv;
      in float vHeightNorm;
      in float vRimWeight;
      out vec4 fragColor;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // BackSide normal faces inward; flip for interior bounce
        float ndotv = abs(dot(-N, V));
        float fresnel = pow(1.0 - ndotv, 2.3);
        float streak = 0.5 + 0.5 * sin(vUv.x * 62.83 + vHeightNorm * 2.0);
        float wDelta = uGlassWeight - 1.0;
        float alpha = mix(0.06, 0.24, fresnel) * (1.0 + wDelta * 0.36) + vRimWeight * (0.11 + wDelta * 0.045) + streak * 0.025;
        vec3 col = mix(uGlassTint, uRimColor, clamp(fresnel * 0.8 + vRimWeight * 0.45, 0.0, 1.0));
        fragColor = vec4(col, clamp(alpha, 0.0, clamp(0.36 + wDelta * 0.10, 0.28, 0.44)));
      }
    `
  });
}

export function createLiquidMaterial(preset) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide,
    toneMapped: false,
    uniforms: {
      uRefractTex: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 800) },
      uTintColor: { value: pastelColor(preset.jelly.tintColor) },
      uAbsorbColor: { value: pastelColor(preset.jelly.absorbColor) },
      uLightDir: { value: new THREE.Vector3(...preset.lightDir).normalize() },
      uOpacity: { value: preset.jelly.opacity },
      uIorOffset: { value: preset.jelly.iorOffset },
      uBlurMip: { value: preset.jelly.blurMip },
      uWobble: { value: new THREE.Vector2() },
      uCupTilt: { value: new THREE.Vector2() },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      ${SHARED_WOBBLE_VERT}
      in float aMeniscus;
      out float vMeniscus;

      void main() {
        vUv = uv;
        vHeightNorm = aHeightNorm;
        vRimWeight = aRimWeight;
        vMeniscus = aMeniscus;

        vec3 p = position;
        float tiltAngleX = uCupTilt.y * 0.42;
        float tiltAngleZ = -uCupTilt.x * 0.42;
        p.x += p.y * tiltAngleZ;
        p.z += p.y * tiltAngleX;

        // Soft-body shear wobble inside the jelly
        float wWeight = smoothstep(0.28, 0.92, aHeightNorm);
        p.x += uWobble.x * wWeight * 0.14;
        p.z += uWobble.y * wWeight * 0.14;
        // Surface slosh height tilt along wobble direction
        if (aMeniscus > 0.001) {
          float slosh = dot(p.xz, uWobble) * 0.22 * aMeniscus;
          p.y += slosh;
        }

        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorldPos = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRefractTex;
      uniform vec2 uResolution;
      uniform vec3 uTintColor;
      uniform vec3 uAbsorbColor;
      uniform vec3 uLightDir;
      uniform float uOpacity;
      uniform float uIorOffset;
      uniform float uBlurMip;
      uniform float uTime;

      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec2 vUv;
      in float vHeightNorm;
      in float vRimWeight;
      in float vMeniscus;
      out vec4 fragColor;

      float ign(vec2 p) {
        return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
      }

      vec3 sampleSoftRefract(vec2 baseUv, vec2 dir, float mip) {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        float angle = ign(gl_FragCoord.xy) * 6.2831853;
        mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
        float spread = 1.8 * exp2(mip * 0.55);

        vec3 sum = textureLod(uRefractTex, clamp(baseUv, vec2(0.015), vec2(0.985)), mip).rgb * 0.32;
        vec2 offsets[4] = vec2[4](
          vec2(1.0, 0.0),
          vec2(-1.0, 0.0),
          vec2(0.0, 1.0),
          vec2(0.0, -1.0)
        );
        for (int i = 0; i < 4; i++) {
          vec2 o = rot * offsets[i] * texel * spread + dir * 0.15;
          sum += textureLod(uRefractTex, clamp(baseUv + o, vec2(0.015), vec2(0.985)), mip).rgb * 0.17;
        }
        return sum;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 viewN = normalize((viewMatrix * vec4(N, 0.0)).xyz);

        vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
        float edgeGuard = smoothstep(0.02, 0.25, abs(dot(N, V)));
        vec2 refractShift = -viewN.xy * uIorOffset * (0.45 + 0.55 * edgeGuard);

        vec3 bg = sampleSoftRefract(screenUv + refractShift, refractShift, uBlurMip);

        // Beer-Lambert depth absorption tinted toward clear luminous jelly (keeps submerged fruit readable!)
        float pathLen = mix(0.38, 1.05, 1.0 - abs(dot(N, V)));
        vec3 absorb = exp(-(vec3(1.0) - uAbsorbColor) * pathLen * 0.72);
        vec3 transmitted = bg * mix(vec3(1.0), uTintColor * 1.15, 0.34) * mix(vec3(1.0), absorb, 0.35);

        // Soft luminous jelly body scatter concentrated near top surface & rim
        float wrapL = clamp(dot(N, uLightDir) * 0.5 + 0.5, 0.0, 1.0);
        float backScatter = pow(clamp(dot(V, -uLightDir), 0.0, 1.0), 2.5);
        vec3 jellyGlow = uTintColor * (0.74 + 0.34 * wrapL + 0.22 * backScatter);

        float fresnel = pow(1.0 - abs(dot(N, V)), 2.8);
        float topBias = smoothstep(0.55, 0.88, vHeightNorm) * 0.28 + vMeniscus * 0.16;
        float tintMix = clamp(uOpacity * 0.26 + topBias + fresnel * 0.20, 0.0, 0.62);
        vec3 col = mix(transmitted, jellyGlow, tintMix);

        // Top meniscus & delicate highlight
        float spec = pow(max(dot(reflect(-uLightDir, N), V), 0.0), 28.0);
        col += vec3(0.94, 1.0, 0.94) * (spec * 0.16 + vMeniscus * 0.10 + fresnel * 0.08);

        fragColor = vec4(col, 0.94);
      }
    `
  });
}

export function createCupFrontMaterial(preset, doubleSided = false) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    customProgramCacheKey: () => (doubleSided ? 'atelier_cup_front_ds_v2' : 'atelier_cup_front_fs_v2'),
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    toneMapped: false,
    uniforms: {
      uRefractTex: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 800) },
      uGlassTint: { value: pastelColor(preset.glass.tint) },
      uRimColor: { value: pastelColor(preset.glass.rimHighlight) },
      uLightDir: { value: new THREE.Vector3(...preset.lightDir).normalize() },
      uIorOffset: { value: preset.glass.iorOffset },
      uBlurMip: { value: preset.glass.blurMip },
      uGlassWeight: { value: 1.0 },
      uWobble: { value: new THREE.Vector2() },
      uCupTilt: { value: new THREE.Vector2() },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      ${SHARED_WOBBLE_VERT}
      void main() {
        vUv = uv;
        vHeightNorm = aHeightNorm;
        vRimWeight = aRimWeight;
        vec3 moved = applyCupMotion(position, aHeightNorm);
        vec4 world = modelMatrix * vec4(moved, 1.0);
        vWorldPos = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRefractTex;
      uniform vec2 uResolution;
      uniform vec3 uGlassTint;
      uniform vec3 uRimColor;
      uniform vec3 uLightDir;
      uniform float uIorOffset;
      uniform float uBlurMip;
      uniform float uGlassWeight;

      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec2 vUv;
      in float vHeightNorm;
      in float vRimWeight;
      out vec4 fragColor;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 rawN = normalize(vWorldNormal);
        if (!gl_FrontFacing) rawN = -rawN;

        // Subtle hand-painted surface perturbation so specular strokes feel organic
        float n1 = valueNoise(vec2(vUv.x * 18.0, vHeightNorm * 8.0)) - 0.5;
        float n2 = valueNoise(vec2(vUv.x * 32.0 + 7.1, vHeightNorm * 14.0)) - 0.5;
        vec3 N = normalize(rawN + vec3(n1 * 0.045, n2 * 0.03, n1 * 0.045));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 viewN = normalize((viewMatrix * vec4(N, 0.0)).xyz);
        vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));

        float ndotv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndotv, 2.55);

        // Edge refraction guard so rim doesn't pull jarring background gaps
        float guard = smoothstep(0.04, 0.36, ndotv);
        vec2 offset = -viewN.xy * uIorOffset * (0.25 + 0.75 * guard);
        vec2 disp = offset * 0.16;

        float mip = mix(uBlurMip * 0.55, uBlurMip * 1.15, fresnel);
        float r = textureLod(uRefractTex, clamp(screenUv + offset + disp, vec2(0.015), vec2(0.985)), mip).r;
        float g = textureLod(uRefractTex, clamp(screenUv + offset, vec2(0.015), vec2(0.985)), mip).g;
        float b = textureLod(uRefractTex, clamp(screenUv + offset - disp, vec2(0.015), vec2(0.985)), mip).b;
        vec3 refracted = vec3(r, g, b);

        // Specular anti-aliasing
        vec3 dndu = dFdx(N);
        vec3 dndv = dFdy(N);
        float variance = dot(dndu, dndu) + dot(dndv, dndv);
        float specPower = mix(38.0, 12.0, clamp(variance * 3.5, 0.0, 1.0));

        vec3 H1 = normalize(uLightDir + V);
        vec3 H2 = normalize(normalize(vec3(0.55, 0.85, 0.35)) + V);
        float spec1 = pow(max(dot(N, H1), 0.0), specPower);
        float spec2 = pow(max(dot(N, H2), 0.0), specPower * 0.65);

        // Vertical plastic molding sheen
        float streak = pow(0.5 + 0.5 * sin(vUv.x * 50.26 + 0.8), 3.0) * (1.0 - vRimWeight * 0.6);

        float wDelta = uGlassWeight - 1.0;
        float rimGlow = clamp(
          fresnel * (0.55 + wDelta * 0.24) + vRimWeight * (0.24 + 0.48 * fresnel) * (1.0 + wDelta * 0.22),
          0.0,
          clamp(0.84 + wDelta * 0.08, 0.74, 0.90)
        );
        vec3 col = mix(
          refracted * mix(vec3(1.0), uGlassTint, clamp(0.16 + wDelta * 0.08, 0.08, 0.26)),
          uRimColor,
          rimGlow * 0.72
        );
        col += uRimColor * (spec1 * (0.28 + wDelta * 0.08) + spec2 * 0.16 + streak * 0.04);

        // Keep thin cups airy & crisp while heavier thick vessels gather stronger rim presence
        float alpha = clamp(
          (0.10 + wDelta * 0.04) + fresnel * (0.68 + wDelta * 0.18) + vRimWeight * (0.44 + wDelta * 0.12) + spec1 * 0.25,
          0.07,
          0.95
        );
        fragColor = vec4(col, alpha);
      }
    `
  });
}

export function syncGlassMaterialFromPreset(mat, preset, isFront = false, cavity = null) {
  if (!mat || !preset) return;
  const u = mat.uniforms;
  const weight = cavity?.wallOpticalWeight ?? 1.0;
  u.uGlassTint.value.setStyle(preset.glass.tint, THREE.LinearSRGBColorSpace);
  u.uRimColor.value.setStyle(preset.glass.rimHighlight, THREE.LinearSRGBColorSpace);
  u.uLightDir.value.set(...preset.lightDir).normalize();
  u.uGlassWeight.value = weight;
  if (isFront) {
    u.uIorOffset.value = preset.glass.iorOffset * THREE.MathUtils.clamp(weight, 0.65, 1.55);
    u.uBlurMip.value = preset.glass.blurMip;
  }
}

export function copyGlassUniforms(srcMat, dstMat, isFront = false) {
  if (!srcMat || !dstMat) return;
  const s = srcMat.uniforms;
  const d = dstMat.uniforms;
  d.uGlassTint.value.copy(s.uGlassTint.value);
  d.uRimColor.value.copy(s.uRimColor.value);
  d.uLightDir.value.copy(s.uLightDir.value);
  d.uGlassWeight.value = s.uGlassWeight.value;
  d.uWobble.value.copy(s.uWobble.value);
  d.uCupTilt.value.copy(s.uCupTilt.value);
  d.uTime.value = s.uTime.value;
  if (isFront) {
    d.uResolution.value.copy(s.uResolution.value);
    d.uIorOffset.value = s.uIorOffset.value;
    d.uBlurMip.value = s.uBlurMip.value;
    d.uRefractTex.value = s.uRefractTex.value;
  }
}
