'use strict';
(() => {
const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const modal = $('#modal'), body = $('#dialog-body'), menu = $('#toggle-nav');
const links = all('#nav a');
const anchors = links.map(a => $(a.hash));
function toggleMenu(show) {
  $('#nav').classList.toggle('shown', show);
  menu.setAttribute('aria-expanded', String(show));
  menu.setAttribute('aria-label', show ? 'Hide navigation' : 'Show navigation');
  menu.innerHTML = icon(show ? 'close' : 'menu');
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => {
  if (menu.getAttribute('aria-expanded') === 'true' && !e.composedPath().includes(menu)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false); menu.focus();
  }
});
let previous = -1;
function updateLocation() {
  const y = Math.max(120, innerHeight * .27);
  const current = Math.max(0, anchors.reduce((i, section, j) => section.getBoundingClientRect().top <= y ? j : i, 0));
  if (current === previous) return;
  previous = current;
  links.forEach((link, i) => i === current ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
}
window.addEventListener('scroll', updateLocation, { passive:true });
window.addEventListener('resize', updateLocation);
updateLocation();

// The video files themselves are encoded at three times the original speed.
const execution = $('#execution');
const motion = $('#motion'), clips = all('.clip');
const onScreen = new Set();
let paused = reduce.matches, executionPaused = reduce.matches;
let pauseByCode = false;
function play(video) {
  video.muted = true;
  if (video.paused) video.play().catch(() => {});
}
function updateMovies() {
  const enabled = !document.hidden && !modal.open;
  for (const clip of clips) {
    const video = $('video', clip);
    if (enabled && !paused && !clip.hidden && onScreen.has(video)) play(video);
    else if (!video.paused) video.pause();
  }
  if (enabled && !executionPaused && onScreen.has(execution) && !$('#phase-2').hidden) play(execution);
  else if (!execution.paused) { pauseByCode = true; execution.pause(); }
}
execution.addEventListener('pause', () => {
  if (!pauseByCode) executionPaused = true;
  pauseByCode = false;
});
execution.addEventListener('play', () => { executionPaused = false; });
const observer = new IntersectionObserver(entries => {
  entries.forEach(({target, isIntersecting, intersectionRatio}) => {
    if (isIntersecting && intersectionRatio >= .1) onScreen.add(target);
    else onScreen.delete(target);
  });
  updateMovies();
}, {threshold: [0,.1]});
all('#execution, .movie video').forEach(v => observer.observe(v));
document.addEventListener('visibilitychange', updateMovies);
function refreshMotion() {
  motion.innerHTML = icon(paused ? 'play' : 'pause') + '<span>' + (paused ? 'Play all' : 'Pause all') + '</span>';
  updateMovies();
}
motion.addEventListener('click', () => { paused = !paused; refreshMotion(); });
reduce.addEventListener('change', () => { paused = executionPaused = reduce.matches; refreshMotion(); });
refreshMotion();
function choice(group, callback) {
  const buttons = all('button[data-' + group + ']');
  for (const button of buttons) button.addEventListener('click', () => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    callback(button.dataset[group]);
    requestAnimationFrame(updateLocation);
  });
}
choice('filter', filter => {
  for (const clip of clips) clip.hidden = filter !== 'all' && clip.dataset.group !== filter;
  updateMovies();
});

// Walk through the actual examples and the illustrative two-dimensional medoid.
const steps = all('.step-link');
steps.forEach(step => step.addEventListener('click', () => {
  for (const button of steps) {
    const selected = button === step;
    button.setAttribute('aria-expanded', String(selected));
    button.closest('.step').classList.toggle('active', selected);
    button.nextElementSibling.hidden = !selected;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
  if (step.id === 's2') executionPaused = reduce.matches;
  updateMovies();
  if (matchMedia('(max-width:720px)').matches && $('.walk-demo').getBoundingClientRect().top > innerHeight * .65)
    step.scrollIntoView({ block: 'start' });
}));
const plane = $('#model'), lines = $('#rays'), status = $('#winner');
const start = [[.15,.35],[.27,.74],[.39,.48],[.43,.15],[.59,.30],[.55,.79],[.89,.59]];
let points = start.map(([x,y]) => ({x,y}));
const names = 'ABCDEFG';
const controls = points.map((_, i) => {
  const b = document.createElement('button');
  b.className = 'point';
  b.type = 'button';
  b.textContent = names[i];
  b.setAttribute('aria-describedby','winner');
  plane.append(b);
  function move(x,y) {
    const w = plane.clientWidth, h = plane.clientHeight;
    const clamp = (v, s) => Math.max(21 / s, Math.min(1 - 21 / s, v));
    const p = {x:clamp(x,w), y:clamp(y,h)};
    if (points.some((q,j) => j !== i && Math.hypot((p.x-q.x)*w,(p.y-q.y)*h) < 31)) return;
    points[i] = p;
    drawActions();
  }
  b.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    b.setPointerCapture(e.pointerId);
    b.focus({preventScroll:true});
  });
  b.addEventListener('pointermove', e => {
    if (!b.hasPointerCapture(e.pointerId)) return;
    const rect = plane.getBoundingClientRect();
    move((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  });
  b.addEventListener('keydown', e => {
    const d = {ArrowUp:[0,-1], ArrowLeft:[-1,0], ArrowDown:[0,1], ArrowRight:[1,0]}[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 21 : 7;
    move(points[i].x + d[0]*step/plane.clientWidth, points[i].y + d[1]*step/plane.clientHeight);
  });
  return b;
});
function drawActions() {
  const w = plane.clientWidth, h = plane.clientHeight;
  if (!w || !h) return;
  const totals = points.map(p => points.reduce((acc,q) => acc + Math.hypot((p.x-q.x)*w,(p.y-q.y)*h), 0));
  const winner = totals.indexOf(Math.min(...totals));
  const best = points[winner];
  lines.setAttribute('viewBox', '0 0 '+w+' '+h);
  lines.innerHTML = points.map((p,i) => i === winner ? '' :
    '<line x1="'+p.x*w+'" y1="'+p.y*h+'" x2="'+best.x*w+'" y2="'+best.y*h+'"/>').join('');
  controls.forEach((b,i) => {
    b.style.left = points[i].x * 100 + '%';
    b.style.top = points[i].y * 100 + '%';
    b.classList.toggle('chosen', i === winner);
    b.setAttribute('aria-label', 'Action '+names[i]+(i === winner ? ', selected by MIRAI' : '')+', move with arrow keys');
  });
  const message = 'Action ' + names[winner] + ' has the shortest total distance.';
  if (status.textContent !== message) status.textContent = message;
}
new ResizeObserver(drawActions).observe(plane);
$('#reset').addEventListener('click', () => { points = start.map(([x,y]) => ({x,y})); drawActions(); });

// The shared dialog holds a single accessible player, paper figure or citation.
function show(title, content) {
  $('#dialog-title').textContent = title;
  body.replaceChildren(content);
  modal.showModal();
  modal.scrollTop = 0;
  updateMovies();
}
$('#close-modal').addEventListener('click', () => modal.close());
modal.addEventListener('click', e => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
});
modal.addEventListener('close', () => {
  $('video', body)?.pause();
  body.replaceChildren();
  updateMovies();
});
for (const movie of all('.movie')) movie.addEventListener('click', () => {
  const clip = movie.closest('.clip');
  const title = $('h3',clip).textContent;
  const video = $('video',movie).cloneNode(false);
  video.removeAttribute('aria-hidden');
  video.setAttribute('aria-label', movie.dataset.description);
  video.controls = video.muted = video.loop = video.playsInline = true;
  const player = document.createElement('div');
  const caption = document.createElement('div'), tag = document.createElement('span');
  caption.className = 'movie-caption';
  tag.textContent = $('.caption span',clip).textContent + ' success · 20 trials';
  caption.append(movie.dataset.description,tag);
  player.append(video,caption);
  show(title + ' · 3× speed', player);
  play(video);
});
for (const button of all('.diagram')) button.addEventListener('click', () => {
  const img = $('img',button).cloneNode();
  img.loading = 'eager';
  const holder = document.createElement('div');
  const viewport = document.createElement('div'), buttonZoom = document.createElement('button');
  viewport.className = 'figure-view';
  viewport.setAttribute('tabindex','0');
  viewport.setAttribute('role','region');
  viewport.setAttribute('aria-label','Paper figure');
  viewport.append(img);
  buttonZoom.className = 'figure-zoom text-control';
  buttonZoom.type = 'button';
  buttonZoom.innerHTML = icon('plus')+'Zoom in';
  const toggleZoom = event => {
    const zoom = viewport.classList.toggle('enlarged');
    buttonZoom.innerHTML = zoom ? icon('reset')+'Fit to window' : icon('plus')+'Zoom in';
    if (zoom) {
      const rx = event.target === img ? event.offsetX / viewport.clientWidth : .5;
      const ry = event.target === img ? event.offsetY / (viewport.clientWidth*img.naturalHeight/img.naturalWidth) : .5;
      viewport.scrollLeft = rx * viewport.scrollWidth - viewport.clientWidth / 2;
      viewport.scrollTop = ry * viewport.scrollHeight - viewport.clientHeight / 2;
      viewport.focus({preventScroll:true});
    }
  };
  buttonZoom.addEventListener('click', toggleZoom);
  img.addEventListener('click', toggleZoom);
  holder.append(viewport,buttonZoom);
  show(button.dataset.img === 'training' ? 'Training MIRAI' : 'Choosing an action', holder);
});
for (const button of all('[data-cite]')) button.addEventListener('click', () => {
  show('Cite MIRAI', $('#cite-template').content.cloneNode(true));
  const copy = $('#copy'), citation = $('#citation-text');
  copy.addEventListener('click', async () => {
    let copied = false;
    try { await navigator.clipboard.writeText(citation.textContent.trim()); copied = true; }
    catch {
      const range = document.createRange();
      range.selectNodeContents(citation);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try { copied = document.execCommand('copy'); } catch {}
      if (copied) selection.removeAllRanges();
    }
    copy.innerHTML = copied ? icon('check') + 'Copied' : 'Select and copy the text above';
    if (copied) setTimeout(() => { copy.innerHTML = icon('copy') + 'Copy BibTeX'; },2000);
  });
});

// Measured values are transcribed from the manuscript. The x-axis lists the
// discrete settings evaluated by the authors, as in their original plots.
const pi = 'π<sub>0.5</sub>';
const calvin = {
  name: 'CALVIN ABC → D', headline: 'Can the robot finish more tasks in a row?',
  intro: 'On CALVIN, the same model completed <strong>3.73 of 5 tasks</strong> on average with one prediction. With ten, MIRAI completed <strong>4.34</strong>.',
  x: [1,3,4,10,15,20], y: [3.73,4.20,4.29,4.34,4.33,4.36], complete: [56.4,69.8,73.3,74.1,74.3,73.9],
  initial:3, measure:'Average tasks out of 5', axis:'Number of imagined futures',
  setting(i) { return this.x[i] + (i === 0 ? ' future' : ' futures'); },
  score(i) { return this.y[i].toFixed(2); },
  readout(i) { return this.setting(i) + '<br>' + this.complete[i].toFixed(1) + '% finished all five'; },
  more: 'See all CALVIN scores',
  head: ['Futures','Completed all five','Average tasks'],
  rows() { return this.x.map((n,i) => [n,this.complete[i].toFixed(1)+'%',this.score(i)]); }
};
const libero = {
  name:'LIBERO', headline:'How far can five examples go?',
  intro:'With just <strong>five demonstrations per task</strong> for fine-tuning, MIRAI reached <strong>92.4% success</strong> across four task suites. With all 50 demonstrations per task, it reached 98.8%.',
  note:'At the smallest training size, '+pi+' reached 89.7% and LingBot-VA reached 89.1%.',
  x: ['10%','20%','50%','100%'], y: [92.4,96.3,97.8,98.8], demos: [5,10,25,50],
  baseline: [89.7,93.0,96.7,96.9], ling: [89.1,94.2,94.5,98.5],
  initial:0, measure:'Average success rate', axis:'Share of demonstrations used for fine-tuning',
  setting(i) { return this.x[i] + ' of the data'; },
  score(i) { return this.y[i].toFixed(1)+'%'; },
  readout(i) { return this.setting(i)+'<br>'+this.demos[i]+' demos per task'; },
  more:'Compare success rates on LIBERO',
  head:['Data',pi,'LingBot-VA','MIRAI'],
  rows() { return this.x.map((n,i) => [n, this.baseline[i].toFixed(1)+'%', this.ling[i].toFixed(1)+'%', this.score(i)]); }
};
const robot = {
  name:'Real robot', headline:'How often did the robot succeed?',
  intro:'MIRAI succeeded in <strong>102 of 120 trials</strong> across six tasks. Its success rate averaged <strong>85%</strong>, compared with 82.5% for '+pi+' and 70% for Fast-WAM.',
  note:'MIRAI was 10 percentage points ahead of '+pi+' on both pouring cereal and opening the drawer. Cup stacking remained a challenge, with 17 successes in 20 attempts.',
  head:['Task','Fast-WAM',pi,'MIRAI'],
  rows() { return [['Apple',90,100,100],['Wipe',70,85,90],['Stack',60,100,85],['Pour',65,80,90],['Drawer',60,60,70],['Spoon',70,70,75],['Average',70,82.5,85]].map(([task,...scores]) => [task,...scores.map(n=>n+'%')]); }
};
function table(data) {
  return '<div class="table-scroll"><table class="source-table" aria-label="'+data.name+' results"><thead><tr>'+
    data.head.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    data.rows().map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function display(index) {
  const data = [calvin,libero,robot][Number(index)];
  const results = $('#result-content');
  const note = data.note ? '<p class="note">'+data.note+'</p>' : '';
  results.innerHTML = '<div class="analysis"><div><h3>'+data.headline+'</h3><p>'+data.intro+'</p>'+note+'</div><div class="viz"></div></div>';
  const panel = $('.viz',results);
  if (data === robot) { panel.innerHTML = table(data); return; }
  const lo = Math.min(...data.y), hi = Math.max(...data.y);
  const coords = data.y.map((s,i) => ({x:(i+.5)*100/data.x.length, y:74-54*(s-lo)/(hi-lo)}));
  const line = coords.map(({x,y},i) => (i?'L':'M')+(x*6)+' '+(y*2)).join(' ');
  const grid = [40,76,112,148].map(y => '<path class="grid" d="M0 '+y+' H600"/>').join('');
  const fill = ' L'+coords.at(-1).x*6+' 158 H'+coords[0].x*6+' Z';
  panel.innerHTML = '<div class="charttop"><div><output></output><span class="small">'+data.measure+'</span></div><div class="readout"></div></div>' +
    '<div class="chart"><svg aria-hidden="true" viewBox="0 0 600 200" preserveAspectRatio="none"><defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#56e9ad" stop-opacity=".23"/><stop offset="1" stop-color="#79f3c3" stop-opacity="0"/></linearGradient></defs>'+grid+
    '<path fill="url(#wash)" d="'+line+fill+'"/><path class="curve" d="'+line+'"/></svg>'+
    coords.map(({x,y},i)=>'<span class="point-label" aria-hidden="true" style="left:'+x+'%;top:'+(y-13)+'%">'+data.score(i)+'</span>').join('')+
    '<div class="inspector" role="group" aria-label="'+data.axis+'">'+
    coords.map(({y},i)=>'<button type="button" aria-label="'+data.setting(i)+', '+data.score(i)+' '+data.measure+'" style="--y:'+y+'%"><span class="marker"></span><span class="xlabel">'+data.x[i]+'</span></button>').join('')+
    '</div></div><div class="axis-title">'+data.axis+'</div>';
  const buttons = all('.inspector button',panel), labels = all('.point-label',panel);
  function setPoint(index) {
    $('output',panel).textContent = data.score(index);
    $('.readout',panel).innerHTML = data.readout(index);
    buttons.forEach((b,j) => {
      b.setAttribute('aria-pressed',String(index === j));
      labels[j].classList.toggle('selected',index === j);
    });
  }
  buttons.forEach((b,j) => {
    for (const event of ['click','focus','pointerenter']) b.addEventListener(event, () => setPoint(j));
    b.addEventListener('keydown',e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        buttons[(j + buttons.length + (e.key === 'ArrowRight' ? 1 : -1)) % buttons.length].focus();
      }
    });
  });
  setPoint(data.initial);
  results.insertAdjacentHTML('beforeend','<details class="scores"><summary>'+data.more+icon('plus')+'</summary>'+table(data)+'</details>');
}
choice('benchmark', display);
display(0);

// A few moving points of light follow the halo in the background.
const canvas = $('#sparks');
const ctx = canvas.getContext('2d');
if (!ctx) return;
const particles = Array.from({length:72},(_,i) => ({
  base:Math.random()*Math.PI*2,
  rx: i < 8 ? 194 : 168 + Math.random() * 92,
  speed:(.006+Math.random()*.015)*(i%2 ? -1 : 1)*(i<8?4:1),
  pulse: .6 + Math.random()*1.4,
  size:i<8 ? 1.18 : .28+Math.random()*.59,
  color:i%4 ? '#95ffcf' : '#ffe193'
}));
let running = false, inView = false, time = 0, frame = 0;
const fit = () => {
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1,Math.round(canvas.clientWidth*scale));
  canvas.height = Math.max(1,Math.round(canvas.clientHeight*scale));
  ctx.setTransform(canvas.width/600,0,0,canvas.height/480,0,0);
};
function animate(t) {
  if (!running) return;
  frame = requestAnimationFrame(animate);
  if (t - time < 33) return;
  time = t;
  const s = t / 1000;
  ctx.clearRect(0,0,600,480);
  for (const p of particles) {
    const a = p.base+s*p.speed, x=299+p.rx*Math.cos(a), y=201+p.rx*.922*Math.sin(a);
    if (y<9 || (x>435 && y>208) || (x<180 && y>230 && y<344)) continue;
    ctx.globalAlpha = (.53+.42*Math.sin(p.base*3+s*p.pulse)) * (p.size>1 ? .92:.73);
    ctx.fillStyle = p.color;
    if (p.size>1) {
      ctx.globalAlpha *= .13;
      ctx.beginPath(); ctx.arc(x,y,p.size*4,0,2*Math.PI); ctx.fill();
      ctx.globalAlpha /= .13;
    }
    ctx.beginPath(); ctx.arc(x,y,p.size,0,2*Math.PI); ctx.fill();
  }
}
function syncCanvas() {
  const active = inView && !reduce.matches && !document.hidden && !modal.open && !canvas.closest('.hero-art').classList.contains('still');
  if (running === active) return;
  running = active;
  if (running) { fit(); frame = requestAnimationFrame(animate); }
  else cancelAnimationFrame(frame);
}
new ResizeObserver(fit).observe(canvas);
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncCanvas(); }).observe(canvas);
document.addEventListener('visibilitychange',syncCanvas);
reduce.addEventListener('change',syncCanvas);
document.addEventListener('mirai:motion',syncCanvas);
})();
