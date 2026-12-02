import * as THREE from 'three';
import { pastelColor } from '../config/presets.js';

function createFullscreenTriangle() {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  const uvs = new Float32Array([0, 0, 2, 0, 0, 2]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

const FULLSCREEN_VERT = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export class PainterlyPostFX {
  constructor(renderer, width, height, options = {}) {
    this.renderer = renderer;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.logicalWidth = Math.max(1, options.logicalWidth ?? this.width);
    this.logicalHeight = Math.max(1, options.logicalHeight ?? this.height);
    this.isThumbnail = Boolean(options.isThumbnail);
    this.isStacked = false;

    this.params = {
      styleStrength: options.styleStrength ?? 0.78,
      strokeLength: options.strokeLength ?? 10.0,
      colorSigma: options.colorSigma ?? 0.16,
      impastoStrength: options.impastoStrength ?? 0.045,
      paperStrength: options.paperStrength ?? 0.085,
      speckleStrength: options.speckleStrength ?? 0.052,
      deckleRoughness: options.deckleRoughness ?? 1.0,
      rawSplit: options.rawSplit ?? 0.0,
      paperColor: pastelColor(options.paperColor ?? '#f8f6f0')
    };

    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = createFullscreenTriangle();
    this.passScene = new THREE.Scene();
    this.passMesh = new THREE.Mesh(this.quadGeo, new THREE.MeshBasicMaterial());
    this.passMesh.frustumCulled = false;
    this.passScene.add(this.passMesh);

    this.frameBounds = { left: 0, top: 0, size: 100 };
    this._paperDirty = true;

    this._createRenderTargets();
    this._createMaterials();
    this._updateFrameUniforms();
  }

  _makeRT(w, h, filter = THREE.LinearFilter) {
    return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: filter,
      magFilter: filter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false
    });
  }

  _createRenderTargets() {
    const hw = Math.max(1, Math.floor(this.width * 0.5));
    const hh = Math.max(1, Math.floor(this.height * 0.5));
    this.paperFrameRT = this._makeRT(this.width, this.height);
    this.tensorRT = this._makeRT(hw, hh);
    this.blurHRT = this._makeRT(hw, hh);
    this.flowRT = this._makeRT(hw, hh);
    this.strokeRT = this._makeRT(this.width, this.height);
  }

  _updateFrameUniforms() {
    const w = this.width;
    const h = this.height;
    const lw = Math.max(1, this.logicalWidth);
    const lh = Math.max(1, this.logicalHeight);
    let sqFracX;
    let sqFracY;
    let center;

    if (this.isThumbnail) {
      this.isStacked = false;
      sqFracX = 0.88;
      sqFracY = 0.88;
      center = new THREE.Vector2(0.5, 0.5);
    } else {
      this.isStacked = lw < 860 || lw / Math.max(1, lh) < 0.92;
      if (this.isStacked) {
        const topPad = 64;
        const bottomPad = Math.min(220, Math.max(178, lh * 0.23));
        const sidePad = 18;
        const availH = Math.max(160, lh - topPad - bottomPad);
        const availW = Math.max(160, lw - sidePad * 2);
        const sqCss = Math.min(availH, availW, lh * 0.56);
        const centerYCss = topPad + availH * 0.5;
        sqFracX = sqCss / lw;
        sqFracY = sqCss / lh;
        center = new THREE.Vector2(0.5, 1.0 - centerYCss / lh);
      } else {
        const sideMin = lw >= 1220 ? 256 : 206;
        const sqCss = Math.max(260, Math.min(lh * 0.82, lw - sideMin * 2));
        sqFracX = sqCss / lw;
        sqFracY = sqCss / lh;
        center = new THREE.Vector2(0.5, 0.50);
      }
    }
    const halfSize = new THREE.Vector2(sqFracX * 0.5, sqFracY * 0.5);

    this.frameBounds = {
      left: (center.x - halfSize.x) * w,
      top: (1.0 - (center.y + halfSize.y)) * h,
      size: halfSize.x * 2.0 * w
    };

    if (this.paperMat) {
      this.paperMat.uniforms.uResolution.value.set(w, h);
      this.paperMat.uniforms.uFrameCenter.value.copy(center);
      this.paperMat.uniforms.uFrameHalf.value.copy(halfSize);
      this.paperMat.uniforms.uDeckleRoughness.value = this.params.deckleRoughness;
    }
    if (this.compositeMat) {
      this.compositeMat.uniforms.uResolution.value.set(w, h);
      this.compositeMat.uniforms.uFrameCenter.value.copy(center);
      this.compositeMat.uniforms.uFrameHalf.value.copy(halfSize);
    }
    if (this.tensorMat) {
      this.tensorMat.uniforms.uResolution.value.set(w, h);
    }
    if (this.blurHMat) {
      this.blurHMat.uniforms.uHalfRes.value.set(
        Math.max(1, Math.floor(w * 0.5)),
        Math.max(1, Math.floor(h * 0.5))
      );
    }
    if (this.flowMat) {
      this.flowMat.uniforms.uHalfRes.value.set(
        Math.max(1, Math.floor(w * 0.5)),
        Math.max(1, Math.floor(h * 0.5))
      );
    }
    if (this.strokeMat) {
      this.strokeMat.uniforms.uResolution.value.set(w, h);
    }
  }

  _createMaterials() {
    // Pass 0: Cached Cold-Press Paper Grain, Bristle Height & Deckled Frame Mask
    this.paperMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uResolution: { value: new THREE.Vector2(this.width, this.height) },
        uFrameCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uFrameHalf: { value: new THREE.Vector2(0.3, 0.4) },
        uDeckleRoughness: { value: this.params.deckleRoughness },
        uIsThumbnail: { value: this.isThumbnail ? 1.0 : 0.0 }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform vec2 uResolution;
        uniform vec2 uFrameCenter;
        uniform vec2 uFrameHalf;
        uniform float uDeckleRoughness;
        uniform float uIsThumbnail;
        in vec2 vUv;
        out vec4 fragColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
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
          float s = 0.0;
          float a = 0.5;
          mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = r * p * 2.04;
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec2 px = vUv * uResolution;
          float scale = mix(1.0, 0.55, uIsThumbnail);

          // 1. Cold-press watercolor paper grain (fine tooth + medium pebble + subtle laid rib)
          float fineTooth = vnoise(px * 0.72);
          float pebble = fbm(px * 0.24);
          float rib = 0.5 + 0.5 * sin(px.y * 0.55 + pebble * 1.4);
          float paperGrain = clamp(fineTooth * 0.45 + pebble * 0.45 + rib * 0.10, 0.0, 1.0);

          // 2. Soft organic gouache tooth & subtle scattered fiber relief (no rigid striping)
          mat2 rot28 = mat2(0.883, -0.469, 0.469, 0.883);
          vec2 bCoord = rot28 * px;
          float bristle = vnoise(vec2(bCoord.x * 0.16, bCoord.y * 0.32)) * 0.45
                        + fbm(px * 0.18 + vec2(3.7, 9.2)) * 0.55;

          // 3. Organic deckled dry-brush square frame
          vec2 halfPx = uFrameHalf * uResolution;
          vec2 relPx = (vUv - uFrameCenter) * uResolution;

          // Signed box distance in pixels
          vec2 dBox = abs(relPx) - halfPx;
          float boxSdf = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);

          // Multi-scale edge wobble + bristle drag perpendicular to edges
          float edgeAngleNoise = fbm(relPx * 0.016 * scale + vec2(3.4, 8.1)) - 0.5;
          float fineWobble = (fbm(relPx * 0.095 * scale + vec2(12.2, 4.7)) - 0.5);
          float bristleDrag = (vnoise(vec2(relPx.x * 0.14, relPx.y * 0.42) * scale) - 0.5);

          float rough = uDeckleRoughness * mix(1.0, 0.55, uIsThumbnail);
          float perturb = edgeAngleNoise * 14.0 * rough + fineWobble * 8.5 * rough + bristleDrag * 5.5 * rough;

          // Dry-brush paper tooth erosion right on border
          float edgeDist = boxSdf + perturb;
          float feather = mix(2.2, 3.8, pebble) * rough;
          float frameMask = 1.0 - smoothstep(-feather * 0.6, feather, edgeDist);

          // Sparse detached pigment flecks just outside the painted border
          float outsideBand = smoothstep(1.5, 4.0, edgeDist) * (1.0 - smoothstep(12.0 * rough, 24.0 * rough, edgeDist));
          float cell = vnoise(px * 0.38);
          float fleck = smoothstep(0.87, 0.935, cell) * outsideBand;

          // Edge pigment pooling right inside the dry-brush rim
          float edgePool = smoothstep(-7.0 * rough, -0.5, edgeDist) * (1.0 - smoothstep(-0.5, 2.5, edgeDist));

          fragColor = vec4(paperGrain, bristle, clamp(frameMask, 0.0, 1.0), clamp(max(fleck, edgePool * 0.5), 0.0, 1.0));
        }
      `
    });

    // Pass 1: Half-res 3x3 Sobel Structure Tensor
    this.tensorMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uSceneTex: { value: null },
        uResolution: { value: new THREE.Vector2(this.width, this.height) }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSceneTex;
        uniform vec2 uResolution;
        in vec2 vUv;
        out vec4 fragColor;

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        void main() {
          vec2 t = 1.0 / max(uResolution, vec2(1.0));
          float tl = luma(texture(uSceneTex, vUv + vec2(-t.x,  t.y)).rgb);
          float tc = luma(texture(uSceneTex, vUv + vec2( 0.0,  t.y)).rgb);
          float tr = luma(texture(uSceneTex, vUv + vec2( t.x,  t.y)).rgb);
          float ml = luma(texture(uSceneTex, vUv + vec2(-t.x,  0.0)).rgb);
          float mr = luma(texture(uSceneTex, vUv + vec2( t.x,  0.0)).rgb);
          float bl = luma(texture(uSceneTex, vUv + vec2(-t.x, -t.y)).rgb);
          float bc = luma(texture(uSceneTex, vUv + vec2( 0.0, -t.y)).rgb);
          float br = luma(texture(uSceneTex, vUv + vec2( t.x, -t.y)).rgb);

          float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
          float gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);

          float gain = 7.5;
          float jxx = clamp(gx * gx * gain, 0.0, 1.0);
          float jyy = clamp(gy * gy * gain, 0.0, 1.0);
          float jxy = clamp(gx * gy * gain * 0.5 + 0.5, 0.0, 1.0);

          fragColor = vec4(jxx, jyy, jxy, 1.0);
        }
      `
    });

    // Pass 2: Horizontal 9-tap Separable Gaussian Blur
    this.blurHMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uTensorTex: { value: null },
        uHalfRes: { value: new THREE.Vector2(this.width * 0.5, this.height * 0.5) }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTensorTex;
        uniform vec2 uHalfRes;
        in vec2 vUv;
        out vec4 fragColor;

        void main() {
          vec2 dx = vec2(1.4 / max(uHalfRes.x, 1.0), 0.0);
          float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
          vec4 acc = texture(uTensorTex, vUv) * w[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = dx * float(i);
            acc += texture(uTensorTex, clamp(vUv + off, vec2(0.002), vec2(0.998))) * w[i];
            acc += texture(uTensorTex, clamp(vUv - off, vec2(0.002), vec2(0.998))) * w[i];
          }
          fragColor = acc;
        }
      `
    });

    // Pass 3: Vertical 9-tap Gaussian Blur + Edge Tangent Flow (ETF) Eigenvector
    this.flowMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uBlurHTex: { value: null },
        uHalfRes: { value: new THREE.Vector2(this.width * 0.5, this.height * 0.5) }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uBlurHTex;
        uniform vec2 uHalfRes;
        in vec2 vUv;
        out vec4 fragColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec2 dy = vec2(0.0, 1.4 / max(uHalfRes.y, 1.0));
          float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
          vec4 acc = texture(uBlurHTex, vUv) * w[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = dy * float(i);
            acc += texture(uBlurHTex, clamp(vUv + off, vec2(0.002), vec2(0.998))) * w[i];
            acc += texture(uBlurHTex, clamp(vUv - off, vec2(0.002), vec2(0.998))) * w[i];
          }

          float jxx = acc.r;
          float jyy = acc.g;
          float jxy = (acc.b - 0.5) * 2.0;

          float trace = jxx + jyy;
          float diff = jxx - jyy;
          float disc = sqrt(max(0.0, diff * diff + 4.0 * jxy * jxy));
          float lambda1 = 0.5 * (trace + disc);
          float lambda2 = 0.5 * (trace - disc);

          // Gradient eigenvector -> rotate 90deg for Edge Tangent Flow
          vec2 g = vec2(jxy, lambda1 - jxx);
          if (length(g) < 1e-4) g = vec2(lambda1 - jyy, jxy);
          vec2 tangent = length(g) > 1e-5 ? normalize(vec2(-g.y, g.x)) : vec2(0.89, 0.45);

          // Sweeping pastel background stroke direction when edges are flat
          float sweepAngle = 0.42 + (vnoise(vUv * 4.5) - 0.5) * 0.55;
          vec2 defaultFlow = vec2(cos(sweepAngle), sin(sweepAngle));

          float coherence = clamp((lambda1 - lambda2) / max(trace + 0.02, 0.02), 0.0, 1.0);
          float edgeWeight = smoothstep(0.04, 0.28, trace) * coherence;
          vec2 finalDir = normalize(mix(defaultFlow, tangent, edgeWeight));

          fragColor = vec4(finalDir * 0.5 + 0.5, edgeWeight, 1.0);
        }
      `
    });

    // Pass 4: 20-step Edge-Preserving Bidirectional LIC Stroke Advection + Relief Height
    this.strokeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uSceneTex: { value: null },
        uFlowTex: { value: null },
        uPaperTex: { value: null },
        uResolution: { value: new THREE.Vector2(this.width, this.height) },
        uStrokeLength: { value: this.params.strokeLength },
        uColorSigma: { value: this.params.colorSigma }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSceneTex;
        uniform sampler2D uFlowTex;
        uniform sampler2D uPaperTex;
        uniform vec2 uResolution;
        uniform float uStrokeLength;
        uniform float uColorSigma;

        in vec2 vUv;
        out vec4 fragColor;

        vec2 readFlow(vec2 uv) {
          vec2 f = texture(uFlowTex, clamp(uv, vec2(0.002), vec2(0.998))).rg * 2.0 - 1.0;
          float len = length(f);
          return len > 1e-4 ? f / len : vec2(0.89, 0.45);
        }

        void main() {
          vec3 centerCol = texture(uSceneTex, vUv).rgb;
          vec2 texel = 1.0 / max(uResolution, vec2(1.0));
          float stepPx = max(0.35, uStrokeLength / 10.0);
          float invTwoSigmaSq = 1.0 / max(0.004, 2.0 * uColorSigma * uColorSigma);

          vec3 colSum = centerCol;
          float wSum = 1.0;
          float heightSum = texture(uPaperTex, vUv).g;
          float hWeightSum = 1.0;

          // Forward 10 steps along ETF
          vec2 posF = vUv;
          vec2 dirF = readFlow(vUv);
          for (int i = 1; i <= 10; i++) {
            vec2 nextDir = readFlow(posF);
            if (dot(nextDir, dirF) < 0.0) nextDir = -nextDir;
            dirF = normalize(mix(dirF, nextDir, 0.6));
            posF += dirF * texel * stepPx;

            vec3 sCol = texture(uSceneTex, clamp(posF, vec2(0.002), vec2(0.998))).rgb;
            vec3 d = sCol - centerCol;
            float spatialW = exp(-float(i * i) / 48.0);
            float rangeW = exp(-dot(d, d) * invTwoSigmaSq);
            float w = spatialW * rangeW;

            colSum += sCol * w;
            wSum += w;

            float b = texture(uPaperTex, clamp(posF, vec2(0.002), vec2(0.998))).g;
            heightSum += b * spatialW;
            hWeightSum += spatialW;
          }

          // Backward 10 steps along ETF
          vec2 posB = vUv;
          vec2 dirB = -readFlow(vUv);
          for (int i = 1; i <= 10; i++) {
            vec2 nextDir = readFlow(posB);
            if (dot(nextDir, dirB) < 0.0) nextDir = -nextDir;
            dirB = normalize(mix(dirB, nextDir, 0.6));
            posB += dirB * texel * stepPx;

            vec3 sCol = texture(uSceneTex, clamp(posB, vec2(0.002), vec2(0.998))).rgb;
            vec3 d = sCol - centerCol;
            float spatialW = exp(-float(i * i) / 48.0);
            float rangeW = exp(-dot(d, d) * invTwoSigmaSq);
            float w = spatialW * rangeW;

            colSum += sCol * w;
            wSum += w;

            float b = texture(uPaperTex, clamp(posB, vec2(0.002), vec2(0.998))).g;
            heightSum += b * spatialW;
            hWeightSum += spatialW;
          }

          vec3 advected = colSum / max(wSum, 0.001);
          float relief = heightSum / max(hWeightSum, 0.001);
          fragColor = vec4(advected, relief);
        }
      `
    });

    // Pass 5: Final Painterly Composite (Impasto + Cold-Press Paper + Speckle + Deckled Frame)
    this.compositeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      uniforms: {
        uSceneTex: { value: null },
        uStrokeTex: { value: null },
        uPaperTex: { value: null },
        uFlowTex: { value: null },
        uResolution: { value: new THREE.Vector2(this.width, this.height) },
        uFrameCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uFrameHalf: { value: new THREE.Vector2(0.3, 0.4) },
        uPaperColor: { value: this.params.paperColor },
        uStyleStrength: { value: this.params.styleStrength },
        uImpastoStrength: { value: this.params.impastoStrength },
        uPaperStrength: { value: this.params.paperStrength },
        uSpeckleStrength: { value: this.params.speckleStrength },
        uRawSplit: { value: this.params.rawSplit }
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSceneTex;
        uniform sampler2D uStrokeTex;
        uniform sampler2D uPaperTex;
        uniform sampler2D uFlowTex;
        uniform vec2 uResolution;
        uniform vec2 uFrameCenter;
        uniform vec2 uFrameHalf;
        uniform vec3 uPaperColor;
        uniform float uStyleStrength;
        uniform float uImpastoStrength;
        uniform float uPaperStrength;
        uniform float uSpeckleStrength;
        uniform float uRawSplit;

        in vec2 vUv;
        out vec4 fragColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 orig = texture(uSceneTex, vUv).rgb;
          vec4 strokeData = texture(uStrokeTex, vUv);
          vec4 paperData = texture(uPaperTex, vUv);
          vec2 flow = texture(uFlowTex, vUv).rg * 2.0 - 1.0;

          vec2 texel = 1.0 / max(uResolution, vec2(1.0));
          float paperGrain = paperData.r;
          float frameMask = paperData.b;
          float edgeExtra = paperData.a;

          // Raw split wipe for #debug visual inspection
          if (uRawSplit > 0.001 && vUv.x < uRawSplit) {
            if (abs(vUv.x - uRawSplit) < texel.x * 1.6) {
              fragColor = vec4(vec3(0.25), 1.0);
              return;
            }
            fragColor = vec4(orig, 1.0);
            return;
          }

          // 1. Blend original & ETF stroke-advected gouache color
          vec3 col = mix(orig, strokeData.rgb, uStyleStrength);

          // 2. Impasto gouache stroke relief lighting from advected height field
          float hR = texture(uStrokeTex, vUv + vec2(texel.x * 1.6, 0.0)).a;
          float hL = texture(uStrokeTex, vUv - vec2(texel.x * 1.6, 0.0)).a;
          float hU = texture(uStrokeTex, vUv + vec2(0.0, texel.y * 1.6)).a;
          float hD = texture(uStrokeTex, vUv - vec2(0.0, texel.y * 1.6)).a;
          vec2 gradH = vec2(hR - hL, hU - hD);
          float reliefLight = dot(gradH, normalize(vec2(-0.65, 0.76)));
          col += reliefLight * uImpastoStrength;

          // 3. Soft pastel pigment speckle & fine chalk grain (stronger in midtones)
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          float midMask = 1.0 - smoothstep(0.65, 0.98, luma) * 0.55;
          vec2 perp = vec2(-flow.y, flow.x);
          float microSpeckle = hash21(floor(vUv * uResolution * 0.85)) - 0.5;
          float tooth = (paperGrain - 0.5) * 2.0;

          col += tooth * uPaperStrength * midMask * 0.52;
          col += microSpeckle * uSpeckleStrength * (0.65 + 0.35 * length(perp));

          // Subtle dry watercolor edge pooling right along the deckled inner rim
          col *= 1.0 - edgeExtra * 0.045 * frameMask;

          // 4. Composite onto warm cream cold-press paper + detached border paint flecks
          vec3 paperBg = uPaperColor * (0.988 + 0.024 * (paperGrain - 0.5));

          // For detached flecks outside the border, pull color softly from nearest interior edge
          vec2 inwardDir = normalize(uFrameCenter - vUv + vec2(1e-5));
          vec3 fleckColor = texture(uStrokeTex, clamp(vUv + inwardDir * texel * 14.0, vec2(0.01), vec2(0.99))).rgb;

          float paintAlpha = max(frameMask, edgeExtra * 0.82);
          vec3 paintCol = mix(fleckColor, col, smoothstep(0.05, 0.65, frameMask));
          vec3 finalCol = mix(paperBg, paintCol, clamp(paintAlpha, 0.0, 1.0));

          fragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
        }
      `
    });
  }

  setParam(key, value) {
    if (key === 'paperColor') {
      this.params.paperColor.copy(pastelColor(value));
      this.compositeMat.uniforms.uPaperColor.value.copy(this.params.paperColor);
      return;
    }
    if (key in this.params) {
      this.params[key] = value;
    }
    if (key === 'deckleRoughness') {
      this.paperMat.uniforms.uDeckleRoughness.value = value;
      this._paperDirty = true;
    } else if (key === 'strokeLength') {
      this.strokeMat.uniforms.uStrokeLength.value = value;
    } else if (key === 'colorSigma') {
      this.strokeMat.uniforms.uColorSigma.value = value;
    } else if (key === 'styleStrength') {
      this.compositeMat.uniforms.uStyleStrength.value = value;
    } else if (key === 'impastoStrength') {
      this.compositeMat.uniforms.uImpastoStrength.value = value;
    } else if (key === 'paperStrength') {
      this.compositeMat.uniforms.uPaperStrength.value = value;
    } else if (key === 'speckleStrength') {
      this.compositeMat.uniforms.uSpeckleStrength.value = value;
    } else if (key === 'rawSplit') {
      this.compositeMat.uniforms.uRawSplit.value = value;
    }
  }

  resize(width, height, logicalWidth = width, logicalHeight = height) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const lw = Math.max(1, logicalWidth);
    const lh = Math.max(1, logicalHeight);
    if (w === this.width && h === this.height && lw === this.logicalWidth && lh === this.logicalHeight) {
      return;
    }
    this.logicalWidth = lw;
    this.logicalHeight = lh;
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      const hw = Math.max(1, Math.floor(w * 0.5));
      const hh = Math.max(1, Math.floor(h * 0.5));
      this.paperFrameRT.setSize(w, h);
      this.tensorRT.setSize(hw, hh);
      this.blurHRT.setSize(hw, hh);
      this.flowRT.setSize(hw, hh);
      this.strokeRT.setSize(w, h);
      this._paperDirty = true;
    } else {
      this._paperDirty = true;
    }
    this._updateFrameUniforms();
  }

  _runPass(material, target) {
    this.passMesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.passScene, this.orthoCamera);
  }

  render(sceneTexture, outputTarget = null) {
    if (this._paperDirty) {
      this._runPass(this.paperMat, this.paperFrameRT);
      this._paperDirty = false;
    }

    // Pass 1: Structure tensor
    this.tensorMat.uniforms.uSceneTex.value = sceneTexture;
    this._runPass(this.tensorMat, this.tensorRT);

    // Pass 2: Horizontal blur
    this.blurHMat.uniforms.uTensorTex.value = this.tensorRT.texture;
    this._runPass(this.blurHMat, this.blurHRT);

    // Pass 3: Vertical blur + ETF
    this.flowMat.uniforms.uBlurHTex.value = this.blurHRT.texture;
    this._runPass(this.flowMat, this.flowRT);

    // Pass 4: Bidirectional LIC stroke advection
    this.strokeMat.uniforms.uSceneTex.value = sceneTexture;
    this.strokeMat.uniforms.uFlowTex.value = this.flowRT.texture;
    this.strokeMat.uniforms.uPaperTex.value = this.paperFrameRT.texture;
    this._runPass(this.strokeMat, this.strokeRT);

    // Pass 5: Final composite
    this.compositeMat.uniforms.uSceneTex.value = sceneTexture;
    this.compositeMat.uniforms.uStrokeTex.value = this.strokeRT.texture;
    this.compositeMat.uniforms.uPaperTex.value = this.paperFrameRT.texture;
    this.compositeMat.uniforms.uFlowTex.value = this.flowRT.texture;
    this._runPass(this.compositeMat, outputTarget);
  }

  dispose() {
    this.quadGeo.dispose();
    this.paperFrameRT.dispose();
    this.tensorRT.dispose();
    this.blurHRT.dispose();
    this.flowRT.dispose();
    this.strokeRT.dispose();
    this.paperMat.dispose();
    this.tensorMat.dispose();
    this.blurHMat.dispose();
    this.flowMat.dispose();
    this.strokeMat.dispose();
    this.compositeMat.dispose();
  }
}
