"use strict";

class FitChart {
  constructor(canvas, onSelectIteration) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.onSelectIteration = onSelectIteration;
    this.styles = getComputedStyle(document.documentElement);
    this.motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    this.frame = 0;
    this.started = -Infinity;
    this.observer = new ResizeObserver(() => this.scheduleDraw());
    this.observer.observe(canvas);
    this.motion.addEventListener("change", () => this.scheduleDraw());
    canvas.addEventListener("click", (event) => {
      if (!this.plot) return;
      const position = event.clientX - canvas.getBoundingClientRect().left;
      const fraction = Math.min(1, Math.max(0, (position - this.plot.left) / this.plot.width));
      this.onSelectIteration(Math.round((this.plot.limit + 1) ** fraction - 1));
    });
  }

  show(series, iteration) {
    const changed = !this.series || this.series.length !== series.length ||
      series.some(({ values }, i) => values !== this.series[i].values);
    if (changed) {
      this.started = performance.now();
      let low = Infinity;
      let high = -Infinity;
      for (const { values } of series) {
        for (const value of values) {
          low = Math.min(low, value);
          high = Math.max(high, value);
        }
      }
      this.logMin = Math.log10(low > 0 ? low * 0.82 : 1e-15);
      this.logMax = Math.log10(Math.max(high * 1.18, 1e-14));
    }
    this.series = series;
    this.iteration = iteration;
    this.scheduleDraw();
  }

  scheduleDraw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame((time) => {
      this.frame = 0;
      this.draw(time);
    });
  }

  draw(time) {
    if (!this.series) return;
    const { width, height } = this.canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    const ctx = this.context;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '12px "Microsoft YaHei", system-ui, sans-serif';
    ctx.lineWidth = 1;
    const { logMin, logMax } = this;
    const yTicks = Array.from({ length: 6 }, (_, i) => 10 ** (logMin + (logMax - logMin) * i / 5));
    const yLabels = yTicks.map((value) => Number(value.toPrecision(2)).toString());
    const left = width < 430
      ? Math.max(38, Math.ceil(Math.max(...yLabels.map((label) => ctx.measureText(label).width))) + 12)
      : 67;
    const right = width - 16;
    const top = 18;
    const bottom = height - 38;
    const limit = Math.max(...this.series.map(({ values }) => values.length - 1), 1);
    const x = (i) => left + (right - left) * Math.log10(i + 1) / Math.log10(limit + 1);
    const y = (value) => bottom - (bottom - top) * (Math.log10(Math.max(value, 10 ** logMin)) - logMin) / (logMax - logMin);
    this.plot = { left, width: right - left, limit };

    const line = (x1, y1, x2, y2) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    ctx.strokeStyle = "#dae3ee";
    ctx.fillStyle = this.styles.getPropertyValue("--muted").trim();
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    yTicks.forEach((value, i) => {
      const row = y(value);
      line(left, row, right, row);
      ctx.fillText(yLabels[i], left - 7, row);
    });
    const ticks = [0, 10, 100, 1000].filter((step) => step < limit && x(limit) - x(step) >= 32);
    ticks.push(limit);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const iteration of ticks) {
      const column = x(iteration);
      line(column, top, column, bottom);
      ctx.fillText(String(iteration), column, bottom + 7);
    }
    ctx.fillText("迭代次数 · 对数轴", (left + right) / 2, bottom + 23);
    ctx.strokeStyle = "#a7b7c9";
    line(left, top, left, bottom);
    line(left, bottom, right, bottom);

    const progress = this.motion.matches ? Math.min(1, Math.max(0, (time - this.started) / 480)) : 1;
    const extent = (right - left) * (1 - (1 - progress) ** 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 6, top - 6, extent + 12, bottom - top + 12);
    ctx.clip();
    for (const { values, tone, dash } of this.series) {
      ctx.strokeStyle = this.styles.getPropertyValue(tone).trim();
      ctx.lineWidth = dash.length ? 1.7 : 2.25;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x(0), y(values[0]));
      for (let i = 1; i < values.length; i += 1) ctx.lineTo(x(i), y(values[i]));
      ctx.stroke();
    }
    const selection = x(this.iteration);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#365464";
    ctx.setLineDash([3, 3]);
    line(selection, top, selection, bottom);
    ctx.setLineDash([]);
    for (const { values, tone, dash } of this.series) {
      if (this.iteration >= values.length) continue;
      const color = this.styles.getPropertyValue(tone).trim();
      ctx.beginPath();
      ctx.arc(selection, y(values[this.iteration]), dash.length ? 4 : 5, 0, 2 * Math.PI);
      ctx.fillStyle = dash.length ? "#f4f7fb" : color;
      ctx.strokeStyle = color;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (progress < 1) this.scheduleDraw();
  }
}
