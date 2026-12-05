"use strict";

class PolicyPath {
  constructor(canvas, cells) {
    this.canvas = canvas;
    this.cells = cells;
    this.context = canvas.getContext("2d");
    this.motion = matchMedia("(prefers-reduced-motion: no-preference)");
    this.frame = 0;
    this.states = [];
    this.points = [];
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.motion.addEventListener("change", () => this.finish());
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.width = width;
    this.height = height;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.measure();
    this.finish();
  }

  show(states, reached, animate) {
    cancelAnimationFrame(this.frame);
    this.states = states;
    this.reached = reached;
    this.measure();
    if (states.length < 2 || !animate || !this.motion.matches) {
      this.finish();
      return;
    }
    const started = performance.now();
    const duration = Math.min(500, Math.max(265, (states.length - 1) * 70));
    const pulseDuration = 145;
    const advance = (now) => {
      const elapsed = Math.max(0, now - started);
      const progress = Math.min(1, elapsed / duration);
      const pulse = Math.max(0, Math.min(1, (elapsed - duration) / pulseDuration));
      this.draw(progress, pulse);
      if (elapsed < duration + pulseDuration) this.frame = requestAnimationFrame(advance);
    };
    this.draw(0);
    this.frame = requestAnimationFrame(advance);
  }

  finish() {
    cancelAnimationFrame(this.frame);
    this.draw(1, 1);
  }

  measure() {
    const bounds = this.canvas.getBoundingClientRect();
    this.points = this.states.map((state) => {
      const box = this.cells[state].getBoundingClientRect();
      return [box.left - bounds.left + box.width * 0.5, box.bottom - bounds.top - box.height * 0.23];
    });
  }

  draw(progress, pulse = 0) {
    const ctx = this.context;
    if (!this.width) return;
    ctx.clearRect(0, 0, this.width, this.height);
    const points = this.points;
    if (!points.length) return;
    const position = progress * (points.length - 1);
    const segment = Math.floor(position);
    const [x, y] = points[segment];
    const [nextX, nextY] = points[Math.min(segment + 1, points.length - 1)];
    const cursorX = x + (nextX - x) * (position - segment);
    const cursorY = y + (nextY - y) * (position - segment);
    const tone = this.reached ? "#247b69" : "#9d6037";
    ctx.strokeStyle = tone;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i <= segment; i += 1) ctx.lineTo(...points[i]);
    ctx.lineTo(cursorX, cursorY);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    if (progress === 1 && pulse < 1) {
      ctx.globalAlpha = .7 * (1 - pulse);
      ctx.beginPath();
      ctx.arc(cursorX, cursorY, 4 + 8 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = "#f2fffa";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, progress < 1 ? 3.6 : 2.7, 0, Math.PI * 2);
    ctx.fillStyle = tone;
    ctx.fill();
    ctx.stroke();
  }
}
