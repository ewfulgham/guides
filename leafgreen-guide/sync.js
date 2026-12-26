/* Sync between devices with Firebase (Google sign-in + Realtime Database).
   Ticks are always saved on the device first (app.js), so the guide works the same
   signed out or offline. Signed in, each item is also stored at
   users/<account id>/leafgreen/items/<item id> as { v: 1 ticked or 0 unticked, t: time of the change }.
   Merge rule, per item: the newer change wins (last-write-wins), so an untick sticks
   everywhere too. On a tie, ticked wins. Other open devices update live.
   Uses the same Firebase project as the OoT guide: firebase-config.js sets window.OOT_FIREBASE. */
(function () {
  'use strict';
  var config = window.OOT_FIREBASE, fb = window.firebase;
  if (!config || !fb || !fb.initializeApp || !window.LG) return;

  var auth, db;
  try {
    var app = fb.initializeApp(config);
    auth = fb.auth(app);
    db = fb.database(app);
  } catch (e) {
    console.error('LeafGreen sync: Firebase did not start', e);
    return;
  }

  var ref = null;          // users/<uid>/leafgreen/items while signed in
  var user = null;
  var clockSkew = 0;       // server time minus this device's time
  var connected = false;
  var lastMerge = 0;
  var problem = '';
  var box = document.getElementById('syncBox');

  db.ref('.info/serverTimeOffset').on('value', function (s) { clockSkew = s.val() || 0; });
  db.ref('.info/connected').on('value', function (s) { connected = !!s.val(); render(); });

  function serverNow() { return Date.now() + clockSkew; }

  // Compare this device with the account and copy the newer side each way.
  function merge(remote) {
    remote = remote || {};
    var local = LG.items(), pull = {}, push = {};
    Object.keys(remote).forEach(function (id) {
      var r = remote[id], l = local[id];
      if (!r || typeof r.t !== 'number') return;
      var newer = !l || r.t > l.t || (r.t === l.t && r.v && !l.v);
      if (newer && (!l || l.v !== r.v || l.t !== r.t)) pull[id] = { v: r.v ? 1 : 0, t: r.t };
    });
    Object.keys(local).forEach(function (id) {
      var r = remote[id], l = local[id];
      if (!r || l.t > r.t || (l.t === r.t && l.v && !r.v)) push[id] = { v: l.v, t: l.t };
    });
    LG.apply(pull);
    if (ref && Object.keys(push).length) ref.update(push).catch(onError);
    lastMerge = Date.now();
    render();
  }

  function onError(err) {
    problem = 'Sync error: ' + ((err && (err.code || err.message)) || 'unknown') + '. Your ticks are still saved on this device.';
    console.warn('LeafGreen sync', err);
    render();
  }

  auth.onAuthStateChanged(function (u) {
    if (ref) { ref.off(); ref = null; }
    user = u && !u.isAnonymous ? u : null;
    problem = '';
    render();
    if (!user) return;
    var uid = user.uid;
    LG.ready.then(function () {
      if (!user || user.uid !== uid) return; // signed out (or switched) while data loaded
      ref = db.ref('users/' + uid + '/leafgreen/items');
      ref.on('value', function (snap) { merge(snap.val()); }, onError);
    });
  });

  function signIn() {
    var provider = new fb.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    problem = '';
    auth.signInWithPopup(provider).catch(function (err) {
      var code = err && err.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      // Home Screen apps can block pop-ups: fall back to a full-page sign-in.
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        auth.signInWithRedirect(provider).catch(onError);
        return;
      }
      onError(err);
    });
  }

  // The sync part of the menu.
  function render() {
    if (!box) return;
    var h;
    if (!user) {
      h = '<button type="button" class="menu-row" id="syncIn">Sign in to sync</button>' +
        '<p class="sync-note">Keeps your ticks the same on every device.</p>';
    } else {
      var when = lastMerge ? new Date(lastMerge).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
      h = '<p class="sync-note">Syncing as <b>' + esc(user.email || user.displayName || 'your Google account') + '</b>. ' +
        (connected ? 'Online' + (when ? ', last synced ' + when : '') + '.' : 'Offline: changes sync when you\u2019re back online.') + '</p>' +
        '<button type="button" class="menu-row" id="syncOut">Sign out</button>';
    }
    if (problem) h += '<p class="sync-note sync-error" role="alert">' + esc(problem) + '</p>';
    box.innerHTML = h;
    var b = box.querySelector('#syncIn');
    if (b) b.addEventListener('click', signIn);
    b = box.querySelector('#syncOut');
    // Then on to the login page. Not when offline: that page needs a connection.
    if (b) b.addEventListener('click', function () {
      auth.signOut().then(function () { if (navigator.onLine) location.href = '/#signed-out'; }).catch(onError);
    });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  window.LGSync = {
    now: serverNow,
    // app.js calls this after a tick, untick, restore or reset.
    changed: function (ids) {
      if (!ref) return;
      var all = LG.items(), up = {};
      ids.forEach(function (id) { if (all[id]) up[id] = all[id]; });
      if (Object.keys(up).length) ref.update(up).catch(onError);
    }
  };
  render();
})();
