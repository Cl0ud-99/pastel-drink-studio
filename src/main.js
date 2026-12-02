import './style.css';
import { DrinkStage } from './scene/DrinkStage.js';
import { StudyCollection } from './state/StudyCollection.js';
import { PaperCursor } from './ui/PaperCursor.js';
import { MiniStudyCards } from './ui/MiniStudyCards.js';
import { IngredientPalette } from './ui/IngredientPalette.js';
import { EntryOverlay } from './ui/EntryOverlay.js';
import { DebugPanel } from './ui/DebugPanel.js';
import { renderToolIconCanvas } from './ui/PaintedIcons.js';
import { exportDrinkPostcard } from './ui/PostcardExporter.js';

const appEl = document.getElementById('app');
const stageCanvas = document.getElementById('stage');
const cursorCanvas = document.getElementById('cursor-canvas');
const cardsContainer = document.querySelector('.study-cards');
const paletteEl = document.getElementById('ingredient-palette');
const entryCoverEl = document.getElementById('entry-cover');
const soundBtn = document.getElementById('sound-toggle-btn');
const exportBtn = document.getElementById('postcard-export-btn');
const coverReopenBtn = document.getElementById('cover-reopen-btn');
const signatureEl = document.querySelector('.signature-mark');
const debugPanelEl = document.getElementById('debug-panel');

let stage;
try {
  stage = new DrinkStage(stageCanvas, 'kiwi');
} catch (err) {
  window.__atelierLoader?.fail();
  throw err;
}

window.__atelierLoader?.setProgress(70);
const collection = new StudyCollection();

const cursor = new PaperCursor(
  cursorCanvas,
  () => stage.getPaintBoundsCSS(),
  () => cardsContainer
);

stage.wobble.onStateChange({
  onHover: (hovering) => cursor.setCupState({ hovering }),
  onDrag: (held) => cursor.setCupState({ held })
});

const palette = new IngredientPalette(paletteEl, stage);

const cards = new MiniStudyCards(cardsContainer, stage, collection, {
  showCustomSave: false,
  deferCache: true,
  onSelectPreset: (presetKey) => {
    stage.loadPreset(presetKey, { animate: true });
    palette.syncFromState();
  },
  onSelectCustom: (study) => {
    stage.restoreCustomStudy(study, { animate: true });
    palette.syncFromState();
  }
});

const entryOverlay = new EntryOverlay({
  coverEl: entryCoverEl,
  reopenBtn: coverReopenBtn,
  appEl,
  stage,
  initialOpen: false,
  onStarterChange: (starterKey) => {
    palette.syncFromState();
    cards.setActive(starterKey === 'empty' ? '' : starterKey);
  },
  onEnter: () => {
    palette.syncFromState();
  }
});

// Top-right hand-painted utility buttons (Sound, Postcard Export, Cover Reopen)
const soundCanvas = soundBtn.querySelector('canvas');
const exportCanvas = exportBtn.querySelector('canvas');
const coverCanvas = coverReopenBtn.querySelector('canvas');

function syncSoundIcon() {
  const muted = stage.sound.isMuted();
  renderToolIconCanvas(soundCanvas, muted ? 'sound_off' : 'sound_on');
  soundBtn.classList.toggle('is-muted', muted);
  soundBtn.title = muted ? '打开声音' : '静音';
  soundBtn.setAttribute('aria-label', muted ? '打开声音' : '静音');
}

syncSoundIcon();
renderToolIconCanvas(exportCanvas, 'export');
renderToolIconCanvas(coverCanvas, 'cover');

soundBtn.addEventListener('click', () => {
  stage.sound.unlock();
  stage.sound.toggleMuted();
  syncSoundIcon();
});

exportBtn.addEventListener('click', () => {
  stage.sound.unlock();
  const ok = exportDrinkPostcard(stage);
  if (ok) {
    stage.sound.playChime('save');
    exportBtn.classList.remove('is-popping');
    void exportBtn.offsetWidth;
    exportBtn.classList.add('is-popping');
  }
});

function syncLayout() {
  const b = stage.getPaintBoundsCSS();
  signatureEl.style.left = `${Math.round(b.left + b.size - 78)}px`;
  signatureEl.style.top = `${Math.round(b.top + b.size - 32)}px`;
  entryOverlay.syncBounds(b);
}

new DebugPanel(debugPanelEl, stage);

// Lazy Web Audio unlock on first pointer or keyboard gesture (capture phase ensures first click also plays SFX)
const unlockAudioOnce = () => {
  stage.sound.unlock();
  window.removeEventListener('pointerdown', unlockAudioOnce, { capture: true });
  window.removeEventListener('keydown', unlockAudioOnce, { capture: true });
};
window.addEventListener('pointerdown', unlockAudioOnce, { capture: true, passive: true });
window.addEventListener('keydown', unlockAudioOnce, { capture: true, passive: true });

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (entryOverlay.isOpen) return;
  if (e.key.toLowerCase() === 'r') {
    stage.emptyCup();
  }
});

window.addEventListener('resize', () => {
  stage.resize();
  syncLayout();
});

syncLayout();
stage.start();

cards
  .warmPresetThumbnails({
    batchSize: 2,
    onProgress: (frac) => {
      window.__atelierLoader?.setProgress(70 + Math.round(frac * 28));
    }
  })
  .then(() => {
    window.__atelierLoader?.done();
  })
  .catch(() => {
    window.__atelierLoader?.done();
  });

window.pastelStudio = { stage, cards, palette, entryOverlay, collection };
