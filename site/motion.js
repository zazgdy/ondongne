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
const careLayout = document.querySelector('#care .care-layout');
const market = document.querySelector('#kit');
const closingPanel = document.querySelector('#philosophy');
const mobileClosing = window.matchMedia('(width < 768px)');
const marketFilters = market.querySelector('.market-filters');
const marketFilterButtons = [...marketFilters.querySelectorAll('button')];
const marketCards = [...market.querySelectorAll('.market-card')];

marketFilters.addEventListener('click', event => {
  const button = event.target.closest('button[data-market-filter]');
  if (!button) return;
  const filter = button.dataset.marketFilter;
  for (const option of marketFilterButtons) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  for (const card of marketCards) {
    card.classList.toggle('is-filtered-out', filter !== 'all' && card.dataset.marketCategory !== filter);
  }
});
marketFilters.hidden = false;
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
  // Use the rendered width of the care content, including its grid sizing.
  const careWidth = careLayout.getBoundingClientRect().width;
  const marketWidth = market.getBoundingClientRect().width;
  market.style.setProperty('--market-inline-gutter', `${Math.max(0, (marketWidth - careWidth) / 2)}px`);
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
  const compact = position > 65;
  header.classList.toggle('is-compact', compact);
  const menuBottom = header.querySelector('.menu').getBoundingClientRect().bottom;
  const nextSectionTop = panels[1].getBoundingClientRect().top;
  header.classList.toggle('is-over-hero', !compact && nextSectionTop >= menuBottom);
  const height = window.innerHeight;
  if (mobileClosing.matches && !motionPreference.matches) {
    const closingTop = closingPanel.getBoundingClientRect().top;
    market.classList.toggle('is-behind-closing', closingTop < height && closingTop < market.getBoundingClientRect().bottom);
  } else {
    market.classList.remove('is-behind-closing');
  }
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
panelObserver.observe(careLayout);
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
  if (neighborhoodPair.dataset.page === 'walk') {
    const positions = panelPositions();
    const index = panels.indexOf(neighborhoodPair);
    if (position >= positions[index] - 1 && position < positions[index + 1]) return;
  }
  // Native scrolling carries the hero into the second section.
  const panelTop = panelPositions().find((top, index) => {
    if (index < 2 || (careMobile.matches && panels[index] === neighborhoodPair)) return false;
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

const careTrack = document.querySelector('.care-ui-track');
const careSteps = [...document.querySelectorAll('.care-ui-progress button')];

const careSlides = [...careTrack.children];
let activeCareStep = 0;

function showCareSlide(index, direction = Math.sign(index - activeCareStep)) {
  if (index < 0 || index >= careSlides.length || index === activeCareStep) return false;
  careTrack.dataset.direction = direction < 0 ? 'back' : 'forward';
  careSlides.forEach((slide, i) => {
    slide.classList.toggle('is-leaving', i === activeCareStep);
    slide.classList.toggle('is-entering', i === index);
    slide.setAttribute('aria-hidden', String(i !== index));
    careSteps[i].setAttribute('aria-current', String(i === index));
  });
  activeCareStep = index;
  return true;
}

careSlides.forEach((slide, i) => {
  slide.setAttribute('aria-hidden', String(i !== 0));
  slide.addEventListener('animationend', event => {
    if (event.animationName === 'care-leave') slide.classList.remove('is-leaving');
  });
});
careSteps.forEach((button, index) => button.addEventListener('click', () => showCareSlide(index)));
const careSection = careTrack.closest('#care');
const carePanelIndex = panels.indexOf(neighborhoodPair);
function canScrollCareSlides() {
  const positions = panelPositions();
  return neighborhoodPair.dataset.page === 'care' &&
    scrollY >= positions[carePanelIndex] - 1 && scrollY < positions[carePanelIndex + 1];
}

// A wheel gesture belongs to the panel where it began, including its momentum tail.
let lastWheelEvent = -Infinity;
let wheelStartedInCare = false;
let wheelChangedSlide = false;
window.addEventListener('wheel', event => {
  if (event.timeStamp - lastWheelEvent > 250) {
    wheelStartedInCare = careSection.contains(event.target) && canScrollCareSlides();
    wheelChangedSlide = false;
  }
  lastWheelEvent = event.timeStamp;
}, { capture: true, passive: true });

careSection.addEventListener('wheel', event => {
  if (careMobile.matches || !event.cancelable || event.ctrlKey || event.shiftKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) || !canScrollCareSlides()) return;
  if (!wheelStartedInCare || wheelChangedSlide) {
    event.preventDefault();
    return;
  }
  const next = activeCareStep + Math.sign(event.deltaY);
  if (showCareSlide(next)) {
    event.preventDefault();
    wheelChangedSlide = true;
  }
}, { passive: false });
careTrack.addEventListener('keydown', event => {
  const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  if (direction && showCareSlide(activeCareStep + direction)) event.preventDefault();
});
const careMobile = matchMedia('(width < 768px)');
const careAutoplayDelay = 2800;
let careAutoplayTimer;

function syncCareAutoplay() {
  const shouldPlay = careMobile.matches && !motionPreference.matches &&
    !document.hidden && canScrollCareSlides() && !careSection.querySelector(':focus-visible');
  if (!shouldPlay) {
    clearTimeout(careAutoplayTimer);
    careAutoplayTimer = undefined;
  } else if (careAutoplayTimer === undefined) {
    careAutoplayTimer = setTimeout(() => {
      careAutoplayTimer = undefined;
      showCareSlide((activeCareStep + 1) % careSlides.length, 1);
      syncCareAutoplay();
    }, careAutoplayDelay);
  }
}

careSteps.forEach(button => button.addEventListener('click', () => {
  clearTimeout(careAutoplayTimer);
  careAutoplayTimer = undefined;
  syncCareAutoplay();
}));
careSection.addEventListener('focusin', syncCareAutoplay);
careSection.addEventListener('focusout', () => requestAnimationFrame(syncCareAutoplay));
window.addEventListener('scroll', syncCareAutoplay, { passive: true });
window.addEventListener('resize', syncCareAutoplay);
document.addEventListener('visibilitychange', syncCareAutoplay);
careMobile.addEventListener('change', syncCareAutoplay);
motionPreference.addEventListener('change', syncCareAutoplay);
new MutationObserver(syncCareAutoplay).observe(neighborhoodPair, {
  attributes: true,
  attributeFilter: ['data-page']
});
syncCareAutoplay();

let touchStart;
careTrack.addEventListener('touchstart', event => {
  touchStart = !careMobile.matches && event.touches.length === 1 && canScrollCareSlides()
    ? event.touches[0] : null;
}, { passive: true });
careTrack.addEventListener('touchmove', event => {
  if (!touchStart || event.touches.length !== 1 || !event.cancelable) return;
  const dx = touchStart.clientX - event.touches[0].clientX;
  const dy = touchStart.clientY - event.touches[0].clientY;
  const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  const next = activeCareStep + Math.sign(delta);
  if (next < 0 || next >= careSlides.length) return;
  event.preventDefault();
  if (Math.abs(delta) >= 32) { showCareSlide(next); touchStart = null; }
}, { passive: false });

// Community UI focus is independent of the paired panels and the care slider.
const communityShowcase = document.querySelector('#walk .community-showcase');
const communityChoices = [...communityShowcase.querySelectorAll('.community-choice')];
const communityMessages = [...document.querySelectorAll('#walk .community-message')];
const communityMobile = matchMedia('(width < 640px)');
const communityEase = 'cubic-bezier(.22, 1, .36, 1)';
let communityActive = 1;
let communityEntered = false;
let communityScrollTarget = null;
let communityScrollTimer;

function selectCommunity(index, animate = true) {
  communityShowcase.classList.toggle('is-interacting', index !== 1);
  if (index === communityActive) return;

  const previous = communityMessages[communityActive];
  const current = communityMessages[index];
  const outgoing = [...previous.children].map(element => ({
    element, opacity: getComputedStyle(element).opacity, transform: getComputedStyle(element).transform
  }));
  communityActive = index;
  communityChoices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === index)));
  communityMessages.forEach((message, i) => {
    message.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    message.classList.toggle('is-active', i === index);
    message.setAttribute('aria-hidden', String(i !== index));
  });
  if (!animate || motionPreference.matches) return;

  for (const { element, opacity, transform } of outgoing) {
    element.animate([{ opacity, transform }, { opacity: 0, transform: 'translateY(-8px)' }],
      { duration: 300, easing: communityEase });
  }
  // Keep the outgoing layer visible while its children fade, without affecting grid height.
  previous.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 300 });
  [...current.children].forEach((element, i) => {
    element.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 320, delay: i * 80, easing: communityEase, fill: 'backwards' });
  });
}

function centerCommunity(index, behavior) {
  const item = communityChoices[index].parentElement.getBoundingClientRect();
  const track = communityShowcase.getBoundingClientRect();
  communityScrollTarget = index;
  communityShowcase.scrollTo({
    left: communityShowcase.scrollLeft + item.left - track.left + (item.width - track.width) / 2,
    behavior
  });
}

communityChoices.forEach((choice, index) => {
  choice.addEventListener('pointerenter', event => {
    if (communityEntered && !communityMobile.matches && event.pointerType === 'mouse') {
      selectCommunity(index);
      communityShowcase.classList.add('is-interacting');
    }
  });
  choice.addEventListener('click', () => {
    selectCommunity(index);
    if (communityMobile.matches) centerCommunity(index, motionPreference.matches ? 'instant' : 'smooth');
  });
});
communityShowcase.addEventListener('pointerleave', event => {
  if (!communityMobile.matches && event.pointerType === 'mouse' &&
      !communityShowcase.querySelector(':focus-visible')) selectCommunity(1);
});
communityShowcase.addEventListener('pointerdown', () => { communityScrollTarget = null; });
communityShowcase.addEventListener('scroll', () => {
  if (!communityMobile.matches) return;
  clearTimeout(communityScrollTimer);
  communityScrollTimer = setTimeout(() => {
    if (communityScrollTarget !== null) {
      communityScrollTarget = null;
      return;
    }
    const track = communityShowcase.getBoundingClientRect();
    const center = track.left + track.width / 2;
    const distances = communityChoices.map(choice => {
      const item = choice.parentElement.getBoundingClientRect();
      return Math.abs(center - item.left - item.width / 2);
    });
    selectCommunity(distances.indexOf(Math.min(...distances)));
  }, 100);
}, { passive: true });
function positionCommunity() {
  communityScrollTarget = null;
  if (communityMobile.matches) centerCommunity(communityActive, 'instant');
}
communityMobile.addEventListener('change', positionCommunity);
requestAnimationFrame(positionCommunity);

if (motionPreference.matches) communityEntered = true;
else {
  communityShowcase.classList.add('is-pending');
  const communityEntry = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .45) return;
    communityEntry.disconnect();
    communityShowcase.classList.replace('is-pending', 'is-entering');
    setTimeout(() => {
      communityShowcase.classList.remove('is-entering');
      communityEntered = true;
      const hovered = communityChoices.findIndex(choice => choice.matches(':hover'));
      if (!communityMobile.matches && hovered >= 0 && matchMedia('(hover: hover)').matches) {
        selectCommunity(hovered);
        communityShowcase.classList.add('is-interacting');
      }
    }, 800);
  }, { threshold: .45 });
  communityEntry.observe(communityShowcase);
}

const scrollVideo = document.querySelector('.hero-scroll-video');
// Use image alpha at 390px so the paw never paints an opaque video layer.
const mobilePawWidth = window.matchMedia('(width: 390px)');
const mobilePawFrames = new Image();
const mobilePaw = document.createElement('canvas');
mobilePaw.className = scrollVideo.className;
mobilePaw.width = 1280;
mobilePaw.height = 720;
mobilePaw.setAttribute('aria-hidden', 'true');
scrollVideo.after(mobilePaw);
const mobilePawContext = mobilePaw.getContext('2d');
let mobilePawFrame = -1;
const mobilePawSource = 'assets/dog-paw-mobile.webp';
// Last frame of the paw movement in the 24 fps source clip.
const lastPawFrame = 120;
// Normalized paw-tip height, sampled from the alpha mask every ten frames.
const pawTipY = [1, .956, .9, .844, .8, .744, .678, .611, .544, .478, .444, .411, .4];
let pawScrollFrame = 0;
let pawSourceLoading = false;


function renderPawScroll() {
  pawScrollFrame = 0;
  const worldTop = panelPositions()[1];
  const naturalEdge = worldTop - window.scrollY;
  const viewport = window.innerHeight;
  const progress = 1 - naturalEdge / viewport;
  if (motionPreference.matches || progress <= 0 || naturalEdge <= 0) {
    scrollVideo.classList.remove('is-showing');
    mobilePaw.classList.remove('is-showing');
    return;
  }

  const useMobilePaw = mobilePawWidth.matches;
  if (useMobilePaw) {
    scrollVideo.classList.remove('is-showing');
    if (!mobilePawContext || !mobilePawFrames.naturalWidth) return;
  } else {
    mobilePaw.classList.remove('is-showing');
  }

  if (!useMobilePaw && (scrollVideo.error || scrollVideo.readyState < 2)) {
    scrollVideo.classList.remove('is-showing');
    return;
  }

  const bounds = heroVideo.getBoundingClientRect();
  const imageHeight = Math.max(bounds.height, bounds.width * 720 / 1280);
  const imageTop = bounds.top + (bounds.height - imageHeight) / 2;
  // Reveal the pad just above the edge as the rest of the leg is covered.
  const tip = (naturalEdge - imageTop) / imageHeight - Math.min(progress * 1.85, .165);
  const sample = pawTipY.findIndex(height => height <= tip);
  let wantedPawFrame = lastPawFrame;
  if (sample === 0) wantedPawFrame = 0;
  if (sample > 0) {
    const fraction = (pawTipY[sample - 1] - tip) / (pawTipY[sample - 1] - pawTipY[sample]);
    wantedPawFrame = Math.round((sample - 1 + fraction) * 10);
  }
  if (useMobilePaw) {
    if (wantedPawFrame !== mobilePawFrame) {
      mobilePawContext.clearRect(0, 0, 1280, 720);
      mobilePawContext.drawImage(mobilePawFrames,
        wantedPawFrame % 11 * 286, Math.floor(wantedPawFrame / 11) * 327, 286, 327,
        411, 284, 381, 436);
      mobilePawFrame = wantedPawFrame;
    }
    mobilePaw.classList.add('is-showing');
    return;
  }

  scrollVideo.classList.add('is-showing');
  const displayedFrame = Math.min(lastPawFrame, Math.floor(scrollVideo.currentTime * 24));
  if (!scrollVideo.seeking && wantedPawFrame !== displayedFrame) {
    scrollVideo.currentTime = (wantedPawFrame + .15) / 24;
  }
}

function queuePawScroll() {
  if (!pawScrollFrame) pawScrollFrame = requestAnimationFrame(renderPawScroll);
}

function syncPawSource() {
  if (!motionPreference.matches && mobilePawWidth.matches) {
    if (!mobilePawFrames.hasAttribute('src')) mobilePawFrames.src = mobilePawSource;
    queuePawScroll();
    return;
  }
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

mobilePawFrames.addEventListener('load', queuePawScroll);
mobilePawWidth.addEventListener('change', syncPawSource);
scrollVideo.addEventListener('loadeddata', queuePawScroll);
scrollVideo.addEventListener('seeked', queuePawScroll);
scrollVideo.addEventListener('error', queuePawScroll);
window.addEventListener('scroll', queuePawScroll, { passive: true });
window.addEventListener('resize', queuePawScroll);
motionPreference.addEventListener('change', syncPawSource);
syncPawSource();

// Store URLs remain unset until the official download destinations are available.
const downloadUrls = { apple: null, google: null };
const downloadCta = document.querySelector('.hero-download');
const downloadPopover = document.querySelector('#download-popover');
const downloadOptions = [...downloadPopover.querySelectorAll('.download-store')];
let downloadPress;
let downloadCloseTimer;

function placeDownloadPopover() {
  const anchor = downloadCta.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const right = left + (viewport?.width ?? document.documentElement.clientWidth);
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const width = downloadPopover.offsetWidth;
  const height = downloadPopover.offsetHeight;
  const above = anchor.bottom + 14 + height > bottom - 12 && anchor.top - 14 - height >= top + 12;
  downloadPopover.toggleAttribute('data-above', above);
  const x = anchor.left + (anchor.width - width) / 2;
  const y = above ? anchor.top - height - 14 : anchor.bottom + 14;
  downloadPopover.style.left = `${Math.max(left + 12, Math.min(x, right - width - 12))}px`;
  downloadPopover.style.top = `${Math.max(top + 12, Math.min(y, bottom - height - 12))}px`;
}

function hideDownloadPopover() {
  clearTimeout(downloadCloseTimer);
  if (downloadPopover.matches(':popover-open')) downloadPopover.hidePopover();
  downloadPopover.classList.remove('is-closing');
}

function closeDownloadPopover(restoreFocus = false) {
  downloadPress?.cancel();
  if (downloadCta.getAttribute('aria-expanded') !== 'true') return;
  downloadCta.setAttribute('aria-expanded', 'false');
  if (restoreFocus || downloadPopover.contains(document.activeElement)) {
    downloadCta.focus({ preventScroll: true });
  }
  downloadPopover.inert = true;
  if (motionPreference.matches) hideDownloadPopover();
  else {
    downloadPopover.classList.add('is-closing');
    downloadCloseTimer = setTimeout(hideDownloadPopover, 240);
  }
}

downloadCta.addEventListener('click', async () => {
  if (downloadPress || downloadCta.getAttribute('aria-expanded') === 'true') {
    closeDownloadPopover();
    return;
  }
  hideDownloadPopover();
  if (!motionPreference.matches) {
    downloadPress = downloadCta.animate([
      { scale: getComputedStyle(downloadCta).scale },
      { scale: '.96', offset: .42 },
      { scale: '1' }
    ], { duration: 180, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    try { await downloadPress.finished; }
    catch { return; }
    finally { downloadPress = null; }
  }

  downloadPopover.inert = false;
  downloadCta.setAttribute('aria-expanded', 'true');
  downloadPopover.showPopover();
  placeDownloadPopover();
  downloadOptions[0].focus({ preventScroll: true });
});

downloadOptions.forEach(option => option.addEventListener('click', () => {
  closeDownloadPopover(true);
  const url = downloadUrls[option.dataset.store];
  if (url) window.location.assign(url);
}));

document.addEventListener('click', event => {
  if (!downloadCta.contains(event.target) && !downloadPopover.contains(event.target)) closeDownloadPopover();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || (!downloadPress && downloadCta.getAttribute('aria-expanded') !== 'true')) return;
  event.preventDefault();
  closeDownloadPopover(true);
});
function syncDownloadPopover() {
  if (downloadCta.getAttribute('aria-expanded') !== 'true') return;
  const bounds = downloadCta.getBoundingClientRect();
  if (bounds.bottom < 0 || bounds.top > window.innerHeight) closeDownloadPopover();
  else placeDownloadPopover();
}
window.addEventListener('resize', syncDownloadPopover);
window.addEventListener('scroll', syncDownloadPopover, { passive: true });
window.visualViewport?.addEventListener('resize', syncDownloadPopover);
