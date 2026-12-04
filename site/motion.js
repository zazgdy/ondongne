const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const heroVideo = document.querySelector('.hero-video');

function syncHeroPlayback() {
  if (motionPreference.matches) {
    heroVideo.pause();
    if (heroVideo.hasAttribute('src')) {
      heroVideo.removeAttribute('src');
      heroVideo.load();
    }
    heroVideo.classList.remove('is-playing');
    return;
  }

  if (!heroVideo.hasAttribute('src')) heroVideo.src = heroVideo.dataset.src;
  heroVideo.play().catch(() => heroVideo.classList.remove('is-playing'));
}

heroVideo.addEventListener('playing', () => {
  if (!motionPreference.matches) heroVideo.classList.add('is-playing');
});
heroVideo.addEventListener('error', () => heroVideo.classList.remove('is-playing'));
motionPreference.addEventListener('change', syncHeroPlayback);
syncHeroPlayback();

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

const neighborhoodPair = document.querySelector('#neighborhood-pair');
const neighborhoodPages = ['care', 'walk'];
const neighborhoodLinks = [...neighborhoodPair.querySelectorAll('.neighborhood-pages a')];

function selectNeighborhoodPage(page) {
  neighborhoodPair.dataset.page = page;
  for (const name of neighborhoodPages) document.getElementById(name).inert = name !== page;
  for (const link of neighborhoodLinks) {
    if (link.hash === `#${page}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function syncNeighborhoodHash() {
  const page = location.hash.slice(1);
  if (neighborhoodPages.includes(page)) selectNeighborhoodPage(page);
}

selectNeighborhoodPage(location.hash === '#walk' ? 'walk' : 'care');
window.addEventListener('hashchange', syncNeighborhoodHash);

let neighborhoodSettleTimer;

function queueNeighborhoodIndicator() {
  neighborhoodPair.classList.remove('is-settled');
  clearTimeout(neighborhoodSettleTimer);
  neighborhoodSettleTimer = setTimeout(() => {
    const index = panels.indexOf(neighborhoodPair);
    const positions = panelPositions();
    const bounds = neighborhoodPair.getBoundingClientRect();
    const inSection = scrollY >= positions[index] - 1 && scrollY < positions[index + 1];
    const fillsViewport = bounds.top <= 1 && bounds.bottom >= innerHeight - 1;
    neighborhoodPair.classList.toggle('is-settled', inSection && fillsViewport);
  }, 160);
}

window.addEventListener('scroll', queueNeighborhoodIndicator, { passive: true });
window.addEventListener('resize', queueNeighborhoodIndicator);
window.addEventListener('pageshow', queueNeighborhoodIndicator);
queueNeighborhoodIndicator();

// Sticky panels can be behind the visible panel. Use their original positions for anchors.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = document.getElementById(link.hash.slice(1));
  const index = panels.findIndex(panel => panel === target || panel.contains(target));
  if (index < 0) return;
  event.preventDefault();
  stopScroll();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  if (neighborhoodPages.includes(target.id)) selectNeighborhoodPage(target.id);
  if (link.closest('.neighborhood-pages')) return;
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

const corgiTrigger = document.querySelector('.corgi-trigger');
const worldCopy = document.querySelector('#world-copy');
const cardToggle = worldCopy.querySelector('.world-card-toggle');
const cardFront = worldCopy.querySelector('.world-card-front');
const cardBack = worldCopy.querySelector('.world-card-back');

function flipWorldCard(flipped) {
  worldCopy.classList.toggle('is-flipped', flipped);
  cardToggle.setAttribute('aria-pressed', String(flipped));
  cardFront.setAttribute('aria-hidden', String(flipped));
  cardBack.setAttribute('aria-hidden', String(!flipped));
}

worldCopy.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') flipWorldCard(true);
});
worldCopy.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse') flipWorldCard(false);
});
cardToggle.addEventListener('click', () => {
  flipWorldCard(cardToggle.getAttribute('aria-pressed') !== 'true');
});
let corgiCloseTimer;
let corgiPinned = false;

function setWorldCopy(open) {
  clearTimeout(corgiCloseTimer);
  worldCopy.hidden = !open;
  if (!open) flipWorldCard(false);
  corgiTrigger.setAttribute('aria-expanded', String(open));
}

function closeWorldCopy() {
  corgiPinned = false;
  setWorldCopy(false);
}

for (const element of [corgiTrigger, worldCopy]) {
  element.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') setWorldCopy(true);
  });
  element.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !corgiPinned && !corgiTrigger.matches(':focus-visible') && !worldCopy.matches(':focus-within')) {
      corgiCloseTimer = setTimeout(() => setWorldCopy(false), 150);
    }
  });
}

corgiTrigger.addEventListener('focus', () => {
  if (corgiTrigger.matches(':focus-visible')) setWorldCopy(true);
});
corgiTrigger.addEventListener('blur', event => {
  if (!worldCopy.contains(event.relatedTarget)) closeWorldCopy();
});
worldCopy.addEventListener('focusout', event => {
  if (!worldCopy.contains(event.relatedTarget) && event.relatedTarget !== corgiTrigger) closeWorldCopy();
});
corgiTrigger.addEventListener('click', () => {
  corgiPinned = !corgiPinned;
  setWorldCopy(corgiPinned);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !worldCopy.hidden) {
    if (worldCopy.contains(document.activeElement)) corgiTrigger.focus({ preventScroll: true });
    closeWorldCopy();
  }
});
document.addEventListener('pointerdown', event => {
  if (!corgiTrigger.contains(event.target) && !worldCopy.contains(event.target)) closeWorldCopy();
});

for (const card of document.querySelectorAll('.care-card')) {
  const toggle = card.querySelector('.care-card-toggle');
  const info = card.querySelector('.care-card-info');

  function showCareInfo(open) {
    toggle.setAttribute('aria-expanded', String(open));
    info.setAttribute('aria-hidden', String(!open));
  }

  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showCareInfo(true);
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') showCareInfo(false);
  });
  toggle.addEventListener('click', () => showCareInfo(toggle.getAttribute('aria-expanded') !== 'true'));
  toggle.addEventListener('keydown', event => {
    if (event.key === 'Escape') showCareInfo(false);
  });
}

const scrollVideo = document.querySelector('.hero-scroll-video');
const worldPanel = document.querySelector('#world');
// Normalized paw-tip heights measured in the 24 fps source clip.
const pawHeights = [1,1,1,1,0.9847,0.9778,0.9736,0.9736,0.9639,0.9597,0.9569,0.9569,0.9472,0.9431,0.9361,0.9361,0.9264,0.9194,0.9139,0.9139,0.9028,0.8958,0.8903,0.8903,0.8806,0.8736,0.8681,0.8681,0.8569,0.8514,0.8444,0.8444,0.8347,0.8278,0.8222,0.8236,0.8125,0.8069,0.8028,0.8028,0.7944,0.7889,0.7833,0.7833,0.775,0.7694,0.7639,0.7639,0.7542,0.7486,0.7431,0.7431,0.7333,0.725,0.7181,0.7181,0.7042,0.6972,0.6889,0.6903,0.6764,0.6681,0.6625,0.6625,0.65,0.6431,0.6361,0.6361,0.625,0.6167,0.6111,0.6111,0.5972,0.5903,0.5819,0.5819,0.5694,0.5625,0.5556,0.5556,0.5444,0.5375,0.5306,0.5306,0.5194,0.5139,0.5083,0.5083,0.4986,0.4917,0.4875,0.4861,0.4778,0.4722,0.4667,0.4667,0.4597,0.4542,0.45,0.45,0.4444,0.4389,0.4361,0.4361,0.4306,0.4278,0.425,0.425,0.4208,0.4181,0.4153,0.4153,0.4125,0.4097,0.4083,0.4083,0.4069,0.4042,0.4028,0.4028,0.4028];
const lastPawFrame = pawHeights.length - 1;
const pawFrameShare = .83;
let pawScrollFrame = 0;
let wantedPawFrame = 0;
let pawSourceLoading = false;


function renderPawScroll() {
  pawScrollFrame = 0;
  const worldTop = panelPositions()[1];
  const naturalEdge = worldTop - window.scrollY;
  const viewport = window.innerHeight;
  const progress = 1 - naturalEdge / viewport;
  if (motionPreference.matches || progress <= 0 || naturalEdge <= 0 || scrollVideo.error) {
    scrollVideo.classList.remove('is-showing');
    worldPanel.style.removeProperty('--paw-edge-offset');
    return;
  }

  wantedPawFrame = Math.min(lastPawFrame, Math.round(progress / pawFrameShare * lastPawFrame));
  if (scrollVideo.readyState < 2 || scrollVideo.seeking) return;
  const displayedFrame = Math.min(lastPawFrame, Math.floor(scrollVideo.currentTime * 24));
  const bounds = scrollVideo.getBoundingClientRect();
  const imageHeight = Math.max(bounds.height, bounds.width * 720 / 1280);
  const imageTop = bounds.top + (bounds.height - imageHeight) / 2;
  const pawEdge = Math.min(viewport, Math.max(0, imageTop + (pawHeights[displayedFrame] + .105) * imageHeight));
  const release = Math.max(0, (progress - pawFrameShare) / (1 - pawFrameShare));
  const sectionEdge = pawEdge * (1 - release);
  worldPanel.style.setProperty('--paw-edge-offset', `${sectionEdge - naturalEdge}px`);
  const blend = Math.min(1, progress / .16);
  scrollVideo.style.setProperty('--scroll-video-opacity', blend * blend * (3 - 2 * blend));
  scrollVideo.classList.add('is-showing');

  // Seek between frames and keep the section aligned to the frame already decoded.
  if (wantedPawFrame !== displayedFrame) scrollVideo.currentTime = (wantedPawFrame + .15) / 24;
}

function queuePawScroll() {
  if (!pawScrollFrame) pawScrollFrame = requestAnimationFrame(renderPawScroll);
}

function syncPawSource() {
  if (!motionPreference.matches && !scrollVideo.hasAttribute('src') && !pawSourceLoading) {
    const source = scrollVideo.dataset.src;
    if (source.startsWith('data:')) {
      scrollVideo.src = source;
    } else {
      // A complete Blob allows frame seeking on static hosts without byte ranges.
      pawSourceLoading = true;
      fetch(source)
        .then(response => {
          if (!response.ok) throw new Error('Unable to load scroll video');
          return response.blob();
        })
        .then(video => { scrollVideo.src = URL.createObjectURL(video); })
        .catch(() => {})
        .finally(() => { pawSourceLoading = false; });
    }
  }
  queuePawScroll();
}

scrollVideo.addEventListener('loadeddata', queuePawScroll);
scrollVideo.addEventListener('seeked', queuePawScroll);
scrollVideo.addEventListener('error', queuePawScroll);
window.addEventListener('scroll', queuePawScroll, { passive: true });
window.addEventListener('resize', queuePawScroll);
motionPreference.addEventListener('change', syncPawSource);
syncPawSource();
