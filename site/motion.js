const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const panels = [...document.querySelectorAll('main > section')];
const header = document.querySelector('header');
const wheelStepInterval = 180;
let lastWheelStep = -Infinity;
let scrollFrame = 0;
let fadeFrame = 0;
let fadedPanels = [];

function stopScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
}

function easeOutScroll(target) {
  stopScroll();
  const origin = window.scrollY;
  const start = performance.now();
  const duration = 540;

  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - progress) ** 3;
    window.scrollTo({ top: origin + (target - origin) * eased, behavior: 'instant' });
    scrollFrame = progress < 1 ? requestAnimationFrame(tick) : 0;
  }
  scrollFrame = requestAnimationFrame(tick);
}

function measurePanels() {
  document.documentElement.style.setProperty('--header-space', `${header.offsetHeight + 20}px`);
  for (const panel of panels) {
    panel.style.setProperty('--panel-height', `${panel.offsetHeight}px`);
  }
}

function panelPositions() {
  let top = document.querySelector('main').offsetTop;
  return panels.map(panel => {
    const position = top;
    top += panel.getBoundingClientRect().height;
    return position;
  });
}

function updatePanelFade() {
  fadeFrame = 0;
  const position = window.scrollY;
  const height = window.innerHeight;
  const positions = motionPreference.matches ? [] : panelPositions();
  const index = positions.findIndex(
    (top, panelIndex) => panelIndex > 0 && position > top - height && position < top
  );
  const visiblePair = index > 0 ? [panels[index - 1], panels[index]] : [];
  for (const panel of fadedPanels) {
    if (!visiblePair.includes(panel)) panel.style.removeProperty('--panel-content-opacity');
  }
  fadedPanels = visiblePair;
  if (index < 1) return;

  const progress = 1 - (positions[index] - position) / height;
  const eased = progress * progress * (3 - 2 * progress);
  visiblePair[0].style.setProperty('--panel-content-opacity', 1 - eased);
  visiblePair[1].style.setProperty('--panel-content-opacity', eased);
}

function queuePanelFade() {
  if (!fadeFrame) fadeFrame = requestAnimationFrame(updatePanelFade);
}

window.addEventListener('scroll', queuePanelFade, { passive: true });
window.addEventListener('resize', queuePanelFade);
window.addEventListener('touchstart', stopScroll, { passive: true });
window.addEventListener('pointerdown', stopScroll, { passive: true });
window.addEventListener('keydown', stopScroll);
motionPreference.addEventListener('change', () => {
  stopScroll();
  queuePanelFade();
});
queuePanelFade();

measurePanels();
const panelObserver = new ResizeObserver(measurePanels);
panelObserver.observe(header);
for (const panel of panels) panelObserver.observe(panel);
document.documentElement.classList.add('panel-overlap');

// Sticky panels can be behind the visible panel. Use their original positions for anchors.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const index = panels.findIndex(panel => link.hash === `#${panel.id}`);
  if (index < 0) return;
  event.preventDefault();
  stopScroll();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  const target = panels[index];
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  window.scrollTo({ top: panelPositions()[index], behavior: 'instant' });
});

window.addEventListener('wheel', event => {
  if (motionPreference.matches || event.defaultPrevented || !event.cancelable ||
      event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;

  const position = window.scrollY;
  const direction = Math.sign(event.deltaY);
  const panelTop = panelPositions().slice(1).find(top => {
    const start = top - window.innerHeight;
    return direction > 0 ? position >= start - 1 && position < top - 1
      : position > start + 1 && position <= top + 1;
  });
  if (panelTop === undefined) return;

  event.preventDefault();
  if (event.timeStamp - lastWheelStep < wheelStepInterval) return;
  lastWheelStep = event.timeStamp;

  const step = window.innerHeight / 2;
  const start = panelTop - window.innerHeight;
  const progress = (position - start) / step;
  const next = direction > 0 ? Math.floor(progress + 0.01) + 1 : Math.ceil(progress - 0.01) - 1;
  easeOutScroll(Math.max(start, Math.min(panelTop, start + next * step)));
}, { passive: false });
