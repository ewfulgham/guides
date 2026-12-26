/* Sync between devices, through Firebase (Google sign-in + Realtime Database).
   ---------------------------------------------------------------------------
   Ticks are always saved on the device first (app.js), so the guide works the
   same signed out or offline. When signed in, every item is also stored at
   users/<your account id>/oot/items/<item id> as { v: 1 ticked or 0 unticked,
   t: when it last changed }. Merging rule: for each item, the newest change
   wins (last-write-wins), so unticking on one device sticks everywhere.
   Other open devices update live. Only switches on when firebase-config.js
   and the Firebase files in vendor/ are loaded. */
(function () {
  'use strict';
  var cfg = window.OOT_FIREBASE, fb = window.firebase;
  if (!cfg || !fb || !fb.initializeApp || !window.OOT) return;

  var auth, db, itemsRef = null, offset = 0, online = false, user = null, status = '', lastSync = 0, cardEl = null;
  try {
    var app = fb.initializeApp(cfg);
    auth = fb.auth(app); db = fb.database(app);
  } catch (e) { if (window.console) console.error('OoT sync: Firebase did not start', e); return; }

  db.ref('.info/serverTimeOffset').on('value', function (s) { offset = s.val() || 0; });
  db.ref('.info/connected').on('value', function (s) { online = !!s.val(); draw(); });

  function now() { return Date.now() + offset; }

  // Compare this device with the account and copy the newer side each way.
  function merge(remote) {
    remote = remote || {};
    var local = OOT.items(), fromRemote = {}, toRemote = {};
    Object.keys(remote).forEach(function (id) {
      var r = remote[id], l = local[id];
      if (!r || typeof r.t !== 'number') return;
      // Same time on both sides (e.g. ticks from before sync existed, both 0): ticked wins,
      // so the two devices end up agreeing instead of each keeping its own.
      var tieTicked = l && r.t === l.t && r.v && !l.v;
      if (!l || r.t > l.t || tieTicked) { if (!l || l.v !== r.v || l.t !== r.t) fromRemote[id] = { v: r.v ? 1 : 0, t: r.t }; }
    });
    Object.keys(local).forEach(function (id) {
      var r = remote[id], l = local[id];
      if (!r || l.t > r.t || (l.t === r.t && l.v && !r.v)) toRemote[id] = { v: l.v, t: l.t };
    });
    OOT.apply(fromRemote);
    if (Object.keys(toRemote).length && itemsRef) itemsRef.update(toRemote).catch(fail);
    lastSync = Date.now();
    draw();
  }

  function fail(err) {
    status = 'Sync error: ' + (err && (err.code || err.message) || 'unknown') + '. Your ticks are still saved on this device.';
    if (window.console) console.warn('OoT sync', err);
    draw();
  }

  auth.onAuthStateChanged(function (u) {
    if (itemsRef) { itemsRef.off(); itemsRef = null; }
    user = u && !u.isAnonymous ? u : null;
    status = '';
    if (!user) { draw(); return; }
    OOT.ready.then(function () {
      if (!user || user.uid !== u.uid) return;
      itemsRef = db.ref('users/' + user.uid + '/oot/items');
      itemsRef.on('value', function (s) { merge(s.val()); }, fail);
    });
    draw();
  });

  function signIn() {
    var p = new fb.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    status = '';
    auth.signInWithPopup(p).catch(function (err) {
      var code = err && err.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      // Home Screen apps can block pop-ups: fall back to a full-page sign-in.
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return auth.signInWithRedirect(p).catch(fail);
      fail(err);
    });
  }

  // The sync part of the ☰ menu.
  function draw() {
    if (!cardEl || !document.body.contains(cardEl)) return;
    var h;
    if (!user) {
      h = '<button type="button" class="menu-item" id="syncIn">Sign in to sync</button>' +
        '<p class="sync-note">Keeps your ticks the same on every device.</p>';
    } else {
      var when = lastSync ? new Date(lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
      h = '<p class="sync-note">Syncing as <b>' + esc(user.email || user.displayName || 'your Google account') + '</b>. ' +
        (online ? 'Online' + (when ? ', last synced ' + when : '') + '.' : 'Offline: changes will sync when you\'re back online.') + '</p>' +
        '<button type="button" class="menu-item" id="syncOut">Sign out</button>';
    }
    if (status) h += '<p class="sync-note sync-error" role="alert">' + esc(status) + '</p>';
    cardEl.innerHTML = h;
    var b = cardEl.querySelector('#syncIn'); if (b) b.addEventListener('click', signIn);
    // Then on to the login page. Not when offline: that page needs a connection.
    b = cardEl.querySelector('#syncOut'); if (b) b.addEventListener('click', function () {
      auth.signOut().then(function () { if (navigator.onLine) location.href = '/#signed-out'; }).catch(fail);
    });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  window.OOTSync = {
    now: now,
    // Called by app.js after the user ticks, unticks, restores or resets.
    changed: function (ids) {
      if (!itemsRef) return;
      var items = OOT.items(), up = {};
      ids.forEach(function (id) { if (items[id]) up[id] = items[id]; });
      if (Object.keys(up).length) itemsRef.update(up).catch(fail);
    }
  };
  cardEl = document.getElementById('menuSync');
  draw();
})();
