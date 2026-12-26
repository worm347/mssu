// Sudoku: generator, solver and game UI.
// Hard and Expert are classic puzzles; Evil is a killer sudoku (dashed cages with sums).
window.SudokuGame = (() => {
  /* ---------- engine ---------- */
  const R = i => (i / 9) | 0, C = i => i % 9;
  const B = i => ((R(i) / 3) | 0) * 3 + ((C(i) / 3) | 0);
  const ALL = 0x3fe; // bits 1..9
  const PEERS = [], NB = [], UNITS = [];
  for (let i = 0; i < 81; i++) {
    const p = [];
    for (let j = 0; j < 81; j++) if (j !== i && (R(j) === R(i) || C(j) === C(i) || B(j) === B(i))) p.push(j);
    PEERS.push(p);
    const n = [];
    if (R(i) > 0) n.push(i - 9);
    if (R(i) < 8) n.push(i + 9);
    if (C(i) > 0) n.push(i - 1);
    if (C(i) < 8) n.push(i + 1);
    NB.push(n);
  }
  for (let k = 0; k < 9; k++) {
    UNITS.push([...Array(9)].map((_, j) => k * 9 + j));
    UNITS.push([...Array(9)].map((_, j) => j * 9 + k));
    UNITS.push([...Array(9)].map((_, j) => (((k / 3) | 0) * 3 + ((j / 3) | 0)) * 9 + (k % 3) * 3 + (j % 3)));
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pop = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const range81 = () => [...Array(81).keys()];

  // LO[used][k] / HI[used][k]: smallest / largest sum of k distinct digits not in `used`.
  const LO = [], HI = [];
  for (let u = 0; u < 1024; u++) {
    const free = [];
    for (let d = 1; d <= 9; d++) if (!(u >> d & 1)) free.push(d);
    const lo = [0], hi = [0];
    for (let k = 1; k <= 9; k++) {
      lo[k] = k <= free.length ? lo[k - 1] + free[k - 1] : Infinity;
      hi[k] = k <= free.length ? hi[k - 1] + free[free.length - k] : -Infinity;
    }
    LO[u] = lo; HI[u] = hi;
  }
  const feasible = (s, k, u) => s >= LO[u][k] && s <= HI[u][k];

  // Backtracking solver with bitmasks; understands killer cages. Stops at `limit` solutions.
  function solve(grid, cages, limit = 2, maxNodes = Infinity, random = false) {
    const g = grid.slice();
    const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
    const none = { count: 0, sols: [], aborted: false };
    let of, cs, cn, cu;
    if (cages) {
      of = Array(81); cs = []; cn = []; cu = [];
      cages.forEach((cg, k) => { for (const i of cg.cells) of[i] = k; cs[k] = cg.sum; cn[k] = cg.cells.length; cu[k] = 0; });
    }
    const set = (i, d, on) => {
      const b = 1 << d;
      rows[R(i)] ^= b; cols[C(i)] ^= b; boxes[B(i)] ^= b;
      if (cages) { const k = of[i]; cu[k] ^= b; cs[k] += on ? -d : d; cn[k] += on ? -1 : 1; }
      g[i] = on ? d : 0;
    };
    for (let i = 0; i < 81; i++) if (grid[i]) {
      const d = grid[i], b = 1 << d;
      if ((rows[R(i)] | cols[C(i)] | boxes[B(i)]) & b) return none;
      if (cages && cu[of[i]] & b) return none;
      set(i, d, true);
    }
    if (cages) for (let k = 0; k < cages.length; k++) if (!feasible(cs[k], cn[k], cu[k])) return none;

    const cand = i => {
      let m = ALL & ~(rows[R(i)] | cols[C(i)] | boxes[B(i)]);
      if (!cages) return m;
      const k = of[i];
      m &= ~cu[k];
      let out = 0;
      for (let d = 1; d <= 9; d++) if (m >> d & 1 && feasible(cs[k] - d, cn[k] - 1, cu[k] | (1 << d))) out |= 1 << d;
      return out;
    };
    const sols = [];
    let nodes = 0, aborted = false;
    const rec = () => {
      if (++nodes > maxNodes) { aborted = true; return true; }
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = cand(i), c = pop(m);
        if (!c) return false;
        if (c < bc) { bc = c; best = i; bm = m; if (c === 1) break; }
      }
      if (best < 0) { sols.push(g.slice()); return sols.length >= limit; }
      const ds = [];
      for (let d = 1; d <= 9; d++) if (bm >> d & 1) ds.push(d);
      if (random) shuffle(ds);
      for (const d of ds) {
        set(best, d, true);
        if (rec()) return true;
        set(best, d, false);
      }
      return false;
    };
    rec();
    return { count: sols.length, sols, aborted };
  }

  // True when the puzzle falls to naked and hidden singles alone (i.e. too easy for Expert).
  function singlesOnly(puz) {
    const g = puz.slice();
    let progress = true;
    while (progress) {
      progress = false;
      const cand = Array(81).fill(0);
      for (let i = 0; i < 81; i++) if (!g[i]) {
        let m = ALL;
        for (const p of PEERS[i]) if (g[p]) m &= ~(1 << g[p]);
        if (!m) return false;
        cand[i] = m;
        if (pop(m) === 1) { g[i] = 31 - Math.clz32(m); progress = true; }
      }
      if (progress) continue;
      for (const u of UNITS) for (let d = 1; d <= 9; d++) {
        let where = -1, cnt = 0, has = false;
        for (const i of u) {
          if (g[i] === d) { has = true; break; }
          if (!g[i] && cand[i] >> d & 1) { cnt++; where = i; }
        }
        if (!has && cnt === 1) { g[where] = d; progress = true; }
      }
    }
    return g.every(v => v);
  }

  const fullGrid = () => solve(Array(81).fill(0), null, 1, Infinity, true).sols[0];

  function genClassic(diff) {
    const tries = diff === 'expert' ? 15 : 1;
    let last = null;
    for (let t = 0; t < tries; t++) {
      const sol = fullGrid(), puz = sol.slice();
      const target = diff === 'hard' ? 27 : 17;
      let clues = 81;
      for (const i of shuffle(range81())) {
        if (clues <= target) break;
        const v = puz[i];
        puz[i] = 0;
        if (solve(puz, null, 2).count !== 1) puz[i] = v; else clues--;
      }
      last = { puzzle: puz, solution: sol, cages: null };
      if (diff === 'hard' || !singlesOnly(puz)) return last;
    }
    return last;
  }

  function makeCages(sol) {
    const of = Array(81).fill(-1), cages = [];
    const sizes = [2, 2, 3, 3, 3, 3, 4, 4, 5];
    for (const s of shuffle(range81())) {
      if (of[s] >= 0) continue;
      const k = cages.length, cells = [s], size = sizes[(Math.random() * sizes.length) | 0];
      let used = 1 << sol[s];
      of[s] = k;
      while (cells.length < size) {
        const opts = [];
        for (const c of cells) for (const n of NB[c]) if (of[n] < 0 && !(used >> sol[n] & 1) && !opts.includes(n)) opts.push(n);
        if (!opts.length) break;
        const n = opts[(Math.random() * opts.length) | 0];
        cells.push(n); of[n] = k; used |= 1 << sol[n];
      }
      cages.push({ cells });
    }
    // fold lone cells into a neighbouring cage when the digit fits
    cages.forEach((cg, k) => {
      if (cg.cells.length !== 1) return;
      const i = cg.cells[0];
      for (const n of shuffle(NB[i].slice())) {
        const o = cages[of[n]];
        if (o !== cg && o.cells.length && o.cells.length < 6 && !o.cells.some(c => sol[c] === sol[i])) {
          o.cells.push(i); cg.cells = []; of[i] = of[n]; break;
        }
      }
    });
    return cages.filter(c => c.cells.length).map(c => ({
      cells: c.cells.sort((a, b) => a - b),
      sum: c.cells.reduce((s, i) => s + sol[i], 0),
    }));
  }

  const breathe = () => new Promise(r => setTimeout(r, 0));

  async function genKiller(cancelled) {
    const sol = fullGrid(), cages = makeCages(sol), puz = Array(81).fill(0);
    const unique = () => { const r = solve(puz, cages, 2, 25000); return { ok: !r.aborted && r.count === 1, r }; };
    for (let t = 0; t < 81; t++) {
      if (cancelled()) return null;
      const { ok, r } = unique();
      if (ok) break;
      const pool = r.count >= 2 ? range81().filter(i => r.sols[0][i] !== r.sols[1][i]) : range81().filter(i => !puz[i]);
      const i = pool[(Math.random() * pool.length) | 0];
      puz[i] = sol[i];
      await breathe();
    }
    // drop any given that turned out not to be needed
    for (const i of shuffle(range81().filter(i => puz[i]))) {
      if (cancelled()) return null;
      puz[i] = 0;
      if (!unique().ok) puz[i] = sol[i];
      await breathe();
    }
    return { puzzle: puz, solution: sol, cages };
  }

  if (typeof document === 'undefined') return { solve, genClassic, genKiller, singlesOnly, makeCages };

  /* ---------- UI ---------- */
  const NAMES = { hard: 'Hard', expert: 'Expert', evil: 'Evil' };
  const $ = id => document.getElementById(id);
  const board = $('sd-board'), cover = $('sd-cover'), pad = $('sd-pad');
  const fmt = s => { const h = (s / 3600) | 0, m = ((s / 60) | 0) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const changed = () => document.dispatchEvent(new Event('gamechange'));
  const bestKey = d => 'sudoku-best-' + d;
  const getBest = d => { try { return +localStorage.getItem(bestKey(d)) || 0; } catch (e) { return 0; } };
  const setBest = (d, s) => { try { localStorage.setItem(bestKey(d), s); } catch (e) {} };

  let S = null, mode = null, pending = null, genId = 0, cageHtml = Array(81).fill('');
  const cells = [];
  for (let i = 0; i < 81; i++) {
    const d = document.createElement('div');
    d.className = 'c';
    d.dataset.i = i;
    board.appendChild(d);
    cells.push(d);
  }
  pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" data-n="${d}" id="sd-n${d}" aria-label="${d}"><b>${d}</b><small></small></button>`).join('');

  function layoutCages() {
    cageHtml = Array(81).fill('');
    if (!S.cages) return;
    const of = [];
    S.cages.forEach((cg, k) => cg.cells.forEach(i => (of[i] = k)));
    S.cages.forEach((cg, k) => {
      for (const i of cg.cells) {
        const r = R(i), c = C(i);
        const same = (rr, cc) => rr >= 0 && rr < 9 && cc >= 0 && cc < 9 && of[rr * 9 + cc] === k;
        const side = (name, joined) => joined ? `${name}:0;border-${name}:0;` : `${name}:6%;`;
        const st = side('top', same(r - 1, c)) + side('bottom', same(r + 1, c)) + side('left', same(r, c - 1)) + side('right', same(r, c + 1));
        cageHtml[i] = `<i class="cage" style="${st}"></i>` + (i === cg.cells[0] ? `<em class="sum">${cg.sum}</em>` : '');
      }
    });
  }

  function render() {
    renderCover();
    if (!S) return;
    const sel = S.sel, sv = sel >= 0 ? S.vals[sel] : 0, check = true;
    const counts = Array(10).fill(0);
    for (const v of S.vals) counts[v]++;
    for (let i = 0; i < 81; i++) {
      const v = S.vals[i], given = S.puzzle[i] > 0;
      let cl = 'c';
      if (given) cl += ' g';
      if (sel >= 0 && i !== sel && (R(i) === R(sel) || C(i) === C(sel) || B(i) === B(sel))) cl += ' peer';
      if (sv && v === sv && i !== sel) cl += ' same';
      if (i === sel) cl += ' sel';
      if (check && v && !given && v !== S.solution[i]) cl += ' bad';
      let h = cageHtml[i];
      if (v) h += `<span class="v">${v}</span>`;
      else if (S.notes[i]) {
        h += '<span class="nt">';
        for (let d = 1; d <= 9; d++) {
          const on = S.notes[i] >> d & 1;
          h += `<span${on && d === sv ? ' class="hl"' : ''}>${on ? d : ''}</span>`;
        }
        h += '</span>';
      }
      cells[i].className = cl;
      cells[i].innerHTML = h;
    }
    board.classList.toggle('killer', !!S.cages);
    for (let d = 1; d <= 9; d++) {
      const b = $('sd-n' + d), left = 9 - counts[d];
      b.querySelector('small').textContent = left > 0 ? left : '';
      b.disabled = left <= 0;
    }
    const nb = $('sd-notes');
    nb.setAttribute('aria-pressed', S.notesMode);
    $('sd-undo').disabled = !S.hist.length;
    $('sd-time').textContent = fmt(S.elapsed);
    $('sd-pause').textContent = mode === 'pause' ? 'resume' : 'pause';
    for (const b of $('sd-diff').children) b.setAttribute('aria-pressed', b.dataset.d === S.diff);
  }

  function renderCover() {
    let h = '';
    if (mode === 'gen') h = '<p class="big">building…</p>';
    else if (mode === 'pause') h = '<p class="big">paused</p><button type="button" class="primary" data-act="resume">resume</button>';
    else if (mode === 'confirm') h = '<p class="big">new game?</p><div class="row"><button type="button" class="primary" data-act="go">yes</button><button type="button" class="ghost" data-act="cancel">no</button></div>';
    else if (mode === 'won') {
      const best = getBest(S.diff);
      h = `<p class="big">solved</p><p>${fmt(S.elapsed)}${best ? ` · best ${fmt(best)}` : ''}</p><div class="row"><button type="button" class="primary" data-act="again">new game</button><button type="button" class="ghost" data-act="look">view</button></div>`;
    }
    cover.hidden = !mode;
    cover.className = 'cover' + (mode === 'won' || mode === 'confirm' ? ' soft' : '');
    cover.innerHTML = h;
  }

  const snap = i => [i, S.vals[i], S.notes[i]];
  const commit = ch => { S.hist.push(ch); if (S.hist.length > 400) S.hist.shift(); };
  const playable = () => S && !S.done && !mode;

  function place(i, d) {
    const ch = [snap(i)];
    S.vals[i] = d;
    S.notes[i] = 0;
    for (const p of PEERS[i]) if (!S.vals[p] && S.notes[p] >> d & 1) { ch.push(snap(p)); S.notes[p] &= ~(1 << d); }
    commit(ch);
    if (d !== S.solution[i]) S.mistakes++;
  }
  function after() {
    if (S.vals.every((v, i) => v === S.solution[i])) {
      S.done = true;
      S.sel = -1;
      mode = 'won';
      const best = getBest(S.diff);
      if (!S.hints && (!best || S.elapsed < best)) setBest(S.diff, S.elapsed);
    }
    render();
    changed();
  }
  function input(d, asNote) {
    if (!playable()) return;
    const i = S.sel;
    if (i < 0 || S.puzzle[i]) return;
    if (asNote || S.notesMode) {
      if (S.vals[i]) return;
      commit([snap(i)]);
      S.notes[i] ^= 1 << d;
    } else if (S.vals[i] === d) {
      commit([snap(i)]);
      S.vals[i] = 0;
    } else place(i, d);
    after();
  }
  function erase() {
    if (!playable()) return;
    const i = S.sel;
    if (i < 0 || S.puzzle[i] || (!S.vals[i] && !S.notes[i])) return;
    commit([snap(i)]);
    S.vals[i] = 0;
    S.notes[i] = 0;
    after();
  }
  function undo() {
    if (!playable() || !S.hist.length) return;
    const ch = S.hist.pop();
    for (let k = ch.length - 1; k >= 0; k--) { const [i, v, n] = ch[k]; S.vals[i] = v; S.notes[i] = n; }
    S.sel = ch[0][0];
    after();
  }
  function hint() {
    if (!playable()) return;
    let i = S.sel;
    if (i < 0 || S.puzzle[i] || S.vals[i] === S.solution[i]) {
      const open = [...Array(81).keys()].filter(j => S.vals[j] !== S.solution[j]);
      if (!open.length) return;
      i = open[(Math.random() * open.length) | 0];
    }
    S.sel = i;
    place(i, S.solution[i]);
    S.hints++;
    after();
  }

  async function newGame(diff) {
    const id = ++genId;
    mode = 'gen';
    pending = diff;
    renderCover();
    await new Promise(r => setTimeout(r, 40));
    const g = diff === 'evil' ? await genKiller(() => id !== genId) : genClassic(diff);
    if (id !== genId || !g) return;
    S = { diff, puzzle: g.puzzle, solution: g.solution, cages: g.cages, vals: g.puzzle.slice(), notes: Array(81).fill(0), sel: -1, notesMode: false, elapsed: 0, done: false, mistakes: 0, hints: 0, hist: [] };
    mode = null;
    pending = null;
    layoutCages();
    render();
    changed();
  }
  function requestNew(diff) {
    if (mode === 'gen') return;
    if (!S || S.done || !S.hist.length) newGame(diff);
    else { mode = 'confirm'; pending = diff; render(); }
  }

  /* ---------- events ---------- */
  board.addEventListener('pointerdown', e => {
    const c = e.target.closest('.c');
    if (!c || !S || mode) return;
    S.sel = +c.dataset.i;
    render();
  });
  pad.addEventListener('click', e => { const b = e.target.closest('button'); if (b) input(+b.dataset.n, false); });
  $('sd-undo').onclick = undo;
  $('sd-erase').onclick = erase;
  $('sd-hint').onclick = hint;
  $('sd-notes').onclick = () => { if (!S) return; S.notesMode = !S.notesMode; render(); changed(); };
  $('sd-new').onclick = () => requestNew(S ? S.diff : 'hard');
  $('sd-diff').addEventListener('click', e => { const b = e.target.closest('button'); if (b) requestNew(b.dataset.d); });
  $('sd-pause').onclick = () => {
    if (!S || S.done) return;
    if (mode === 'pause') mode = null;
    else if (!mode) mode = 'pause';
    render();
  };
  cover.addEventListener('click', e => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'resume' || a === 'cancel' || a === 'look') { mode = null; pending = null; render(); }
    else if (a === 'go') newGame(pending);
    else if (a === 'again') newGame(S.diff);
  });

  function key(e) {
    if (!S || e.target.closest?.('input,textarea,select')) return;
    if (mode === 'pause' && (e.key === ' ' || e.key === 'Escape')) { mode = null; render(); e.preventDefault(); return; }
    if (mode) return;
    const m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (m && !e.ctrlKey && !e.metaKey) { input(+m[2], e.shiftKey || e.altKey); e.preventDefault(); return; }
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { undo(); e.preventDefault(); return; }
    if (k === 'Backspace' || k === 'Delete' || e.code === 'Digit0' || e.code === 'Numpad0') { erase(); e.preventDefault(); return; }
    if (k === 'n' || k === 'N') { S.notesMode = !S.notesMode; render(); return; }
    const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[k];
    if (mv) {
      e.preventDefault();
      if (S.sel < 0) S.sel = 40;
      else {
        let r = R(S.sel), c = C(S.sel);
        if (mv === -9) r = (r + 8) % 9; else if (mv === 9) r = (r + 1) % 9;
        else if (mv === -1) c = (c + 8) % 9; else c = (c + 1) % 9;
        S.sel = r * 9 + c;
      }
      render();
    }
  }

  function tick() {
    if (S && !S.done && !mode) { S.elapsed++; $('sd-time').textContent = fmt(S.elapsed); }
  }
  function save() { return S; }
  function load(d) {
    const ok = d && NAMES[d.diff] && [d.puzzle, d.solution, d.vals, d.notes].every(a => Array.isArray(a) && a.length === 81);
    if (!ok) { newGame('hard'); return; }
    S = Object.assign({ sel: -1, notesMode: false, elapsed: 0, mistakes: 0, hints: 0, hist: [], cages: null }, d);
    mode = S.done ? 'won' : null;
    layoutCages();
    render();
  }

  return { key, tick, save, load };
})();
