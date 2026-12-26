/* Zelda: Tears of the Kingdom 100% guide. Plain JS, no build step.
   All guide content lives in data.json; this file only draws it and keeps your ticks.
   Everything from data.json goes through esc() (or mark(), which escapes) before it reaches the page. */
(function () {
  'use strict';

  var KEY = 'totk-100-v1';               // ticks, open/closed groups, filters
  var SUMMARY_KEY = 'totk-100-summary';  // { done, total, pct } for the guides home page
  var BACKUP_APP = 'totk-100';           // marks backup files from this guide
  var DEFAULTS = { spoilers: false, region: '', kind: '', remaining: false, tab: 'home' };

  var data = null;
  var byId = Object.create(null);       // id -> entry or chapter (no inherited keys)
  var homeCat = Object.create(null);    // id -> id of the category that defines it
  var catIds = Object.create(null);     // category id -> counted ids
  var groupIds = Object.create(null);   // group id -> counted ids
  var chapterIds = Object.create(null); // chapter id -> counted ids in its collect list
  var allIds = [];                      // every counted id, once
  var mapIds = [];                      // the ones the in-game map % counts
  var canStore = true;
  var badSave = false;                  // a save existed but couldn't be read (a copy is kept)
  var query = '';
  var revealed = Object.create(null);   // spoilers opened this visit

  var store = load();

  // ---------- storage (always guarded: Private Browsing can throw) ----------
  function load() {
    var s = { checked: {}, stamps: {}, open: {}, settings: Object.assign({}, DEFAULTS) };
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { canStore = false; return s; }
    if (!raw) return s;
    try {
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (isObj(p.checked)) s.checked = p.checked;
        if (isObj(p.stamps)) s.stamps = p.stamps;
        if (isObj(p.open)) s.open = p.open;
        if (isObj(p.settings)) Object.assign(s.settings, p.settings);
      }
    } catch (e) {
      // Keep the unreadable copy instead of letting the next save overwrite it.
      badSave = true;
      console.warn('TotK: saved progress could not be read; started fresh. A copy is in ' + KEY + '-unreadable.', e);
      try { localStorage.setItem(KEY + '-unreadable', raw); } catch (e2) { console.warn('TotK: could not keep the unreadable copy', e2); }
    }
    return s;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, checked: store.checked, stamps: store.stamps, open: store.open, settings: store.settings }));
      canStore = true;
    } catch (e) {
      canStore = false;
    }
    var n = document.getElementById('storageNotice');
    if (n) n.hidden = canStore && !badSave;
  }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  // ---------- small helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) { return /^https:\/\//i.test(String(u || '')) ? String(u) : '#'; }
  function on(id) { return !!store.checked[id]; }
  function counts(e) { return !!e && !e.note && e.count !== false; }
  function pct(d, t) { return t ? Math.round((d / t) * 100) : 0; }
  function tally(ids) {
    var d = 0;
    for (var i = 0; i < ids.length; i++) if (store.checked[ids[i]]) d++;
    return { done: d, total: ids.length };
  }
  function uniq(a) { var seen = {}; return a.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }); }
  function cat(id) { for (var i = 0; i < data.categories.length; i++) if (data.categories[i].id === id) return data.categories[i]; return null; }
  function walkCat() { return data.categories.filter(function (c) { return c.walk; })[0] || null; }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // The filter buttons in index.html use these keys: "map" is what the map % counts, the rest are map layers.
  var KINDS = { map: 1, Sky: 1, Surface: 1, Depths: 1 };
  var OPEN_ALL_UP_TO = 60;   // a filter opens every group by itself when it leaves this many entries or fewer
  var SEARCH_LIMIT = 40;     // search results drawn per section

  // Line icons for the tabs and section headers (data.json names them by key).
  var ICONS = {
    home: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    story: '<path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M17 8h2v12"/><path d="M8.5 9h5M8.5 12.5h5"/>',
    shrine: '<path d="M4 20h16M6.5 20c0-7 1.5-12 5.5-16 4 4 5.5 9 5.5 16"/><path d="M10 20v-4.5a2 2 0 0 1 4 0V20"/><path d="M12 9v1.5"/>',
    orb: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5c2.8 1.6 2.8 7.4 0 9-2.8-1.6-2.8-7.4 0-9z"/>',
    quest: '<path d="M6 4.5h12v15l-6-3.5-6 3.5z"/><path d="M12 7.8v3.7M12 13.6h.01"/>',
    korok: '<path d="M12 20c-4.5 0-7-3-7-6.5C5 8.5 9 6 19 4.5 19.5 13.5 17.5 20 12 20z"/><path d="M8 17c2-4 4.5-6.5 7.5-8.5"/>',
    map: '<path d="m4 6.5 5-2 6 2 5-2v13l-5 2-6-2-5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    memory: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m4.5 16.5 4.5-5 3.5 3.5 2.5-2.5 4.5 4"/><circle cx="15.5" cy="9" r="1.3"/>',
    lightroot: '<path d="M12 21v-7M12 14c-1-3-4-3.5-4-6.5a4 4 0 0 1 8 0c0 3-3 3.5-4 6.5z"/><path d="M12 21c-1.5-2-4-2.5-6.5-2.5M12 21c1.5-2 4-2.5 6.5-2.5"/><path d="M4 8.5h1M19 8.5h1M12 1.800v.7"/>',
    adventure: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    cave: '<path d="M3 20 7 8l4-4 5 3 5 13z"/><path d="M9 20v-4a3 3 0 0 1 6 0v4"/>',
    pot: '<path d="M4 10h16M5.5 10v5a5 5 0 0 0 5 5h3a5 5 0 0 0 5-5v-5"/><path d="M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3"/>',
    chest: '<path d="M4 11V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M4 11h16v8H4z"/><path d="M10.5 11v3h3v-3"/>',
    book: '<path d="M12 6.5c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2z"/><path d="M12 6.5v13"/>',
    armor: '<path d="M8.5 4 4 7l1.5 4L8 10v10h8V10l2.5 1L20 7l-4.5-3a3.5 3.5 0 0 1-7 0z"/>',
    boss: '<path d="M5 9 4 4l4 2.5a9 9 0 0 1 8 0L20 4l-1 5c1 5-1.5 11-7 11S4 14 5 9z"/><path d="M8.5 12h2M13.5 12h2M9.5 16h5"/>',
    extras: '<path d="m12 4 2.3 4.9 5.2.7-3.8 3.7.9 5.3-4.6-2.6-4.6 2.6.9-5.3L4.5 9.6l5.2-.7z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01"/>',
    dot: '<circle cx="12" cy="12" r="4"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.dot) + '</svg>'; }
  var TICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17 19 7"/></svg>';
  var CHEV_SVG = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  // ---------- index the data ----------
  function index(d) {
    data = d;
    // Pass 1: everything that has its own id.
    d.categories.forEach(function (c) {
      catIds[c.id] = [];
      (c.walk || []).forEach(function (ch) {
        ch.chapter = true;
        byId[ch.id] = ch; homeCat[ch.id] = c.id;
        catIds[c.id].push(ch.id);
      });
      (c.groups || []).forEach(function (g) {
        g.entries.forEach(function (e) {
          if (e.ref || !e.id) return;
          byId[e.id] = e; homeCat[e.id] = c.id;
        });
      });
    });
    // Pass 2: refs (one item shown in several sections, ticked once).
    d.categories.forEach(function (c) {
      (c.groups || []).forEach(function (g) {
        var ids = [];
        g.entries.forEach(function (x) {
          var e = x.ref ? byId[x.ref] : x;
          if (x.ref && !e) console.warn('TotK data: unknown ref ' + x.ref);
          if (counts(e)) ids.push(e.id);
        });
        groupIds[g.id] = ids;
        catIds[c.id] = catIds[c.id].concat(ids);
      });
      (c.walk || []).forEach(function (ch) {
        chapterIds[ch.id] = (ch.collect || []).filter(function (id) { return counts(byId[id]); });
      });
      catIds[c.id] = uniq(catIds[c.id]);
    });
    var all = [];
    Object.keys(catIds).forEach(function (k) { all = all.concat(catIds[k]); });
    allIds = uniq(all);
    mapIds = allIds.filter(function (id) { return byId[id].map; });
  }
  // Korok puzzles share their instructions (data.puzzles); each Korok only stores its own hint.
  function offSurface(e) { return e.layer === 'Sky' || e.layer === 'Depths'; }
  function puzzleOf(e) { return (e.puzzle && data.puzzles[e.puzzle]) || null; }
  function entriesOf(g) { return g.entries.map(function (x) { return x.ref ? byId[x.ref] : x; }).filter(Boolean); }

  // ---------- filters and search ----------
  // Most entries sit in one region. An entry found in several can list them all (areas).
  function inArea(e, area) { return e.area === area || (!!e.areas && e.areas.indexOf(area) !== -1); }
  function inRegion(e) {
    var r = store.settings.region;
    return !r || inArea(e, r);
  }
  function inKind(e) {
    var k = store.settings.kind;
    return !KINDS[k] || (k === 'map' ? !!e.map : e.layer === k);
  }
  function stillToDo(e) {
    if (!store.settings.remaining) return true;
    if (!counts(e)) return false;
    return !on(e.id);
  }
  function visible(e) { return inRegion(e) && inKind(e) && stillToDo(e); }
  function filterCount() {
    var s = store.settings;
    return (s.region ? 1 : 0) + (KINDS[s.kind] ? 1 : 0) + (s.remaining ? 1 : 0);
  }
  function words() { return query.toLowerCase().split(/\s+/).filter(Boolean); }
  var hay = Object.create(null); // id -> searchable text, built on first search
  function haystack(e) {
    if (e.id && hay[e.id]) return hay[e.id];
    var p = puzzleOf(e);
    var parts = [e.name, e.how, e.area, e.place, e.needs, e.conflict, e.reward, e.giver, e.effect, e.num];
    (e.gets || []).forEach(function (x) { parts.push(x); });
    if (p) parts.push(p.name, p.how);
    if (offSurface(e)) parts.push(e.layer);
    var text = parts.filter(function (x) { return x != null && x !== ''; }).join(' ').toLowerCase();
    if (e.id) hay[e.id] = text;
    return text;
  }
  function matches(e) {
    var w = words(); if (!w.length) return true;
    var h = haystack(e);
    return w.every(function (x) { return h.indexOf(x) !== -1; });
  }
  // Escapes text and wraps search words in <mark>.
  function mark(text) {
    text = String(text == null ? '' : text);
    var w = words();
    if (!w.length) return esc(text);
    var low = text.toLowerCase(), hit = new Array(text.length);
    w.forEach(function (x) {
      for (var i = low.indexOf(x); i !== -1; i = low.indexOf(x, i + x.length)) {
        for (var j = i; j < i + x.length; j++) hit[j] = true;
      }
    });
    var out = '', open = false;
    for (var n = 0; n < text.length; n++) {
      if (hit[n] && !open) { out += '<mark>'; open = true; }
      if (!hit[n] && open) { out += '</mark>'; open = false; }
      out += esc(text.charAt(n));
    }
    return out + (open ? '</mark>' : '');
  }

  // ---------- pieces ----------
  function tickBtn(id, label) {
    var yes = on(id);
    return '<button type="button" class="tick" role="checkbox" data-tick="' + esc(id) + '" aria-checked="' + yes +
      '" aria-label="' + esc((yes ? 'Done: ' : 'Mark done: ') + label) + '"><span class="box">' + TICK_SVG + '</span></button>';
  }
  function chips(e, withArea) {
    var c = [];
    var p = puzzleOf(e);
    if (e.num != null) c.push('<span class="chip">' + (/^\d/.test(e.num) ? '#' : '') + esc(e.num) + '</span>');
    if (p) c.push('<span class="chip puzzle">' + mark(p.name) + '</span>');
    if (offSurface(e)) c.push('<span class="chip layer-' + (e.layer === 'Sky' ? 'sky' : 'depths') + '">' + esc(e.layer) + '</span>');
    if (e.count === false) c.push('<span class="chip optional">Not counted</span>');
    if (e.status === 'unverified') c.push('<span class="chip warn">1 source</span>');
    if (withArea && e.area && e.area !== 'Anywhere' && !(e.areas && e.areas.length > 1)) c.push('<span class="chip">' + esc(e.area) + '</span>');
    return c.length ? '<div class="chips">' + c.join('') + '</div>' : '';
  }
  function srcLinks(keys) {
    var seen = {};
    return (keys || []).map(function (k) {
      var s = data.sources[k];
      if (!s || seen[s.url]) return '';
      seen[s.url] = 1;
      return '<a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener" title="' + esc(s.name) + '">' + esc(s.short || s.name) + '</a>';
    }).filter(Boolean).join(' · ');
  }
  function moreBox(e) {
    if (e.conflict) {
      return '<details class="more differ"><summary>Sources differ</summary><p>' + mark(e.conflict) + '</p>' +
        '<p class="src-list">Sources: ' + srcLinks(e.src) + '</p></details>';
    }
    return '<details class="more"><summary>Sources</summary><p class="src-list">' + srcLinks(e.src) + '</p></details>';
  }
  function spoilerBox(text, key) {
    var open = !!revealed[key];
    return '<button type="button" class="spoiler' + (open ? ' shown' : '') + '" data-spoiler="' + esc(key) + '" aria-expanded="' + open + '">' +
      '<span class="spoiler-label">Spoiler <span class="hint">(tap to ' + (open ? 'hide' : 'show') + ')</span></span>' +
      '<span class="spoiler-text"' + (open ? '' : ' aria-hidden="true"') + '>' + esc(text) + '</span></button>';
  }
  // Opens the exact spot on an outside map site (needs internet).
  function mapLink(e) {
    if (!Array.isArray(e.pos)) return '';
    var url = String(data.mapUrl || '').replace('{x}', Number(e.pos[0]) || 0).replace('{z}', Number(e.pos[1]) || 0)
      .replace('{layer}', offSurface(e) ? e.layer : 'Surface');
    return '<a class="map-link" href="' + esc(safeUrl(url)) + '" target="_blank" rel="noopener" aria-label="' + esc('See ' + e.name + ' on the map') + '">See on map</a>';
  }
  // The numbers the Purah Pad shows: east, north, height. data.json keeps north as minus z.
  function coords(e) {
    if (!Array.isArray(e.pos)) return '';
    var n = [e.pos[0], -e.pos[1]].concat(e.pos.slice(2)).map(function (x) {
      x = Math.round(Number(x) || 0);
      return (x < 0 ? '-' : '') + ('000' + Math.abs(x)).slice(-4);
    });
    return '<span class="coords">' + esc(n.join(', ')) + '</span>';
  }
  function lines(e) {
    var h = '';
    var where = [e.place ? mark(e.place) : '', coords(e), mapLink(e)].filter(Boolean);
    if (where.length) h += '<p class="line"><b>Where:</b> ' + where.join(' · ') + '</p>';
    if (e.giver) h += '<p class="line"><b>From:</b> ' + mark(e.giver) + '</p>';
    if (e.needs) h += '<p class="line"><b>Needs:</b> ' + mark(e.needs) + '</p>';
    if (e.effect) h += '<p class="line"><b>Effect:</b> ' + mark(e.effect) + '</p>';
    if (e.reward) h += '<p class="line"><b>Reward:</b> ' + mark(e.reward) + '</p>';
    return h;
  }
  function itemHTML(e, opt) {
    opt = opt || {};
    if (e.note) {
      return '<div class="note"><div class="item-name">' + mark(e.name) + '</div><p class="how">' + mark(e.how) + '</p>' +
        (e.src ? moreBox(e) : '') + '</div>';
    }
    var done = counts(e) && on(e.id), p = puzzleOf(e);
    return '<div class="item' + (done ? ' done' : '') + '" data-id="' + esc(e.id) + '">' +
      (counts(e) ? tickBtn(e.id, e.name) : '<span class="tick off" aria-hidden="true"><span class="box"></span></span>') +
      '<div class="item-body">' +
      (opt.from ? '<div class="from">' + esc(opt.from) + '</div>' : '') +
      '<div class="item-name">' + mark(e.name) + '</div>' +
      chips(e, opt.area !== false) +
      (p ? '<p class="how">' + mark(p.how) + '</p>' : '') +
      (e.how ? '<p class="how">' + (p ? '<b>Hint:</b> ' : '') + mark(e.how) + '</p>' : '') +
      lines(e) +
      (e.spoiler ? spoilerBox(e.spoiler, e.id) : '') +
      moreBox(e) +
      '</div></div>';
  }
  function meter(key, t) {
    return '<div class="meter"><div class="meter-bar"><span data-bar="' + esc(key) + '" style="width:' + pct(t.done, t.total) + '%"></span></div>' +
      '<span class="meter-num" data-num="' + esc(key) + '">' + t.done + ' / ' + t.total + '</span></div>';
  }
  function sourcesBox(c) {
    return '<details class="src-box"><summary>Sources for this section</summary><ul>' +
      (c.src || []).map(function (k) {
        var s = data.sources[k];
        return s ? '<li><a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a></li>' : '';
      }).join('') + '</ul></details>';
  }
  // ---------- views ----------
  function draw() {
    refreshChrome();
    var view = $('#view');
    if (query.trim()) { view.innerHTML = searchView(); afterDraw(); return; }
    var tab = store.settings.tab, html;
    if (tab === 'home') html = homeView();
    else if (tab === 'info') html = infoView();
    else {
      var c = cat(tab);
      if (!c) { store.settings.tab = 'home'; html = homeView(); }
      else html = c.walk ? walkView(c) : categoryView(c);
    }
    view.innerHTML = html;
    afterDraw();
  }
  function afterDraw() {
    refreshMeters();
    if (store.settings.tab === 'info' && !query.trim()) wireInfo();
  }

  // The map % the game shows. An entry's "map" is how many map marks it fills in
  // (a cave with two ways in counts twice, a big region can show its name three times).
  function mapText() {
    var done = 0, total = 0;
    mapIds.forEach(function (id) { var n = byId[id].map; total += n; if (on(id)) done += n; });
    return (total ? done / total * 100 : 0).toFixed(2) + '% (' + done + ' / ' + total + ')';
  }
  function homeView() {
    var t = tally(allIds), w = walkCat();
    var h = '<section class="hero"><div class="hero-top"><h1>Overall</h1><span class="hero-pct" data-pct="all">' + pct(t.done, t.total) + '%</span></div>' +
      meter('all', t) +
      '<p class="muted small">Every checklist item in every section, counted once. ' + esc(data.meta.scope || '') + '</p>' +
      '<p class="map-line">In-game map: <b data-map>' + mapText() + '</b></p>' +
      '<p class="muted small">Shrines, Lightroots, Koroks, caves, wells and every named place. The game shows this number on the map after you finish the story.</p></section>';
    var next = w ? w.walk.filter(function (ch) { return !on(ch.id); })[0] : null;
    if (next) {
      h += '<button type="button" class="next" data-chapter="' + esc(next.id) + '"><div class="kicker">Next in the story</div>' +
        '<div class="title">' + (w.walk.indexOf(next) + 1) + '. ' + esc(next.name) + '</div><div class="muted small">' + esc(next.area) + '</div></button>';
    }
    h += '<div class="cards">';
    data.categories.forEach(function (c) {
      var ct = tally(catIds[c.id]);
      h += '<button type="button" class="card-btn' + (ct.total && ct.done === ct.total ? ' complete' : '') + '" data-tab="' + esc(c.id) + '">' +
        icon(c.icon) + '<span class="card-title">' + esc(c.title) + '</span>' + meter('cat:' + c.id, ct) + '</button>';
    });
    h += '<button type="button" class="card-btn" data-tab="info">' + icon('info') + '<span class="card-title">Settings, backup and sources</span>' +
      '<span class="muted small">Unverified list, settings, backup</span></button></div>';
    return h;
  }

  function groupRows(c, g, list) {
    return list.map(function (e) {
      var from = homeCat[e.id] && homeCat[e.id] !== c.id ? cat(homeCat[e.id]).short : '';
      return itemHTML(e, { from: from, area: e.area !== g.title });
    }).join('');
  }
  // Closed groups hold no rows (there are 900 Koroks). Opening one draws them.
  function fillGroup(d) {
    var body = d.querySelector('.group-body[data-empty]'), c = cat(store.settings.tab);
    if (!body || !c || !c.groups) return;
    var g = c.groups.filter(function (x) { return x.id === d.getAttribute('data-group'); })[0];
    if (!g) return;
    body.innerHTML = groupRows(c, g, entriesOf(g).filter(visible));
    body.removeAttribute('data-empty');
  }
  function categoryView(c) {
    var h = '<div class="head"><h1>' + icon(c.icon) + esc(c.title) + '</h1><p class="intro">' + esc(c.intro) + '</p>' +
      meter('cat:' + c.id, tally(catIds[c.id])) + sourcesBox(c) + '</div>';
    var filtering = filterCount() > 0;
    var groups = c.groups.map(function (g) { return { g: g, list: entriesOf(g).filter(visible) }; }).filter(function (x) { return x.list.length; });
    var left = groups.reduce(function (n, x) { return n + x.list.length; }, 0);
    var auto = filtering && (groups.length === 1 || left <= OPEN_ALL_UP_TO);
    groups.forEach(function (x) {
      var g = x.g, gt = tally(groupIds[g.id]);
      var key = c.id + ':' + g.id;
      var saved = store.open[key] !== undefined ? store.open[key] : c.groups.length <= 2;
      var open = saved || auto;
      h += '<details class="group' + (gt.total && gt.done === gt.total ? ' complete' : '') + '" data-group="' + esc(g.id) + '" data-open-key="' + esc(key) + '"' + (open ? ' open' : '') + (open && !saved ? ' data-auto' : '') + '>' +
        '<summary><div class="sum"><div class="group-name"><h2>' + esc(g.title) + '</h2>' +
        (gt.total ? '<div class="group-meter">' + '<div class="meter-bar"><span data-bar="group:' + esc(g.id) + '" style="width:' + pct(gt.done, gt.total) + '%"></span></div>' +
          '<span class="meter-num" data-num="group:' + esc(g.id) + '">' + gt.done + ' / ' + gt.total + '</span></div>' : '') +
        '</div>' + CHEV_SVG + '</div></summary><div class="group-body"' + (open ? '' : ' data-empty') + '>' + (open ? groupRows(c, g, x.list) : '') + '</div></details>';
    });
    if (!groups.length) h += '<p class="empty">Nothing matches the filters.' + (store.settings.remaining ? ' You may have finished everything here.' : '') + '</p>';
    return h;
  }

  function walkView(c) {
    var h = '<div class="head"><h1>' + icon(c.icon) + esc(c.title) + '</h1><p class="intro">' + esc(c.intro) + '</p>' +
      meter('cat:' + c.id, tally(catIds[c.id])) + sourcesBox(c) + '</div>';
    var shown = 0;
    c.walk.forEach(function (ch, i) {
      if (!visible(ch)) return;
      shown++;
      h += chapterHTML(ch, i + 1);
    });
    if (!shown) h += '<p class="empty">No chapters match the filters.</p>';
    return h;
  }
  // Per-section counts for one region, as buttons that open that section filtered to the region.
  function regionJumps(area) {
    var out = [];
    data.categories.forEach(function (c) {
      if (c.walk) return;
      var ids = catIds[c.id].filter(function (id) { return inArea(byId[id], area); });
      if (!ids.length) return;
      var t = tally(ids);
      out.push('<button type="button" class="jump' + (t.done === t.total ? ' complete' : '') + '" data-jump="' + esc(c.id) + '" data-area="' + esc(area) + '">' +
        esc(c.short) + ' <b>' + t.done + '/' + t.total + '</b></button>');
    });
    return out.length ? '<h3 class="sub-head">In ' + esc(area) + '</h3><div class="jumps">' + out.join('') + '</div>' : '';
  }
  function chapterHTML(ch, n) {
    var ct = tally(chapterIds[ch.id]);
    var key = 'walk:' + ch.id;
    var list = (ch.collect || []).map(function (id) { return byId[id]; }).filter(function (e) { return e && inKind(e) && stillToDo(e); });
    return '<details class="chapter' + (on(ch.id) ? ' done' : '') + (ct.total && ct.done === ct.total ? ' complete' : '') + '" id="ch-' + esc(ch.id) + '" data-open-key="' + esc(key) + '"' + (store.open[key] ? ' open' : '') + '>' +
      '<summary><div class="sum">' + tickBtn(ch.id, 'chapter ' + n + ', ' + ch.name) +
      '<div class="ch-head"><span class="ch-num">' + n + '</span><span class="ch-name">' + mark(ch.name) + '</span>' +
      '<span class="ch-sub">' + esc(ch.area) + (ct.total ? ' · <span data-num="ch:' + esc(ch.id) + '">' + ct.done + ' / ' + ct.total + '</span> collected' : '') + '</span></div>' +
      CHEV_SVG + '</div></summary>' +
      '<div class="ch-body">' + chips(ch, false) +
      '<p class="how">' + mark(ch.how) + '</p>' + lines(ch) +
      (ch.gets && ch.gets.length ? '<div class="gets"><span class="label">You get</span>' + ch.gets.map(function (g) { return '<span class="got">' + mark(g) + '</span>'; }).join('') + '</div>' : '') +
      (ch.spoiler ? spoilerBox(ch.spoiler, ch.id) : '') +
      (list.length ? '<h3 class="sub-head">Collect in this chapter</h3><div class="collect">' +
        list.map(function (e) { return itemHTML(e, { from: cat(homeCat[e.id]).short, area: e.area !== ch.area }); }).join('') + '</div>' : '') +
      (ch.regionLinks ? regionJumps(ch.area) : '') +
      moreBox(ch) + '</div></details>';
  }

  function searchView() {
    var h = '<div class="head"><h1>Search</h1><p class="intro">Results for \u201c' + esc(query.trim()) + '\u201d' + (filterCount() ? ' (filters on)' : '') + '</p></div>';
    var total = 0;
    data.categories.forEach(function (c) {
      var list = [];
      if (c.walk) list = c.walk.filter(function (ch) { return visible(ch) && matches(ch); });
      else c.groups.forEach(function (g) {
        g.entries.forEach(function (x) { if (!x.ref && visible(x) && matches(x)) list.push(x); }); // refs show where they're defined
      });
      if (!list.length) return;
      total += list.length;
      h += '<h2 class="result-head">' + icon(c.icon) + esc(c.title) + ' (' + list.length + ')</h2>';
      if (c.walk) h += list.map(function (ch) { return chapterHTML(ch, c.walk.indexOf(ch) + 1); }).join('');
      else h += '<div class="list">' + list.slice(0, SEARCH_LIMIT).map(function (e) { return itemHTML(e); }).join('') + '</div>' +
        (list.length > SEARCH_LIMIT ? '<p class="empty">Showing the first ' + SEARCH_LIMIT + ' of ' + list.length + '. Add a word, or pick a region in Filter, to narrow it down.</p>' : '');
    });
    if (!total) h += '<p class="empty">No matches. Try fewer words, or check the filters.</p>';
    return h;
  }

  function infoView() {
    var unverified = [], differ = [];
    Object.keys(byId).forEach(function (id) {
      var e = byId[id];
      if (e.status === 'unverified') unverified.push(e);
      else if (e.conflict) differ.push(e);
    });
    data.categories.forEach(function (c) {
      (c.groups || []).forEach(function (g) { g.entries.forEach(function (x) { if (x.note && x.conflict) differ.push(x); }); });
    });
    function row(e) {
      var c = homeCat[e.id] ? cat(homeCat[e.id]) : null;
      return '<li><span class="where">' + esc(c ? c.title : 'Note') + (e.area ? ' · ' + esc(e.area) : '') + '</span><br><b>' + esc(e.name) + '</b>' +
        (e.conflict ? '<br>' + esc(e.conflict) : '') + '<br><span class="muted">Sources: ' + srcLinks(e.src) + '</span></li>';
    }
    var t = tally(allIds);
    return '<div class="head"><h1>' + icon('info') + 'Settings, backup and sources</h1></div>' +

      '<section class="panel"><h2>Settings</h2>' +
      '<div class="setting"><span>Always show spoilers<br><span class="muted small">Otherwise story beats and battle tips stay blurred until tapped.</span></span>' +
      '<label class="toggle"><input type="checkbox" id="spoilerChk"' + (store.settings.spoilers ? ' checked' : '') + '><span class="toggle-track" aria-hidden="true"><span class="toggle-knob"></span></span><span class="sr-only">Always show spoilers</span></label></div></section>' +

      '<section class="panel"><h2>Back up your progress</h2>' +
      '<p class="muted small">Saved on this device (' + t.done + ' of ' + t.total + ' ticked), and to your Google account when sync is on. Use Menu, Export backup now and then, especially before clearing Safari data.</p>' +
      '<details class="more"><summary>Copy and paste a backup instead</summary>' +
      '<p class="small muted">Handy when file downloads misbehave in the Home Screen app.</p>' +
      '<textarea id="backupText" spellcheck="false" aria-label="Backup text"></textarea>' +
      '<div class="buttons"><button type="button" class="btn" id="copyBackup">Copy my backup</button><button type="button" class="btn" id="pasteBackup">Load pasted backup</button></div></details>' +
      '<div class="buttons"><button type="button" class="btn danger" id="resetAll">Reset all progress</button></div></section>' +

      '<section class="panel"><h2>Add to Home Screen (iPhone)</h2><ol class="steps">' +
      '<li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b> (the square with an arrow).</li>' +
      '<li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open it once while online. After that it works offline.</li></ol></section>' +

      '<section class="panel"><h2>Unverified (' + unverified.length + ')</h2>' +
      '<p class="muted small">Only one source could be found for these, so treat them with care. Nothing was guessed.</p>' +
      '<ul class="report">' + unverified.map(row).join('') + '</ul></section>' +

      '<section class="panel"><h2>Where sources differ (' + differ.length + ')</h2>' +
      '<p class="muted small">At least two sources agree on these, but a detail (exact spot, count, cost, reward) differs between them.</p>' +
      '<details class="more"><summary>Show all ' + differ.length + '</summary><ul class="report">' + differ.map(row).join('') + '</ul></details></section>' +

      '<section class="panel"><h2>All sources</h2><p class="muted small">' + esc(data.meta.sourcesNote || '') + '</p><ul class="report">' +
      Object.keys(data.sources).map(function (k) { var s = data.sources[k]; return '<li><a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a></li>'; }).join('') +
      '</ul><p class="muted small">Data updated ' + esc(data.meta.dataUpdated) + '.</p></section>' +

      '<section class="panel"><h2>About</h2><p class="small muted">' + esc(data.meta.note) + '</p></section>';
  }

  // ---------- backup ----------
  function backupData() {
    return { app: BACKUP_APP, version: 1, exportedAt: new Date().toISOString(),
      checked: Object.keys(store.checked).filter(function (k) { return store.checked[k]; }) };
  }
  function restore(obj) {
    if (!obj || obj.app !== BACKUP_APP || !Array.isArray(obj.checked)) throw new Error('This is not a backup from the Tears of the Kingdom guide.');
    var known = obj.checked.filter(function (id) { return typeof id === 'string' && byId[id]; });
    var touched = Object.keys(store.checked), next = {};
    known.forEach(function (id) { next[id] = 1; touched.push(id); });
    store.checked = next;
    stamp(uniq(touched));
    save();
    draw();
    toast('Restored ' + known.length + ' ticked items.');
  }
  function askRestore(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { alert('Could not read that backup: it is not valid JSON.'); return; }
    if (!confirm('Replace your current progress with this backup?')) return;
    try { restore(obj); } catch (e) { alert('Could not load: ' + e.message); }
  }
  function wireInfo() {
    var sp = $('#spoilerChk');
    sp.addEventListener('change', function () { store.settings.spoilers = sp.checked; save(); applySpoilers(); });
    $('#copyBackup').addEventListener('click', function () {
      var txt = JSON.stringify(backupData()), ta = $('#backupText');
      ta.value = txt; ta.select();
      var ok = function () { toast('Backup copied. Paste it into Notes to keep it.'); };
      var fallback = function () {
        try { document.execCommand('copy'); ok(); } catch (e) { toast('Copy failed: select the text and copy it yourself.'); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback);
      else fallback();
    });
    $('#pasteBackup').addEventListener('click', function () {
      var txt = $('#backupText').value.trim();
      if (!txt) { toast('Paste a backup into the box first.'); return; }
      askRestore(txt);
    });
    $('#resetAll').addEventListener('click', function () {
      if (!confirm('Untick everything? Export a backup first if you might want it back.')) return;
      if (!confirm('Really reset all progress?')) return;
      var was = Object.keys(store.checked);
      store.checked = {};
      stamp(was); save(); draw();
      toast('Progress reset.');
    });
  }

  // ---------- menu: export, import and sync (sync.js fills #syncBox) ----------
  function setUpMenu() {
    var btn = $('#menuBtn'), menu = $('#menu');
    function show(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); }
    btn.addEventListener('click', function () { show(menu.hidden); });
    // Close after a button, on Escape and on a tap elsewhere. Not on "Import": that label opens the file picker.
    menu.addEventListener('click', function (ev) { if (ev.target.closest('button')) show(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) { show(false); btn.focus(); } });
    document.addEventListener('click', function (ev) { if (!menu.contains(ev.target) && !btn.contains(ev.target)) show(false); });
    $('#exportBtn').addEventListener('click', exportBackup);
    $('#importInput').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      show(false);
      var r = new FileReader();
      r.onload = function () { askRestore(String(r.result)); };
      r.onerror = function () { alert('Could not read that file.'); };
      r.readAsText(f);
      ev.target.value = '';
    });
  }
  function exportBackup() {
    var obj = backupData();
    var name = 'totk-progress-' + obj.exportedAt.slice(0, 10) + '.json';
    var blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
    // iPhone Home Screen apps can't always download: offer the share sheet when it can take files.
    try {
      var file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Tears of the Kingdom progress backup' }).catch(function (e) {
          if (e && e.name !== 'AbortError') download(blob, name);
        });
        return;
      }
    } catch (e) { console.warn('TotK: share sheet not available, downloading instead', e); }
    download(blob, name);
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
    toast('Backup saved as ' + name);
  }

  // ---------- chrome: tabs, filters, meters ----------
  function buildTabs() {
    var tabs = [{ id: 'home', short: 'Home', icon: 'home' }].concat(data.categories).concat([{ id: 'info', short: 'Settings', icon: 'info' }]);
    $('#tabs').innerHTML = tabs.map(function (t) {
      return '<button type="button" class="tab" data-tab="' + esc(t.id) + '">' + icon(t.icon) + esc(t.short) +
        (catIds[t.id] ? '<span class="tab-pct" data-pct="cat:' + esc(t.id) + '"></span>' : '') + '</button>';
    }).join('');
  }
  function buildRegions() {
    var used = {};
    Object.keys(byId).forEach(function (id) {
      [byId[id].area].concat(byId[id].areas || []).forEach(function (a) { if (a) used[a] = 1; });
    });
    $('#regionSel').innerHTML = '<option value="">All regions</option>' + data.areas.filter(function (a) { return used[a]; })
      .map(function (a) { return '<option value="' + esc(a) + '">' + esc(a) + '</option>'; }).join('');
    if (store.settings.region && !used[store.settings.region]) store.settings.region = '';
  }
  function refreshChrome() {
    var tab = query.trim() ? null : store.settings.tab;
    $$('.tab').forEach(function (b) {
      if (b.getAttribute('data-tab') === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.seg button').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-kind') === store.settings.kind)); });
    $('#regionSel').value = store.settings.region || '';
    $('#remainingChk').checked = !!store.settings.remaining;
    var n = filterCount(), badge = $('#filterCount');
    badge.textContent = n; badge.hidden = !n;
    $('#clearQ').hidden = !query;
    applySpoilers();
  }
  function applySpoilers() { document.body.classList.toggle('spoilers-on', !!store.settings.spoilers); }
  function progressOf(key) {
    if (key === 'all') return tally(allIds);
    var i = key.indexOf(':'), kind = key.slice(0, i), id = key.slice(i + 1);
    if (kind === 'cat') return tally(catIds[id] || []);
    if (kind === 'group') return tally(groupIds[id] || []);
    if (kind === 'ch') return tally(chapterIds[id] || []);
    return { done: 0, total: 0 };
  }
  function refreshMeters() {
    var memo = {};
    function get(k) { return memo[k] || (memo[k] = progressOf(k)); }
    $$('[data-bar]').forEach(function (el) { var t = get(el.getAttribute('data-bar')); el.style.width = pct(t.done, t.total) + '%'; });
    $$('[data-num]').forEach(function (el) { var t = get(el.getAttribute('data-num')); el.textContent = t.done + ' / ' + t.total; });
    $$('[data-pct]').forEach(function (el) { var t = get(el.getAttribute('data-pct')); el.textContent = pct(t.done, t.total) + '%'; });
    $$('[data-map]').forEach(function (el) { el.textContent = mapText(); });
    $$('details.group[data-group]').forEach(function (el) {
      var t = get('group:' + el.getAttribute('data-group')); el.classList.toggle('complete', t.total > 0 && t.done === t.total);
    });
    $$('details.chapter').forEach(function (el) {
      var id = el.id.slice(3), t = get('ch:' + id);
      el.classList.toggle('complete', t.total > 0 && t.done === t.total);
      el.classList.toggle('done', on(id));
    });
    var all = get('all');
    $('#total').setAttribute('aria-label', 'Overall ' + pct(all.done, all.total) + '% complete, ' + all.done + ' of ' + all.total);
    // Short summary for the guides home page (same site, so it can read it).
    try { localStorage.setItem(SUMMARY_KEY, JSON.stringify({ done: all.done, total: all.total, pct: pct(all.done, all.total) })); }
    catch (e) { /* storage blocked: the home page just shows no bar */ }
  }

  // ---------- sync bridge (sync.js reads and writes ticks through window.TOTK) ----------
  function stamp(ids) {
    var now = window.TOTKSync ? TOTKSync.now() : Date.now();
    ids.forEach(function (id) { store.stamps[id] = now; });
    if (window.TOTKSync) TOTKSync.changed(ids);
  }
  window.TOTK = {
    // Every item this device knows: { id: { v: 1 ticked or 0, t: last change time } }.
    items: function () {
      var out = {};
      uniq(Object.keys(store.checked).concat(Object.keys(store.stamps))).forEach(function (id) {
        if (byId[id]) out[id] = { v: store.checked[id] ? 1 : 0, t: store.stamps[id] || 0 };
      });
      return out;
    },
    // Newer changes from another device. Ids this version of the guide doesn't know are ignored.
    apply: function (changes) {
      var ids = Object.keys(changes).filter(function (id) { return byId[id]; });
      if (!ids.length) return;
      ids.forEach(function (id) {
        if (changes[id].v) store.checked[id] = 1; else delete store.checked[id];
        store.stamps[id] = changes[id].t;
      });
      save();
      ids.forEach(refreshItem);
      refreshMeters();
    },
    ready: null
  };

  function toggle(id) {
    if (!byId[id]) return;
    if (store.checked[id]) delete store.checked[id]; else store.checked[id] = 1;
    stamp([id]);
    save();
    refreshItem(id);
    refreshMeters();
    if (on(id) && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* not supported: no buzz */ } }
  }
  function refreshItem(id) {
    var yes = on(id), e = byId[id], sel = cssEsc(id);
    $$('[data-tick="' + sel + '"]').forEach(function (b) {
      b.setAttribute('aria-checked', String(yes));
      b.setAttribute('aria-label', (yes ? 'Done: ' : 'Mark done: ') + (e ? e.name : id));
    });
    $$('.item[data-id="' + sel + '"]').forEach(function (el) { el.classList.toggle('done', yes); });
    $$('.jump').forEach(function (b) {
      var c = cat(b.getAttribute('data-jump')), area = b.getAttribute('data-area');
      var ids = catIds[c.id].filter(function (x) { return inArea(byId[x], area); }), t = tally(ids);
      b.querySelector('b').textContent = t.done + '/' + t.total;
      b.classList.toggle('complete', t.done === t.total);
    });
  }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }

  function goTab(tab) {
    if (query) { query = ''; $('#q').value = ''; }
    store.settings.tab = tab; save(); draw();
    window.scrollTo(0, 0);
    var b = $('.tab[data-tab="' + cssEsc(tab) + '"]');
    if (b && b.scrollIntoView) b.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  // ---------- events ----------
  function wire() {
    document.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-tick]');
      if (t) { ev.preventDefault(); ev.stopPropagation(); toggle(t.getAttribute('data-tick')); return; }
      var sp = ev.target.closest('[data-spoiler]');
      if (sp) {
        var k = sp.getAttribute('data-spoiler'), open = !revealed[k];
        revealed[k] = open;
        sp.classList.toggle('shown', open);
        sp.setAttribute('aria-expanded', String(open));
        var txt = sp.querySelector('.spoiler-text');
        if (open) txt.removeAttribute('aria-hidden'); else txt.setAttribute('aria-hidden', 'true');
        sp.querySelector('.hint').textContent = '(tap to ' + (open ? 'hide' : 'show') + ')';
        return;
      }
      var j = ev.target.closest('[data-jump]');
      if (j) { store.settings.region = j.getAttribute('data-area'); goTab(j.getAttribute('data-jump')); toast('Showing ' + store.settings.region + ' only. Reset in Filter.'); return; }
      var tab = ev.target.closest('[data-tab]');
      if (tab) { goTab(tab.getAttribute('data-tab')); return; }
      var go = ev.target.closest('[data-chapter]');
      if (go) {
        var id = go.getAttribute('data-chapter'), w = walkCat();
        store.open['walk:' + id] = true;
        goTab(w.id);
        var el = document.getElementById('ch-' + id);
        if (el) { el.open = true; el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -150); }
      }
    });
    // Remember which groups and chapters are open.
    document.addEventListener('toggle', function (ev) {
      var d = ev.target;
      if (!d.matches || !d.matches('details[data-open-key]')) return;
      if (d.open) fillGroup(d);
      // A filter opened this one, not a tap: don't remember it as open.
      if (d.open && d.hasAttribute('data-auto')) { d.removeAttribute('data-auto'); return; }
      store.open[d.getAttribute('data-open-key')] = d.open; save();
    }, true);

    $('#brand').addEventListener('click', function () { goTab('home'); });

    var input = $('#q'), timer;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { query = input.value; draw(); window.scrollTo(0, 0); }, 150);
    });
    $('#clearQ').addEventListener('click', function () { input.value = ''; query = ''; draw(); input.focus(); });

    var fb = $('#filterBtn'), fp = $('#filters'), openedAt = 0;
    fb.addEventListener('click', function () {
      var open = fp.hidden; fp.hidden = !open; fb.setAttribute('aria-expanded', String(open));
      openedAt = window.scrollY;
    });
    // Fold the filter panel away once you scroll on.
    window.addEventListener('scroll', function () {
      if (!fp.hidden && Math.abs(window.scrollY - openedAt) > 160) { fp.hidden = true; fb.setAttribute('aria-expanded', 'false'); }
    }, { passive: true });
    $('#regionSel').addEventListener('change', function (ev) { store.settings.region = ev.target.value; save(); draw(); });
    $$('.seg button').forEach(function (b) {
      b.addEventListener('click', function () { store.settings.kind = b.getAttribute('data-kind'); save(); draw(); });
    });
    $('#remainingChk').addEventListener('change', function (ev) { store.settings.remaining = ev.target.checked; save(); draw(); });
    $('#resetFilters').addEventListener('click', function () {
      store.settings.region = ''; store.settings.kind = ''; store.settings.remaining = false; save(); draw();
    });
  }

  // ---------- start ----------
  function start() {
    var notice = $('#storageNotice');
    if (badSave) notice.textContent = 'Your saved progress couldn\u2019t be read, so the guide started fresh. A copy was kept in this browser. If you sync, sign in from the menu to get your ticks back.';
    if (!canStore || badSave) notice.hidden = false;
    var ready;
    window.TOTK.ready = new Promise(function (res) { ready = res; });
    fetch('data.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function (err) {
        // Offline and the service worker couldn't answer: try the saved copy directly.
        if (!window.caches) throw err;
        return caches.match('data.json').then(function (r) { if (!r) throw err; return r.json(); });
      })
      .then(function (d) {
        index(d);
        buildTabs();
        buildRegions();
        wire();
        setUpMenu();
        draw();
        ready();
        var cur = $('.tab[aria-current="page"]');
        if (cur && cur.scrollIntoView) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
      })
      .catch(function (err) {
        console.error('TotK: guide data failed to load', err);
        $('#view').innerHTML = '<div class="panel"><h2>Couldn\u2019t load the guide</h2><p class="muted">Check your connection and reload. (' + esc(err && err.message) + ')</p>' +
          '<p class="muted small">Opened index.html straight from your files? Browsers block data.json there. Serve the folder instead (see README).</p></div>';
      });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('TotK: offline mode unavailable', e); });
      });
    }
  }
  start();
})();
