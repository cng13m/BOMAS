// Parallax Slider, ported from ObsidianUI's React component to plain JS for this static site.
// Source: https://github.com/Atharvsinh-codez/ObsidianUI (components/block/parallax-slider.tsx), MIT licence.
// Behaviour matches the original: an endless strip you drag, scroll or move with the arrow keys; it glides to a
// stop and each image drifts against the motion inside its frame. Markup holds one readable copy of the slides
// (written by the Worker); this script adds the hidden copies the strip needs to wrap without a visible jump.
//
// Options come from data attributes on the root [data-parallax-slider]:
//   data-wheel="false"       the mouse wheel and trackpad never move the strip
//   data-wheel="horizontal"  only sideways trackpad swipes move it; vertical scrolling stays with the page
//   data-parallax="0.2"  how far images drift; 0 turns the drift off
//   data-zoom="1"        extra scale on top of filling the frame
// Optional children: [data-parallax-prev] / [data-parallax-next] buttons and a [data-parallax-dots] holder.

const LERP = 0.05;
const WHEEL_SPEED = 1.75;
const MAX_WHEEL_STEP = 150;
const MOUSE_DRAG = 2;
const TOUCH_DRAG = 1.5;
const DRAG_THRESHOLD = 5;
const SETTLE_MS = 200;
// Copies sit before the readable copy, so the track can wrap without a visible jump.
const LEAD_COPIES = 2;
const MIN_COPIES = 6;

function parseFocus(focus) {
  const [x, y = x] = (focus ?? '').trim().split(/\s+/).map(part => parseFloat(part) / 100);
  const clamp = value => (value === undefined || Number.isNaN(value) ? 0.5 : Math.min(1, Math.max(0, value)));
  return [clamp(x), clamp(y)];
}

// BOMAS addition. Fractions of a photo taken up by a plain light border on each side (the paper
// around a print, a mat, a white wall), read once per image from a small copy. At most a third of
// each side is treated as border. Images from other sites cannot be read and are left as they are.
const NO_BORDER = { top: 0, right: 0, bottom: 0, left: 0 };
const borders = new Map();
function borderOf(image) {
  const key = image.currentSrc || image.src;
  if (borders.has(key)) return borders.get(key);
  let result = NO_BORDER;
  try {
    const width = Math.min(240, image.naturalWidth);
    const height = Math.max(1, Math.round(width * image.naturalHeight / image.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, width, height);
    const data = context.getImageData(0, 0, width, height).data;
    const light = (x, y) => { const p = (y * width + x) * 4; return data[p] > 225 && data[p + 1] > 225 && data[p + 2] > 225; };
    const rowLight = y => { let count = 0; for (let x = 0; x < width; x++) if (light(x, y)) count++; return count / width > 0.9; };
    const columnLight = x => { let count = 0; for (let y = 0; y < height; y++) if (light(x, y)) count++; return count / height > 0.9; };
    const edge = (size, isLight) => { let n = 0; while (n < size / 3 && isLight(n)) n++; return n ? n + 1 : 0; };
    result = {
      top: edge(height, y => rowLight(y)) / height,
      bottom: edge(height, y => rowLight(height - 1 - y)) / height,
      left: edge(width, x => columnLight(x)) / width,
      right: edge(width, x => columnLight(width - 1 - x)) / width,
    };
  } catch {
    // A cross-origin image taints the canvas; keep the whole photo.
  }
  borders.set(key, result);
  return result;
}

// A hidden copy: same images, but out of the accessibility tree and the tab order.
function hiddenCopy(slide) {
  const copy = slide.cloneNode(true);
  for (const name of ['role', 'aria-roledescription', 'aria-label']) copy.removeAttribute(name);
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('img').forEach(image => { image.alt = ''; });
  copy.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
  return copy;
}

export function parallaxSlider(root) {
  const viewport = root.querySelector('.obsidian-parallax-slider__viewport');
  const track = root.querySelector('.obsidian-parallax-slider__track');
  const originals = [...track.children];
  const count = originals.length;
  if (!viewport || !count) return;

  const orientation = root.dataset.orientation || 'portrait';
  const parallax = root.dataset.parallax ? Number(root.dataset.parallax) : 0.2;
  const scale = Math.max(1, root.dataset.zoom ? Number(root.dataset.zoom) : orientation === 'landscape' ? 1.3 : 1);
  const wheel = root.dataset.wheel || 'true';
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');

  let copies = 0;
  let slideElements = [];
  let images = [];
  // How far each image can shift before its edge shows inside the frame.
  let room = [];
  const state = {
    current: 0, target: 0, width: 0, slideWidth: 0, slideHeight: 0, offset: 0, pitch: 0, sequence: 0,
    lastInput: 0, moving: false, frame: 0, pointer: null, pointerX: 0,
    dragDistance: 0, dragged: false, reduce: motionQuery.matches,
  };
  let releaseTimer = 0;

  function build(total) {
    const before = [];
    const after = [];
    for (let copy = 0; copy < total; copy++) {
      if (copy === LEAD_COPIES) continue;
      (copy < LEAD_COPIES ? before : after).push(...originals.map(hiddenCopy));
    }
    track.replaceChildren(...before, ...originals, ...after);
    copies = total;
    slideElements = [...track.children];
    images = slideElements.map(slide => slide.querySelector('img[data-parallax-image]'));
    room = images.map(() => ({ left: 0, right: 0 }));
  }

  const setMoving = moving => {
    if (moving === state.moving) return;
    state.moving = moving;
    root.dataset.moving = String(moving);
  };

  const wrap = () => {
    if (!state.sequence) return;
    while (state.current > -state.sequence) { state.current -= state.sequence; state.target -= state.sequence; }
    while (state.current < -state.sequence * 4) { state.current += state.sequence; state.target += state.sequence; }
  };

  const paintImage = index => {
    const image = images[index];
    if (!image) return;
    const distance = state.current + state.offset + index * state.pitch + state.slideWidth / 2 - state.width / 2;
    if (Math.abs(distance) > state.width / 2 + state.slideWidth + 500) return;
    const drift = state.reduce ? 0 : distance * -parallax;
    const shift = Math.max(-room[index].right, Math.min(room[index].left, drift));
    image.style.transform = `translate3d(${shift}px, 0, 0)`;
  };

  // BOMAS addition: one dot per painting, the one nearest the centre marked.
  const dotList = root.querySelector('[data-parallax-dots]');
  const dots = dotList ? originals.map(() => dotList.appendChild(document.createElement('span'))) : [];
  let activeDot = -1;
  const markCentre = () => {
    if (!dots.length || !state.pitch) return;
    const nearest = Math.round((state.width / 2 - state.current - state.offset - state.slideWidth / 2) / state.pitch);
    const index = ((nearest % count) + count) % count;
    if (index === activeDot) return;
    dots[activeDot]?.classList.remove('is-active');
    dots[index].classList.add('is-active');
    activeDot = index;
  };

  const paint = () => {
    track.style.transform = `translate3d(${state.current}px, 0, 0)`;
    for (let index = 0; index < images.length; index++) paintImage(index);
    markCentre();
  };

  // Sizes the image to cover its frame at its natural ratio, so the part outside the frame
  // is what the parallax reveals.
  // BOMAS addition: the painting inside a plain border (a photo of a print with its paper) covers
  // the frame instead of the whole photo, so no white band shows.
  const fit = index => {
    const image = images[index];
    if (!image?.naturalWidth || !state.slideWidth || !state.slideHeight) return;
    const frameWidth = state.slideWidth;
    const frameHeight = state.slideHeight;
    const trim = borderOf(image);
    const keepX = 1 - trim.left - trim.right;
    const keepY = 1 - trim.top - trim.bottom;
    const ratio = (image.naturalWidth * keepX) / (image.naturalHeight * keepY);
    const contentWidth = Math.max(frameWidth, frameHeight * ratio) * scale;
    const contentHeight = Math.max(frameHeight, frameWidth / ratio) * scale;
    const width = contentWidth / keepX;
    const height = contentHeight / keepY;
    const [focusX, focusY] = parseFocus(image.dataset.focus);
    Object.assign(image.style, {
      width: `${width}px`, height: `${height}px`,
      left: `${(frameWidth - contentWidth) * focusX - width * trim.left}px`,
      top: `${(frameHeight - contentHeight) * focusY - height * trim.top}px`,
    });
    // The drift stops at the painting's edge, never revealing the border.
    room[index] = { left: (contentWidth - frameWidth) * focusX, right: (contentWidth - frameWidth) * (1 - focusX) };
    paintImage(index);
  };

  const step = () => {
    state.frame = 0;
    const delta = (state.target - state.current) * (state.reduce ? 1 : LERP);
    state.current = Math.abs(state.target - state.current - delta) < 0.05 ? state.target : state.current + delta;
    wrap();
    const recent = performance.now() - state.lastInput < SETTLE_MS;
    setMoving(state.dragged || Math.abs(delta) >= 0.1 || recent);
    paint();
    if (state.current !== state.target || recent || state.dragged || state.pointer !== null) {
      state.frame = requestAnimationFrame(step);
    } else {
      setMoving(false);
    }
  };

  const tick = () => {
    if (!state.frame) state.frame = requestAnimationFrame(step);
  };

  const nudge = amount => {
    state.target += amount;
    state.lastInput = performance.now();
    tick();
  };

  const measure = () => {
    const previousPitch = state.pitch;
    state.width = viewport.clientWidth;
    state.slideWidth = slideElements[0].offsetWidth;
    state.slideHeight = slideElements[0].offsetHeight;
    state.offset = slideElements[0].offsetLeft;
    state.pitch = slideElements.length > 1 ? slideElements[1].offsetLeft - slideElements[0].offsetLeft : state.slideWidth;
    state.sequence = state.pitch * count;
    if (!state.sequence) return;

    if (previousPitch) {
      state.current *= state.pitch / previousPitch;
      state.target *= state.pitch / previousPitch;
    } else {
      state.current = state.target = -count * LEAD_COPIES * state.pitch;
    }
    // The track must still cover the viewport at the far end of the wrap range.
    const needed = Math.max(MIN_COPIES, 5 + Math.ceil(state.width / state.sequence));
    if (needed > copies) build(needed);
    wrap();
    paint();
    images.forEach((_, index) => fit(index));
  };

  // load does not bubble, so listen in the capture phase; this also covers copies added later
  // and images whose source the page swaps after the slider starts.
  const onImageLoad = event => {
    const index = images.indexOf(event.target);
    if (index >= 0) fit(index);
  };

  const onWheel = event => {
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (wheel === 'horizontal' && !horizontal) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? state.width : 1;
    const delta = (horizontal ? event.deltaX : event.deltaY) * unit;
    if (!delta) return;
    event.preventDefault();
    nudge(-Math.max(-MAX_WHEEL_STEP, Math.min(MAX_WHEEL_STEP, delta * WHEEL_SPEED)));
  };

  const onPointerDown = event => {
    if (event.button !== 0 || state.pointer !== null) return;
    clearTimeout(releaseTimer);
    state.pointer = event.pointerId;
    state.pointerX = event.clientX;
    state.dragDistance = 0;
    state.dragged = false;
    state.lastInput = performance.now();
  };

  const onPointerMove = event => {
    if (event.pointerId !== state.pointer) return;
    const delta = (event.clientX - state.pointerX) * (event.pointerType === 'mouse' ? MOUSE_DRAG : TOUCH_DRAG);
    state.pointerX = event.clientX;
    state.dragDistance += Math.abs(delta);
    if (!state.dragged && state.dragDistance > DRAG_THRESHOLD) {
      state.dragged = true;
      root.dataset.dragging = 'true';
    }
    nudge(delta);
  };

  const onPointerUp = event => {
    if (event.pointerId !== state.pointer) return;
    state.pointer = null;
    root.dataset.dragging = 'false';
    if (!state.dragged) return;
    // Keeps the click that ends a drag from opening a slide link.
    releaseTimer = setTimeout(() => {
      state.dragged = false;
      tick();
    }, 100);
  };

  const onClick = event => {
    if (!state.dragged) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const onKeyDown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    nudge(event.key === 'ArrowLeft' ? state.pitch : -state.pitch);
  };

  const onFocusIn = event => {
    viewport.scrollLeft = 0;
    const slide = event.target.closest('[data-parallax-slide]');
    const index = slide ? slideElements.indexOf(slide) : -1;
    if (index < 0) return;
    state.target = state.width / 2 - (state.offset + index * state.pitch + state.slideWidth / 2);
    state.lastInput = performance.now();
    tick();
  };

  const onMotionChange = () => {
    state.reduce = motionQuery.matches;
    paint();
  };

  build(MIN_COPIES);
  // BOMAS addition: previous / next buttons move one painting, like the arrow keys.
  root.querySelector('[data-parallax-prev]')?.addEventListener('click', () => nudge(state.pitch));
  root.querySelector('[data-parallax-next]')?.addEventListener('click', () => nudge(-state.pitch));
  new ResizeObserver(measure).observe(viewport);
  track.addEventListener('load', onImageLoad, true);
  if (wheel !== 'false') viewport.addEventListener('wheel', onWheel, { passive: false });
  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('click', onClick, true);
  viewport.addEventListener('keydown', onKeyDown);
  viewport.addEventListener('focusin', onFocusIn);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerUp);
  motionQuery.addEventListener('change', onMotionChange);
}

document.querySelectorAll('[data-parallax-slider]').forEach(parallaxSlider);
