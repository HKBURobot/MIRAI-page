'use strict';
(() => {
  const html = document.documentElement;
  const modeSwitch = document.getElementById('theme-toggle');
  const scene = document.querySelector('.hero-art');
  const control = document.getElementById('sequence-toggle');
  const text = document.getElementById('hero-phase');
  const playIcon = control.querySelector('use');
  const ring = control.querySelector('circle');
  const dialog = document.getElementById('modal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const films = { night: document.getElementById('film-night'), day: document.getElementById('film-day') };
  const phrases = [[0,'Imagining three futures'], [72,'Choosing one move'], [89,'Reaching for the apple'], [129,'Grasping the apple'], [144,'Lifting the apple'], [176,'Setting it down'], [209,'Releasing the apple'], [222,'Returning to start'], [269,'Imagining three futures']];
  let active, visible = true, paused = reduced.matches, failed = false, frame = 0;
  let time = 0, revision = 0, tick = 0;
  const shouldPlay = () => !paused && visible && !document.hidden && !dialog.open && !failed;
  function paint(video) {
    if (video.readyState >= 1 && Number.isFinite(video.currentTime) && !video.seeking) time = video.currentTime;
    const current = Math.floor(time * 30 + 1e-5);
    let label = phrases[0][1];
    for (const [start, title] of phrases) {
      if (current < start) break;
      label = title;
    }
    if (text.textContent !== label) text.textContent = label;
    ring.style.strokeDashoffset = 1 - time / (video.duration || 9.6);
  }
  function update(now) {
    frame = 0;
    if (!active || active.paused || !shouldPlay()) return;
    if (now - tick > 32) {
      tick = now;
      paint(active);
    }
    frame = requestAnimationFrame(update);
  }
  function reflectControls() {
    const showPlay = paused || failed;
    const verb = failed ? 'Retry animation' : showPlay ? 'Play animation' : 'Pause animation';
    playIcon.setAttribute('href',showPlay ? '#i-play' : '#i-pause');
    control.setAttribute('aria-label',verb);
    control.title = verb;
    scene.classList.toggle('still', !shouldPlay());
    if (failed) text.textContent = 'Play animation';
    document.dispatchEvent(new Event('mirai:motion'));
  }
  function run() {
    reflectControls();
    if (!shouldPlay()) {
      if (active && !active.paused) active.pause();
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    const target = active, request = revision;
    if (!target.src) {
      attach(target);
      return;
    }
    if (target.readyState < 1) return;
    if (!target.paused) {
      if (!frame) frame = requestAnimationFrame(update);
      return;
    }
    target.play().then(() => {
      if (request === revision && shouldPlay() && !frame) frame = requestAnimationFrame(update);
    }).catch(e => {
      if (request !== revision || e.name === 'AbortError' || !shouldPlay()) return;
      paused = true;
      reflectControls();
    });
  }
  function attach(video) {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = 'assets/hero/' + video.dataset.variant + '.mp4?v=8';
    video.load();
  }
  function resumeAtSameTime(video) {
    if (active !== video || video.readyState < 1) return;
    if (Math.abs(time - video.currentTime) > .025) video.currentTime = time % video.duration;
    paint(video);
    run();
  }
  for (const v of Object.values(films)) {
    v.addEventListener('loadedmetadata', () => resumeAtSameTime(v));
    v.addEventListener('seeked', () => { if (active === v) paint(v); });
    v.addEventListener('playing', () => { if (active === v && !frame) frame = requestAnimationFrame(update); });
    v.addEventListener('error', () => {
      if (v === active) {
        failed = true;
        run();
      }
    });
  }
  function applyTheme(theme, remember) {
    const video = films[theme];
    const daylight = theme === 'day';
    if (active === video) return;
    if (active) {
      paint(active);
      active.pause();
    }
    ++revision;
    active = video;
    failed = false;
    html.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = daylight ? '#fbfdfc' : '#030908';
    modeSwitch.setAttribute('aria-checked', String(daylight));
    modeSwitch.title = daylight ? 'Switch to dark mode' : 'Switch to light mode';
    if (remember) {
      try { localStorage.setItem('mirai-theme',theme); } catch {}
    }
    scene.querySelector('.sequence-controls').hidden = false;
    video.poster = 'assets/hero/' + theme + '.webp?v=8';
    if (!video.src && (!paused || time > 0)) attach(video);
    else if (video.readyState >= 1) resumeAtSameTime(video);
    else if (video.error) failed = true;
    reflectControls();
  }
  modeSwitch.addEventListener('click', () => applyTheme(html.dataset.theme === 'day' ? 'night' : 'day',true));
  control.addEventListener('click', () => {
    if (failed) {
      paused = false;
      failed = false;
      attach(active);
    } else paused = !paused;
    run();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .06;
    run();
  },{threshold:[0,.06]}).observe(scene);
  new MutationObserver(run).observe(dialog,{attributes:true, attributeFilter:['open']});
  document.addEventListener('visibilitychange',run);
  window.addEventListener('pageshow',run);
  window.addEventListener('storage',e => {
    if (e.key === 'mirai-theme' && (e.newValue === 'night' || e.newValue === 'day')) applyTheme(e.newValue,false);
  });
  reduced.addEventListener('change', () => { paused = reduced.matches; run(); });
  applyTheme(html.dataset.theme === 'day' ? 'day' : 'night',false);
})();
