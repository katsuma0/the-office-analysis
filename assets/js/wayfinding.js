// The parts of the page that say where you are and where you can go: the top nav, the phone menu, the
// "on this page" bar on long pages, the next-page links at the foot of each top-level page, and back to top.
// All of it is drawn from sitemap.js, and none of it knows what's on any page.

import { $, $$, esc, arrow, slug, color } from './ui.js';
import { GROUPS, PAGES, SPOTS, OLD } from './sitemap.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// The clip-path that cuts a layer down to one thing inside it. Both are measured where they are drawn: widths
// here are fractions of a pixel, and offsetLeft rounds them, which left a cut up to a pixel off its target.
const cutTo = (layer, el, round) => {
  const b = layer.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const px = (v) => `${Math.max(0, v).toFixed(2)}px`;
  return `inset(${px(r.top - b.top)} ${px(b.right - r.right)} ${px(b.bottom - r.bottom)} ${px(r.left - b.left)} round ${round})`;
};

// ---------------------------------------------------------------- top nav and phone menu

const lens = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>';

export function drawNav() {
  $('.nav').innerHTML = GROUPS.map((g) => `<span class="nav-g">${g.pages.filter((p) => p.nav)
    .map((p) => `<a href="${p.h}" data-nav="${p.key}"${p.key === 'quiz' ? ' class="nav-play"' : ''}>${esc(p.nav)}</a>`).join('')}</span>`).join('');
  // The router knows nine seasons (/season/1 to 9). The menu is drawn before the data arrives, so it does too.
  const seasons = `<div class="sh-seasons" role="group" aria-label="Seasons"><span class="sh-sl" aria-hidden="true">Season</span>${[1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((n) => `<a href="#/season/${n}" data-season="${n}" aria-label="Season ${n}">${n}</a>`).join('')}</div>`;
  $('#sheet').innerHTML = `<nav aria-label="Main, mobile">
      <div class="sh-links"><a class="sh-home" href="#/" data-nav="home">Home</a><button type="button" class="sh-search">${lens}Search</button></div>
      ${GROUPS.map((g) => `<div class="sh-g"><p class="sh-h">${esc(g.name)}</p><div class="sh-links">${g.pages
    .map((p) => `<a href="${p.h}" data-nav="${p.key}">${esc(p.menu || p.name)}</a>`).join('')}</div>${g.pages.some((p) => p.key === 'seasons') ? seasons : ''}</div>`).join('')}
    </nav>
    <a class="sheet-old" href="${OLD.h}">${esc(OLD.name)}</a>
    <div class="sheet-grip" aria-hidden="true"></div>`;
  laptop = laptopNav();
}

// key is the router's section for the page showing; route is its path, so "Today's five" can light up in the
// menu while the top nav, which has no entry for it, lights up Play.
export function markCurrent(key, route) {
  const exact = PAGES.find((p) => p.h === `#${route}`)?.key;
  const set = (a, on) => {
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  };
  $$('.nav a').forEach((a) => set(a, a.dataset.nav === (key === 'daily' ? 'quiz' : key)));
  $$('#sheet [data-nav]').forEach((a) => set(a, a.dataset.nav === (exact || key)));
  // On a season's own page its number is marked as well as "Seasons".
  const season = route.match(/^\/season\/(\d)$/)?.[1];
  $$('#sheet [data-season]').forEach((a) => set(a, a.dataset.season === season));
  laptop?.light();
}

// ---------------------------------------------------------------- laptop nav: one highlight, one panel

// Only where there is a mouse and room for the nav. On a touch screen a hover panel is a trap, and under
// 1101px the nav is the phone menu.
const fine = matchMedia('(min-width: 1101px) and (hover: hover) and (pointer: fine)');
let laptop = null;

// What is inside each page, for the panel under its nav link. app.js hands over the data once it has loaded,
// plus the quiz games and the difficulty last played (things this file has no business importing).
export function navData(D, quiz) { laptop?.fill(D, quiz); }
export function closeNavPanel() { laptop?.shut(); }

function panelHTML(D, quiz) {
  const page = Object.fromEntries(PAGES.map((p) => [p.key, p]));
  const spots = (kind) => SPOTS.filter((x) => x.s === kind).map((x) => `<a href="${x.h}">${esc(x.t)}</a>`);
  const n = (v) => `<small>${v}</small>`;
  const sec = {
    seasons: ['np-g3', D.seasons.map((x) => `<a href="#/season/${x.n}">Season ${x.n}<span class="rating">${x.avgRating.toFixed(2)}</span></a>`)],
    // The random one is a plain link like the rest. Its address is drawn again each time the panel opens.
    episodes: ['', [`<a href="${page.episodes.h}">${esc(page.episodes.name)}</a>`, ...spots('Episodes'), `<a class="np-random" href="${page.episodes.h}">A random episode</a>`]],
    characters: ['np-g4', D.characters.map((c) => `<a href="#/character/${slug(c.key)}"><i class="dot" style="background:${color(c.key)}"></i>${esc(c.key)}</a>`)],
    crew: ['', [`<a href="${page.crew.h}@directors">Directors${n(D.directors.length)}</a>`, `<a href="${page.crew.h}@writers">Writers${n(D.writers.length)}</a>`,
      `<a href="${page.crew.h}@everyone">Everyone${n(Object.keys(D.people).length)}</a>`]],
    findings: ['', spots('Finding')],
    dialogue: ['', spots('Dialogue')],
    couples: ['np-g2', D.couples.map((c) => `<a href="${page.couples.h}@${slug(`${c.a}-${c.b}`)}">${esc(c.a)} &amp; ${esc(c.b)}</a>`)],
    quiz: ['np-g2', [`<a class="np-lead" href="${page.quiz.h}">${esc(page.quiz.name)}</a>`, `<a class="np-lead" href="${page.daily.h}">${esc(page.daily.name)}</a>`,
      ...quiz.games.map((g) => `<a data-game="${esc(g.id)}" href="${page.quiz.h}/${esc(g.id)}/easy">${esc(g.name)}</a>`)]],
  };
  return `<div class="np-cut">${Object.entries(sec).map(([key, [cls, links]]) => `<div class="np-sec ${cls}" data-for="${key}" role="group" aria-label="${esc(page[key].name)}" inert>${links.join('')}</div>`).join('')}</div>`;
}

function laptopNav() {
  const top = $('.top');
  const nav = $('.nav');
  const panel = $('#nav-panel');
  const links = $$('a', nav);
  nav.insertAdjacentHTML('beforeend', '<span class="nav-hl" aria-hidden="true"><i></i></span>');
  const hl = $('.nav-hl', nav);

  let hover = null;   // the link under the mouse
  let focus = null;   // the link the keyboard is on
  let openFor = null; // the link whose panel is showing
  let lit = null;     // the link the highlight is on
  // Closed on purpose (a click, Escape, a new page): the panel stays shut until the pointer has really moved
  // off the link it was resting on, and for the keyboard until focus has left the link.
  let parked = null;
  let quiet = null;
  let mouse = [-1, -1];
  let timer = 0;
  let cut = null;
  let secs = [];
  let sized = false;
  let filled = null;
  const geo = new Map();
  const secOf = (a) => (a ? secs.find((x) => x.dataset.for === a.dataset.nav) : null);

  // ---- the highlight: one pill that slides to the link under the pointer or the keyboard and rests on the
  // current page. It is a layer the size of the nav, cut down to one link, so no link moves to make room.
  const light = (again) => {
    const a = fine.matches ? hover || openFor || focus || $('a.on', nav) : null;
    if (a === lit && !again) return;
    if (!a) { hl.classList.remove('show'); lit = null; return; }
    // From nowhere it fades in where it is wanted. It only slides when it has somewhere to slide from.
    const snap = !lit || again;
    hl.classList.toggle('snap', snap);
    hl.firstElementChild.style.clipPath = cutTo(hl, a, '999px');
    if (snap) void hl.offsetWidth;
    hl.classList.remove('snap');
    hl.classList.add('show');
    lit = a;
  };

  // ---- the panel: one box under the header. Each link's contents sit in it side by side, each under its own
  // link, and a cut shows one of them. Moving to another link slides and resizes the cut.
  const size = () => {
    const box = panel.getBoundingClientRect();
    let tall = 0;
    for (const sec of secs) {
      const r = links.find((l) => l.dataset.nav === sec.dataset.for).getBoundingClientRect();
      const w = sec.offsetWidth;
      const h = sec.offsetHeight;
      // Centred under its link, and never closer than 16px to either edge of the window.
      const l = Math.round(Math.max(16, Math.min(box.width - 16 - w, r.left - box.left + r.width / 2 - w / 2)));
      sec.style.left = `${l}px`;
      geo.set(sec, { l, w, h });
      tall = Math.max(tall, h);
    }
    cut.style.height = `${tall}px`;
    geo.set(cut, { w: box.width, h: tall });
    sized = true;
  };
  const clip = (sec) => {
    const g = geo.get(sec);
    const all = geo.get(cut);
    cut.style.clipPath = `inset(0px ${all.w - g.l - g.w}px ${all.h - g.h}px ${g.l}px round 14px)`;
  };
  const show = (a) => {
    clearTimeout(timer);
    const sec = secOf(a);
    if (!sec || !fine.matches) { shut(); return; }
    if (a === openFor) return;
    const fresh = !openFor;
    if (fresh) { panel.hidden = false; panel.inert = false; }
    if (!sized) size();
    if (sec.dataset.for === 'episodes') {
      const e = filled.D.episodes;
      $('.np-random', sec).setAttribute('href', `#/episode/${e[Math.floor(Math.random() * e.length)].id}`);
    }
    if (sec.dataset.for === 'quiz') {
      const lv = filled.quiz.level();
      $$('[data-game]', sec).forEach((g) => g.setAttribute('href', `#/quiz/${g.dataset.game}/${lv}`));
    }
    secs.forEach((x) => { x.classList.toggle('on', x === sec); x.inert = x !== sec; });
    // Opening, the cut starts where it is wanted. Only a move from one link to the next slides.
    if (fresh) panel.classList.add('snap');
    clip(sec);
    if (fresh) { void cut.offsetWidth; panel.classList.remove('snap'); }
    panel.classList.add('open');
    links.forEach((l) => { if (l.hasAttribute('aria-expanded')) l.setAttribute('aria-expanded', String(l === a)); });
    openFor = a;
    light();
  };
  const shut = (focusBack, park) => {
    clearTimeout(timer);
    if (park) parked = { at: mouse, link: hover };
    if (!openFor) return;
    const a = openFor;
    openFor = null;
    const inside = panel.contains(document.activeElement);
    panel.classList.remove('open');
    panel.inert = true;
    a.setAttribute('aria-expanded', 'false');
    // preventScroll: the header is fixed, and focus on something in it must not drag the page.
    if (focusBack && inside) a.focus({ preventScroll: true });
    afterExit(cut, () => { if (!openFor) panel.hidden = true; }, 300);
    light();
  };
  // A pause before anything opens or closes, so a pass across the bar opens nothing and a diagonal move from a
  // link into its panel doesn't lose it on the way.
  const soon = (a, ms) => { clearTimeout(timer); timer = setTimeout(() => (a ? show(a) : shut()), ms); };
  const aim = (a) => {
    if (secOf(a)) { if (a === openFor) clearTimeout(timer); else soon(a, openFor ? 80 : 150); }
    else if (openFor) soon(null, 80);
    else clearTimeout(timer);
  };

  top.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !fine.matches) return;
    const a = e.target.closest('.nav a');
    if (a !== hover) { hover = a; light(); }
    if (a) { if (!parked) aim(a); }
    else if (panel.contains(e.target)) clearTimeout(timer);
    // On to the logo or a button: the panel would be in the way. Bare header changes nothing.
    else if (e.target.closest('a, button')) { if (openFor) soon(null, 80); else clearTimeout(timer); }
    else if (!openFor) clearTimeout(timer);
  });
  // The panel is inside the header in the page, so this fires only when the pointer has left both.
  top.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    hover = null;
    light();
    if (openFor) soon(null, 280); else clearTimeout(timer);
  });
  // The browser sends "over" events of its own when the page under a still pointer changes (a new page, the
  // fade between pages). Only a pointer that has travelled counts as coming back.
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse = [e.clientX, e.clientY];
    if (!parked || Math.hypot(mouse[0] - parked.at[0], mouse[1] - parked.at[1]) < 4) return;
    const r = parked.link?.getBoundingClientRect();
    if (r && mouse[0] >= r.left && mouse[0] <= r.right && mouse[1] >= r.top && mouse[1] <= r.bottom) return;
    parked = null;
    if (hover) aim(hover);
  }, { passive: true });

  nav.addEventListener('focusin', (e) => {
    const a = e.target.closest('a');
    if (!a || !fine.matches) return;
    // A link focused by a click is about to be followed. Only the keyboard resting on one opens its panel.
    focus = a.matches(':focus-visible') ? a : null;
    light();
    if (focus && a !== quiet) aim(a);
  });
  top.addEventListener('focusout', (e) => {
    const to = e.relatedTarget;
    if (nav.contains(e.target)) { quiet = null; if (focus) { focus = null; light(); } }
    // Focus has left the nav and the panel for somewhere else. Whatever the keyboard opened, or was about to
    // open, goes. A panel the mouse is holding open stays.
    const here = (n) => !!n && (nav.contains(n) || panel.contains(n));
    if (!hover && here(e.target) && !here(to)) shut();
  });
  nav.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a) shut(false, true);
  });
  nav.addEventListener('keydown', (e) => {
    const a = e.target.closest('a');
    if (e.key !== 'ArrowDown' || !secOf(a) || !fine.matches) return;
    e.preventDefault();
    quiet = null;
    show(a);
    $('a', secOf(a)).focus({ preventScroll: true });
  });

  panel.addEventListener('click', (e) => { if (e.target.closest('a')) shut(false, true); });
  panel.addEventListener('keydown', (e) => {
    const a = e.target.closest('a');
    const sec = a?.closest('.np-sec');
    if (!sec || !openFor) return;
    const items = $$('a', sec);
    const i = items.indexOf(a);
    let to = null;
    if (e.key === 'Tab') {
      // In the page the panel comes after the header's buttons. Tab leaves it for the place the eye expects:
      // back to its own link, or on to the next one.
      if (e.shiftKey && i === 0) to = openFor;
      else if (!e.shiftKey && i === items.length - 1) to = links[links.indexOf(openFor) + 1] || $('#open-search');
    } else if (e.key === 'ArrowRight') to = items[i + 1];
    else if (e.key === 'ArrowLeft') to = items[i - 1];
    else if (e.key === 'Home') to = items[0];
    else if (e.key === 'End') to = items[items.length - 1];
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // The next row in that direction, and in it the item nearest this one's column.
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      const at = a.getBoundingClientRect();
      const rest = items.map((x) => [x, x.getBoundingClientRect()]).filter(([, r]) => dir * (r.top - at.top) > 4);
      const edge = dir > 0 ? Math.min(...rest.map(([, r]) => r.top)) : Math.max(...rest.map(([, r]) => r.top));
      const row = rest.filter(([, r]) => Math.abs(r.top - edge) < 4);
      to = row.sort((x, y) => Math.abs(x[1].left - at.left) - Math.abs(y[1].left - at.left))[0]?.[0] || (dir < 0 ? openFor : null);
    }
    // An arrow with nowhere to go still must not scroll the page under the panel.
    if (to || /^(Arrow|Home|End)/.test(e.key)) e.preventDefault();
    to?.focus({ preventScroll: true });
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !openFor) return;
    const here = document.activeElement;
    quiet = nav.contains(here) || panel.contains(here) ? openFor : null;
    shut(true, true);
  });

  // Links say they have a panel only where there is one to open.
  const gate = () => {
    const on = fine.matches && !!filled;
    if (!fine.matches) shut();
    nav.classList.toggle('has-hl', fine.matches);
    links.forEach((l) => {
      if (on && secOf(l)) { l.setAttribute('aria-expanded', String(l === openFor)); l.setAttribute('aria-controls', 'nav-panel'); }
      else { l.removeAttribute('aria-expanded'); l.removeAttribute('aria-controls'); }
    });
    light(true);
  };
  fine.addEventListener('change', gate);
  // Widths change when the window does and when the web font arrives.
  const again = () => {
    sized = false;
    if (openFor) { size(); panel.classList.add('snap'); clip(secOf(openFor)); void cut.offsetWidth; panel.classList.remove('snap'); }
    light(true);
  };
  addEventListener('resize', again);
  document.fonts?.ready.then(again);
  gate();

  return {
    light,
    shut: () => shut(false, true),
    fill(D, quiz) {
      filled = { D, quiz };
      panel.innerHTML = panelHTML(D, quiz);
      cut = panel.firstElementChild;
      secs = $$('.np-sec', panel);
      sized = false;
      gate();
    },
  };
}

// ---------------------------------------------------------------- leaving

// Runs fn when the element's closing transition is over, so `hidden` can go on after the exit and not cut it
// off. The timer covers a transition that never runs (a tab in the background, nothing to move). The caller
// checks that the thing is still closed: it may have been opened again on the way out.
export function afterExit(el, fn, ms = 450) {
  let done = false;
  let t = 0;
  const end = (e) => {
    if (done || (e && e.target !== el)) return;
    done = true;
    clearTimeout(t);
    el.removeEventListener('transitionend', end);
    fn();
  };
  t = setTimeout(end, ms);
  el.addEventListener('transitionend', end);
}

// ---------------------------------------------------------------- phone menu under a thumb

// Two things a finger expects. Rows show they are pressed the moment they are touched. And the menu can be
// pushed back up: by the handle on its lower edge always, and by a flick up anywhere on it when it has nothing
// to scroll (when it does scroll, a finger moving up is the scroll, and only the handle drags).
export function sheetTouch(sheet, close) {
  let pressed = null;
  const release = () => { pressed?.classList.remove('press'); pressed = null; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  let drag = null;
  let dragged = -1e9;
  sheet.addEventListener('pointerdown', (e) => {
    release();
    pressed = e.target.closest('a, button');
    if (pressed) {
      pressed.classList.add('press');
      pressed.addEventListener('pointerleave', release, { once: true });
    }
    if (e.pointerType === 'mouse' || !sheet.classList.contains('open')) return;
    if (!e.target.closest('.sheet-grip') && !sheet.classList.contains('fits')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, trail: [[e.timeStamp, e.clientY]] };
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!drag.on) {
      // Up, and more up than sideways, before it counts. Anything else is still a tap.
      if (dy > -8 || Math.abs(e.clientX - drag.x) > -dy) return;
      drag.on = true;
      release();
      sheet.classList.add('dragging');
      try { sheet.setPointerCapture(drag.id); } catch (err) { /* the pointer is already gone */ }
    }
    drag.trail.push([e.timeStamp, e.clientY]);
    if (drag.trail.length > 6) drag.trail.shift();
    sheet.style.transform = `translateY(${Math.min(0, dy)}px)`;
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.on) return;
    dragged = e.timeStamp;
    // Speed over the last few moves, in px per ms. Up is negative.
    const [t0, y0] = d.trail[0];
    const v = e.timeStamp > t0 ? (e.clientY - y0) / (e.timeStamp - t0) : 0;
    const far = d.y - e.clientY > sheet.offsetHeight * 0.3;
    // Dropping the inline position and the class in one go lets the transition carry on from under the finger,
    // to closed or back to open.
    sheet.classList.remove('dragging');
    sheet.style.transform = '';
    if (e.type === 'pointerup' && (far || v < -0.35)) close();
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
  // While a finger has the menu the gesture is ours. Left alone, the browser counts a quick lift as a fling of
  // its own and swallows the next tap for up to a second.
  sheet.addEventListener('touchmove', (e) => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false });
  // A drag that ends over a link is not a tap on it.
  sheet.addEventListener('click', (e) => {
    if (e.timeStamp - dragged < 400) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

// ---------------------------------------------------------------- "on this page"

// A page marks the top of each of its sections with an id and data-sec="Short label". Three or more and the
// page gets a bar of jump links under the header. The links are real URLs (#/findings@twss), so a section can
// be shared, but a tap only scrolls: the page isn't drawn again and Back doesn't step through sections.
export function sectionBar(app, route, onLeave) {
  const page = $('.page', app);
  const ids = $$('[data-sec][id]', page).map((n) => n.id);
  if (ids.length < 3 || $('.subnav', page)) return;
  const el = (id) => document.getElementById(id);
  const bar = document.createElement('nav');
  bar.className = 'subnav secbar';
  bar.setAttribute('aria-label', 'On this page');
  // .sec-hl is a second, lit copy of the pills, laid over the first and cut down to the current one. Moving
  // the cut is what slides the highlight from pill to pill, and the words change colour as it passes over them.
  bar.innerHTML = `<div class="wrap"><span class="label">On this page</span><div class="pills scroll">${ids
    .map((id) => `<a class="pill" href="#${route}@${id}">${esc(el(id).dataset.sec)}</a>`).join('')}<div class="sec-hl" aria-hidden="true">${ids
    .map((id) => `<span class="pill">${esc(el(id).dataset.sec)}</span>`).join('')}</div></div></div>`;
  // Sticky only holds for as long as its parent is on screen, so the bar has to sit directly in the page.
  let head = $('.page-head', page);
  while (head && head.parentElement !== page) head = head.parentElement;
  if (head) head.after(bar); else page.prepend(bar);

  const sc = $('.pills', bar);
  const pills = $$('a.pill', bar);
  const hl = $('.sec-hl', bar);
  let lit = false;
  const light = (i, snap) => {
    // Measured on the copy's own pill: it is in the same place as the real one and never lifts on hover.
    const p = hl.children[i];
    if (!p) { hl.classList.remove('show'); lit = false; return; }
    // The first time, and after the pills have changed size, it is put in place. It slides only from pill to pill.
    const jump = snap || !lit;
    hl.classList.toggle('snap', jump);
    hl.style.clipPath = cutTo(hl, p, '999px');
    if (jump) void hl.offsetWidth;
    hl.classList.remove('snap');
    hl.classList.add('show');
    lit = true;
  };
  const fade = () => sc.classList.toggle('at-end', sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 2);
  sc.addEventListener('scroll', fade, { passive: true });

  const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  let cur = -2;
  const spy = () => {
    if (!bar.isConnected) return;
    // The section whose top has passed under the two bars; at the very bottom, the last one, however short.
    // The line sits just below where a jump lands (the page's scroll-padding), so the pill tapped is the pill lit.
    const line = Math.max(bar.getBoundingClientRect().bottom + 24, pad + 16);
    let now = -1;
    ids.forEach((id, i) => {
      const n = el(id);
      if (n && n.offsetParent !== null && n.getBoundingClientRect().top <= line) now = i;
    });
    if (now >= 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
      for (let i = ids.length - 1; i > now; i--) if (el(ids[i])?.offsetParent != null) { now = i; break; }
    }
    if (now === cur) return;
    cur = now;
    pills.forEach((p, i) => {
      p.classList.toggle('on', i === now);
      if (i === now) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
    });
    light(now);
    // On a phone the bar is wider than the screen. Bring the current pill to the middle of it by scrolling the
    // bar itself; scrollIntoView on the pill would move the page as well.
    const p = pills[now];
    if (p) sc.scrollTo({ left: p.offsetLeft - (sc.clientWidth - p.offsetWidth) / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
    fade();
  };
  let tick = 0;
  const onScroll = () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; spy(); }); };
  // The pills change width when the window does and when the web font arrives; the cut is measured again.
  const onResize = () => { onScroll(); light(cur, true); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize);
  onLeave(() => { removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); });
  requestAnimationFrame(() => { spy(); fade(); });
  document.fonts?.ready.then(() => { if (bar.isConnected) light(cur, true); });

  bar.addEventListener('click', (e) => {
    const a = e.target.closest('a.pill');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const n = el(a.getAttribute('href').split('@')[1]);
    if (!n) return;
    e.preventDefault();
    n.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    try { history.replaceState(history.state, '', a.getAttribute('href')); } catch (err) { /* Safari rations replaceState */ }
    // Keyboard and screen-reader users land in the section too, not back in the bar.
    if (!n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
    n.focus({ preventScroll: true });
  });
}

// Arriving at #/page@section: charts above the section are still being drawn and push it down the page, so one
// scroll at load lands short. Follow the section until the page stops growing or the reader starts scrolling.
export function arriveAt(target, page) {
  target.scrollIntoView();
  if (!('ResizeObserver' in window)) return;
  const ro = new ResizeObserver(() => { if (target.isConnected) target.scrollIntoView(); else stop(); });
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  const stop = () => { ro.disconnect(); clearTimeout(t); events.forEach((e) => removeEventListener(e, stop)); };
  const t = setTimeout(stop, 2500);
  events.forEach((e) => addEventListener(e, stop, { passive: true }));
  ro.observe(page);
}

// ---------------------------------------------------------------- next page

// Top-level pages end with the page before and the page after, in the nav's order, so the site can be read
// straight through from a phone without going back up to the menu.
export function tour(app, route) {
  const i = PAGES.findIndex((p) => p.h === `#${route}`);
  if (i < 0) return;
  const prev = PAGES[i - 1] || { h: '#/', name: 'Home' };
  const next = PAGES[i + 1];
  const link = (p, cls, label) => (p ? `<a class="${cls}" href="${p.h}"><small>${label}</small><span>${esc(p.name)}</span></a>` : '<span></span>');
  const nav = document.createElement('nav');
  nav.className = 'wrap tour';
  nav.setAttribute('aria-label', 'More pages');
  nav.innerHTML = `<div class="pager">${link(prev, 'prev', 'Previous')}${link(next, 'next', 'Next')}</div>`;
  $('.page', app).append(nav);
}

// ---------------------------------------------------------------- sticky bars and focus

// A pill in a sticky bar is always on screen, but tabbing onto one makes the browser "scroll it into view" past
// the page's scroll-padding, and the page lurches up most of a screen. Put it back. (A tap or a click doesn't
// do this; only focus from the keyboard or from code scrolls.)
export function steadyBars() {
  let y = 0;
  let at = -1e9;
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') { y = scrollY; at = performance.now(); } }, true);
  document.addEventListener('focusin', (e) => {
    if (performance.now() - at > 100 || !e.target.closest?.('.subnav')) return;
    const back = () => { if (Math.abs(scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' }); };
    back();
    requestAnimationFrame(back);
  });
}

// ---------------------------------------------------------------- back to top

export function toTop(app) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'to-top';
  // Not `hidden`: that would cut it off instead of letting it fade. .show and visibility (in the CSS) keep it
  // out of reach while it is away.
  b.setAttribute('aria-label', 'Back to top');
  b.innerHTML = arrow;
  document.body.append(b);
  let tick = 0;
  const foot = $('.foot');
  const show = () => {
    tick = 0;
    b.classList.toggle('show', scrollY >= innerHeight * 1.5);
    // At the end of the page the button rides up with the footer instead of sitting on its links.
    const over = foot ? innerHeight - foot.getBoundingClientRect().top : 0;
    b.style.bottom = over > 0 ? `${Math.round(over + 12)}px` : '';
  };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(show); }, { passive: true });
  b.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    app.focus({ preventScroll: true });
  });
}
