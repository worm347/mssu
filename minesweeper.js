// Minesweeper with a guaranteed opening patch on the first click and chord-clearing.
window.MinesGame = (() => {
  const LV = {
    beginner: { w: 9, h: 9, n: 10, name: 'Beginner' },
    intermediate: { w: 16, h: 16, n: 40, name: 'Intermediate' },
    expert: { w: 30, h: 16, n: 99, name: 'Expert' },
  };
  const $ = id => document.getElementById(id);
  const board = $('ms-board');
  const FLAG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3v13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 3.2l8 3.3-8 3.4z" fill="var(--acc)"/><path d="M4 17h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const MINE = '<svg viewBox="0 0 20 20" aria-hidden="true"><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 2.5v15M2.5 10h15M4.7 4.7l10.6 10.6M15.3 4.7L4.7 15.3"/></g><circle cx="10" cy="10" r="5.2" fill="currentColor"/><circle cx="8.2" cy="8.2" r="1.5" fill="#fff" opacity=".8"/></svg>';
  const CROSS = '<svg class="x" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="var(--bad)" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const fmt = s => { const m = (s / 60) | 0, x = String(s % 60).padStart(2, '0'); return `${m}:${x}`; };
  const changed = () => document.dispatchEvent(new Event('gamechange'));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const getBest = l => { try { return +localStorage.getItem('mines-best-' + l) || 0; } catch (e) { return 0; } };
  const setBest = (l, s) => { try { localStorage.setItem('mines-best-' + l, s); } catch (e) {} };

  let M = null, counts = [], els = [], flagMode = false;
  let press = null, suppress = false, lastLong = 0;

  const nb = i => {
    const { w, h } = M, x = i % w, y = (i / w) | 0, out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && X < w && Y >= 0 && Y < h) out.push(Y * w + X);
    }
    return out;
  };
  const countOf = (mines, i) => nb(i).reduce((s, j) => s + mines[j], 0);
  const computeCounts = () => { counts = M.mines ? M.mines.map((_, i) => countOf(M.mines, i)) : []; };

  function fresh(level) {
    const L = LV[level];
    M = { level, w: L.w, h: L.h, n: L.n, mines: null, open: Array(L.w * L.h).fill(0), flag: Array(L.w * L.h).fill(0), state: 'ready', elapsed: 0, boom: -1 };
    counts = [];
    build();
    render();
    changed();
  }
  function build() {
    board.style.setProperty('--w', M.w);
    board.innerHTML = Array.from({ length: M.w * M.h }, (_, i) => `<div class="m" data-i="${i}"></div>`).join('');
    els = [...board.children];
  }

  // Size of the patch the first click would open with this layout.
  function openSize(mines, first) {
    const seen = new Set([first]), st = [first];
    while (st.length) {
      const i = st.pop();
      if (countOf(mines, i)) continue;
      for (const j of nb(i)) if (!seen.has(j) && !mines[j]) { seen.add(j); st.push(j); }
    }
    return seen.size;
  }
  // Mines never land on or next to the first click, so it is always a 0 and opens a patch.
  // Of many layouts, keep one whose patch is comfortably large.
  function plant(first) {
    const N = M.w * M.h, ban = new Set([first, ...nb(first)]);
    const goal = Math.max(18, Math.round(N * 0.1));
    let best = null, bs = -1;
    for (let t = 0; t < 120 && bs < goal; t++) {
      const pool = shuffle([...Array(N).keys()].filter(i => !ban.has(i)));
      const mines = Array(N).fill(0);
      for (let k = 0; k < M.n; k++) mines[pool[k]] = 1;
      const s = openSize(mines, first);
      if (s > bs) { bs = s; best = mines; }
    }
    M.mines = best;
    computeCounts();
  }

  function reveal(i) {
    if (M.open[i] || M.flag[i]) return;
    if (M.mines[i]) { if (M.boom < 0) M.boom = i; M.state = 'lost'; return; }
    const st = [i];
    while (st.length) {
      const j = st.pop();
      if (M.open[j] || M.flag[j]) continue;
      M.open[j] = 1;
      if (!counts[j]) for (const k of nb(j)) if (!M.open[k] && !M.flag[k]) st.push(k);
    }
  }
  // Clicking a revealed number whose flags all are placed clears the rest of its neighbours.
  function chord(i) {
    if (!M.open[i] || !counts[i]) return;
    const ns = nb(i);
    if (ns.filter(j => M.flag[j]).length !== counts[i]) return;
    for (const j of ns) if (!M.open[j] && !M.flag[j]) reveal(j);
  }
  function act(i, kind) {
    if (!M || M.state === 'won' || M.state === 'lost') return;
    if (M.open[i]) chord(i);
    else if (kind === 'flag') { if (!M.mines) return; M.flag[i] = M.flag[i] ? 0 : 1; }
    else {
      if (M.flag[i]) return;
      if (!M.mines) { plant(i); M.state = 'playing'; }
      reveal(i);
    }
    if (M.state === 'playing' && M.open.reduce((s, v) => s + v, 0) === M.w * M.h - M.n) {
      M.state = 'won';
      M.mines.forEach((m, j) => { if (m) M.flag[j] = 1; });
      const b = getBest(M.level);
      if (!b || M.elapsed < b) setBest(M.level, M.elapsed);
    }
    render();
    changed();
  }

  function render() {
    const lost = M.state === 'lost';
    for (let i = 0; i < els.length; i++) {
      let cl = 'm', h = '';
      if (M.open[i]) { cl += ' o'; if (counts[i]) { cl += ' n' + counts[i]; h = counts[i]; } }
      else if (lost && M.mines[i] && !M.flag[i]) { cl += ' o mine' + (i === M.boom ? ' boom' : ''); h = MINE; }
      else if (M.flag[i]) { if (lost && !M.mines[i]) { cl += ' o wrong'; h = MINE + CROSS; } else { cl += ' f'; h = FLAG; } }
      if (els[i].className !== cl) els[i].className = cl;
      if (els[i].innerHTML !== String(h)) els[i].innerHTML = h;
    }
    const flags = M.flag.reduce((s, v) => s + v, 0);
    $('ms-left').textContent = M.n - flags;
    $('ms-time').textContent = fmt(M.elapsed);
    const best = getBest(M.level);
    $('ms-status').textContent = {
      ready: '',
      playing: '',
      won: `cleared in ${fmt(M.elapsed)}${best ? ` · best ${fmt(best)}` : ''}`,
      lost: 'boom',
    }[M.state];
    $('ms-status').className = 'status ' + M.state;
    for (const b of $('ms-diff').children) b.setAttribute('aria-pressed', b.dataset.l === M.level);
    $('ms-flag').setAttribute('aria-pressed', flagMode);
  }

  /* ---------- events ---------- */
  const cellOf = e => { const c = e.target.closest('.m'); return c ? +c.dataset.i : -1; };
  board.addEventListener('click', e => {
    const i = cellOf(e);
    if (i < 0) return;
    if (suppress) { suppress = false; return; }
    act(i, flagMode ? 'flag' : 'open');
  });
  board.addEventListener('contextmenu', e => {
    e.preventDefault();
    const i = cellOf(e);
    if (i < 0 || Date.now() - lastLong < 900) return;
    act(i, 'flag');
  });
  board.addEventListener('mousedown', e => {
    if (e.button !== 1) return;
    e.preventDefault();
    const i = cellOf(e);
    if (i >= 0 && M.open[i]) act(i, 'open');
  });
  board.addEventListener('pointerdown', e => {
    suppress = false;
    if (e.pointerType === 'mouse') return;
    const i = cellOf(e);
    if (i < 0) return;
    const x = e.clientX, y = e.clientY;
    clearTimeout(press?.t);
    press = { x, y, t: setTimeout(() => {
      suppress = true;
      lastLong = Date.now();
      act(i, flagMode ? 'open' : 'flag');
      try { navigator.vibrate?.(15); } catch (err) {}
    }, 380) };
  });
  const cancelPress = () => { if (press) clearTimeout(press.t); press = null; };
  board.addEventListener('pointerup', cancelPress);
  board.addEventListener('pointercancel', cancelPress);
  board.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });

  $('ms-diff').addEventListener('click', e => { const b = e.target.closest('button'); if (b) fresh(b.dataset.l); });
  $('ms-new').onclick = () => fresh(M.level);
  $('ms-flag').onclick = () => { flagMode = !flagMode; render(); changed(); };

  function tick() {
    if (M && M.state === 'playing') { M.elapsed++; $('ms-time').textContent = fmt(M.elapsed); }
  }
  function save() { return M && { ...M, flagMode }; }
  function load(d) {
    const L = d && LV[d.level];
    if (!L || !Array.isArray(d.open) || d.open.length !== L.w * L.h || !Array.isArray(d.flag)) { fresh('beginner'); return; }
    M = { level: d.level, w: L.w, h: L.h, n: L.n, mines: Array.isArray(d.mines) ? d.mines : null, open: d.open, flag: d.flag, state: d.state || 'ready', elapsed: d.elapsed || 0, boom: d.boom ?? -1 };
    flagMode = !!d.flagMode;
    computeCounts();
    build();
    render();
  }

  return { tick, save, load };
})();
