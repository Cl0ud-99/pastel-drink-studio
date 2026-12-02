import { PRESETS, PRESET_ORDER } from '../config/presets.js';
import { renderToolIconCanvas } from './PaintedIcons.js';

function createStarIndicatorSVG() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.classList.add('study-card-star');

  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z');
  path.setAttribute('fill', '#fdfcf7');
  path.setAttribute('stroke', '#3b4a46');
  path.setAttribute('stroke-width', '1.4');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

export class MiniStudyCards {
  constructor(
    container,
    stage,
    collection,
    { onSelectPreset, onSelectCustom, showCustomSave = false, deferCache = false } = {}
  ) {
    this.container = container;
    this.stage = stage;
    this.collection = collection;
    this.onSelectPreset = onSelectPreset;
    this.onSelectCustom = onSelectCustom;
    this.showCustomSave = Boolean(showCustomSave);

    this.buttons = new Map();
    this._presetCanvases = new Map();
    this._activeId = this.stage.activePresetKey;

    if (!deferCache) {
      this._cachePresets();
    }
    this._render();
  }

  _cachePresets() {
    for (const key of PRESET_ORDER) {
      const thumbCanvas = document.createElement('canvas');
      this.stage.renderThumbnail(key, thumbCanvas);
      this._presetCanvases.set(key, thumbCanvas);
    }
  }

  warmPresetThumbnails({ batchSize = 2, onProgress } = {}) {
    const pending = PRESET_ORDER.filter((key) => !this._presetCanvases.has(key));
    const total = PRESET_ORDER.length;
    let completed = total - pending.length;

    if (pending.length === 0) {
      onProgress?.(1);
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let idx = 0;
      const step = () => {
        const end = Math.min(idx + batchSize, pending.length);
        for (; idx < end; idx++) {
          const key = pending[idx];
          const thumbCanvas = document.createElement('canvas');
          this.stage.renderThumbnail(key, thumbCanvas);
          this._presetCanvases.set(key, thumbCanvas);

          const btn = this.buttons.get(key);
          if (btn) {
            btn.style.backgroundColor = '';
            btn.prepend(thumbCanvas);
          }
          completed++;
        }
        onProgress?.(completed / total);
        if (idx < pending.length) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  _render() {
    this.container.innerHTML = '';
    this.buttons.clear();

    // 1. Built-in signature study cards
    for (const key of PRESET_ORDER) {
      const preset = PRESETS[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-card';
      btn.dataset.preset = key;
      btn.setAttribute('aria-label', preset.label);
      btn.title = preset.label;

      const thumbCanvas = this._presetCanvases.get(key);
      if (thumbCanvas) {
        btn.appendChild(thumbCanvas);
      } else {
        btn.style.backgroundColor = preset.table?.topMistColor ?? '#f0ece2';
      }
      btn.appendChild(createStarIndicatorSVG());

      btn.addEventListener('click', () => {
        this.stage.sound?.unlock();
        this.setActive(key);
        this.onSelectPreset?.(key);
      });

      this.container.appendChild(btn);
      this.buttons.set(key, btn);
    }

    // 2. Persistent user-saved custom study cards & '+' Save slot (hidden when showCustomSave is false)
    if (this.showCustomSave && this.collection) {
      for (const study of this.collection.list() ?? []) {
        const slot = document.createElement('div');
        slot.className = 'study-card-slot';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'study-card study-card-custom';
        btn.dataset.customId = study.id;
        btn.setAttribute('aria-label', '打开保存的调饮作品');
        btn.title = '打开保存的调饮作品';

        const img = document.createElement('img');
        img.src = study.thumbDataUrl;
        img.alt = '';
        img.draggable = false;
        btn.append(img, createStarIndicatorSVG());

        btn.addEventListener('click', () => {
          this.stage.sound?.unlock();
          this.setActive(study.id);
          this.onSelectCustom?.(study);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'study-card-delete';
        delBtn.setAttribute('aria-label', '移除该收藏');
        delBtn.title = '移除';
        delBtn.textContent = '×';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collection.remove(study.id);
          if (this._activeId === study.id) {
            this._activeId = '';
          }
          this._render();
        });

        slot.append(btn, delBtn);
        this.container.appendChild(slot);
        this.buttons.set(study.id, btn);
      }

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'save-card-btn';
      saveBtn.setAttribute('aria-label', '保存当前配方到研究墙');
      saveBtn.title = '保存当前配方';

      const saveCanvas = document.createElement('canvas');
      renderToolIconCanvas(saveCanvas, 'save_plus');
      saveBtn.appendChild(saveCanvas);

      saveBtn.addEventListener('click', () => {
        this.stage.sound?.unlock();
        const snap = this.stage.getCustomStudySnapshot();
        const saved = this.collection.save(snap);
        this.stage.sound?.playChime('save');
        this._activeId = saved.id;
        this._render();
      });

      this.container.appendChild(saveBtn);
    }

    this.setActive(this._activeId);
  }

  setActive(activeKey) {
    this._activeId = activeKey ?? '';
    for (const [key, btn] of this.buttons.entries()) {
      const isAct = key === this._activeId;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    }
  }
}
