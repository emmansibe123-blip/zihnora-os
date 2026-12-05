export function triggerCelebrateConfetti(originEl?: HTMLElement | null): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch {
    // ignore
  }

  let originX = window.innerWidth / 2;
  let originY = window.innerHeight * 0.35;
  if (originEl) {
    const rect = originEl.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
  }

  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;';
  document.body.appendChild(container);

  const colors = ['#83a9ff', '#82e4ed', '#7edbb0', '#e8c98a', '#c084fc'];
  const count = 24;

  for (let i = 0; i < count; i++) {
    const particle = document.createElement('span');
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const distance = 48 + Math.random() * 92;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 24;
    const size = 5 + Math.random() * 5;
    const color = colors[i % colors.length];
    const rotate = Math.round(Math.random() * 360);

    particle.style.cssText = `
      position:fixed;
      left:${originX}px;
      top:${originY}px;
      width:${size}px;
      height:${size * 0.72}px;
      background:${color};
      border-radius:2px;
      opacity:0.95;
      box-shadow:0 0 8px ${color};
      transform:translate(-50%,-50%) scale(1);
      transition:transform 720ms cubic-bezier(0.22, 1, 0.36, 1), opacity 720ms ease-out;
    `;
    container.appendChild(particle);

    window.requestAnimationFrame(() => {
      particle.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rotate}deg) scale(0.35)`;
      particle.style.opacity = '0';
    });
  }

  window.setTimeout(() => {
    container.remove();
  }, 800);
}
