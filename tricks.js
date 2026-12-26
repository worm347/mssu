// Tricks page: advanced sudoku and minesweeper patterns, each with a small diagram.
{
  const $ = id => document.getElementById(id);

  /* ---------- sudoku diagrams ----------
     cells: "r,c" -> { v: digit, n: [notes], hl: [highlighted notes], x: [crossed-off notes], bg: a|b|c|d, sum } */
  function sgrid(rows, cols, cells) {
    let h = `<div class="sg" style="--c:${cols}">`;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const s = cells[r + ',' + c] || {};
      let cl = 'k';
      if (s.bg) cl += ' bg-' + s.bg;
      if ((c + 1) % 3 === 0 && c < cols - 1) cl += ' rb';
      if ((r + 1) % 3 === 0 && r < rows - 1) cl += ' bb';
      let inner = s.sum ? `<em>${s.sum}</em>` : '';
      if (s.v) inner += `<b class="${s.new ? 'new' : ''}">${s.v}</b>`;
      else if (s.n) {
        const tag = d => `<span class="${(s.x || []).includes(d) ? 'x' : (s.hl || []).includes(d) ? 'h' : ''}">${d}</span>`;
        inner += s.n.length <= 2 && rows > 3
          ? `<span class="few">${s.n.map(tag).join('')}</span>`
          : `<span class="ns">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => (s.n.includes(d) ? tag(d) : '<span></span>')).join('')}</span>`;
      }
      h += `<div class="${cl}">${inner}</div>`;
    }
    return h + '</div>';
  }
  const row9 = cells => sgrid(1, 9, cells);

  /* ---------- minesweeper diagrams ----------
     h hidden · f mine you can deduce · s safe you can deduce · m flag already placed · 1-8 numbers · - open square that doesn't matter */
  const FLAG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3v13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 3.2l8 3.3-8 3.4z" fill="var(--acc)"/><path d="M4 17h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const SAFE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function mgrid(rows, wall = '') {
    const w = rows[0].length;
    let h = `<div class="mg${wall.split(' ').map(s => s && ' w-' + s).join('')}" style="--w:${w}">`;
    for (const r of rows) for (const ch of r) {
      if (ch === 'h') h += '<div class="m"></div>';
      else if (ch === 'f') h += `<div class="m ded">${FLAG}</div>`;
      else if (ch === 'm') h += `<div class="m">${FLAG}</div>`;
      else if (ch === 's') h += `<div class="m safe">${SAFE}</div>`;
      else if (ch === '-') h += '<div class="m o dim"></div>';
      else if (ch === '?') h += '<div class="m q">?</div>';
      else h += `<div class="m o n${ch}">${ch}</div>`;
    }
    return h + '</div>';
  }

  const SUDOKU = [
    { t: 'naked pair', d: 'two cells that can only be the same two numbers. those numbers live there, so cross them off the rest of the row.',
      g: row9({ '0,0': { n: [4, 7], hl: [4, 7], bg: 'b' }, '0,1': { v: 3 }, '0,2': { n: [1, 4, 8], x: [4] }, '0,3': { n: [4, 7], hl: [4, 7], bg: 'b' }, '0,4': { v: 9 }, '0,5': { n: [2, 7], x: [7] }, '0,6': { v: 5 }, '0,7': { n: [1, 2, 8] }, '0,8': { v: 6 } }) },
    { t: 'hidden pair', d: '2 and 5 can only go in two cells of this row. those cells must be 2 and 5, so wipe their other notes.',
      g: row9({ '0,0': { n: [1, 2, 5, 8], hl: [2, 5], x: [1, 8], bg: 'b' }, '0,1': { n: [1, 8] }, '0,2': { v: 4 }, '0,3': { n: [1, 3, 8] }, '0,4': { n: [2, 3, 5, 9], hl: [2, 5], x: [3, 9], bg: 'b' }, '0,5': { v: 6 }, '0,6': { n: [3, 9] }, '0,7': { v: 7 }, '0,8': { n: [1, 9] } }) },
    { t: 'pointing pair', d: "the box's only 6s sit in one row, so the 6 is in that row inside the box. remove 6 from the rest of the row.",
      g: sgrid(3, 9, { '0,0': { n: [2, 6], hl: [6], bg: 'b' }, '0,1': { v: 1 }, '0,2': { n: [6, 8], hl: [6], bg: 'b' }, '1,0': { v: 4 }, '1,1': { n: [2, 8] }, '1,2': { v: 5 }, '2,0': { v: 9 }, '2,1': { n: [2, 7] }, '2,2': { v: 3 }, '0,5': { n: [6, 8], x: [6] }, '0,7': { n: [1, 6], x: [6] } }) },
    { t: 'claiming', d: "the row's only 3s are inside one box, so the box's 3 is in that row. remove 3 from the box's other rows.",
      g: sgrid(3, 9, { '0,0': { v: 1 }, '0,1': { n: [5, 7] }, '0,2': { v: 2 }, '0,3': { v: 8 }, '0,4': { n: [5, 7] }, '0,5': { v: 4 }, '0,6': { n: [3, 9], hl: [3], bg: 'b' }, '0,7': { n: [3, 6], hl: [3], bg: 'b' }, '0,8': { n: [6, 9] }, '1,6': { v: 7 }, '1,8': { n: [3, 5], x: [3] }, '2,6': { n: [3, 4], x: [3] } }) },
    { t: 'x-wing', d: '7 fits only twice in each of two rows, in the same two columns. the 7s take opposite corners, so no other 7 can be in those columns.',
      g: sgrid(9, 9, { '1,2': { n: [7], hl: [7], bg: 'b' }, '1,7': { n: [7], hl: [7], bg: 'b' }, '6,2': { n: [7], hl: [7], bg: 'b' }, '6,7': { n: [7], hl: [7], bg: 'b' }, '3,2': { n: [7], x: [7] }, '4,7': { n: [7], x: [7] }, '8,2': { n: [7], x: [7] } }) },
    { t: 'swordfish', d: 'an x-wing with three rows and three columns. 3 fits only in these columns on these rows, so clear 3 from the rest of each column.',
      g: sgrid(9, 9, { '0,1': { n: [3], hl: [3], bg: 'b' }, '0,4': { n: [3], hl: [3], bg: 'b' }, '4,4': { n: [3], hl: [3], bg: 'b' }, '4,7': { n: [3], hl: [3], bg: 'b' }, '8,1': { n: [3], hl: [3], bg: 'b' }, '8,7': { n: [3], hl: [3], bg: 'b' }, '2,1': { n: [3], x: [3] }, '6,4': { n: [3], x: [3] }, '3,7': { n: [3], x: [3] } }) },
    { t: 'y-wing', d: 'blue is 2 or 5. either way, one green cell ends up 8. so a cell that sees both greens can\'t be 8.',
      g: sgrid(9, 9, { '1,1': { n: [2, 5], hl: [2, 5], bg: 'b' }, '1,6': { n: [2, 8], hl: [8], bg: 'c' }, '4,1': { n: [5, 8], hl: [8], bg: 'c' }, '4,6': { n: [1, 8], x: [8] } }) },
    { t: 'unique rectangle', d: 'a puzzle has one answer, so four corners over two boxes can\'t all be 1/9 (they could swap). the odd corner must be its extra number.',
      g: sgrid(9, 9, { '0,0': { n: [1, 9], bg: 'b' }, '0,4': { n: [1, 9], bg: 'b' }, '2,0': { n: [1, 9], bg: 'b' }, '2,4': { n: [1, 4, 9], hl: [4], x: [1, 9], bg: 'a' } }) },
    { t: 'the 45 rule', d: 'every row, column and box adds to 45. add the cages in this box: 10 + 13 + 7 + 8 = 38, so the leftover cell is 7.', killer: true,
      g: sgrid(3, 3, { '0,0': { bg: 'b', sum: 10 }, '0,1': { bg: 'b' }, '0,2': { bg: 'c', sum: 13 }, '1,2': { bg: 'c' }, '1,0': { bg: 'c', sum: 7 }, '2,0': { bg: 'c' }, '2,1': { bg: 'd', sum: 8 }, '2,2': { bg: 'd' }, '1,1': { v: 7, new: true, bg: 'a' } }) },
    { t: 'one-way cages', d: 'these sums can only be made one way. spot them and the notes are free.', killer: true,
      g: `<div class="chips">${[['3', '2', '12'], ['4', '2', '13'], ['16', '2', '79'], ['17', '2', '89'], ['6', '3', '123'], ['7', '3', '124'], ['23', '3', '689'], ['24', '3', '789'], ['10', '4', '1234'], ['11', '4', '1235'], ['29', '4', '5789'], ['30', '4', '6789']]
        .map(([s, n, d]) => `<span><b>${s}</b> in ${n} <i>${d}</i></span>`).join('')}</div>` },
    { t: 'innies & outies', d: 'cages spilling out of a box? add them, take away 45, and you have the total of the cells sticking out.', killer: true },
  ];

  const MINES = [
    { t: 'count it out', d: "a number touching exactly that many hidden squares: they're all mines.", g: mgrid(['ff-', 'f3-', '---'], 'top left') },
    { t: 'subtract flags', d: "take flags off a number to see what's left. this 2 already has a flag, so it's really a 1.", g: mgrid(['mhhs', '-21-', '----']) },
    { t: '1-1 at a wall', d: "the first 1's mine is one of the two above it, which also covers the second 1. the square past them is safe.", g: mgrid(['hhs', '11-', '---'], 'left') },
    { t: '1-1 anywhere', d: "the wall can be any opened square. if a 1 only touches two hidden squares, the next 1 along gets the same mine.", g: mgrid(['-hhs', '-11-', '----']) },
    { t: '1-2', d: "the 2 needs a mine the 1 can't see, so that one's a mine. its other mine is shared with the 1, so the far side of the 1 is safe.", g: mgrid(['shhf', '-12-', '----']) },
    { t: '1-2 at a wall', d: "same idea with the wall on the 1's side: the square only the 2 sees is a mine.", g: mgrid(['hhf', '12-', '---'], 'left') },
    { t: '1-2-1', d: "mines go above both 1s, never above the 2.", g: mgrid(['-fsf-', '-121-', '-----']) },
    { t: '1-2-2-1', d: "mines go above the two 2s, and the squares above the 1s are safe.", g: mgrid(['-sffs-', '-1221-', '------']) },
    { t: '2-3-2', d: "the 3 sees exactly three squares, so all three are mines. that fills both 2s, so the ends are safe.", g: mgrid(['sfffs', '-232-', '-----']) },
    { t: '1-3-1 corner', d: "each 1 has one mine along its side. the 3 needs a third, so the corner square is a mine.", g: mgrid(['fhh-', 'h31-', 'h1--', '----']) },
    { t: '2-2 at a wall', d: "the first 2 sees just two squares, so both are mines. that fills the next 2, so the square past it is safe.", g: mgrid(['ffs', '22-', '---'], 'left') },
    { t: 'spot a 50/50', d: "no number can ever tell these two apart. it's a pure coin flip, so guess it now instead of saving it for last.", g: mgrid(['??-', '11-', '---'], 'left') },
    { t: 'the rule behind them all', d: "if one number's hidden squares all touch another number: equal counts mean the extra squares are safe; a difference equal to the extra squares means they're all mines. every pattern works turned or flipped." },
    { t: 'chord it', d: "once a number has all its flags, click it to open every square around it at once." },
    { t: 'count the end', d: "near the finish, use the mine counter. if the mines left must all sit in one spot, everything else is safe." },
    { t: 'when you must guess', d: "a square far from any number has about mines left ÷ hidden squares odds. that's often better than a 50/50 by the numbers." },
  ];

  const card = c => `<article class="tk">${c.g ? `<div class="fig">${c.g}</div>` : ''}<h3>${c.t}</h3><p>${c.d}</p></article>`;
  const sd = SUDOKU.filter(c => !c.killer), kl = SUDOKU.filter(c => c.killer);
  $('tk-sudoku').innerHTML = `<div class="tks">${sd.map(card).join('')}</div><h2>evil (killer) only</h2><div class="tks">${kl.map(card).join('')}</div>`;
  $('tk-mines').innerHTML = `<div class="tks">${MINES.map(card).join('')}</div>`;

  $('tk-seg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of $('tk-seg').children) x.setAttribute('aria-pressed', x === b);
    $('tk-sudoku').hidden = b.dataset.k !== 'sudoku';
    $('tk-mines').hidden = b.dataset.k !== 'mines';
  });
}
