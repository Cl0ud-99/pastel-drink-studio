import { DEFAULT_POSTFX } from '../config/presets.js';

const SLIDERS = [
  { key: 'styleStrength', label: '笔触涂抹强度', min: 0, max: 2.0, step: 0.05 },
  { key: 'strokeLength', label: '笔触长度 (px)', min: 2, max: 28, step: 1 },
  { key: 'colorSigma', label: '边缘保护阈值', min: 0.05, max: 0.45, step: 0.01 },
  { key: 'kuwaharaStrength', label: '水粉笔触块感', min: 0, max: 1, step: 0.02 },
  { key: 'impastoStrength', label: '微弱笔触起伏', min: 0, max: 0.14, step: 0.005 },
  { key: 'paperStrength', label: '水汽雾面纹理', min: 0, max: 0.22, step: 0.005 },
  { key: 'speckleStrength', label: '边缘粒化散射', min: 0, max: 2.0, step: 0.05 },
  { key: 'frostStrength', label: '粉彩色阶抖动', min: 0, max: 1.8, step: 0.05 },
  { key: 'motionBlurStrength', label: '光影残影融合', min: 0, max: 1.5, step: 0.05 },
  { key: 'deckleRoughness', label: '毛边粗糙度', min: 0.2, max: 1.8, step: 0.05 },
  { key: 'rawSplit', label: '原生3D对比分屏', min: 0, max: 1, step: 0.01 }
];

export class DebugPanel {
  constructor(mountEl, stage) {
    this.mountEl = mountEl;
    this.stage = stage;
    this.inputs = new Map();
    this.values = { ...DEFAULT_POSTFX };

    this._build();
    this._bindHotkeys();

    if (window.location.hash.includes('debug')) {
      this.show();
    }
  }

  _build() {
    this.mountEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'debug-header';
    header.innerHTML = '<span>水粉渲染调参 (D 切换)</span>';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'debug-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.hide());
    header.appendChild(closeBtn);
    this.mountEl.appendChild(header);

    for (const cfg of SLIDERS) {
      const row = document.createElement('div');
      row.className = 'debug-row';

      const labelRow = document.createElement('div');
      labelRow.className = 'debug-label';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = cfg.label;
      const valSpan = document.createElement('span');
      valSpan.textContent = Number(this.values[cfg.key]).toFixed(cfg.step >= 0.1 ? 1 : 3);
      labelRow.append(titleSpan, valSpan);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(cfg.min);
      input.max = String(cfg.max);
      input.step = String(cfg.step);
      input.value = String(this.values[cfg.key]);

      input.addEventListener('input', () => {
        const num = parseFloat(input.value);
        this.values[cfg.key] = num;
        valSpan.textContent = num.toFixed(cfg.step >= 0.1 ? 1 : 3);
        this.stage.postFX.setParam(cfg.key, num);
      });

      this.inputs.set(cfg.key, { input, valSpan, step: cfg.step });
      row.append(labelRow, input);
      this.mountEl.appendChild(row);
    }

    const actions = document.createElement('div');
    actions.className = 'debug-actions';

    const shakeBtn = document.createElement('button');
    shakeBtn.type = 'button';
    shakeBtn.className = 'debug-btn';
    shakeBtn.textContent = '摇一摇 (S)';
    shakeBtn.addEventListener('click', () => this.stage.wobble.shake(1.0));

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'debug-btn';
    resetBtn.textContent = '重置默认';
    resetBtn.addEventListener('click', () => this.reset());

    actions.append(shakeBtn, resetBtn);
    this.mountEl.appendChild(actions);
  }

  reset() {
    this.values = { ...DEFAULT_POSTFX };
    for (const [key, ref] of this.inputs.entries()) {
      const val = this.values[key];
      ref.input.value = String(val);
      ref.valSpan.textContent = Number(val).toFixed(ref.step >= 0.1 ? 1 : 3);
      this.stage.postFX.setParam(key, val);
    }
  }

  _bindHotkeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key.toLowerCase() === 'd') {
        this.toggle();
      }
    });
  }

  show() {
    this.mountEl.hidden = false;
  }

  hide() {
    this.mountEl.hidden = true;
  }

  toggle() {
    this.mountEl.hidden = !this.mountEl.hidden;
  }
}
