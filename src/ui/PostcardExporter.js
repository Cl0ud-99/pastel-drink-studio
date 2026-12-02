import { renderCustomPaletteStripCanvas } from './PaintedIcons.js';

function formatStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function formatDisplayDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

export function exportDrinkPostcard(stage) {
  const artCanvas = stage.capturePaintingCanvas(920);
  if (!artCanvas) return false;

  const w = 1080;
  const h = 1320;
  const card = document.createElement('canvas');
  card.width = w;
  card.height = h;
  const ctx = card.getContext('2d');

  // Warm cold-press paper sheet
  ctx.fillStyle = '#f8f6f0';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper tooth across the sheet
  ctx.save();
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(90, 82, 68, 0.022)' : 'rgba(255, 253, 248, 0.035)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  // Centered painterly square artwork at top
  ctx.drawImage(artCanvas, 80, 80, 920, 920);

  // Lower gallery margin: miniature layer pigment swatches + atelier signature & date
  const layers = stage.drinkState.layers ?? [];
  const colors = layers.length > 0
    ? layers.map((l) => l.colorHex)
    : ['#d8eee8'];

  const swatchCanvas = document.createElement('canvas');
  renderCustomPaletteStripCanvas(swatchCanvas, colors);
  ctx.drawImage(swatchCanvas, 84, 1086, 260, 48);

  const now = new Date();
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(64, 58, 49, 0.78)';
  ctx.font = '600 44px Caveat, Georgia, cursive';
  ctx.fillText('atelier', 992, 1118);

  ctx.fillStyle = 'rgba(84, 78, 67, 0.50)';
  ctx.font = '500 26px Caveat, Georgia, serif';
  ctx.fillText(formatDisplayDate(now), 992, 1158);
  ctx.restore();

  try {
    const url = card.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `pastel-drink-atelier-${formatStamp(now)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}
