import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEFAULT_POSTFX, PRESETS, pastelColor } from '../config/presets.js';
import { createCupRig } from './CupGeometry.js';
import { createCupBackMaterial, createCupFrontMaterial } from './GlassMaterial.js';
import { createMultiLayerLiquidVolume } from './LiquidGeometry.js';
import { createPourStream } from './PourStream.js';
import { createTableBackdrop } from './TableBackdrop.js';
import { createSparkleField } from './SparkleField.js';
import { createPoppingFX } from './PoppingFX.js';
import { createStirRod } from './StirRod.js';
import { SoundEngine } from '../audio/SoundEngine.js';
import { JellyWobbleController } from '../physics/JellyWobble.js';
import { ToppingSystem } from '../physics/ToppingSystem.js';
import { DrinkState } from '../state/DrinkState.js';
import { PainterlyPostFX } from '../postfx/PainterlyPostFX.js';

function createFullscreenTriangle() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  return geo;
}

export class DrinkStage {
  constructor(canvas, initialPreset = 'kiwi') {
    this.canvas = canvas;
    this.activePresetKey = initialPreset;
    this.preset = PRESETS[initialPreset] ?? PRESETS.kiwi;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.width = Math.max(1, Math.floor(canvas.clientWidth * this.dpr));
    this.height = Math.max(1, Math.floor(canvas.clientHeight * this.dpr));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);

    this.scene = new THREE.Scene();
    this.renderer.setClearColor(pastelColor(this.preset.table.topMistColor), 1);

    this.camera = new THREE.PerspectiveCamera(35, this.width / this.height, 0.1, 220);
    this.camera.position.set(0.32, 3.92, 5.75);
    this.camera.lookAt(0.0, 0.68, 0.0);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0.0, 0.68, 0.0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = 1.24;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 9.2;
    this.controls.update();

    this._createRenderTargets();
    this._createBlitHelper();

    this.postFX = new PainterlyPostFX(this.renderer, this.width, this.height, {
      ...DEFAULT_POSTFX,
      logicalWidth: canvas.clientWidth,
      logicalHeight: canvas.clientHeight,
      paperColor: this.preset.paperColor
    });
    this._syncCameraFovToFrame();

    this.cupRoot = new THREE.Group();
    this.scene.add(this.cupRoot);

    this.sound = new SoundEngine();
    this.drinkState = new DrinkState();
    this.toppingSystem = new ToppingSystem(this.cupRoot);
    this.liquidVolume = createMultiLayerLiquidVolume(this.preset);
    this.pourStream = createPourStream(this.preset);
    this.poppingFX = createPoppingFX();
    this.stirRod = createStirRod(this.preset);
    this.cupRoot.add(this.liquidVolume.mesh, this.stirRod.group, this.poppingFX.mesh);
    this.scene.add(this.pourStream.mesh);

    this.wobble = new JellyWobbleController({
      canvas,
      camera: this.camera,
      controls: this.controls,
      cavity: null,
      cupGroup: this.cupRoot
    });
    this.wobble.onStateChange({
      onShake: (strength) => {
        this.drinkState.addShakeImpulse(0.45 * strength);
        this.toppingSystem.reignitePopping(0.9);
        this.sound.playShake();
      }
    });

    this._fizzAccum = 0;
    this._onStirModeChange = null;

    this.table = null;
    this.sparkles = null;
    this.cupRig = null;
    this.cupBackMat = null;
    this.cupFrontMat = null;
    this.lidRimMat = null;

    this._cupSquish = 0;
    this._cupSquishVel = 0;
    this._clearAnim = null;

    this.loadPreset(initialPreset);

    this._clock = new THREE.Clock();
    this._rafId = 0;
    this._onFrame = null;
  }

  _makeSceneTarget(w, h) {
    return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false
    });
  }

  _makeRefractTarget(w, h) {
    return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: true
    });
  }

  _createRenderTargets() {
    this.sceneTarget = this._makeSceneTarget(this.width, this.height);
    this.refractTargetA = this._makeRefractTarget(this.width, this.height);
    this.refractTargetB = this._makeRefractTarget(this.width, this.height);
  }

  _createBlitHelper() {
    this.blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.blitScene = new THREE.Scene();
    this.blitGeo = createFullscreenTriangle();
    this.blitMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uSrc: { value: null }
      },
      vertexShader: /* glsl */ `
        out vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSrc;
        in vec2 vUv;
        out vec4 fragColor;
        void main() {
          fragColor = texture(uSrc, vUv);
        }
      `
    });
    const mesh = new THREE.Mesh(this.blitGeo, this.blitMat);
    mesh.frustumCulled = false;
    this.blitScene.add(mesh);
  }

  _blit(srcTexture, dstTarget) {
    this.blitMat.uniforms.uSrc.value = srcTexture;
    this.renderer.setRenderTarget(dstTarget);
    this.renderer.render(this.blitScene, this.blitCamera);
  }

  _rebuildCupGeometry(cupType) {
    if (this.cupRig) {
      this.cupRoot.remove(this.cupRig.group);
      this.cupRig.dispose();
    }
    this.cupBackMat?.dispose();
    this.cupFrontMat?.dispose();
    this.lidRimMat?.dispose();

    this.cupRig = createCupRig(cupType);
    this.cupBackMat = createCupBackMaterial(this.preset);
    this.cupFrontMat = createCupFrontMaterial(this.preset, false);
    this.lidRimMat = createCupFrontMaterial(this.preset, true);

    this.cupRig.cupBackMesh.material = this.cupBackMat;
    this.cupRig.cupFrontMesh.material = this.cupFrontMat;
    this.cupRig.lidRimMesh.material = this.lidRimMat;

    this.cupRoot.add(this.cupRig.group);
    this.wobble.setCavity(this.cupRig.cavity);
    this.table?.updateCupCavity(this.cupRig.cavity);
    this._syncResolutionUniforms(this.width, this.height);
  }

  loadPreset(presetKey, { withPop = false } = {}) {
    this._finishClearSwapImmediately();
    this.setStirMode(false);
    const next = PRESETS[presetKey] ?? PRESETS.kiwi;
    this.activePresetKey = next.id;
    this.preset = next;
    this.renderer.setClearColor(pastelColor(next.table.topMistColor), 1);

    this._rebuildCupGeometry(next.cupType);
    this.drinkState.loadFromPreset(next);
    this.toppingSystem.loadFromPreset(next);
    this.poppingFX?.clear();

    if (!this.table) {
      this.table = createTableBackdrop(next, this.cupRig.cavity);
      this.scene.add(this.table.mesh);
    } else {
      this.table.updatePreset(next, this.cupRig.cavity);
    }

    if (!this.sparkles) {
      this.sparkles = createSparkleField(next);
      this.scene.add(this.sparkles.mesh);
    } else {
      this.sparkles.updatePreset(next);
    }

    this.postFX.setParam('paperColor', next.paperColor);
    this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity);
    this.table.updateLiveDrinkMood(this.drinkState.getOpticalSummary(), 0, true);

    if (withPop) {
      this.wobble.shake(0.65);
    }
  }

  // Round 2 interactive drink-mixing APIs
  selectBase(liquidId) {
    this.drinkState.setActiveBase(liquidId);
  }

  startPour(liquidId) {
    this._finishClearSwapImmediately();
    this.drinkState.startPour(liquidId);
    this.toppingSystem.reignitePopping(0.8);
  }

  stopPour() {
    this.drinkState.stopPour();
  }

  quickSplash(liquidId) {
    this._finishClearSwapImmediately();
    this.drinkState.triggerQuickSplash(liquidId);
    this.toppingSystem.reignitePopping(0.8);
    this.wobble.wobbleVel.x += (Math.random() - 0.5) * 0.7;
    this.wobble.wobbleVel.y += (Math.random() - 0.5) * 0.7;
  }

  getToppingCount() {
    return this.toppingSystem.getCount();
  }

  dropTopping(toppingId, countOverride) {
    this._finishClearSwapImmediately();
    const baseFill = this.drinkState.getFillLevel();
    const dispBonus = baseFill > 0.005 ? this.toppingSystem.getDisplacementFill() : 0;
    const res = this.toppingSystem.dropTopping(
      toppingId,
      this.cupRig.cavity,
      baseFill + dispBonus,
      this.preset,
      countOverride
    );
    if (res.added > 0) {
      this.drinkState._emitChange();
    }
    return res;
  }

  toggleCupType() {
    this._finishClearSwapImmediately();
    const nextCupType = this.drinkState.cupType === 'bulky' ? 'deli' : 'bulky';
    this.drinkState.cupType = nextCupType;
    this.drinkState._emitChange();
    this._rebuildCupGeometry(nextCupType);
    this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity);
    this.wobble.shake(0.45);
    return nextCupType;
  }

  _applySquishScale(group, squish) {
    const clamped = THREE.MathUtils.clamp(squish, -0.22, 0.28);
    const sy = THREE.MathUtils.clamp(1.0 + clamped, 0.76, 1.24);
    const sxz = 1.0 / Math.sqrt(sy);
    group.scale.set(sxz, sy, sxz);
  }

  _stepSquishSpring(obj, squishKey, velKey, dt, k = 215.0, d = 11.2) {
    const stepDt = Math.min(dt, 0.033);
    if (stepDt <= 0) return;
    const subDt = stepDt * 0.5;
    for (let s = 0; s < 2; s++) {
      const acc = -k * obj[squishKey] - d * obj[velKey];
      obj[velKey] += acc * subDt;
      obj[squishKey] += obj[velKey] * subDt;
    }
    obj[squishKey] = THREE.MathUtils.clamp(obj[squishKey], -0.22, 0.28);
    if (Math.abs(obj[squishKey]) < 0.0008 && Math.abs(obj[velKey]) < 0.008) {
      obj[squishKey] = 0;
      obj[velKey] = 0;
    }
  }

  _clearContentsNow() {
    this.drinkState.empty();
    this.toppingSystem.clear();
    this.poppingFX.clear();
    this.drinkState._emitChange();
    this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity);
  }

  _disposeClearIncoming(anim) {
    if (!anim) return;
    this.scene.remove(anim.incomingGroup);
    anim.incomingRig.dispose();
    anim.incomingBackMat.dispose();
    anim.incomingFrontMat.dispose();
    anim.incomingLidMat.dispose();
  }

  _finishClearSwapImmediately() {
    const anim = this._clearAnim;
    if (!anim) return;
    this._clearAnim = null;

    this._disposeClearIncoming(anim);
    if (!anim.handedOff) {
      this._clearContentsNow();
    }

    this.wobble.cupPos.set(0, 0);
    this.wobble.cupVel.set(0, 0);
    this.wobble.targetPos.set(0, 0);
    this.wobble.setSlideLocked(false);

    this.cupRoot.position.set(0, 0, 0);
    this.cupRoot.scale.set(1, 1, 1);
    this._cupSquish = 0;
    this._cupSquishVel = 0;

    if (this.table) {
      this.table.material.uniforms.uCup2ShadowStrength.value = 0.0;
      this.table.material.uniforms.uCupPos2.value.set(99, 99);
    }
  }

  _startClearSwap() {
    if (this._clearAnim?.active) {
      this._finishClearSwapImmediately();
    }

    this.drinkState.stopPour();
    this.setStirMode(false);
    this.wobble.setSlideLocked(true);

    const rightDir = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    rightDir.y = 0;
    if (rightDir.lengthSq() < 1e-4) {
      rightDir.set(1, 0, 0);
    } else {
      rightDir.normalize();
    }

    const incomingRig = createCupRig(this.drinkState.cupType);
    const incomingBackMat = createCupBackMaterial(this.preset);
    const incomingFrontMat = createCupFrontMaterial(this.preset, false);
    const incomingLidMat = createCupFrontMaterial(this.preset, true);

    incomingFrontMat.uniforms.uResolution.value.set(this.width, this.height);
    incomingLidMat.uniforms.uResolution.value.set(this.width, this.height);

    incomingRig.cupBackMesh.material = incomingBackMat;
    incomingRig.cupFrontMesh.material = incomingFrontMat;
    incomingRig.lidRimMesh.material = incomingLidMat;

    const incomingGroup = new THREE.Group();
    incomingGroup.add(incomingRig.group);
    incomingGroup.position.set(rightDir.x * 3.75, 0, rightDir.z * 3.75);
    this.scene.add(incomingGroup);

    this._clearAnim = {
      active: true,
      t: 0,
      bumped: false,
      handedOff: false,
      rightDir,
      oldStartX: this.wobble.cupPos.x,
      oldStartZ: this.wobble.cupPos.y,
      oldOffset: 0,
      oldVel: 0,
      newOffset: 3.75,
      newVel: 0,
      newTilt: new THREE.Vector2(),
      newWobble: new THREE.Vector2(),
      newSquish: -0.06,
      newSquishVel: 0,
      incomingRig,
      incomingBackMat,
      incomingFrontMat,
      incomingLidMat,
      incomingGroup
    };
  }

  _updateClearSwap(dt, elapsed) {
    const anim = this._clearAnim;
    if (!anim || !anim.active) return;

    const stepDt = Math.min(dt, 0.04);
    anim.t += stepDt;

    if (!anim.bumped) {
      const u = THREE.MathUtils.clamp(anim.t / 0.20, 0, 1);
      const ease = Math.pow(u, 1.35);
      anim.newOffset = THREE.MathUtils.lerp(3.75, 1.72, ease);
      anim.newTilt.set(anim.rightDir.x * 0.16 * u, anim.rightDir.z * 0.16 * u);
      anim.newSquish = -0.07 * Math.sin(u * Math.PI * 0.7);
    }

    if (anim.t >= 0.20 && !anim.bumped) {
      anim.bumped = true;
      anim.oldVel = -12.4;
      anim.newVel = -5.6;
      this.sound.playCupBonk();

      this.wobble.wobbleVel.x -= anim.rightDir.x * 7.8;
      this.wobble.wobbleVel.y -= anim.rightDir.z * 7.8;
      this.wobble.tiltVel.x -= anim.rightDir.x * 2.8;
      this.wobble.tiltVel.y -= anim.rightDir.z * 2.8;
      this._cupSquishVel += 6.2;
      this.toppingSystem.reignitePopping(0.95);

      anim.newSquishVel += 6.8;
      anim.newWobble.set(anim.rightDir.x * 0.32, anim.rightDir.z * 0.32);
    }

    if (anim.bumped && !anim.handedOff) {
      anim.oldVel *= Math.exp(-0.8 * stepDt);
      anim.oldOffset += anim.oldVel * stepDt;

      const acc = (0 - anim.newOffset) * 98.0 - anim.newVel * 9.2;
      anim.newVel += acc * stepDt;
      anim.newOffset += anim.newVel * stepDt;

      const targetTiltX = THREE.MathUtils.clamp(-anim.rightDir.x * anim.newVel * 0.04, -0.26, 0.26);
      const targetTiltZ = THREE.MathUtils.clamp(-anim.rightDir.z * anim.newVel * 0.04, -0.26, 0.26);
      const tiltFollow = 1.0 - Math.exp(-14.0 * stepDt);
      anim.newTilt.x = THREE.MathUtils.lerp(anim.newTilt.x, targetTiltX, tiltFollow);
      anim.newTilt.y = THREE.MathUtils.lerp(anim.newTilt.y, targetTiltZ, tiltFollow);

      const wobDecay = Math.exp(-3.2 * stepDt);
      anim.newWobble.multiplyScalar(wobDecay);
      this._stepSquishSpring(anim, 'newSquish', 'newSquishVel', stepDt);
    }

    const oldX = anim.oldStartX + anim.rightDir.x * anim.oldOffset;
    const oldZ = anim.oldStartZ + anim.rightDir.z * anim.oldOffset;
    this.cupRoot.position.set(oldX, 0, oldZ);
    this.wobble.cupPos.set(oldX, oldZ);
    this._stepSquishSpring(this, '_cupSquish', '_cupSquishVel', stepDt);
    this._applySquishScale(this.cupRoot, this._cupSquish);

    const newX = anim.rightDir.x * anim.newOffset;
    const newZ = anim.rightDir.z * anim.newOffset;
    anim.incomingGroup.position.set(newX, 0, newZ);
    this._applySquishScale(anim.incomingGroup, anim.newSquish);

    for (const mat of [anim.incomingBackMat, anim.incomingFrontMat, anim.incomingLidMat]) {
      mat.uniforms.uWobble.value.copy(anim.newWobble);
      mat.uniforms.uCupTilt.value.copy(anim.newTilt);
      mat.uniforms.uTime.value = elapsed;
    }

    if (this.table) {
      this.table.material.uniforms.uCupPos2.value.set(newX, newZ);
      this.table.material.uniforms.uCup2ShadowStrength.value = 0.44;
    }

    if (anim.oldOffset <= -4.8 || anim.t >= 0.62) {
      anim.handedOff = true;
      this._clearContentsNow();

      this.wobble.cupPos.set(newX, newZ);
      this.wobble.cupVel.set(anim.rightDir.x * anim.newVel, anim.rightDir.z * anim.newVel);
      this.wobble.targetPos.set(0, 0);
      this.wobble.cupTilt.copy(anim.newTilt);
      this.wobble.tiltVel.set(anim.rightDir.x * 0.8, anim.rightDir.z * 0.8);
      this.wobble.wobble.copy(anim.newWobble);
      this.wobble.wobbleVel.set(anim.rightDir.x * 2.2, anim.rightDir.z * 2.2);

      this._cupSquish = anim.newSquish;
      this._cupSquishVel = anim.newSquishVel;
      this.cupRoot.position.set(newX, 0, newZ);
      this._applySquishScale(this.cupRoot, this._cupSquish);

      this._disposeClearIncoming(anim);
      if (this.table) {
        this.table.material.uniforms.uCup2ShadowStrength.value = 0.0;
        this.table.material.uniforms.uCupPos2.value.set(99, 99);
      }
      this.wobble.setSlideLocked(false);
      this._clearAnim = null;
    }
  }

  emptyCup({ animate = true } = {}) {
    if (!animate) {
      this._finishClearSwapImmediately();
      this._clearContentsNow();
      this.wobble.shake(0.32);
      return;
    }
    this._startClearSwap();
  }

  shakeCup() {
    this.wobble.shake(1.0, false);
    this.drinkState.addShakeImpulse(0.45);
    this.toppingSystem.reignitePopping(0.9);
    this.sound.playShake();
  }

  isStackedLayout() {
    return Boolean(this.postFX?.isStacked);
  }

  isStirMode() {
    return Boolean(this.stirRod?.active);
  }

  setStirMode(enabled) {
    const next = Boolean(enabled);
    if (!this.stirRod || !this.wobble) return;
    if (this.stirRod.active === next && this.wobble.stirMode === next) return;

    this.stirRod.setActive(next);
    this.wobble.setStirMode(next, {
      onStirMove: (localX, localZ) => {
        this.stirRod.setTargetFromLocalXZ(localX, localZ, this.cupRig?.cavity);
      },
      onStirEnd: () => {
        this.stirRod.clearManualTarget();
      }
    });
    this._onStirModeChange?.(next);
  }

  toggleStirMode() {
    this.setStirMode(!this.isStirMode());
    return this.isStirMode();
  }

  onStirModeChange(cb) {
    this._onStirModeChange = cb;
  }

  _syncResolutionUniforms(w, h) {
    if (this.liquidVolume?.material) {
      this.liquidVolume.material.uniforms.uResolution.value.set(w, h);
    }
    if (this.cupFrontMat) {
      this.cupFrontMat.uniforms.uResolution.value.set(w, h);
    }
    if (this.lidRimMat) {
      this.lidRimMat.uniforms.uResolution.value.set(w, h);
    }
    if (this._clearAnim) {
      this._clearAnim.incomingFrontMat.uniforms.uResolution.value.set(w, h);
      this._clearAnim.incomingLidMat.uniforms.uResolution.value.set(w, h);
    }
  }

  _syncMotionUniforms(elapsed) {
    const wobbleVec = this.wobble.wobble;
    const tiltVec = this.wobble.cupTilt;
    const cupPos = this.wobble.cupPos;

    if (this.table) {
      this.table.material.uniforms.uCupPos.value.copy(cupPos);
      this.table.material.uniforms.uTime.value = elapsed;
    }
    if (this.sparkles) {
      this.sparkles.material.uniforms.uTime.value = elapsed;
      this.sparkles.material.uniforms.uBurst.value = this.drinkState.shakeGlow;
    }
    if (this.cupBackMat) {
      this.cupBackMat.uniforms.uWobble.value.copy(wobbleVec);
      this.cupBackMat.uniforms.uCupTilt.value.copy(tiltVec);
      this.cupBackMat.uniforms.uTime.value = elapsed;
    }
    if (this.cupFrontMat) {
      this.cupFrontMat.uniforms.uWobble.value.copy(wobbleVec);
      this.cupFrontMat.uniforms.uCupTilt.value.copy(tiltVec);
      this.cupFrontMat.uniforms.uTime.value = elapsed;
    }
    if (this.lidRimMat) {
      this.lidRimMat.uniforms.uWobble.value.copy(wobbleVec);
      this.lidRimMat.uniforms.uCupTilt.value.copy(tiltVec);
      this.lidRimMat.uniforms.uTime.value = elapsed;
    }
    if (this.liquidVolume?.material) {
      this.liquidVolume.material.uniforms.uWobble.value.copy(wobbleVec);
      this.liquidVolume.material.uniforms.uCupTilt.value.copy(tiltVec);
      this.liquidVolume.material.uniforms.uTime.value = elapsed;
    }
  }

  _renderMultiPass(sceneTarget, refractA, refractB, postFX, finalTarget, cam, w, h) {
    this._syncResolutionUniforms(w, h);

    this.renderer.setRenderTarget(sceneTarget);
    this.renderer.clear(true, true, false);

    cam.layers.set(0);
    this.renderer.render(this.scene, cam);

    cam.layers.set(1);
    this.renderer.render(this.scene, cam);

    this._blit(sceneTarget.texture, refractA);

    this.renderer.setRenderTarget(sceneTarget);
    this.liquidVolume.material.uniforms.uRefractTex.value = refractA.texture;
    cam.layers.set(2);
    this.renderer.render(this.scene, cam);

    this._blit(sceneTarget.texture, refractB);

    this.renderer.setRenderTarget(sceneTarget);
    this.cupFrontMat.uniforms.uRefractTex.value = refractB.texture;
    this.lidRimMat.uniforms.uRefractTex.value = refractB.texture;
    if (this._clearAnim) {
      this._clearAnim.incomingFrontMat.uniforms.uRefractTex.value = refractB.texture;
      this._clearAnim.incomingLidMat.uniforms.uRefractTex.value = refractB.texture;
    }
    cam.layers.set(3);
    this.renderer.render(this.scene, cam);

    cam.layers.set(4);
    this.renderer.render(this.scene, cam);

    cam.layers.enableAll();

    postFX.render(sceneTarget.texture, finalTarget);
  }

  _captureOffscreenSquareCanvas(size, { useCurrentCameraAngle = false, hideParticles = false, postFxOverrides = {} } = {}) {
    const capSceneRT = this._makeSceneTarget(size, size);
    const capRefractA = this._makeRefractTarget(size, size);
    const capRefractB = this._makeRefractTarget(size, size);
    const capOutRT = this._makeSceneTarget(size, size);
    const capPostFX = new PainterlyPostFX(this.renderer, size, size, {
      ...DEFAULT_POSTFX,
      logicalWidth: size,
      logicalHeight: size,
      isThumbnail: true,
      paperColor: this.preset.paperColor,
      ...postFxOverrides
    });

    const capCam = new THREE.PerspectiveCamera(33, 1.0, 0.1, 120);
    if (useCurrentCameraAngle) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      const dist = THREE.MathUtils.clamp(offset.length(), 4.6, 6.2);
      offset.normalize().multiplyScalar(dist);
      capCam.position.copy(this.controls.target).add(offset);
      capCam.lookAt(this.controls.target);
    } else {
      capCam.position.set(0.26, 3.2, 4.7);
      capCam.lookAt(0, 0.68, 0);
    }

    const prevStreamVisible = this.pourStream.mesh.visible;
    const prevPopVisible = this.poppingFX.mesh.visible;
    const prevStirVisible = this.stirRod.group.visible;

    this.pourStream.mesh.visible = false;
    this.stirRod.group.visible = false;
    if (hideParticles) {
      this.poppingFX.mesh.visible = false;
    }

    this._renderMultiPass(
      capSceneRT,
      capRefractA,
      capRefractB,
      capPostFX,
      capOutRT,
      capCam,
      size,
      size
    );

    const pixels = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(capOutRT, 0, 0, size, size, pixels);

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const srcRow = (size - 1 - y) * size * 4;
      const dstRow = y * size * 4;
      imgData.data.set(pixels.subarray(srcRow, srcRow + size * 4), dstRow);
    }
    ctx.putImageData(imgData, 0, 0);

    this.pourStream.mesh.visible = prevStreamVisible;
    this.poppingFX.mesh.visible = prevPopVisible;
    this.stirRod.group.visible = prevStirVisible;

    capSceneRT.dispose();
    capRefractA.dispose();
    capRefractB.dispose();
    capOutRT.dispose();
    capPostFX.dispose();

    return canvas;
  }

  renderThumbnail(presetKey, targetCanvas) {
    this._finishClearSwapImmediately();
    const prevKey = this.activePresetKey;
    const prevPreset = this.preset;
    const prevDrinkSnap = this.drinkState.cloneSnapshot();
    const prevToppingSnap = this.toppingSystem.cloneSnapshot(prevPreset);
    const prevPos = this.cupRoot.position.clone();
    const prevScale = this.cupRoot.scale.clone();
    const prevWobble = this.wobble.wobble.clone();
    const prevTilt = this.wobble.cupTilt.clone();
    const prevStirActive = this.isStirMode();

    this.loadPreset(presetKey);
    this.cupRoot.position.set(0, 0, 0);
    this.cupRoot.scale.set(1, 1, 1);
    this.wobble.wobble.set(0, 0);
    this.wobble.cupTilt.set(0, 0);
    this._syncMotionUniforms(0.4);
    const thumbOptical = this.drinkState.getOpticalSummary();
    this.toppingSystem.update(0.016, {
      cavity: this.cupRig.cavity,
      fillLevel: this.drinkState.getFillLevel(),
      liquidCreaminess: thumbOptical.creaminess ?? 0,
      wobbleController: this.wobble,
      jellyTint: thumbOptical.jellyTint
    });

    const rendered = this._captureOffscreenSquareCanvas(180, {
      useCurrentCameraAngle: false,
      hideParticles: true,
      postFxOverrides: {
        styleStrength: 0.72,
        strokeLength: 4.8,
        paperStrength: 0.08,
        speckleStrength: 0.045,
        deckleRoughness: 0.78,
        paperColor: PRESETS[presetKey]?.paperColor ?? '#f8f6f0'
      }
    });

    targetCanvas.width = 180;
    targetCanvas.height = 180;
    targetCanvas.getContext('2d').drawImage(rendered, 0, 0);

    // Restore user's live custom drink state & toppings losslessly
    this.activePresetKey = prevKey;
    this.preset = prevPreset;
    this.renderer.setClearColor(pastelColor(prevPreset.table.topMistColor), 1);
    this._rebuildCupGeometry(prevDrinkSnap.cupType);
    this.drinkState.restoreSnapshot(prevDrinkSnap);
    this.toppingSystem.restoreSnapshot(prevToppingSnap);
    this.table.updatePreset(prevPreset, this.cupRig.cavity);
    this.sparkles.updatePreset(prevPreset);
    this.postFX.setParam('paperColor', prevPreset.paperColor);
    this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity);
    this.table.updateLiveDrinkMood(this.drinkState.getOpticalSummary(), 0, true);
    this.cupRoot.position.copy(prevPos);
    this.cupRoot.scale.copy(prevScale);
    this.wobble.wobble.copy(prevWobble);
    this.wobble.cupTilt.copy(prevTilt);
    if (prevStirActive) this.setStirMode(true);
  }

  renderCurrentDrinkThumbnail(targetCanvas) {
    this._finishClearSwapImmediately();
    const prevPos = this.cupRoot.position.clone();
    const prevScale = this.cupRoot.scale.clone();
    const prevWobble = this.wobble.wobble.clone();
    const prevTilt = this.wobble.cupTilt.clone();

    this.cupRoot.position.set(0, 0, 0);
    this.cupRoot.scale.set(1, 1, 1);
    this.wobble.wobble.set(0, 0);
    this.wobble.cupTilt.set(0, 0);
    this._syncMotionUniforms(this._clock?.elapsedTime ?? 0.5);

    const rendered = this._captureOffscreenSquareCanvas(180, {
      useCurrentCameraAngle: false,
      hideParticles: false,
      postFxOverrides: {
        styleStrength: 0.72,
        strokeLength: 4.8,
        paperStrength: 0.08,
        speckleStrength: 0.045,
        deckleRoughness: 0.78
      }
    });

    targetCanvas.width = 180;
    targetCanvas.height = 180;
    targetCanvas.getContext('2d').drawImage(rendered, 0, 0);

    this.cupRoot.position.copy(prevPos);
    this.cupRoot.scale.copy(prevScale);
    this.wobble.wobble.copy(prevWobble);
    this.wobble.cupTilt.copy(prevTilt);
    return rendered.toDataURL('image/png');
  }

  capturePaintingCanvas(size = 920) {
    this._finishClearSwapImmediately();
    return this._captureOffscreenSquareCanvas(size, {
      useCurrentCameraAngle: true,
      hideParticles: false,
      postFxOverrides: {
        styleStrength: this.postFX.params.styleStrength,
        strokeLength: this.postFX.params.strokeLength,
        colorSigma: this.postFX.params.colorSigma,
        impastoStrength: this.postFX.params.impastoStrength,
        paperStrength: this.postFX.params.paperStrength,
        speckleStrength: this.postFX.params.speckleStrength,
        deckleRoughness: this.postFX.params.deckleRoughness
      }
    });
  }

  getCustomStudySnapshot(thumbCanvas) {
    const canvas = thumbCanvas ?? document.createElement('canvas');
    const thumbDataUrl = this.renderCurrentDrinkThumbnail(canvas);
    return {
      cupType: this.drinkState.cupType,
      presetKey: this.activePresetKey,
      drinkSnap: this.drinkState.cloneSnapshot(),
      toppingSnap: this.toppingSystem.cloneSnapshot(this.preset),
      thumbDataUrl
    };
  }

  restoreCustomStudy(study) {
    if (!study?.drinkSnap) return;
    this._finishClearSwapImmediately();
    this.setStirMode(false);
    const nextPreset = PRESETS[study.presetKey] ?? PRESETS.kiwi;
    this.activePresetKey = nextPreset.id;
    this.preset = nextPreset;
    this.renderer.setClearColor(pastelColor(nextPreset.table.topMistColor), 1);

    this._rebuildCupGeometry(study.drinkSnap.cupType);
    this.drinkState.restoreSnapshot(study.drinkSnap);
    this.toppingSystem.restoreSnapshot({
      preset: nextPreset,
      entries: study.toppingSnap?.entries ?? []
    });
    this.poppingFX.clear();
    this.table.updatePreset(nextPreset, this.cupRig.cavity);
    this.sparkles.updatePreset(nextPreset);
    this.postFX.setParam('paperColor', nextPreset.paperColor);
    this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity);
    this.table.updateLiveDrinkMood(this.drinkState.getOpticalSummary(), 0, true);
    this.wobble.shake(0.55);
  }

  _syncCameraFovToFrame() {
    const frameFracH = this.postFX.frameBounds.size / Math.max(1, this.height);
    const targetHalfTan = Math.tan(THREE.MathUtils.degToRad(34 * 0.5)) * (0.82 / Math.max(0.35, frameFracH));
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(targetHalfTan)), 26, 62);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const cssW = Math.max(1, this.canvas.clientWidth);
    const cssH = Math.max(1, this.canvas.clientHeight);
    const nextW = Math.max(1, Math.floor(cssW * this.dpr));
    const nextH = Math.max(1, Math.floor(cssH * this.dpr));
    if (
      nextW === this.width &&
      nextH === this.height &&
      cssW === this.postFX.logicalWidth &&
      cssH === this.postFX.logicalHeight
    ) {
      return;
    }

    if (nextW !== this.width || nextH !== this.height) {
      this.width = nextW;
      this.height = nextH;
      this.renderer.setSize(nextW, nextH, false);

      this.sceneTarget.setSize(nextW, nextH);
      this.refractTargetA.setSize(nextW, nextH);
      this.refractTargetB.setSize(nextW, nextH);
    }
    this.postFX.resize(nextW, nextH, cssW, cssH);
    this._syncCameraFovToFrame();
    this._syncResolutionUniforms(nextW, nextH);
  }

  getPaintBoundsCSS() {
    const b = this.postFX.frameBounds;
    return {
      left: b.left / this.dpr,
      top: b.top / this.dpr,
      size: b.size / this.dpr
    };
  }

  start(onFrame) {
    this._onFrame = onFrame;
    const loop = () => {
      this._rafId = requestAnimationFrame(loop);
      const dt = this._clock.getDelta();
      const elapsed = this._clock.elapsedTime;

      const pourInfo = this.drinkState.update(dt);
      if (pourInfo.isPouring) {
        this.wobble.wobbleVel.x += Math.sin(elapsed * 21.0) * 0.25 * Math.min(dt, 0.033);
        this.wobble.wobbleVel.y += Math.cos(elapsed * 18.0) * 0.25 * Math.min(dt, 0.033);
      }
      if (pourInfo.fusionTriggered) {
        this.sound.playChime('fusion');
      }

      if (this._clearAnim?.active) {
        this._updateClearSwap(dt, elapsed);
      } else {
        this._stepSquishSpring(this, '_cupSquish', '_cupSquishVel', dt);
        this._applySquishScale(this.cupRoot, this._cupSquish);
      }

      this.controls.update();
      this.wobble.update(dt, { skipSlide: Boolean(this._clearAnim?.active) });

      const motionSpeed = this.wobble.cupVel.length() + this.wobble.wobbleVel.length() * 0.42;
      if (this.wobble.isDraggingCup || motionSpeed > 0.72) {
        this.drinkState.addMotionMixing(motionSpeed, dt);
      }

      const optical = this.drinkState.getOpticalSummary();
      const baseFill = this.drinkState.getFillLevel();
      const dispBonus = baseFill > 0.005 ? this.toppingSystem.getDisplacementFill() : 0;
      const effectiveFill = baseFill > 0.005 ? Math.min(0.89, baseFill + dispBonus) : 0;

      this.sound.updatePour(pourInfo.isPouring, effectiveFill / 0.88, optical.creaminess ?? 0);

      // Update glass stirring rod & drive liquid vortex + gentle rim shimmer
      this.stirRod.update(dt, {
        cavity: this.cupRig.cavity,
        wobbleVec: this.wobble.wobble,
        tiltVec: this.wobble.cupTilt
      });
      if (this.stirRod.active && Math.abs(this.stirRod.angularVel) > 0.2 && effectiveFill >= 0.04) {
        this.drinkState.addStirImpulse(this.stirRod.angularVel, dt);
        this.wobble.wobbleVel.x += this.stirRod.tipVel.x * 0.35 * Math.min(dt, 0.033);
        this.wobble.wobbleVel.y += this.stirRod.tipVel.y * 0.35 * Math.min(dt, 0.033);
        this.sound.updateStir(this.stirRod.angularVel, true);
      } else {
        this.sound.updateStir(0, false);
      }

      const stirState = this.stirRod.active
        ? {
            active: true,
            x: this.stirRod.tipPos.x,
            z: this.stirRod.tipPos.z,
            vx: this.stirRod.tipVel.x,
            vz: this.stirRod.tipVel.y,
            angularVel: this.stirRod.angularVel
          }
        : null;

      this.liquidVolume.syncFromDrinkState(this.drinkState, this.cupRig.cavity, dispBonus);
      this.pourStream.sync(this.drinkState, this.cupRig.cavity, this.wobble.cupPos, elapsed, dispBonus);
      this.toppingSystem.update(dt, {
        cavity: this.cupRig.cavity,
        fillLevel: effectiveFill,
        liquidCreaminess: optical.creaminess ?? 0,
        wobbleController: this.wobble,
        jellyTint: optical.jellyTint,
        stirState,
        onSplash: (x, z, str) => this.drinkState.triggerSplash(x, z, str),
        onToppingImpact: (type, hasLiq) => this.sound.playToppingSplash(type, hasLiq),
        onPopBurst: (x, y, z, variant) => {
          this.poppingFX.emitPopBurst(x, y, z, variant, 5);
          this.sound.playPopCrackle();
        },
        onFizzBubble: (x, y, z, variant) => this.poppingFX.emitFizzBubble(x, y, z, variant)
      });

      const surfaceY = Math.max(0.05, effectiveFill * this.cupRig.cavity.height);
      const fizz = this.drinkState.getFizzProfile();
      if (fizz.rate > 0.02 && effectiveFill >= 0.06 && !this._clearAnim?.active) {
        this._fizzAccum += fizz.rate * 28.0 * Math.min(dt, 0.05);
        while (this._fizzAccum >= 1.0) {
          this._fizzAccum -= 1.0;
          this.poppingFX.emitAmbientBubble(this.cupRig.cavity, surfaceY, fizz.tintHex);
        }
      } else {
        this._fizzAccum = 0;
      }

      this.poppingFX.update(dt, surfaceY, this.wobble.wobble, elapsed, this.cupRig.cavity);
      this.table.updateLiveDrinkMood(optical, dt);

      this._syncMotionUniforms(elapsed);

      this._renderMultiPass(
        this.sceneTarget,
        this.refractTargetA,
        this.refractTargetB,
        this.postFX,
        null,
        this.camera,
        this.width,
        this.height
      );

      this._onFrame?.();
    };
    loop();
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this._finishClearSwapImmediately();
    this.wobble.dispose();
    this.controls.dispose();
    this.toppingSystem.dispose();
    this.liquidVolume.dispose();
    this.pourStream.dispose();
    this.stirRod.dispose();
    this.poppingFX.dispose();
    this.sound.dispose();
    this.postFX.dispose();
    this.sceneTarget.dispose();
    this.refractTargetA.dispose();
    this.refractTargetB.dispose();
    this.blitGeo.dispose();
    this.blitMat.dispose();
    this.cupRig?.dispose();
    this.table?.dispose();
    this.sparkles?.dispose();
    this.renderer.dispose();
  }
}
