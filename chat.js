/* Annoeu'LAN — chat de la LAN : bouton flottant + panneau. N'apparaît que si le serveur de la LAN répond (chat.php). */
(function () {
  'use strict';
  var API = new URL('chat.php', document.currentScript.src).href;
  var NAME_KEY = 'annoeulan-vote:name', CID_KEY = 'annoeulan-vote:cid', SEEN_KEY = 'annoeulan-chat:seen';
  var ls = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var cid = ls.get(CID_KEY, null);
  if (!cid) { cid = 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36); ls.set(CID_KEY, cid); }
  var name = function () { return String(ls.get(NAME_KEY, '') || ''); };

  var S = { up: false, open: false, on: true, last: 0, msgs: [], online: [], seen: +ls.get(SEEN_KEY, 0) || 0, busy: false, timer: 0, fails: 0, rev: null, needFull: false };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var fold = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var hue = function (s) { var h = 0; s = fold(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
  var hhmm = function (t) { var d = new Date(t * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  var ICON = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4.5"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 20 4l-5 16-3-7z"/><path d="m12 13 8-9"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
  };

  /* ---------- interface ---------- */
  var fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'ch-fab'; fab.hidden = true;
  fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'ch-panel');
  fab.innerHTML = ICON.chat + '<span class="ch-fab-label">Chat</span><b class="ch-badge" hidden></b>';
  var panel = document.createElement('section');
  panel.className = 'ch-panel'; panel.id = 'ch-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Chat de la LAN');
  panel.innerHTML =
    '<header class="ch-head"><div class="ch-title">' + ICON.chat + '<div><strong>Chat de la LAN</strong><small class="ch-online"></small></div></div>' +
    '<button type="button" class="ch-x" aria-label="Fermer le chat">' + ICON.close + '</button></header>' +
    '<div class="ch-list" aria-live="polite" aria-relevant="additions"></div>' +
    '<button type="button" class="ch-jump" hidden>Nouveaux messages ↓</button>' +
    '<footer class="ch-foot"></footer>';
  document.body.appendChild(panel);
  document.body.appendChild(fab);
  var list = panel.querySelector('.ch-list'), foot = panel.querySelector('.ch-foot'), jump = panel.querySelector('.ch-jump'),
    onlineEl = panel.querySelector('.ch-online'), badge = fab.querySelector('.ch-badge');

  function footer(editName) {
    var n = name();
    if (!S.on) { foot.innerHTML = '<p class="ch-note">Le chat est fermé par l’organisation.</p>'; return; }
    if (!n || editName) {
      foot.innerHTML = '<form class="ch-name-form"><label for="ch-name">Choisis ton pseudo pour écrire</label><div class="ch-row">' +
        '<input id="ch-name" name="n" maxlength="24" autocomplete="nickname" placeholder="Ton pseudo" value="' + esc(n) + '" required>' +
        '<button class="ch-btn">OK</button></div><p class="ch-err" role="alert"></p></form>';
      var i = foot.querySelector('input'); if (S.open) i.focus(); return;
    }
    foot.innerHTML = '<div class="ch-me">Tu écris en tant que <b style="--h:' + hue(n) + '">' + esc(n) + '</b> <button type="button" class="ch-rename">' + ICON.edit + 'Changer</button></div>' +
      '<form class="ch-send"><input name="t" maxlength="300" autocomplete="off" placeholder="Écris un message…" aria-label="Message"><button class="ch-btn" aria-label="Envoyer">' + ICON.send + '</button></form><p class="ch-err" role="alert"></p>';
    if (S.open && matchMedia('(hover: hover)').matches) foot.querySelector('input').focus();
  }
  function err(t) { var e = foot.querySelector('.ch-err'); if (e) e.textContent = t || ''; }

  function linkify(t) {
    var me = fold(name());
    var h = esc(t).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)»"']/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; });
    return h.replace(/(^|\s)@([\wÀ-ÿ'-]{2,24})/g, function (m, sp, who) { return sp + '<mark class="' + (me && fold(who) === me ? 'ch-at me' : 'ch-at') + '">@' + who + '</mark>'; });
  }
  function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 80; }
  function render(stick) {
    var me = fold(name()), html = '', prev = null;
    if (!S.msgs.length) html = '<p class="ch-empty">Aucun message pour l’instant.<br>Dis bonjour à tout le monde !</p>';
    S.msgs.forEach(function (m) {
      var mine = !m.org && me && fold(m.name) === me;
      var day = new Date(m.at * 1000).toDateString();
      if (!prev || new Date(prev.at * 1000).toDateString() !== day) html += '<p class="ch-day">' + new Date(m.at * 1000).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p>';
      var grouped = prev && prev.name === m.name && !!prev.org === !!m.org && m.at - prev.at < 300 && new Date(prev.at * 1000).toDateString() === day;
      var cls = 'ch-msg' + (mine ? ' mine' : '') + (m.org ? ' org' : '') + (grouped ? ' cont' : '') + (me && !mine && fold(m.text).indexOf('@' + me) >= 0 ? ' ping' : '');
      html += '<div class="' + cls + '" style="--h:' + hue(m.name) + '">' +
        (grouped ? '' : '<div class="ch-meta"><b>' + esc(m.name) + '</b>' + (m.org ? '<span class="ch-tag">Orga</span>' : '') + '<time>' + hhmm(m.at) + '</time></div>') +
        '<p>' + linkify(m.text) + '</p></div>';
      prev = m;
    });
    list.innerHTML = html;
    if (stick) { list.scrollTop = list.scrollHeight; jump.hidden = true; }
  }
  function unread() {
    var me = fold(name());
    var n = S.msgs.filter(function (m) { return m.id > S.seen && !(me && !m.org && fold(m.name) === me); }).length;
    badge.hidden = !n || S.open; badge.textContent = n > 9 ? '9+' : n;
    fab.classList.toggle('has-new', !!n && !S.open);
    fab.setAttribute('aria-label', 'Ouvrir le chat' + (n && !S.open ? ' (' + n + ' nouveau' + (n > 1 ? 'x' : '') + ' message' + (n > 1 ? 's' : '') + ')' : ''));
  }
  function markSeen() { if (S.open && S.last > S.seen) { S.seen = S.last; ls.set(SEEN_KEY, S.seen); } unread(); }

  /* ---------- serveur ---------- */
  function apply(d, forceStick, full) {
    if (!d || d.api !== 'annoeulan-chat') throw new Error('nojson');
    var wasOn = S.on, stick = forceStick || nearBottom(), changed = false;
    S.on = !!d.on; S.online = d.online || [];
    if (full) { changed = JSON.stringify(S.msgs) !== JSON.stringify(d.messages || []); S.msgs = (d.messages || []).slice(-200); }
    else {
      var have = {};
      S.msgs.forEach(function (m) { have[m.id] = 1; });
      var added = (d.messages || []).filter(function (m) { return !have[m.id]; });
      if (added.length) { S.msgs = S.msgs.concat(added).slice(-200); changed = true; }
    }
    // l'organisation a supprimé des messages : on recharge tout au prochain passage
    if (S.rev !== null && d.rev !== S.rev && !full) S.needFull = true;
    S.rev = d.rev;
    S.last = Math.max(full ? 0 : S.last, d.last);
    onlineEl.textContent = S.online.length ? S.online.length + ' en ligne : ' + S.online.slice(0, 6).join(', ') + (S.online.length > 6 ? '…' : '') : 'Personne d’autre pour l’instant';
    if (wasOn !== S.on) footer();
    if (!S.up) { S.up = true; fab.hidden = false; document.documentElement.classList.add('has-chat'); footer(); render(true); }
    else if (changed || forceStick) { render(stick); if (!stick && changed) jump.hidden = false; }
    markSeen();
    if (S.needFull && !full) { clearTimeout(S.timer); S.timer = setTimeout(poll, 50); }
  }
  function req(body) {
    if (body) return fetch(API, { method: 'POST', body: body }).then(function (r) { return r.json(); });
    var full = !S.up || S.needFull;
    S.needFull = false;
    var url = API + '?since=' + (full ? 0 : S.last) + '&cid=' + encodeURIComponent(cid) + '&name=' + encodeURIComponent(name()) + '&t=' + Date.now();
    return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { return { d: d, full: full }; });
  }
  // pendant la LAN : toutes les 2 s chat ouvert, 6 s fermé, 30 s onglet en arrière-plan ; sans serveur : on réessaie de temps en temps
  function poll() {
    clearTimeout(S.timer);
    if (location.protocol === 'file:') return;
    req().then(function (r) { S.fails = 0; apply(r.d, false, r.full); }).catch(function () {
      S.fails++;
      if (S.up && S.fails > 2) onlineEl.textContent = 'Connexion au serveur perdue… nouvelle tentative';
    }).then(function () {
      clearTimeout(S.timer);
      var wait = !S.up ? (S.fails < 3 ? 4000 : 120000) : document.hidden ? 30000 : S.open ? 2000 : 6000;
      S.timer = setTimeout(poll, S.needFull ? 50 : wait);
    });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.up) poll(); });

  /* ---------- actions ---------- */
  function setOpen(o) {
    S.open = o;
    panel.hidden = !o; fab.setAttribute('aria-expanded', String(o));
    document.documentElement.classList.toggle('ch-is-open', o);
    if (o) { footer(); render(true); poll(); } else fab.focus({ preventScroll: true });
    markSeen();
  }
  fab.addEventListener('click', function () { setOpen(!S.open); });
  panel.querySelector('.ch-x').addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) setOpen(false); });
  jump.addEventListener('click', function () { list.scrollTop = list.scrollHeight; jump.hidden = true; });
  list.addEventListener('scroll', function () { if (nearBottom()) jump.hidden = true; }, { passive: true });
  foot.addEventListener('click', function (e) { if (e.target.closest('.ch-rename')) footer(true); });
  foot.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.classList.contains('ch-name-form')) {
      var n = f.n.value.trim().replace(/\s+/g, ' ').slice(0, 24);
      if (n.length < 2) return err('2 caractères minimum.');
      if (/^(organisation|orga|admin|administrateur|annoeu'?lan)$/i.test(n)) return err('Ce pseudo est réservé à l’organisation.');
      ls.set(NAME_KEY, n); footer(); render(true); poll(); return;
    }
    var t = f.t.value.trim();
    if (!t || S.busy) return;
    S.busy = true; f.querySelector('.ch-btn').disabled = true;
    var b = new URLSearchParams({ action: 'send', cid: cid, name: name(), text: t, since: S.last });
    req(b).then(function (d) {
      if (d.ok === false && d.error) { err(d.error); if (d.api) apply(d); return; }
      f.t.value = ''; err(''); apply(d, true);
    }, function () { err('Serveur de la LAN injoignable, réessaie.'); }).then(function () {
      S.busy = false; var btn = foot.querySelector('.ch-send .ch-btn'); if (btn) btn.disabled = false;
      var i = foot.querySelector('.ch-send input'); if (i) i.focus();
    });
  });

  poll();
})();
