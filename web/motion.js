"use strict";

(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#hero-particles");
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const pointer = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let pointerFrame = 0;
  let particleFrame = 0;
  let width = 0;
  let height = 0;
  let visible = false;
  let focus;
  const glyphs = ["0", "1", "0", "1", "+", "·", "·", "·"];
  const particles = Array.from({ length: 142 }, (_, index) => ({
    phase: index * 2.399963,
    band: .64 + ((index * 37) % 137) / 230,
    speed: .075 + ((index * 7) % 13) * .007,
    alpha: .29 + ((index * 11) % 9) * .042,
    glyph: glyphs[index % glyphs.length],
  }));

  function drawParticles(time) {
    particleFrame = 0;
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const centerX = width * .52;
    const centerY = height * .49;
    const radiusX = width * .48;
    const radiusY = Math.min(height * .36, radiusX * .66);
    const tilt = -.27;
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const hasMotion = motion.matches;
    const seconds = hasMotion ? time / 1000 : 0;
    const count = width < 540 ? 90 : particles.length;
    ctx.font = `${width < 540 ? 9 : 11}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < count; i += 1) {
      const { phase, band, speed, glyph, alpha } = particles[i];
      const angle = phase + seconds * speed;
      const layer = band + .035 * Math.sin(seconds * .73 + phase);
      const orbitX = Math.cos(angle) * radiusX * layer;
      const orbitY = Math.sin(angle) * radiusY * layer;
      let x = centerX + orbitX * cos - orbitY * sin;
      let y = centerY + orbitX * sin + orbitY * cos;
      let glow = 0;
      if (focus && hasMotion) {
        const dx = x - focus.x;
        const dy = y - focus.y;
        const distance = Math.hypot(dx, dy);
        glow = Math.max(0, 1 - distance / 135);
        x += dx * glow * .52;
        y += dy * glow * .52;
      }
      ctx.globalAlpha = (alpha + glow * .23) * (.52 + .48 * Math.abs(Math.sin(angle)));
      ctx.fillStyle = i % 5 === 0 ? "#238879" : "#39597d";
      ctx.fillText(glyph, x, y);
    }
    ctx.globalAlpha = 1;
    if (visible && hasMotion && !document.hidden) particleFrame = requestAnimationFrame(drawParticles);
  }

  function refreshParticles() {
    cancelAnimationFrame(particleFrame);
    drawParticles(performance.now());
  }

  new ResizeObserver(() => {
    ({ width, height } = canvas.getBoundingClientRect());
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    refreshParticles();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refreshParticles();
  }).observe(hero);
  motion.addEventListener("change", refreshParticles);
  document.addEventListener("visibilitychange", refreshParticles);

  function resetHero() {
    cancelAnimationFrame(pointerFrame);
    focus = undefined;
    ["--turn-x", "--turn-y", "--light-x", "--light-y"].forEach((property) => hero.style.removeProperty(property));
  }

  hero.addEventListener("pointermove", (event) => {
    if (!pointer.matches || event.pointerType === "touch") return;
    cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => {
      const bounds = hero.getBoundingClientRect();
      const particleBounds = canvas.getBoundingClientRect();
      focus = { x: event.clientX - particleBounds.left, y: event.clientY - particleBounds.top };
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      hero.style.setProperty("--turn-x", `${(0.5 - y) * 12}deg`);
      hero.style.setProperty("--turn-y", `${(x - 0.5) * 17}deg`);
      hero.style.setProperty("--light-x", `${53 + x * 39}%`);
      hero.style.setProperty("--light-y", `${22 + y * 54}%`);
    });
  });
  hero.addEventListener("pointerleave", resetHero);
  pointer.addEventListener("change", resetHero);

  const navLinks = [...document.querySelectorAll('#experiment-nav a[href^="#"]')];
  const sections = navLinks.map((link) => document.querySelector(link.hash));
  let navFrame = 0;
  let current = -2;

  function highlightSection() {
    navFrame = 0;
    let active = -1;
    const tops = sections.map((section) => section.getBoundingClientRect().top);
    tops.forEach((top, index) => {
      if (top <= window.innerHeight * 0.35) active = index;
    });
    if (Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1) {
      const anchor = navLinks.findIndex((link) => link.hash === window.location.hash);
      const anchorVisible = anchor >= 0 && tops[anchor] >= 0 && tops[anchor] < window.innerHeight;
      active = anchorVisible ? anchor : sections.length - 1;
    }
    if (active === current) return;
    current = active;
    navLinks.forEach((link, index) => {
      if (index === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  function scheduleHighlight() {
    if (!navFrame) navFrame = requestAnimationFrame(highlightSection);
  }
  window.addEventListener("scroll", scheduleHighlight, { passive: true });
  window.addEventListener("resize", scheduleHighlight);
  window.addEventListener("hashchange", scheduleHighlight);
  scheduleHighlight();
})();
