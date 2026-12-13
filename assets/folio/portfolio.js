import { LightSculpture } from './sculpture.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
$('year').textContent = String(new Date().getFullYear());

// Toast helper
let toastTimer;
function showToast(msg) {
  clearTimeout(toastTimer);
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

// Pure Web Audio subtle generative chime + ambient pad (muted by default)
let audioCtx = null, soundEnabled = false, ambientGain = null;
const SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
function initAudio() {
  if (audioCtx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  const master = audioCtx.createGain();
  master.gain.value = 0.0;
  master.connect(audioCtx.destination);
  ambientGain = master;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 260;
  filter.connect(master);

  [65.41, 98.00, 130.81].forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    osc.type = idx === 1 ? 'triangle' : 'sine';
    osc.frequency.value = freq;
    const g = audioCtx.createGain();
    g.gain.value = idx === 0 ? 0.35 : 0.16;
    osc.connect(g);
    g.connect(filter);
    osc.start();
  });
}
function playChime(noteIndex = 0, duration = 0.7) {
  if (!soundEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(SCALE[noteIndex % SCALE.length], now);
  osc.frequency.exponentialRampToValueAtTime(SCALE[noteIndex % SCALE.length] * 1.006, now + duration);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.06, now + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}
$('sound-toggle').addEventListener('click', async () => {
  initAudio();
  if (!audioCtx) { showToast('当前浏览器不支持 Web Audio'); return; }
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  soundEnabled = !soundEnabled;
  $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  document.querySelector('.sound-state').textContent = soundEnabled ? 'ON' : 'OFF';
  const now = audioCtx.currentTime;
  ambientGain.gain.cancelScheduledValues(now);
  ambientGain.gain.setTargetAtTime(soundEnabled && !videoPlaying ? 0.05 : 0.0, now, 0.25);
  if (soundEnabled) playChime(4, 0.9);
  showToast(soundEnabled ? '已开启空间合成音效' : '已静音');
});

// Mobile drawer
const mobToggle = $('mobile-toggle');
const mobDrawer = $('mobile-drawer');
function closeDrawer() {
  mobDrawer.hidden = true;
  $('site-header').classList.remove('open');
  mobToggle.setAttribute('aria-expanded', 'false');
}
mobToggle.addEventListener('click', () => {
  const open = mobDrawer.hidden;
  mobDrawer.hidden = !open;
  $('site-header').classList.toggle('open',open);
  mobToggle.setAttribute('aria-expanded', String(open));
});
mobDrawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));

// Copy GitHub
$('copy-gh').addEventListener('click', async () => {
  const url = 'https://github.com/EthanW-17';
  try {
    await navigator.clipboard.writeText(url);
    playChime(5, 0.5);
    showToast('GitHub 地址已复制到剪贴板');
  } catch (_) {
    window.prompt('请手动复制 GitHub 地址：', url);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !mobDrawer.hidden) {
    closeDrawer();
    mobToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!mobDrawer.hidden && !event.target.closest('#site-header')) closeDrawer();
});
matchMedia('(max-width:960px)').addEventListener('change', closeDrawer);

const nav = Array.from(document.querySelectorAll('nav a[href^="#"]'));
const sections = Array.from(document.querySelectorAll('main section'));
function updateHeader() {
  $('site-header').classList.toggle('scrolled', scrollY > 24);
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  let current = 'hero';
  for (const section of sections) {
    if (bottom || section.getBoundingClientRect().top < innerHeight*.38) current = section.id;
  }
  for (const link of nav) {
    if (link.hash === '#'+current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',updateHeader,{passive:true});
window.addEventListener('resize',updateHeader);
updateHeader();

document.querySelectorAll('.stars').forEach((layer,i) => {
  const random = Math.random;
  const stars = Array.from({length:i ? 410 : 110}, () => {
    const blur = random() < .16 ? '2px' : '0';
    const opacity = (.18+random()*.7).toFixed(2);
    return (random()*100).toFixed(2)+'vw '+(random()*100).toFixed(2)+'vh '+blur+' rgba(203,205,255,'+opacity+')';
  });
  layer.style.boxShadow = stars.join(',');
});

// 3D Tilt Holographic Cards for Creative Workshop Exhibits
const cards = Array.from(document.querySelectorAll('.exhibit-card'));
if (window.matchMedia('(hover: hover)').matches && !reducedMotion.matches) {
  cards.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 7;
      const ry = (px - 0.5) * 8;
      card.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
      card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
    card.addEventListener('pointerenter', () => playChime(3, 0.35));
  });
}

// Motion Screening Theater Player (4-Film Streaming Playlist)
let videoPlaying = false;
const FILMS = [
  {
    src: './assets/video/china.mp4',
    poster: './assets/video/china-poster.jpg',
    duration: 24.0,
    kicker: 'FILM 01 · CHINA',
    title: '中国 · 山河',
    desc: '从琉璃瓷瓶入画的一镜山河：青绿仙鹤、秋枫长城、宫阙灯火与浦江烟花在瓶身流转收束。',
    specs: ['00:24', '1536×720 HD', '30 FPS', '流畅流式版 · 7.4 MB'],
    chapters: [
      { t: 0, label: '瓷瓶入画' },
      { t: 3.2, label: '青绿山水' },
      { t: 8.0, label: '秋枫长城' },
      { t: 12.0, label: '宫阙灯火' },
      { t: 16.0, label: '浦江烟花' }
    ]
  },
  {
    src: './assets/video/zhejiang.mp4',
    poster: './assets/video/zhejiang-poster.jpg',
    duration: 23.17,
    kicker: 'FILM 02 · ZHEJIANG',
    title: '诗画浙江',
    desc: '以圆弧转场串联江南百景：乌镇拱桥、乌篷船、龙泉青瓷、东阳木雕、越剧凤冠、云和梯田与钱塘夜色。',
    specs: ['00:23', '1280×720 HD', '30 FPS', '流畅流式版 · 6.7 MB'],
    chapters: [
      { t: 0, label: '江南水乡' },
      { t: 5.0, label: '匠心风物' },
      { t: 11.0, label: '山海茶韵' },
      { t: 16.0, label: '现代钱塘' },
      { t: 20.0, label: '诗画落款' }
    ]
  },
  {
    src: './assets/video/zhejiang-arc.mp4',
    poster: './assets/video/zhejiang-arc-poster.jpg',
    duration: 23.20,
    kicker: 'FILM 03 · ARC EDITION',
    title: '诗画浙江 · 同构弧线',
    desc: '全片同构弧线转场宣传片：西湖断桥、龙泉龙窑、云和梯田、钱塘大潮、泰顺廊桥、东阳木雕与奥体大莲花一气呵成。',
    specs: ['00:23', '1280×720 HD', '30 FPS', '流畅流式版 · 6.0 MB'],
    chapters: [
      { t: 0, label: '西湖断桥' },
      { t: 3.0, label: '龙泉龙窑' },
      { t: 8.0, label: '钱塘大潮' },
      { t: 13.0, label: '东阳木雕' },
      { t: 18.0, label: '山海大莲花' }
    ]
  },
  {
    src: './assets/video/drumstick-defense.mp4',
    poster: './assets/video/drumstick-poster.jpg',
    duration: 61.01,
    kicker: 'FILM 04 · 鸡同鸭讲',
    title: '鸡腿保卫战',
    desc: '三人大头舞台轻喜剧动画短片：从鸡腿突遭偷袭、小鸡小鸭空中缠斗，到萨克斯爆吹反击与终场神反转，一分钟高能节奏。',
    specs: ['01:01', '1280×720 HD', '24 FPS', '流畅流式版 · 13 MB'],
    chapters: [
      { t: 0, label: '幕启开场' },
      { t: 11.8, label: '鸡腿遇袭' },
      { t: 31.0, label: '鸡鸭对决' },
      { t: 52.8, label: '终极彩蛋' }
    ]
  }
];

const video = $('featured-video');
const stage = $('cinema-stage');
const btnPlay = $('vid-play');
const seekInput = $('vid-seek');
const timeLabel = $('vid-time');
const btnMute = $('vid-mute');
const btnRate = $('vid-rate');
const btnFull = $('vid-full');
const chaptersWrap = $('cinema-chapters');
const reelCards = Array.from(document.querySelectorAll('.reel-card[data-film]'));
const RATES = [1, 1.25, 1.5, 0.75];
let rateIdx = 0;
let currentFilmIdx = 0;
let chapterBtns = [];

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function renderFilmChapters(film) {
  chaptersWrap.innerHTML = '';
  chapterBtns = film.chapters.map((ch, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chapter-btn' + (idx === 0 ? ' active' : '');
    b.dataset.seek = String(ch.t);
    b.innerHTML = `<span>${fmtTime(ch.t)}</span>${ch.label}`;
    b.addEventListener('click', () => {
      const target = Number(b.dataset.seek);
      const jumpAndPlay = () => {
        video.currentTime = target;
        if (video.paused) video.play().catch(() => {});
        syncVideoUI();
      };
      if (video.readyState >= 1) jumpAndPlay();
      else {
        video.addEventListener('loadedmetadata', jumpAndPlay, { once: true });
        video.load();
      }
    });
    chaptersWrap.appendChild(b);
    return b;
  });
}
function loadFilm(idx, autoPlay = false) {
  currentFilmIdx = ((idx % FILMS.length) + FILMS.length) % FILMS.length;
  const film = FILMS[currentFilmIdx];
  video.pause();
  stage.classList.remove('buffering');
  video.src = film.src;
  video.poster = film.poster;
  video.currentTime = 0;
  video.playbackRate = RATES[rateIdx];
  $('film-kicker').textContent = film.kicker;
  $('film-title').textContent = film.title;
  $('film-desc').textContent = film.desc;
  $('film-specs').innerHTML = film.specs.map((s) => `<span>${s}</span>`).join('');
  reelCards.forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.film) === currentFilmIdx)));
  renderFilmChapters(film);
  syncVideoUI();
  if (autoPlay) {
    // On narrow screens the film list sits below the entire player.
    stage.scrollIntoView({block:'nearest',behavior:'instant'});
    video.preload = 'auto';
    stage.classList.add('buffering');
    video.load();
    video.play().catch(() => { stage.classList.remove('buffering'); });
    playChime(currentFilmIdx + 2, 0.45);
  }
}
function syncVideoUI() {
  const film = FILMS[currentFilmIdx];
  const playing = !video.paused && !video.ended;
  if (videoPlaying !== playing) {
    videoPlaying = playing;
    document.body.classList.toggle('screening',playing);
    document.dispatchEvent(new Event('screeningchange'));
  }
  stage.classList.toggle('playing', playing);
  if (!playing) stage.classList.remove('buffering');
  btnPlay.textContent = playing ? '❚❚ 暂停' : '▶ 播放';
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : film.duration;
  seekInput.max = dur.toFixed(2);
  seekInput.value = Math.min(dur, video.currentTime || 0).toFixed(2);
  timeLabel.textContent = `${fmtTime(video.currentTime)} / ${fmtTime(dur)}`;
  let activeChap = chapterBtns[0];
  chapterBtns.forEach((b) => {
    if ((video.currentTime || 0) >= Number(b.dataset.seek) - 0.15) activeChap = b;
  });
  chapterBtns.forEach((b) => b.classList.toggle('active', b === activeChap));
  if (audioCtx && ambientGain && soundEnabled) {
    ambientGain.gain.setTargetAtTime(playing ? 0.0 : 0.05, audioCtx.currentTime, 0.18);
  }
}
function toggleVideoPlay() {
  if (video.paused || video.ended) {
    video.preload = 'auto';
    if (video.readyState < 3) stage.classList.add('buffering');
    video.play().catch(() => { stage.classList.remove('buffering'); });
  } else {
    video.pause();
  }
}
stage.addEventListener('click', () => {
  if (!video.controls) toggleVideoPlay();
});
btnPlay.addEventListener('click', toggleVideoPlay);
$('vid-prev').addEventListener('click', () => loadFilm(currentFilmIdx - 1, true));
$('vid-next').addEventListener('click', () => loadFilm(currentFilmIdx + 1, true));
reelCards.forEach((card) => {
  card.addEventListener('click', () => loadFilm(Number(card.dataset.film), true));
});
seekInput.addEventListener('input', () => {
  video.currentTime = Number(seekInput.value);
  syncVideoUI();
});
btnMute.addEventListener('click', () => {
  video.muted = !video.muted;
  btnMute.setAttribute('aria-pressed', String(video.muted));
  btnMute.textContent = video.muted ? '声音：关' : '声音：开';
});
btnRate.addEventListener('click', () => {
  rateIdx = (rateIdx + 1) % RATES.length;
  video.playbackRate = RATES[rateIdx];
  btnRate.textContent = RATES[rateIdx].toFixed(RATES[rateIdx] % 1 === 0 ? 1 : 2) + '×';
});
btnFull.addEventListener('click', () => {
  if (video.requestFullscreen) {
    video.controls = true;
    video.requestFullscreen().catch(() => { video.controls = false; showToast('浏览器不允许全屏播放'); });
  } else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
});
document.addEventListener('fullscreenchange', () => {
  video.controls = document.fullscreenElement === video;
});
video.addEventListener('waiting', () => { if (!video.paused) stage.classList.add('buffering'); });
['playing', 'canplay', 'seeked', 'pause', 'ended', 'error'].forEach((ev) => {
  video.addEventListener(ev, () => stage.classList.remove('buffering'));
});
['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata'].forEach((ev) => {
  video.addEventListener(ev, syncVideoUI);
});
// Smart proximity preload: start buffering initial frames when scrolling near #cinema
if ('IntersectionObserver' in window) {
  const preloadObs = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      video.preload = 'auto';
      preloadObs.disconnect();
    }
  }, { rootMargin: '450px 0px' });
  preloadObs.observe($('cinema'));
}
loadFilm(0, false);

// A single live canvas follows the sculpture between the page and the dialog.
const canvas = document.createElement('canvas');
canvas.tabIndex = 0;
canvas.setAttribute('aria-label','三维光影雕塑，拖动或按方向键旋转，点击或按回车释放脉冲');
canvas.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight Enter');
const sculpture = new LightSculpture(canvas);
const viewer = $('viewer');
const hero = $('hero-stage'), lab = $('lab-stage'), full = $('full-stage');
const formButtons = Array.from(document.querySelectorAll('[data-form]'));
const root = document.documentElement;
const all = (selector, fn) => document.querySelectorAll(selector).forEach(fn);
let host = null;
let paused = reducedMotion.matches;
let speed = 1;
let time = 0, morph = 1, pulseLife = 0, burstLife = 0;
let pitch = 0, yaw = 0, moveX = 0, moveY = 0;
let spinX = 0, spinY = 0, leanX = 0, leanY = 0;
let drag = null;
let offscreen = true;
let previous = 0, raf = 0, frames = 0, sampleStart = 0;
let lost = false, slowFrames = 0;

function refresh() {
  if (!raf && !offscreen && !document.hidden && !lost && !videoPlaying) {
    raf = requestAnimationFrame(animate);
  }
}

function draw() {
  sculpture.angles = [
    -.56 + pitch + leanY + .14*Math.sin(time*.54),
    .09 + yaw + leanX + .25*Math.sin(time*.4),
    .12 + .28*Math.sin(time*.32)
  ];
  const pulse = Math.sin(Math.PI*pulseLife);
  const burst = Math.sin(Math.PI*burstLife);
  sculpture.draw(time, morph*morph*(3-2*morph), pulse, burst);
}

function animate(now) {
  raf = 0;
  if (offscreen || document.hidden || videoPlaying || lost) return;
  const dt = Math.min(.05, (now-previous)/1000);
  const moving = !paused && speed > 0;
  const changing = morph < 1 || pulseLife > 0 || burstLife > 0;
  if ((moving || changing) && dt < (sculpture.backend.gpu ? .015 : .031)) {
    refresh();
    return;
  }
  // Reduce sampling only after a sustained slowdown during automatic motion.
  if (!sculpture.compact && moving && !drag && !changing) {
    slowFrames = dt > .042 ? slowFrames+1 : Math.max(0,slowFrames-1);
    if (slowFrames >= 16) {
      sculpture.compact = true;
      fit();
    }
  }
  previous = now;
  if (moving && !drag) {
    time += dt * speed * .51;
    leanX += (moveX-leanX)*(1-Math.exp(-4*dt));
    leanY += (moveY-leanY)*(1-Math.exp(-4*dt));
    pitch += spinX*dt;
    yaw += spinY*dt;
    spinX *= Math.exp(-5*dt);
    spinY *= Math.exp(-5*dt);
  }
  morph = Math.min(1, morph+dt*1.12);
  pulseLife = Math.max(0,pulseLife-dt*1.1);
  burstLife = Math.max(0,burstLife-dt*.62);
  draw();
  frames++;
  if (now - sampleStart >= 750) {
    $('tel-fps').textContent = Math.round(1000*frames/(now-sampleStart))+' FPS';
    sampleStart = now;
    frames = 0;
  }
  if (moving || changing) refresh();
  else $('tel-fps').textContent = paused ? '已暂停' : '静止';
}

function fit() {
  if (!host) return;
  sculpture.resize(host.clientWidth, host.clientHeight);
  $('tel-particles').textContent = sculpture.particles?.toLocaleString() + ' 粒子';
  refresh();
}
function mount(target) {
  if (target === host) return;
  host = target;
  drag = null;
  canvas.classList.remove('dragging');
  host.appendChild(canvas);
  fit();
}
function stageVisibility() {
  const visible = node => {
    const rect = node.getBoundingClientRect();
    return rect.top <= innerHeight && rect.bottom >= 0;
  };
  const target = viewer.open ? full : visible(hero) ? hero : visible(lab) ? lab : null;
  offscreen = !target;
  if (target) {
    if (videoPlaying && !document.fullscreenElement && (viewer.open || !visible(stage))) video.pause();
    mount(target);
    refresh();
  }
}
window.addEventListener('resize', stageVisibility);
if ('ResizeObserver' in window) {
  const resize = new ResizeObserver(entries => {
    if (entries.some(entry => entry.target === host)) fit();
  });
  [hero,lab,full].forEach(node => resize.observe(node));
} else window.addEventListener('resize',fit);

if ('IntersectionObserver' in window) {
  const observe = new IntersectionObserver(stageVisibility);
  [hero,lab].forEach(node => observe.observe(node));
} else window.addEventListener('scroll',stageVisibility,{passive:true});
document.addEventListener('visibilitychange',refresh);
document.addEventListener('screeningchange',refresh);
canvas.addEventListener('webglcontextlost',event => {
  event.preventDefault();
  lost = true;
});
canvas.addEventListener('webglcontextrestored', () => {
  lost = false;
  sculpture.reconnect();
  fit();
});

function setPaused(on) {
  paused = on;
  document.body.classList.toggle('paused',on);
  all('[data-pause]', button => {
    button.title = on ? '继续动画' : '暂停动画';
    button.setAttribute('aria-label',button.title);
  });
  spinX = spinY = 0;
  refresh();
}
reducedMotion.addEventListener('change', event => setPaused(event.matches));
setPaused(paused);
stageVisibility();

function mark(selector, value) {
  all('[data-'+selector+']', button => {
    button.setAttribute('aria-pressed', String(button.dataset[selector] === String(value)));
  });
}
function choose(index) {
  const next = (index + formButtons.length) % formButtons.length;
  if (sculpture.form !== next) {
    sculpture.select(next);
    morph = reducedMotion.matches ? 1 : 0;
    playChime(next + 2);
  }
  root.style.setProperty('--progress', ((next+1)/formButtons.length*100)+'%');
  all('[data-index]', label => label.textContent = String(next+1).padStart(2,'0'));
  all('[data-title]', label => label.textContent = formButtons[next].textContent);
  mark('form',next);
  refresh();
}
function palette(index) {
  root.dataset.palette = index;
  sculpture.setPalette(index);
  mark('tint',index);
  refresh();
}
function renderMode(mode) {
  sculpture.mode = mode;
  mark('render',mode);
  refresh();
}
function flash(kind) {
  if (kind === 'burst') burstLife = 1;
  else pulseLife = 1;
  playChime(kind === 'burst' ? 6 : 4);
  refresh();
}
function sliders() {
  speed = Number($('ctrl-speed').value);
  sculpture.turb = Number($('ctrl-turb').value);
  sculpture.spread = Number($('ctrl-spread').value);
  $('out-speed').value = speed.toFixed(2)+'×';
  $('out-turb').value = sculpture.turb.toFixed(2);
  $('out-spread').value = sculpture.spread.toFixed(2)+'×';
  refresh();
}

function saveFrame() {
  // Redraw in this task before copying the WebGL drawing buffer.
  draw();
  const output = document.createElement('canvas');
  output.width = canvas.width;
  output.height = canvas.height;
  const ctx = output.getContext('2d');
  ctx.fillStyle = '#090911';
  ctx.fillRect(0,0,output.width,output.height);
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(canvas,0,0);
  output.toBlob(blob => {
    if (!blob) return showToast('图片导出失败');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Ethan-W17-' + formButtons[sculpture.form].textContent + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
}
function configure(action) {
  if (action === 'save') return saveFrame();
  if (action === 'burst' || action === 'pulse') return flash(action);
  const random = action === 'shuffle';
  all('.sliders input', input => {
    const min = Number(input.min);
    input.value = random ? min + Math.random()*(input.max-min) : input.defaultValue;
  });
  pitch = yaw = spinX = spinY = time = burstLife = pulseLife = 0;
  moveX = moveY = leanX = leanY = 0;
  choose(random ? sculpture.form + 1 + Math.floor(Math.random()*3) : 0);
  renderMode(random ? ['hybrid','solid','wire','points'][Math.floor(Math.random()*4)] : 'hybrid');
  palette(random ? Math.floor(Math.random()*3) : 0);
  sliders();
  if (!random) setPaused(reducedMotion.matches);
}

all('[data-pause]', b => b.addEventListener('click', () => setPaused(!paused)));
all('[data-step]', b => b.addEventListener('click', () => choose(sculpture.form+Number(b.dataset.step))));
all('[data-form]', b => b.addEventListener('click', () => choose(Number(b.dataset.form))));
all('[data-render]', b => b.addEventListener('click', () => renderMode(b.dataset.render)));
all('[data-tint]', b => b.addEventListener('click', () => palette(Number(b.dataset.tint))));
all('[data-action]', b => b.addEventListener('click', () => configure(b.dataset.action)));
all('.sliders input', input => input.addEventListener('input', sliders));

all('[data-expand]', b => b.addEventListener('click', () => {
  viewer.showModal();
  stageVisibility();
  $('exit-viewer').focus();
  playChime(5);
}));
$('exit-viewer').addEventListener('click', () => viewer.close());
viewer.addEventListener('close',stageVisibility);
canvas.addEventListener('pointermove', event => {
  if (drag || event.pointerType !== 'mouse' || paused || reducedMotion.matches) return;
  moveX = (event.offsetX/sculpture.width-.5)*.46;
  moveY = (event.offsetY/sculpture.height-.5)*.32;
});
canvas.addEventListener('pointerleave', () => { moveX = moveY = 0; });
canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, distance:0 };
  spinX = spinY = 0;
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  drag.distance += Math.hypot(dx,dy);
  drag.x = event.clientX;
  drag.y = event.clientY;
  const gain = 4/Math.min(sculpture.width,sculpture.height);
  pitch += dy*gain;
  yaw += dx*gain;
  spinX = dy*gain*15;
  spinY = dx*gain*15;
  refresh();
});
function release(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (event.type === 'pointerup' && drag.distance < 6) flash('pulse');
  drag = null;
  canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerup',release);
canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('pointercancel',release);
canvas.addEventListener('keydown', event => {
  switch (event.key) {
    case 'ArrowUp': pitch -= .13; break;
    case 'ArrowDown': pitch += .13; break;
    case 'ArrowRight': yaw += .13; break;
    case 'ArrowLeft': yaw -= .13; break;
    case 'Enter': flash('pulse'); break;
    case ' ': setPaused(!paused); break;
    default: return;
  }
  event.preventDefault();
  refresh();
});
