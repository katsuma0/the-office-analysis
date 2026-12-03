// #/quiz is the quiz hub. #/quiz/<type>/<level> plays one kind of question at one difficulty with no last
// question, and #/quiz/mixed/<level> deals every kind. Right answers pay Schrute Bucks, kept per type and level
// in this browser.

import { $, $$, esc, fmt, slug, color, epCode, hbars, arrow } from './ui.js';
import { round, PAGE, backLink, todayScore } from './quiz.js';
import { make, TYPES, TYPE, LEVELS, STREAK, award, rankOf, available } from './qgen.js';

const KEY = 'quiz-ledger';
const SEEN_CAP = 600;
const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const MIXED = { id: 'mixed', name: 'Mixed Bag' };
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- the question bank

let bankP = null;
function loadBank() {
  bankP ??= fetch('data/quizbank.json').then((r) => {
    if (!r.ok) throw new Error(`quizbank ${r.status}`);
    return r.json();
  }).catch((err) => { bankP = null; throw err; });
  return bankP;
}

// ---------------------------------------------------------------- the ledger (private mode keeps it in memory)

let mem = null;
function ledger() {
  if (mem) return mem;
  let v = null;
  try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* private mode or bad JSON */ }
  mem = v && typeof v === 'object' && v.t ? v : { t: {}, seen: {}, level: 'easy' };
  return mem;
}
function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* full or private: it stays in memory */ }
}
const cell = (L, type, level) => (L.t[type] ??= {})[level] ??= { pts: 0, right: 0, played: 0, best: 0 };
const peek = (L, type, level) => L.t[type]?.[level] || { pts: 0, right: 0, played: 0, best: 0 };
const allTypes = [...TYPES.map((t) => t.id), MIXED.id];
const total = (L) => allTypes.reduce((a, t) => a + LEVELS.reduce((b, l) => b + peek(L, t, l).pts, 0), 0);

// ---------------------------------------------------------------- the hub

export function hub(D) {
  // Old shared links went to the daily game's second tab.
  if (/@name-that-episode/.test(location.hash)) {
    location.replace('#/quiz/daily@name-that-episode');
    return { title: PAGE.quiz.name, html: '', after() {} };
  }
  let L = ledger();
  // #/quiz@hard opens on hard and remembers it, the same as picking it.
  const asked = location.hash.split('@')[1];
  if (LEVELS.includes(asked) && L.level !== asked) {
    L.level = asked;
    keep();
  }
  let level = LEVELS.includes(L.level) ? L.level : 'easy';
  const done = todayScore();
  const tile = (t) => `<a class="eq-tile${t.id === MIXED.id ? ' mix' : ''}" href="#/quiz/${t.id}/${level}" data-type="${t.id}">${esc(t.name)}</a>`;
  const html = `
  <section class="wrap eq-hub">
    <h1 class="eq-hub-h">${esc(PAGE.quiz.name)}</h1>
    <a class="eq-today" href="${PAGE.daily.h}"><span>${esc(PAGE.daily.name)}</span>${done == null ? arrow : `<b>${done}/5</b>`}</a>
    <div class="eq-pick" role="group" aria-label="Difficulty">${LEVELS.map((l) => `<button type="button" data-level="${l}" aria-pressed="${l === level}">${LEVEL_NAME[l]}</button>`).join('')}</div>
    <nav class="eq-tiles" aria-label="Games">${[MIXED, ...TYPES].map(tile).join('')}</nav>
    <div id="eq-ledger"></div>
  </section>`;

  return {
    title: PAGE.quiz.name,
    html,
    after(root) {
      const setLevel = (l) => {
        level = l;
        L.level = l;
        keep();
        // The address says the level too, so it can be shared and Back comes back to it. Replaced, not pushed:
        // three taps on the picker shouldn't cost three presses of Back. Safari rations replaceState.
        try { history.replaceState(history.state, '', `#/quiz@${l}`); } catch (err) { /* the level is still kept in the ledger */ }
        $$('.eq-pick [data-level]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === l)));
        $$('.eq-tiles [data-type], .eq-ledger [data-type]', root).forEach((a) => { a.href = `#/quiz/${a.dataset.type}/${l}`; });
      };
      $$('.eq-pick [data-level]', root).forEach((b) => b.addEventListener('click', () => { if (b.dataset.level !== level) setLevel(b.dataset.level); }));
      const drawLedger = () => {
        $('#eq-ledger', root).innerHTML = ledgerHtml(L, level, asked === 'ledger');
        $('#eq-reset', root)?.addEventListener('click', (ev) => {
          const b = ev.currentTarget;
          if (b.dataset.armed !== '1') {
            b.dataset.armed = '1';
            b.textContent = 'Confirm wipe';
            return;
          }
          mem = { t: {}, seen: {}, level };
          L = mem;
          keep();
          drawLedger();
        });
      };
      drawLedger();
    },
  };
}

// One line with the total; the table only for whoever opens it. Nothing at all until there's a buck in it.
function ledgerHtml(L, level, open) {
  const n = total(L);
  if (!n) return '';
  const td = (c) => (c.played ? fmt.int(c.pts) : '<span class="muted">·</span>');
  return `<details class="eq-led" id="ledger"${open ? ' open' : ''}>
    <summary><span><b>${fmt.int(n)}</b> Schrute ${n === 1 ? 'Buck' : 'Bucks'}</span><span class="eq-led-r">${esc(rankOf(n).title)}</span></summary>
    <div class="table-wrap"><table class="data eq-ledger">
      <thead><tr><th>Game</th>${LEVELS.map((l) => `<th class="r">${LEVEL_NAME[l]}</th>`).join('')}</tr></thead>
      <tbody>${[MIXED, ...TYPES].map((t) => `<tr><td><a href="#/quiz/${t.id}/${level}" data-type="${t.id}">${esc(t.name)}</a></td>${LEVELS.map((l) => `<td class="r">${td(peek(L, t.id, l))}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <button type="button" class="btn ghost" id="eq-reset">Wipe ledger</button>
  </details>`;
}

// ---------------------------------------------------------------- play

// One run per game and level, kept while you browse, so Back from a link in an answer brings that answer back.
const runs = new Map();

export function play(D, type, level) {
  const t = type === MIXED.id ? MIXED : TYPE[type];
  if (!t || !LEVELS.includes(level)) return null;
  const html = `
  <section class="wrap eq-play">
    ${backLink()}
    <h1 class="eq-play-h">${esc(t.name)}</h1>
    <div class="qz-main" id="eq-main"><div class="qz-card qz-loading"><div class="boot-bars" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div></div></div>
    <p class="eq-stats" id="eq-board" aria-label="Score"></p>
    <p class="qz-sr" id="eq-live" aria-live="polite" aria-atomic="true"></p>
  </section>`;
  return { title: `${t.name} · ${LEVEL_NAME[level]}`, html, after: (root) => start(D, type, level, root) };
}

async function start(D, type, level, root) {
  const main = $('#eq-main', root);
  const board = $('#eq-board', root);
  const liveEl = $('#eq-live', root);
  const live = (msg) => {
    liveEl.textContent = '';
    requestAnimationFrame(() => { if (liveEl.isConnected) liveEl.textContent = msg; });
  };
  let bank;
  try {
    bank = await loadBank();
  } catch (err) {
    if (!main.isConnected) return;
    main.innerHTML = '<div class="qz-card qz-loading"><p>Couldn’t load.</p><button type="button" class="btn ghost" id="eq-retry">Try again</button></div>';
    $('#eq-retry', main).addEventListener('click', () => start(D, type, level, root));
    return;
  }
  if (!main.isConnected) return;

  const L = ledger();
  L.level = level;
  keep();
  const key = `${type}/${level}`;
  const run = runs.get(key) || { n: 0, right: 0, streak: 0, pts: 0, q: null, picked: null, gain: 0 };
  runs.set(key, run);
  const kinds = available(bank).map((x) => x.id);
  let ctl = null;
  let toast = '';

  const seenFor = (qt) => {
    const k = `${qt}/${level}`;
    return new Set(L.seen[k] || []);
  };
  const markSeen = (q) => {
    const k = `${q.type}/${level}`;
    const list = L.seen[k] || (L.seen[k] = []);
    if (!list.includes(q.id)) list.push(q.id);
    if (list.length > SEEN_CAP) list.splice(0, list.length - SEEN_CAP);
  };

  function next() {
    const qt = type === MIXED.id ? kinds[Math.floor(Math.random() * kinds.length)] : type;
    const seen = seenFor(qt);
    let q = make(qt, level, { D, bank, rnd: Math.random, seen });
    if (q?.repeat) {
      // Every question in this pool has come up; start the pool over.
      L.seen[`${qt}/${level}`] = [];
      q = make(qt, level, { D, bank, rnd: Math.random, seen: new Set() });
    }
    return q;
  }

  function drawBoard() {
    board.innerHTML = `<span><b>${fmt.int(run.right)}</b>/${fmt.int(run.n)} right</span><span><b>${run.streak}</b> in a row</span><span><b>${fmt.int(run.pts)}</b> bucks</span>${toast ? `<span class="eq-toast" role="status">${toast}</span>` : run.streak >= STREAK ? '<span class="eq-toast">Double pay</span>' : ''}`;
  }

  function ask(q, picked = null) {
    run.q = q;
    run.picked = picked;
    const R = render(D, q);
    ctl = round(main, {
      n: run.n,
      picked,
      cls: `eq-card eq-${q.type}`,
      one: R.one,
      head: `<div class="qz-head"><span class="qz-label"><b>${type === MIXED.id ? esc(TYPE[q.type].name) : `Question ${fmt.int(run.n + (picked == null ? 1 : 0))}`}</b> · ${LEVEL_NAME[level]}</span><span class="eq-worth"></span></div>`,
      body: R.body,
      ask: R.ask,
      choices: q.choices.map(R.choice),
      answer: q.answer,
      rightTag: R.rightTag,
      reveal: (i, right) => R.reveal(i, right),
      say: (i, right) => R.say(i, right),
      nextLabel: 'Next',
      onAnswer(i, right, repeat) {
        run.picked = i;
        requestAnimationFrame(() => $$('.hbars', main).forEach((h) => h.classList.add('go')));
        // Names in the question turn into links only now: before the answer, a link would give it away.
        for (const [sel, h] of Object.entries(R.after || {})) {
          const n = $(sel, main);
          if (n) n.innerHTML = h;
        }
        if (repeat) return;
        const before = rankOf(total(L));
        const gain = right ? award(level, run.streak) : 0;
        run.n += 1;
        run.right += right ? 1 : 0;
        run.streak = right ? run.streak + 1 : 0;
        run.pts += gain;
        run.gain = gain;
        const c = cell(L, type, level);
        c.played += 1;
        c.right += right ? 1 : 0;
        c.pts += gain;
        c.best = Math.max(c.best, run.streak);
        markSeen(q);
        keep();
        const after = rankOf(total(L));
        toast = after.i > before.i ? `Promoted: ${esc(after.title)}` : '';
        const w = $('.eq-worth', main);
        if (w) {
          w.className = `eq-worth ${right ? 'won' : 'lost'}`;
          w.textContent = right ? `+${gain}` : '+0';
        }
        drawBoard();
        if (toast) live(`Promoted to ${after.title}.`);
      },
      onNext() {
        toast = '';
        const nq = next();
        if (!nq) return;
        ask(nq);
        drawBoard();
        const c = $('.qz-card', main);
        c?.focus({ preventScroll: true });
        const r = c?.getBoundingClientRect();
        if (r && r.top < 70) window.scrollBy({ top: r.top - 84, behavior: reduce.matches ? 'auto' : 'smooth' });
        live(`Question ${run.n + 1}.`);
      },
    }, live);
  }

  // Coming back to a run: show the question that was up, answered or not.
  if (run.q && run.q.type && (type === MIXED.id || run.q.type === type)) ask(run.q, run.picked);
  else {
    const q = next();
    if (!q) { main.innerHTML = '<div class="qz-card qz-loading"><p>No questions yet.</p></div>'; return; }
    ask(q);
  }
  drawBoard();

  // 1 to 4 picks, Enter moves on. The listener lets itself go once the page is gone.
  const onKey = (ev) => {
    if (!root.contains(main)) { document.removeEventListener('keydown', onKey); return; }
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat || !ctl) return;
    if (!document.getElementById('palette')?.hidden || !document.getElementById('sheet')?.hidden) return;
    const ae = document.activeElement;
    if (ae && (/^(input|textarea|select)$/i.test(ae.tagName) || ae.isContentEditable)) return;
    if (/^[1-4]$/.test(ev.key)) {
      if (ctl.pick(Number(ev.key) - 1)) ev.preventDefault();
    } else if (ev.key === 'Enter') {
      if (ae && ae !== ctl.card && ae.closest('button, a, summary')) return;
      if (ctl.next()) ev.preventDefault();
    }
  };
  document.addEventListener('keydown', onKey);
}

// ---------------------------------------------------------------- how each kind of question looks

const kOpt = (c) => `<span class="qz-opt-l"><i class="dot" style="background:${color(c.k)}"></i>${esc(c.t)}</span>`;
const tOpt = (c) => `<span class="qz-opt-l">${esc(c.t)}</span>`;
const who = (k) => `<a class="qz-sp" href="${hasPage(k) ? `#/character/${slug(k)}` : '#/characters'}"><i class="dot" style="background:${color(k)}"></i>${esc(k)}</a>`;
let castKeys = null;
const hasPage = (k) => castKeys?.has(k);
const epLink = (e) => `<a href="#/episode/${e.id}">${esc(e.t)}</a>`;
const epBlock = (e, extra = '') => `<div class="qz-ep">
    <a class="qz-ep-t" href="#/episode/${e.id}">${esc(e.t)}</a>
    <p class="qz-ep-m"><span>${epCode(e)}</span><span>Aired ${fmt.date(e.date)}</span><span><span class="rating">${fmt.dec(e.r)}</span> on IMDb</span>${extra}</p>
  </div>`;
const line = (t) => `<blockquote class="qz-line"><p>${esc(t)}</p></blockquote>`;
const sameSeason = (D, q, linked = false) => {
  const s = q.choices.map((c) => D.episodes[c.ep].s);
  return s.every((x) => x === s[0]) ? ` All four are from ${linked ? seasonLink(s[0]) : `season ${s[0]}`}.` : '';
};
const seasonLink = (n) => `<a href="#/season/${n}">season ${n}</a>`;
const charLink = (k) => (hasPage(k) ? `<a href="#/character/${slug(k)}">${esc(k)}</a>` : esc(k));
// Only the directors and writers in D.people have a page.
let people = null;
const personLink = (n) => (people?.[slug(n)] ? `<a href="#/person/${slug(n)}">${esc(n)}</a>` : esc(n));
const charHref = (r) => (hasPage(r.label) ? `#/character/${slug(r.label)}` : null);
// A wrong pick is named too: an episode goes to its page, a character or person to theirs when they have one.
// Storyline choices spell characters either way ("Dwight", "Jan Levinson"), so they go through the namer's map.
const youPicked = (q, i, right) => {
  if (right) return '';
  const c = q.choices[i];
  const h = c.ep != null ? `#/episode/${c.ep}` : namer?.href.get(c.t);
  return `<p class="qz-aside">You picked ${h ? `<a href="${h}">${esc(c.t)}</a>` : personLink(c.t)}.</p>`;
};

// Free text from the storyline bank: episode titles in curly quotes, the characters with a page, and the people
// in D.people become links. A name followed by another capitalised word ("Robert Dunder", "Michael Scott Paper
// Company") is somebody or something else and stays text. Each page is linked once per call.
let namer = null;
function nameMap(D) {
  if (!namer) {
    const href = new Map();
    for (const c of D.characters) {
      href.set(c.name, `#/character/${slug(c.key)}`);
      href.set(c.key, `#/character/${slug(c.key)}`);
    }
    for (const x of Object.values(D.people)) if (!href.has(x.name)) href.set(x.name, `#/person/${x.slug}`);
    const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alts = [...href.keys()].sort((a, b) => b.length - a.length).map(reEsc).join('|');
    const title = (t) => t.replace(/’/g, "'").toLowerCase();
    namer = { href, title, eps: new Map(D.episodes.map((e) => [title(e.t), e])), re: new RegExp(`“([^”]+)”|\\b(${alts})\\b(?!\\s+[A-Z])`, 'g') };
  }
  return namer;
}
function linkNames(D, text) {
  nameMap(D);
  const used = new Set();
  let out = '';
  let at = 0;
  for (const m of text.matchAll(namer.re)) {
    let h = null;
    let html = '';
    if (m[1] != null) {
      const e = namer.eps.get(namer.title(m[1]));
      if (e) { h = `#/episode/${e.id}`; html = `“<a href="${h}">${esc(m[1])}</a>”`; }
    } else {
      h = namer.href.get(m[2]);
      html = `<a href="${h}">${esc(m[2])}</a>`;
    }
    if (!h || used.has(h)) continue;
    used.add(h);
    out += esc(text.slice(at, m.index)) + html;
    at = m.index + m[0].length;
  }
  return out + esc(text.slice(at));
}

function render(D, q) {
  castKeys ??= new Set(D.characters.map((c) => c.key));
  people ??= D.people;
  nameMap(D);
  const E = D.episodes;
  const e = E[q.ep];
  switch (q.type) {
    case 'who': {
      return {
        body: `${line(q.line.t)}<p class="qz-ask">Who said it?</p>`,
        ask: 'Who said it?', choice: kOpt, rightTag: 'Said it',
        reveal: () => `<p class="qz-who">${who(q.k)} said it, in ${epLink(e)} <span class="qz-code">${epCode(e)}</span>.</p>`,
        say: () => `${q.k} said it, in ${e.t}.`,
      };
    }
    case 'episode':
      return {
        one: true,
        body: `${line(q.line.t)}<p class="qz-ask">${esc(q.line.k)} said it. Which episode?${sameSeason(D, q)}</p>`,
        after: { '.qz-ask': `${charLink(q.line.k)} said it. Which episode?${sameSeason(D, q, true)}` },
        ask: 'Which episode?', choice: tOpt, rightTag: 'The episode',
        reveal: (i, right) => `${epBlock(e)}${youPicked(q, i, right)}`,
        say: () => `It’s ${e.t}, season ${e.s}.`,
      };
    case 'finish':
      return {
        one: true,
        body: `<blockquote class="qz-line eq-start"><p>${esc(q.start)} <span class="eq-gap" aria-label="blank">…</span></p></blockquote>
          <p class="qz-ask">${esc(q.k)}${q.level === 'easy' ? `, in “${esc(e.t)}”` : ''}. How does it end?</p>`,
        after: { '.qz-ask': `${charLink(q.k)}${q.level === 'easy' ? `, in “${epLink(e)}”` : ''}. How does it end?` },
        ask: 'How does it end?', choice: (c) => `<span class="qz-opt-l">…${esc(c.t)}</span>`, rightTag: 'How it ends',
        reveal: () => `<p class="eq-full">“${esc(q.start)} <mark>${esc(q.choices[q.answer].t)}</mark>”</p>
          <p class="qz-who">${who(q.k)}, in ${epLink(e)} <span class="qz-code">${epCode(e)}</span>.</p>`,
        say: () => `It ends: ${q.choices[q.answer].t}`,
      };
    case 'opening':
      return {
        one: true,
        body: `<div class="script eq-script">${q.rows.map(([k, t]) => `<div class="ln"><span class="sp"><i class="dot" style="background:${color(k)}"></i>${esc(k)}</span><span class="tx">${esc(t)}</span></div>`).join('')}</div>
          <p class="qz-ask">Which episode starts like this?${sameSeason(D, q)}</p>`,
        after: { '.qz-ask': `Which episode starts like this?${sameSeason(D, q, true)}` },
        ask: 'Which episode starts like this?', choice: tOpt, rightTag: 'The episode',
        reveal: (i, right) => `${epBlock(e)}${youPicked(q, i, right)}`,
        say: () => `It’s ${e.t}.`,
      };
    case 'words':
      return {
        one: true,
        body: `<p class="qz-sr">The words:</p><div class="qz-tiles">${q.words.map((w, j) => `<span class="qz-tile" style="--d:${(0.05 + j * 0.09).toFixed(2)}s"><b>${esc(w.w)}</b><small hidden>${fmt.times(w.n)}</small></span>`).join('')}</div>
          <p class="qz-ask">Which episode?${sameSeason(D, q)}</p>`,
        after: { '.qz-ask': `Which episode?${sameSeason(D, q, true)}` },
        ask: 'Which episode?', choice: tOpt, rightTag: 'The episode',
        reveal: (i, right) => { requestAnimationFrame(() => $$('.eq-words .qz-tile small').forEach((s) => (s.hidden = false))); return `${epBlock(e)}${youPicked(q, i, right)}`; },
        say: () => `It’s ${e.t}.`,
      };
    case 'name': {
      const parts = q.blanked.split('____').map(esc);
      return {
        body: `<blockquote class="qz-line"><p>${parts.join('<span class="eq-gap" aria-label="blank">____</span>')}</p></blockquote>
          <p class="qz-ask">${esc(q.k)} said it${q.level === 'easy' ? `, in “${esc(e.t)}”` : ''}. Who goes in the blank?</p>`,
        after: { '.qz-ask': `${charLink(q.k)} said it${q.level === 'easy' ? `, in “${epLink(e)}”` : ''}. Who goes in the blank?` },
        ask: 'Who goes in the blank?', choice: kOpt, rightTag: 'In the blank',
        reveal: () => `<p class="eq-full">“${parts.join(`<mark>${esc(q.who.split(' ')[0])}</mark>`)}”</p>
          <p class="qz-who">${who(q.k)} about ${who(q.who)}, in ${epLink(e)} <span class="qz-code">${epCode(e)}</span>.</p>`,
        say: () => `It’s ${q.who}.`,
      };
    }
    case 'firsts': {
      const c = D.char[q.k];
      const t = q.last ? c.lastLine : c.firstLine;
      const said = t && t.ep === e.id && !(t.shuffled) ? `<p class="eq-full">“${esc(t.t)}”</p>` : '';
      return {
        one: true,
        body: `<p class="eq-q">Which episode has ${esc(q.k)}’s ${q.last ? 'last' : 'first'} line?</p>${q.level !== 'easy' && sameSeason(D, q) ? `<p class="qz-ask">${sameSeason(D, q).trim()}</p>` : ''}`,
        after: { '.eq-q': `Which episode has ${charLink(q.k)}’s ${q.last ? 'last' : 'first'} line?`, '.qz-ask': sameSeason(D, q, true).trim() },
        ask: `Which episode has ${q.k}’s ${q.last ? 'last' : 'first'} line?`, choice: tOpt, rightTag: q.last ? 'Last line' : 'First line',
        reveal: (i, right) => `${epBlock(e)}${said}${youPicked(q, i, right)}`,
        say: () => `${e.t}.`,
      };
    }
    case 'plot':
      return {
        one: true,
        body: `<p class="eq-q">${esc(q.q.q)}</p>`,
        after: { '.eq-q': linkNames(D, q.q.q) },
        ask: q.q.q, choice: tOpt, rightTag: 'Right answer',
        reveal: (i, right) => `<div class="script eq-script eq-cite"><div class="ln"><span class="sp"><i class="dot" style="background:${color(q.q.cite.k)}"></i>${esc(q.q.cite.k)}</span><span class="tx">${esc(q.q.cite.t)}</span></div></div>
          <p class="qz-who">From ${epLink(e)} <span class="qz-code">${epCode(e)}</span>.</p>${youPicked(q, i, right)}`,
        say: () => `The answer is ${q.choices[q.answer].t}.`,
      };
    case 'missing': {
      const counts = q.present.map((k) => ({ label: k, v: e.c[D.codes[k]], color: color(k), dot: color(k) })).sort((a, b) => b.v - a.v);
      return {
        body: `<p class="eq-q">Who has no lines in “${esc(e.t)}”?</p><p class="qz-ask">${epCode(e)}</p>`,
        after: { '.eq-q': `Who has no lines in “${epLink(e)}”?` },
        ask: 'Who has no lines?', choice: kOpt, rightTag: 'No lines',
        reveal: () => `<p class="qz-who">${who(q.k)} has no lines in ${epLink(e)}.</p>
          ${hbars(counts, { fmtv: (v) => fmt.int(v), href: charHref })}`,
        say: () => `${q.k} has no lines in ${e.t}.`,
      };
    }
    case 'talk':
      return {
        body: `<p class="eq-q">Who has the most lines in “${esc(e.t)}”?</p><p class="qz-ask">${epCode(e)}</p>`,
        after: { '.eq-q': `Who has the most lines in “${epLink(e)}”?` },
        ask: 'Who has the most lines?', choice: kOpt, rightTag: 'Most lines',
        reveal: () => `<p class="qz-who">${who(q.counts[0].k)}, with ${fmt.plural(q.counts[0].n, 'line')} in ${epLink(e)}.</p>
          ${hbars(q.counts.map((c) => ({ label: c.k, v: c.n, color: color(c.k), dot: color(c.k) })), { fmtv: (v) => fmt.int(v), href: charHref })}`,
        say: () => `${q.counts[0].k}, with ${q.counts[0].n} lines.`,
      };
    case 'order': {
      const eps = q.eps.map((id) => E[id]).sort((a, b) => a.id - b.id);
      return {
        one: true,
        body: '<p class="eq-q">Which of these aired first?</p>',
        ask: 'Which aired first?', choice: tOpt, rightTag: 'Aired first',
        reveal: () => `<ol class="eq-list">${eps.map((x) => `<li${x.id === e.id ? ' class="on"' : ''}><a href="#/episode/${x.id}">${esc(x.t)}</a><span>${epCode(x)} · ${fmt.date(x.date)}</span></li>`).join('')}</ol>`,
        say: () => `${e.t} aired first, on ${fmt.date(e.date)}.`,
      };
    }
    case 'rating': {
      const eps = q.eps.map((id) => E[id]).sort((a, b) => b.r - a.r);
      return {
        one: true,
        body: `<p class="eq-q">Which of these has the highest IMDb rating?</p>${q.level === 'hard' ? `<p class="qz-ask">All four are from season ${e.s}.</p>` : ''}`,
        after: { '.qz-ask': `All four are from ${seasonLink(e.s)}.` },
        ask: 'Which rates highest?', choice: tOpt, rightTag: 'Rated highest',
        reveal: () => `<ol class="eq-list">${eps.map((x) => `<li${x.id === e.id ? ' class="on"' : ''}><a href="#/episode/${x.id}">${esc(x.t)}</a><span><span class="rating">${fmt.dec(x.r)}</span> · ${fmt.int(x.votes)} votes</span></li>`).join('')}</ol>`,
        say: () => `${e.t}, at ${fmt.dec(e.r)}.`,
      };
    }
    case 'crew': {
      const verb = q.job === 'wrote' ? 'wrote' : 'directed';
      const ask = q.cast ? `Which cast member ${verb} “${e.t}”?` : `Who ${verb} “${e.t}”?`;
      const crew = q.job === 'wrote' ? e.wri : e.dir;
      return {
        one: true,
        body: `<p class="eq-q">${esc(ask)}</p><p class="qz-ask">${epCode(e)}</p>`,
        after: { '.eq-q': `${q.cast ? 'Which cast member' : 'Who'} ${verb} “${epLink(e)}”?` },
        ask, rightTag: verb[0].toUpperCase() + verb.slice(1),
        choice: q.cast ? (c) => `<span class="qz-opt-l"><i class="dot" style="background:${color(c.k)}"></i><span>${esc(c.t)}<small class="eq-plays">plays ${esc(c.k)}</small></span></span>` : tOpt,
        reveal: (i, right) => `<p class="qz-who">${personLink(q.person)} ${verb} ${epLink(e)}${crew.length > 1 ? `, with ${crew.filter((p) => p !== q.person).map(personLink).join(' and ')}` : ''}.</p>${youPicked(q, i, right)}`,
        say: () => `${q.person} ${verb} it.`,
      };
    }
    default:
      throw new Error(`no renderer for ${q.type}`);
  }
}
