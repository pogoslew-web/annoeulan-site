/* Annoeu'LAN — applique sur l'accueil le contenu géré dans le panneau d'administration.
 * Sur le serveur de la LAN : site.php (admin.php), avec inscriptions aux tournois en direct.
 * Sur le site en ligne (GitHub Pages) : content/site.json, publié par admin.html. */
(function () {
  'use strict';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var NAME_KEY = 'annoeulan-vote:name';
  var myName = function () { try { return JSON.parse(localStorage.getItem(NAME_KEY) || '""') || ''; } catch (e) { return ''; } };
  var setName = function (v) { try { localStorage.setItem(NAME_KEY, JSON.stringify(v)); } catch (e) {} };
  var online = false, isStatic = false, data = null, lastKey = '';
  var adminLinks = [].slice.call(document.querySelectorAll('a')).filter(function (a) { return /panel d.administration|^\s*Administration\s*$/i.test(a.textContent); });

  /* lien « Administration » : admin.php si le serveur de la LAN répond, sinon le panneau en ligne */
  adminLinks.forEach(function (a) { a.setAttribute('href', 'admin.html'); a.setAttribute('rel', 'nofollow'); });

  function fetchSite(body) {
    var opts = body ? { method: 'POST', body: body, cache: 'no-store' } : { cache: 'no-store' };
    return fetch('site.php' + (body ? '' : '?t=' + Date.now()), opts).then(function (r) { return r.text(); }).then(function (t) {
      var d = JSON.parse(t);
      if (!d || d.api !== 'annoeulan-site') throw new Error('nojson');
      return d;
    });
  }

  /* contenu publié par le panneau en ligne : même format que site.php, filtré et trié ici */
  function fetchStatic() {
    return fetch('content/site.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('nojson'); return r.json(); }).then(function (d) {
      if (!d || d.api !== 'annoeulan-site') throw new Error('nojson');
      var rank = { open: 0, running: 1, closed: 2, done: 3 };
      d.tournaments = (d.tournaments || []).filter(function (t) { return !t.hidden; }).map(function (t) {
        return { id: t.id, name: t.name, game: t.game, game_name: t.game_name || '', date: t.date || '', format: t.format || '', description: t.description || '',
          max: +t.max || 0, status: t.status, winner: t.winner || '', players: (t.players || []).map(function (p) { return typeof p === 'string' ? p : p.name; }) };
      }).sort(function (a, b) { return ((rank[a.status] || 9) - (rank[b.status] || 9)) || String(a.date).localeCompare(String(b.date)); });
      if (Array.isArray(d.news)) d.news = d.news.slice().sort(function (a, b) { return (!!b.pinned - !!a.pinned) || String(b.date).localeCompare(String(a.date)); });
      d.admin = false;
      return d;
    });
  }

  /* ---------- annonce ---------- */
  function announce(a) {
    var el = document.getElementById('al-announce');
    if (!a || !a.on || !a.text) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'al-announce';
      el.setAttribute('role', 'status');
      var head = document.querySelector('.main-content > header');
      if (head) head.insertAdjacentElement('afterend', el); else document.body.prepend(el);
    }
    el.className = 'al-announce ' + (a.level || 'info');
    el.innerHTML = '<span class="al-ico">' + (a.level === 'warn' ? '!' : a.level === 'success' ? '✓' : 'i') + '</span><p>' + esc(a.text).replace(/\n/g, '<br>') + '</p>';
  }

  /* ---------- actualités ---------- */
  function news(list) {
    var box = document.querySelector('#view-home .news-list');
    if (!box || !Array.isArray(list)) return;
    box.innerHTML = list.length ? list.map(function (n) {
      var d = (n.date || '').split('-');
      return '<div class="news-item card-in"><span class="news-date">' + esc(d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : n.date) + '</span><div class="news-body"><strong>' +
        (n.pinned ? '📌 ' : '') + esc(n.title) + '</strong><p>' + esc(n.text).replace(/\n/g, '<br>') + '</p></div></div>';
    }).join('') : '<p class="al-empty">Aucune actualité pour le moment.</p>';
  }

  /* ---------- règles ---------- */
  function rules(list) {
    var wrap = document.querySelector('#view-rules .rules-wrap');
    if (!wrap || !Array.isArray(list)) return;
    var icon = wrap.querySelector('.rule-item svg');
    var svg = icon ? icon.outerHTML : '';
    [].forEach.call(wrap.querySelectorAll('.rule-item'), function (r) { r.remove(); });
    wrap.insertAdjacentHTML('beforeend', list.map(function (r, i) {
      return '<div class="rule-item"><span class="num">' + String(i + 1).padStart(2, '0') + '</span>' + svg + '<div class="text"><strong>' + esc(r.title) + '</strong><p>' + esc(r.text) + '</p></div></div>';
    }).join(''));
  }

  /* ---------- état des jeux ---------- */
  var badgeSvg = {};
  ['sb-upcoming', 'sb-bug'].forEach(function (c) { var b = document.querySelector('.' + c + ' svg'); badgeSvg[c] = b ? b.outerHTML : ''; });
  var dlSvg = (function () { var b = document.querySelector('.btn-download svg'); return b ? b.outerHTML : ''; })();
  var original = new WeakMap();
  function games(over) {
    [].forEach.call(document.querySelectorAll('.game-card a[href^="fiches/"]'), function (a) {
      var id = a.getAttribute('href').replace(/^fiches\//, '').replace(/\.html$/, '');
      var card = a.closest('.game-card');
      if (!original.has(card)) original.set(card, card.innerHTML);
      var o = over && over[id];
      if (card.dataset.alState === JSON.stringify(o || null)) return;
      card.innerHTML = original.get(card);
      card.classList.remove('al-hidden');
      card.dataset.alState = JSON.stringify(o || null);
      if (!o) return;
      var banner = card.querySelector('.game-banner'), dl = card.querySelector('.btn-download');
      var setBadge = function (cls, text) {
        if (!banner) return;
        [].forEach.call(banner.querySelectorAll('.status-badge-corner,.missing-badge'), function (b) { b.remove(); });
        if (cls) banner.insertAdjacentHTML('beforeend', '<span class="status-badge-corner ' + cls + '">' + (badgeSvg[cls] || '') + ' ' + text + '</span>');
      };
      var setDl = function (enabled, text) {
        if (!dl) return;
        dl.className = 'btn btn-download' + (enabled ? ' lan-only' : ' disabled');
        dl.setAttribute('onclick', enabled ? "alert('Téléchargement disponible uniquement sur le réseau local de la LAN.');return false;" : 'return false;');
        dl.innerHTML = dlSvg + ' ' + text;
      };
      if (o.status === 'hidden') card.classList.add('al-hidden');
      if (o.status === 'dispo') { setBadge('', ''); card.classList.remove('missing'); setDl(true, 'Télécharger'); }
      if (o.status === 'soon') { setBadge('sb-upcoming', 'À venir'); setDl(false, 'Bientôt disponible'); }
      if (o.status === 'off') { setBadge('', ''); setDl(false, 'Indisponible'); }
      if (o.status === 'bug') setBadge('sb-bug', 'Bug signalé');
      if (o.note) { var info = card.querySelector('.game-info'); if (info) info.insertAdjacentHTML('beforeend', '<p class="al-note">' + esc(o.note) + '</p>'); }
    });
  }

  /* ---------- tournois ---------- */
  var ST = { open: 'Inscriptions ouvertes', closed: 'Inscriptions fermées', running: 'En cours', done: 'Terminé' };
  function fmtDate(s) {
    if (!s) return '';
    var d = new Date(s);
    return isNaN(d) ? s : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function tournaments(list) {
    var page = document.querySelector('#view-tournament .tourn-page');
    if (!page) return;
    var me = myName();
    var key = JSON.stringify(list) + '|' + me;
    if (key === page.dataset.alKey) return;
    var typed = page.querySelector('.al-t-input:focus');
    if (typed) return;                                         // ne pas effacer une saisie en cours
    page.dataset.alKey = key;
    var nav = document.querySelector('.nav-links a[data-view="view-tournament"]');
    var openN = list.filter(function (t) { return t.status === 'open'; }).length;
    if (nav) nav.dataset.subtitle = list.length ? list.length + ' tournoi' + (list.length > 1 ? 's' : '') + (openN ? ' · ' + openN + ' ouvert' + (openN > 1 ? 's' : '') + ' aux inscriptions' : '') : 'Aucun tournoi actif';
    var stat = document.querySelector('.home-stat[onclick*="view-tournament"]');
    if (stat) { var num = stat.querySelector('strong, .num, b, span'); if (num && /^\d+$/.test(num.textContent.trim())) num.textContent = list.length; }
    if (!list.length) { page.innerHTML = '<div class="tourn-empty"><p>Aucun tournoi en cours pour le moment.</p><p style="margin-top:10px;font-size:0.8rem;">L’organisateur en créera depuis le panneau d’administration.</p></div>'; return; }
    page.innerHTML = '<div class="al-tourns">' + list.map(function (t) {
      var mine = me && t.players.some(function (p) { return p.toLowerCase() === me.toLowerCase(); });
      var full = t.max > 0 && t.players.length >= t.max;
      var form = '';
      if (t.status === 'open' && isStatic) {
        form = full ? '<p class="al-t-full">Complet</p>' : '<p class="vt-muted">Inscriptions auprès de l’organisateur' + (t.max ? ' (' + (t.max - t.players.length) + ' place' + (t.max - t.players.length > 1 ? 's' : '') + ' restante' + (t.max - t.players.length > 1 ? 's' : '') + ')' : '') + '.</p>';
      } else if (t.status === 'open') {
        form = mine
          ? '<div class="al-t-row"><span class="al-t-ok">✓ Tu es inscrit·e sous « ' + esc(me) + ' »</span><button class="vt-btn vt-btn-ghost" data-unreg="' + esc(t.id) + '">Me désinscrire</button></div>'
          : full ? '<p class="al-t-full">Complet</p>'
            : '<form class="al-t-row" data-reg="' + esc(t.id) + '"><input class="vt-input al-t-input" maxlength="24" placeholder="Ton pseudo" value="' + esc(me) + '" aria-label="Ton pseudo" required><button class="vt-btn">S’inscrire</button></form>';
      }
      return '<article class="al-t vt-card"><header class="vt-card-head"><h3>' + esc(t.name) + '</h3><span class="vt-pill ' + (t.status === 'open' ? 'open' : 'closed') + '">' + esc(ST[t.status] || t.status) + '</span></header><div class="vt-card-body">' +
        '<div class="al-t-meta">' + (t.game_name ? '<span>🎮 ' + (t.game ? '<a href="fiches/' + esc(t.game) + '.html">' + esc(t.game_name) + '</a>' : esc(t.game_name)) + '</span>' : '') +
        (t.date ? '<span>🗓 ' + esc(fmtDate(t.date)) + '</span>' : '') + (t.format ? '<span>⚔ ' + esc(t.format) + '</span>' : '') +
        '<span>👥 ' + t.players.length + (t.max ? ' / ' + t.max : '') + ' inscrit' + (t.players.length > 1 ? 's' : '') + '</span></div>' +
        (t.winner ? '<p class="al-t-win">🏆 Vainqueur : <strong>' + esc(t.winner) + '</strong></p>' : '') +
        (t.description ? '<p class="vt-muted" style="white-space:pre-line">' + esc(t.description) + '</p>' : '') +
        (t.players.length ? '<div class="vt-people">' + t.players.map(function (p) { return '<span class="vt-person' + (me && p.toLowerCase() === me.toLowerCase() ? ' me' : '') + '"><i>' + esc(p.charAt(0).toUpperCase()) + '</i>' + esc(p) + '</span>'; }).join('') + '</div>' : '') +
        form + '<p class="al-t-msg vt-muted" data-msg="' + esc(t.id) + '"></p></div></article>';
    }).join('') + '</div>';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-reg]'); if (!f) return;
    e.preventDefault();
    var name = f.querySelector('input').value.trim(); if (!name) return;
    send('register', f.dataset.reg, name);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-unreg]'); if (!b) return;
    if (confirm('Te désinscrire de ce tournoi ?')) send('unregister', b.dataset.unreg, myName());
  });
  function send(action, tid, name) {
    var body = new URLSearchParams({ action: action, tid: tid, name: name });
    fetchSite(body).then(function (d) {
      if (d.ok && action === 'register') setName(name);
      apply(d);
      if (!d.ok) { var m = document.querySelector('[data-msg="' + tid + '"]'); if (m) m.textContent = d.error || 'Erreur.'; }
    }).catch(function () { alert('Serveur de la LAN injoignable.'); });
  }

  /* ---------- tout appliquer ---------- */
  function apply(d) {
    if (!d || d.api !== 'annoeulan-site') return;
    data = d;
    var key = JSON.stringify([d.announcement, d.news, d.rules, d.games, d.settings]);
    if (key !== lastKey) {
      lastKey = key;
      announce(d.announcement);
      news(d.news);
      rules(d.rules);
      games(d.games);
      if (d.settings && d.settings.server_ip) [].forEach.call(document.querySelectorAll('.srv-ip'), function (e) { e.textContent = d.settings.server_ip; });
    }
    tournaments(d.tournaments || []);
    document.dispatchEvent(new CustomEvent('annoeulan:site', { detail: d }));
  }
  // Premier essai : si site.php ne répond pas (pas de serveur), on n'insiste pas.
  // Ensuite : rafraîchissement toutes les 20 s (60 s si la page est en arrière-plan).
  function load() {
    fetchSite().then(function (d) {
      if (!online) { online = true; adminLinks.forEach(function (a) { a.setAttribute('href', 'admin.php'); }); }
      apply(d);
      setTimeout(load, document.hidden ? 60000 : 20000);
    }).catch(function () {
      if (online) return setTimeout(load, 60000);
      loadStatic();
    });
  }
  function loadStatic() {
    fetchStatic().then(function (d) {
      isStatic = true;
      apply(d);
      setTimeout(loadStatic, document.hidden ? 300000 : 120000);
    }).catch(function () { if (isStatic) setTimeout(loadStatic, 300000); });
  }
  if (location.protocol !== 'file:') load();
})();
