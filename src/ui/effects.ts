const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slot-machine style roll before landing on the number. */
export function spinNumber(el: HTMLElement, target: number): Promise<void> {
  if (reduced()) {
    el.textContent = String(target);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = performance.now();
    const duration = 1300;
    let last = 0;
    const tick = (now: number) => {
      const t = (now - start) / duration;
      if (t >= 1) {
        el.textContent = String(target);
        el.classList.add('landed');
        resolve();
        return;
      }
      // Slow down as we approach the end.
      if (now - last > 40 + t * t * 220) {
        last = now;
        el.textContent = String(Math.floor(Math.random() * 9) + 1);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

const COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#8338ec', '#fb5607', '#ff70a6'];

export function burstConfetti(count = 120) {
  if (reduced()) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const glyph = Math.random() < 0.15;
    if (glyph) p.textContent = '♔♕♖♗♘♙'[i % 6];
    p.style.cssText = `left:${Math.random() * 100}%;background:${glyph ? 'none' : COLORS[i % COLORS.length]};color:${COLORS[i % COLORS.length]};
      animation-delay:${Math.random() * 0.4}s;animation-duration:${2.2 + Math.random() * 1.8}s;
      --drift:${(Math.random() - 0.5) * 240}px;--spin:${(Math.random() - 0.5) * 1440}deg`;
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 4800);
}
