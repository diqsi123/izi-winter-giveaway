// The resting rim timing follows the Luna banner. See assets/joipro-LICENSE.txt.
(() => {
  const card = document.querySelector('.winter');
  const glyph = card.querySelector('.glyph img');
  const prize = card.querySelector('.prize');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const emitter = glyph.parentElement;
  const snowfall = card.querySelector('.snowfall');
  const ink = snowfall.getContext('2d');
  const lifetime = .7;
  const peak = .55;
  let fieldWidth = 0, fieldHeight = 0, grainRate = 0;
  const rays = [
    [-92,25,5.4], [-53,24,3.4], [-23,20,5],
    [17,16,3.4], [55,23,5], [95,29,3.4],
    [141,23,5.2], [179,19,3.4], [218,24,4.8]
  ];
  let displacement = 0, velocity = 0, target = 0;
  let frame = 0, lastFrame = 0, age = 1.6, visible = true, held = false;
  let downAt = -Infinity, releaseTimer = 0, pendingNativeClick = false;
  let prizeWidth = prize.offsetWidth;

  // A grain's index fixes its birth, size and speed. Animation pauses without a jump.
  function noise(index, channel) {
    let value = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(channel + 1, 0xc2b2ae35);
    value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
    value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
    return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
  }

  function paintSnow(time) {
    if (!ink || !grainRate) return;
    ink.clearRect(0, 0, fieldWidth, fieldHeight);
    ink.fillStyle = '#bbebff';
    const first = Math.floor((time - lifetime) * grainRate) - 1;
    const last = Math.floor(time * grainRate);
    for (let n = first; n <= last; n++) {
      const elapsed = time - (n + noise(n, 0)) / grainRate;
      if (elapsed < 0 || elapsed >= lifetime) continue;
      const t = elapsed / lifetime;
      const envelope = t < peak ? t / peak : (1 - t) / (1 - peak);
      const x = 12 + noise(n, 1) * (fieldWidth - 24);
      const y = 8 + noise(n, 2) * (fieldHeight - 16) + elapsed * (3 + 7.8 * noise(n, 3));
      const radius = (.75 + .90 * noise(n, 4)) * (1 - t / 2);
      ink.globalAlpha = envelope * (.58 + .26 * noise(n, 5));
      ink.beginPath();
      ink.arc(x, y, radius, 0, 2 * Math.PI);
      ink.fill();
    }
    ink.globalAlpha = 1;
  }

  function sizeSnow() {
    if (!ink) return;
    fieldWidth = snowfall.clientWidth;
    fieldHeight = snowfall.clientHeight;
    if (fieldWidth < 25 || fieldHeight < 17) { grainRate = 0; return; }
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    snowfall.width = Math.round(fieldWidth * ratio);
    snowfall.height = Math.round(fieldHeight * ratio);
    ink.setTransform(snowfall.width / fieldWidth, 0, 0, snowfall.height / fieldHeight, 0, 0);
    grainRate = Math.min(40, Math.max(26, fieldWidth * fieldHeight / 1400)) / lifetime;
    paintSnow(age);
  }

  function removeBurst(burst) {
    for (const animation of burst.getAnimations({subtree: true})) animation.cancel();
    burst.remove();
  }

  function scatter() {
    if (reduced.matches || document.hidden || !visible) return;
    const active = emitter.querySelectorAll('.ice-burst');
    if (active.length >= 3) removeBurst(active[0]);
    const burst = document.createElement('span');
    burst.className = 'ice-burst';
    burst.setAttribute('aria-hidden','true');
    emitter.append(burst);
    const turn = (Math.random() - .5) * 13;
    const flights = rays.map(([direction,range,size],i) => {
      const particle = document.createElement('i');
      particle.className = 'ice-particle ' + (i % 2 === 0 ? 'crystal' : 'shard');
      particle.style.setProperty('--size',size + 'px');
      burst.append(particle);
      const angle = (direction + turn) * Math.PI / 180;
      const x = Math.cos(angle) * range, y = Math.sin(angle) * range;
      const spin = (i % 2 ? -1 : 1) * (22 + 5 * i);
      const pose = (travel,fall,rotation,scale) =>
        'translate(' + (x * travel) + 'px,' + (y * travel + fall) + 'px) rotate(' + (spin * rotation) + 'deg) scale(' + scale + ')';
      const flight = particle.animate([
        {transform:pose(.04,0,0,.38), opacity:0, offset:0},
        {transform:pose(.43,0,.25,1), opacity:.94, offset:.14, easing:'cubic-bezier(.15,.62,.3,1)'},
        {transform:pose(.86,1.0,.72,.88), opacity:.74, offset:.52, easing:'ease-out'},
        {transform:pose(1,4.5,1,.40), opacity:0, offset:1}
      ],{duration:470 + (i % 4) * 45,fill:'forwards'});
      return flight.finished;
    });
    Promise.allSettled(flights).then(() => burst.remove());
  }

  // Exact damped oscillator step. Retargeting preserves both position and speed.
  function advance(dt) {
    const frequency = target ? 33 : 24;
    const damping = target ? .85 : .56;
    const decay = damping * frequency;
    const damped = frequency * Math.sqrt(1 - damping * damping);
    const offset = displacement - target;
    const b = (velocity + decay * offset) / damped;
    const envelope = Math.exp(-decay * dt);
    const sin = Math.sin(damped * dt), cos = Math.cos(damped * dt);
    const wave = offset * cos + b * sin;
    displacement = target + envelope * wave;
    velocity = envelope * (damped * (-offset * sin + b * cos) - decay * wave);
    if (Math.abs(displacement - target) < .0002 && Math.abs(velocity) < .006) {
      displacement = target;
      velocity = 0;
    }
  }

  function paint() {
    const p = displacement;
    card.style.scale = String(1 - .031 * p);
    glyph.style.transform = 'translateY(' + (.8 * p) + 'px) rotate(' + (-9 * p) + 'deg) scale(' + (1 - .115 * p) + ')';
    prize.style.translate = '0 ' + (.65 * p) + 'px';
  }

  function tick(now) {
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000,.064) : 0;
    lastFrame = now;
    age += dt;
    paintSnow(age);
    if (displacement !== target || velocity !== 0) { advance(dt); paint(); }
    const length = prizeWidth + 106;
    prize.style.setProperty('--shine', ((age * 55.2) % length - 80) + 'px');
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastFrame = 0;
    const active = visible && !document.hidden && !reduced.matches;
    if (active) { frame = requestAnimationFrame(tick); return; }
    clearTimeout(releaseTimer);
    held = pendingNativeClick = false;
    emitter.querySelectorAll('.ice-burst').forEach(removeBurst);
    target = displacement = velocity = 0;
    card.classList.remove('held');
    prize.style.removeProperty('--shine');
    paint();
  }

  function press() {
    if (held) return;
    clearTimeout(releaseTimer);
    downAt = performance.now();
    held = true;
    target = reduced.matches ? 0 : 1;
    card.classList.add('held');
    scatter();
  }
  function release(immediate = false) {
    if (!held) return;
    held = false;
    card.classList.remove('held');
    // Let even a short tap reach a visible compression before the spring returns.
    const wait = immediate || reduced.matches ? 0 : Math.max(0,75 - (performance.now() - downAt));
    clearTimeout(releaseTimer);
    if (wait) releaseTimer = setTimeout(() => { target = 0; },wait);
    else target = 0;
  }

  card.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pendingNativeClick = true;
    press();
  });
  window.addEventListener('pointerup', () => release());
  window.addEventListener('pointercancel', () => { pendingNativeClick = false; release(true); });
  card.addEventListener('keydown', event => {
    if (!['Enter',' '].includes(event.key) || event.repeat) return;
    pendingNativeClick = true; press();
  });
  card.addEventListener('keyup', () => release());
  card.addEventListener('click', () => {
    if (!pendingNativeClick) { press(); release(); }
    pendingNativeClick = false;
  });
  window.addEventListener('blur', () => { pendingNativeClick = false; release(true); });
  card.addEventListener('blur', () => release(true));
  new ResizeObserver(() => { prizeWidth = prize.offsetWidth; }).observe(prize);
  new ResizeObserver(sizeSnow).observe(snowfall);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(card);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sizeSnow();
  sync();
})();

const cookieBar = document.querySelector('.cookie');
try { cookieBar.hidden = localStorage.getItem('lolz-preview-cookie-dismissed') === '1'; }
catch { cookieBar.hidden = false; }
cookieBar.querySelector('button').addEventListener('click', () => {
  cookieBar.hidden = true;
  try { localStorage.setItem('lolz-preview-cookie-dismissed', '1'); } catch { /* Local storage may be unavailable. */ }
});
document.querySelector('.side-search').addEventListener('input', event => {
  const query = event.target.value.toLocaleLowerCase('ru').trim();
  document.querySelectorAll('.category-group').forEach(group => {
    let matches = 0;
    group.querySelectorAll('a').forEach(link => {
      const match = link.textContent.toLocaleLowerCase('ru').includes(query);
      link.style.display = match ? '' : 'none';
      if (match) matches++;
    });
    group.hidden = !matches;
  });
});
document.querySelector('.sort select').addEventListener('change', event => {
  const list = document.querySelector('.posts');
  const order = event.target.value === 'new' ? -1 : 1;
  [...list.children].sort((a,b) => (Number(a.dataset.order) - Number(b.dataset.order)) * order)
    .forEach(post => list.appendChild(post));
});
