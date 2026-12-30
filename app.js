/* Builds the page from the SITE object at the top of index.html.
   You shouldn't need to edit this file to change content. */
(function () {
  'use strict';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ORDER = ['research', 'awards', 'travel', 'activities', 'music'].filter(function (k) { return SITE[k] && !SITE[k].hidden; });
  var $ = function (id) { return document.getElementById(id); };

  function link(l) {
    return '<a href="' + l.url + '"' + (/^https?:/.test(l.url) ? ' target="_blank" rel="noopener"' : '') + '>' + l.label + '</a>';
  }
  function each(list, fn) { return list.map(fn).join(''); }

  /* ---------- hero ---------- */
  function hero() {
    var p = SITE.photo, pos = p.x + '% ' + p.y + '%';
    return '<section class="hero"><div class="hero-text"><h1>' + SITE.name + '</h1><p class="lede">' + SITE.lede + '</p>' +
      '<ul class="contact">' + each(SITE.contact, function (c) { return '<li>' + (c.url ? link(c) : c.label) + '</li>'; }) + '</ul></div>' +
      '<div class="photo"><img src="' + p.src + '" alt="' + p.alt + '" style="object-position:' + pos + ';transform:scale(' + p.zoom + ');transform-origin:' + pos + '"></div></section>';
  }

  /* ---------- sections ---------- */
  function awards() {
    var years = SITE.awards.items.some(function (a) { return a.year; });
    return '<table class="awards"><thead class="vh"><tr><th>Award</th><th>Amount</th>' + (years ? '<th>Year</th>' : '') + '</tr></thead><tbody>' +
      each(SITE.awards.items, function (a) {
        return '<tr><td>' + a.title + (a.note ? '<span class="fine">' + a.note + '</span>' : '') + '</td><td>' + a.amount + '</td>' +
          (years ? '<td>' + a.year + '</td>' : '') + '</tr>';
      }) + '</tbody></table>';
  }
  function travel() {
    return '<div class="trips">' + each(SITE.travel.items, function (t) {
      return '<article><h3>' + t.place + '</h3><p>' + link(t.link) + '. ' + t.note + '</p><p class="fine">' + t.when + '</p></article>';
    }) + '</div>';
  }
  function activities() {
    return '<div class="acts">' + each(SITE.activities.items, function (t) {
      return '<article><h3>' + t.title + '</h3><p>' + t.text + '</p>' + (t.dates ? '<p class="fine">' + t.dates + '</p>' : '') + '</article>';
    }) + '</div>';
  }
  function music() {
    var m = SITE.music;
    return '<p class="music-intro">' + m.intro + '</p><ul class="pieces">' + each(m.pieces, function (p) {
      return '<li><cite>' + (p.url ? link({ url: p.url, label: p.title }) : p.title) + '</cite> <span>' + p.artist + '</span></li>';
    }) + '</ul><p>' + link(m.link) + '</p>';
  }

  /* ---------- research, as a tree of particle tracks ---------- */
  function toYears(ym, endOfMonth) {
    var a = ym.split('-').map(Number);
    return a[0] + (a[1] - (endOfMonth ? 0 : 1)) / 12;
  }
  function pretty(ym) { var a = ym.split('-').map(Number); return MONTHS[a[1] - 1] + ' ' + a[0]; }
  var today = new Date(), NOW = today.getFullYear() + today.getMonth() / 12 + today.getDate() / 372;

  function parse(p) {
    var t0 = toYears(p.start), t1 = p.end ? toYears(p.end, true) : Infinity;
    return { p: p, t0: t0, t1: t1, future: t0 > NOW, when: p.dates || pretty(p.start) + ' to ' + (p.end ? pretty(p.end) : 'now') };
  }
  // Newest first; projects that start together keep the order they have in SITE. The trunk is always last.
  var trunk = parse(SITE.research.trunk);
  var nodes = SITE.research.items.map(parse).sort(function (a, b) { return b.t0 - a.t0; }).concat(trunk);

  // Lanes: the trunk is lane 0. Working upward, each project takes the first lane that is clear.
  var lanes = [Infinity];
  trunk.lane = 0;
  nodes.slice(0, -1).reverse().forEach(function (q) {
    var i = 1;
    while (lanes[i] !== undefined && lanes[i] > q.t0 - 0.05) i++;
    q.lane = i;
    lanes[i] = q.t1 === Infinity ? NOW : q.t1;   // ongoing tracks stop at "Now", so a future one can reuse the lane
  });

  function research() {
    var marked = false;
    return '<div class="tracks"><svg aria-hidden="true"></svg><ol>' + each(nodes, function (q, i) {
      var p = q.p, now = !q.future && !marked ? (marked = true, '<li class="now"><span>Now</span></li>') : '';
      return now + '<li class="node' + (q.future ? ' upcoming' : '') + (q === trunk ? ' root' : '') + '" data-i="' + i + '">' +
        (q.future ? '<p class="soon">Upcoming, ' + q.when.charAt(0).toLowerCase() + q.when.slice(1) + '</p>' : '') +
        '<h3>' + p.title + '</h3>' + (p.summary ? '<p class="summary">' + p.summary + '</p>' : '') +
        (p.thesis ? '<p class="thesis">Thesis: <cite>' + p.thesis + '</cite></p>' : '') +
        (p.talk ? '<p class="talk">Talk: ' + link(p.talk) + '</p>' : '') +
        '<p class="fine">' + p.venue + (q.future ? '' : '<br>' + q.when) +
        each(p.links || [], function (l) { return ' &nbsp; ' + link(l); }) + '</p></li>';
    }) + '</ol></div>';
  }

  function initTracks() {
    var box = document.querySelector('.tracks'), svg = box.querySelector('svg');
    var els = [].slice.call(box.querySelectorAll('.node')), nowEl = box.querySelector('.now');

    function draw() {
      var top = box.getBoundingClientRect().top, step = parseFloat(getComputedStyle(box).getPropertyValue('--step'));
      var X = function (lane) { return 7 + lane * step; }, width = X(lanes.length - 1) + 7;
      box.style.setProperty('--w', width + 'px');
      var anchors = els.map(function (el, i) {
        var h = el.querySelector('h3');
        nodes[i].y = h.getBoundingClientRect().top - top + parseFloat(getComputedStyle(h).lineHeight) / 2;
        return [nodes[i].t0, nodes[i].y];
      });
      var n = nowEl.getBoundingClientRect(), yNow = n.top - top + n.height / 2;
      anchors.push([NOW, yNow]);
      anchors.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
      function Y(t) {   // height of any date, interpolated between the entries around it
        for (var i = 1; i < anchors.length; i++) {
          var a = anchors[i - 1], b = anchors[i];
          if (t <= b[0]) return a[1] + (b[1] - a[1]) * (t - a[0]) / ((b[0] - a[0]) || 1);
        }
        return 0;
      }
      svg.setAttribute('width', width); svg.setAttribute('height', box.clientHeight);
      svg.innerHTML = each(nodes, function (q, i) {
        var x = X(q.lane), bend = 30 + q.lane * 8, x0 = X(0), done = q.t1 <= NOW;
        var end = q.future ? Math.max(0, q.y - 44) : done ? Y(q.t1) : yNow;
        var from = q === trunk ? 'M' + x + ' ' + q.y :
          'M' + x0 + ' ' + (q.y + bend) + 'C' + x0 + ' ' + (q.y + bend * .35) + ' ' + x + ' ' + (q.y + bend * .65) + ' ' + x + ' ' + q.y;
        return '<g data-i="' + i + '" class="' + (q === trunk ? 'root' : q.future ? 'soon' : '') + '">' +
          '<path class="leader" d="M' + (x + 8) + ' ' + q.y + 'H' + width + '"/>' +
          '<path class="' + (q.future ? 'dashed"' : 'solid" pathLength="1"') + ' d="' + from + 'V' + end + '"/>' +
          (q === trunk && nodes[0].future ? '<path class="dashed" d="M' + x + ' ' + yNow + 'V0"/>' : '') +
          (done ? '<path d="M' + (x - 5) + ' ' + end + 'h10"/>' : '') +
          '<circle cx="' + x + '" cy="' + q.y + '" r="4.5"/></g>';
      });
    }
    draw();
    new ResizeObserver(draw).observe(box);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);

    function focus(i) {
      box.classList.toggle('focused', i !== null);
      box.querySelectorAll('.node, g').forEach(function (e) { e.classList.toggle('on', e.dataset.i === i); });
    }
    box.addEventListener('pointerover', function (e) {
      var hit = e.target.closest('.node, g'); focus(hit ? hit.dataset.i : null);
    });
    box.addEventListener('pointerleave', function () { focus(null); });

    // Draw the tracks once, the first time they come into view.
    var seen = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { box.classList.add('drawn'); seen.disconnect(); }
    }, { threshold: 0.1 });
    seen.observe(box);
  }

  /* ---------- build ---------- */
  var BODY = { research: research, awards: awards, travel: travel, activities: activities, music: music };
  $('nav').innerHTML = each(ORDER, function (k) { return '<a href="#' + k + '">' + SITE[k].heading + '</a>'; });
  $('main').innerHTML = hero() + each(ORDER, function (k) {
    return '<section class="block" id="' + k + '" aria-labelledby="' + k + '-h"><h2 id="' + k + '-h">' + SITE[k].heading + '</h2><div>' + BODY[k]() + '</div></section>';
  });
  $('footer').innerHTML = '<p>© ' + today.getFullYear() + ' ' + SITE.name + '</p>';
  initTracks();
  if (location.hash && $(location.hash.slice(1))) $(location.hash.slice(1)).scrollIntoView();

  /* ---------- highlight the current section in the nav ---------- */
  var navLinks = document.querySelectorAll('#nav a'), ticking = false, clicked = '';
  function spy() {
    ticking = false;
    var current = '';
    ORDER.forEach(function (k) { if ($(k).getBoundingClientRect().top <= innerHeight * 0.4) current = k; });
    if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = ORDER[ORDER.length - 1];
    current = clicked || current;   // a clicked link stays lit until the reader scrolls on
    navLinks.forEach(function (a) {
      if (a.hash === '#' + current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  addEventListener('resize', spy);
  navLinks.forEach(function (a) { a.addEventListener('click', function () { clicked = a.hash.slice(1); spy(); }); });
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (ev) { addEventListener(ev, function () { clicked = ''; }, { passive: true }); });
  spy();

  /* ---------- light / dark ---------- */
  var root = document.documentElement, btn = $('theme-toggle');
  function sync() {
    var label = 'Switch to ' + (root.dataset.theme === 'dark' ? 'light' : 'dark') + ' mode';
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }
  btn.addEventListener('click', function () {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    sync();
  });
  sync();
})();
