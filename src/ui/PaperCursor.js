export class PaperCursor {
  constructor(canvas, getFrameBounds, getCardsContainer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.getFrameBounds = getFrameBounds;
    this.getCardsContainer = getCardsContainer;

    this.visible = false;
    this.x = -100;
    this.y = -100;
    this.starAmount = 0;
    this.targetStar = 0;
    this.cupHover = false;
    this.cupHeld = false;
    this.scale = 1;
    this.targetScale = 1;
    this._raf = 0;

    this.finePointer = window.matchMedia('(pointer: fine)').matches;
    if (this.finePointer) {
      document.documentElement.classList.add('painted-cursor');
      this._resize();
      this._bind();
      this._loop();
    }
  }

  setCupState({ hovering, held }) {
    if (hovering !== undefined) this.cupHover = hovering;
    if (held !== undefined) this.cupHeld = held;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
  }

  _isOverPaintingOrCard(x, y) {
    const b = this.getFrameBounds();
    if (x >= b.left && x <= b.left + b.size && y >= b.top && y <= b.top + b.size) {
      return true;
    }
    const cards = this.getCardsContainer?.();
    if (cards) {
      const buttons = cards.querySelectorAll('.study-card');
      for (const btn of buttons) {
        const r = btn.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          return true;
        }
      }
    }
    return false;
  }

  _isOverPaletteControl(target) {
    return Boolean(
      target?.closest?.(
        '.palette-btn, .utility-btn, .save-card-btn, .study-card-delete, .entry-cta, .entry-starter'
      )
    );
  }

  _bind() {
    this._onResize = () => this._resize();
    this._onMove = (e) => {
      this.visible = true;
      this.x = e.clientX;
      this.y = e.clientY;
      this.targetStar = this._isOverPaintingOrCard(this.x, this.y) ? 1 : 0;
      this.overControl = this._isOverPaletteControl(e.target);
    };
    this._onLeave = () => {
      this.visible = false;
    };
    this._onDown = () => {
      this.targetScale = 0.84;
    };
    this._onUp = () => {
      this.targetScale = 1.0;
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onMove);
    document.addEventListener('mouseleave', this._onLeave);
    window.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointerup', this._onUp);
  }

  _drawPaintedStar(ctx, x, y, radius, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    // Subtle soft contrast halo behind white star
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? radius : radius * 0.24;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(42, 68, 68, 0.28)';
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#fcfbf5';
    ctx.fill();
    ctx.restore();
  }

  _loop() {
    this._raf = requestAnimationFrame(() => this._loop());
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    if (!this.visible) return;

    this.starAmount += (this.targetStar - this.starAmount) * 0.22;
    const hoverScale = this.cupHeld ? 0.85 : this.cupHover || this.overControl ? 1.25 : 1.0;
    this.scale += (this.targetScale * hoverScale - this.scale) * 0.24;

    if (this.starAmount < 0.98) {
      ctx.save();
      ctx.globalAlpha = 1.0 - this.starAmount;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 3.6 * this.scale, 0, Math.PI * 2);
      ctx.fillStyle = '#141412';
      ctx.fill();
      ctx.restore();
    }

    if (this.starAmount > 0.02) {
      this._drawPaintedStar(ctx, this.x, this.y, 10.5 * this.scale, this.starAmount);
    }
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    if (this.finePointer) {
      window.removeEventListener('resize', this._onResize);
      window.removeEventListener('pointermove', this._onMove);
      document.removeEventListener('mouseleave', this._onLeave);
      window.removeEventListener('pointerdown', this._onDown);
      window.removeEventListener('pointerup', this._onUp);
    }
  }
}
