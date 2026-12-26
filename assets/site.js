// Raed Melki · portfolio behaviour: language, copy buttons, firewall tester,
// monitoring simulation and the "where I used it" skills cloud. No dependencies.
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = function () { return root.dataset.lang === 'en' ? 'en' : 'fr'; };
  var t = function (fr, en) { return lang() === 'en' ? en : fr; };

  /* ---------- Language ---------- */
  var TITLES = { fr: 'Raed Melki · Systèmes, réseaux et sécurité', en: 'Raed Melki · Systems, networking and security' };
  var langListeners = [];
  function setLang(l) {
    root.lang = l; root.dataset.lang = l; document.title = TITLES[l];
    try { localStorage.setItem('lang', l); } catch (e) {}
    var url = new URL(location.href);
    if (l === 'fr') url.searchParams.delete('lang'); else url.searchParams.set('lang', l);
    history.replaceState(null, '', url);
    langListeners.forEach(function (fn) { fn(); });
  }
  $('#lang-toggle').addEventListener('click', function () { setLang(lang() === 'fr' ? 'en' : 'fr'); });
  document.title = TITLES[lang()];
  // Keep the language when moving to the 3D room.
  $$('a[href="3d/"]').forEach(function (a) {
    a.addEventListener('click', function () { if (lang() === 'en') a.setAttribute('href', '3d/?lang=en'); });
  });

  /* ---------- Toast and copy ---------- */
  var toast = $('#toast'), toastTimer;
  function say(msg) {
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }
  $$('.copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.copy;
      var done = function () { say(t('Copié : ', 'Copied: ') + v); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(done, function () { say(v); });
      else say(v);
    });
  });

  /* ---------- Active nav link and reveal ---------- */
  var navLinks = $$('.nav a');
  if ('IntersectionObserver' in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['projets', 'parcours', 'competences', 'contact'].forEach(function (id) { var el = document.getElementById(id); if (el) secObs.observe(el); });
    if (!reduced) {
      var revObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revObs.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      $$('.project, .sim.mon, .others, .gantt, .cols, .certs, .usage, .skill-grid, .teaser').forEach(function (el) { el.classList.add('reveal'); revObs.observe(el); });
    }
  }

  /* ---------- Firewall tester ----------
     Same decisions as 05-network-segmentation-firewall/firewall/nftables.nft:
     input and forward chains with policy drop, DNAT of tcp/80 on the internet side. */
  var NAMES = {
    wan: ['Internet', 'Internet'], fw: ['le pare-feu', 'the firewall'], dmz: ['la DMZ', 'the DMZ'],
    lan: ['le LAN', 'the LAN'], mgmt: ["l'administration", 'management']
  };
  // Automated tests in tests/policy.tsv, keyed by source|destination|service.
  var TESTS = {
    'lan|wan|http': 'L1', 'lan|dmz|http': 'L2', 'lan|dmz|ssh': 'L3', 'lan|fw|ssh': 'L4', 'lan|fw|dns': 'L5',
    'mgmt|fw|ssh': 'M1', 'mgmt|dmz|ssh': 'M2', 'mgmt|lan|ssh': 'M3', 'mgmt|dmz|ping': 'M4',
    'wan|fw|http': 'W1', 'wan|fw|ssh': 'W2', 'wan|dmz|ssh': 'W3', 'wan|lan|ssh': 'W4',
    'dmz|lan|ssh': 'D1', 'dmz|lan|ping': 'D2', 'dmz|fw|ssh': 'D3', 'dmz|wan|http': 'D4'
  };
  function decide(src, dst, svc) {
    var web = svc === 'http' || svc === 'https';
    var r = function (ok, rule, fr, en, extra) { return Object.assign({ ok: ok, rule: rule, fr: fr, en: en, to: dst }, extra || {}); };
    if (dst === 'fw') {
      if (src === 'wan' && svc === 'http') {
        return r(true, 'table ip nat · prerouting\niifname "wan" tcp dport 80 dnat to $DMZ_WEB:80\n\nchain forward\niifname "wan" oifname "dmz" ip daddr $DMZ_WEB tcp dport 80 ct status dnat accept',
          "Le port 80 de l'adresse publique est redirigé vers le serveur web de la DMZ (NAT de destination).",
          'Port 80 on the public address is forwarded to the DMZ web server (destination NAT).', { to: 'dmz', dnat: true });
      }
      if (src === 'mgmt' && svc === 'ssh') return r(true, 'chain input\niifname "mgmt" ip saddr $MGMT_NET tcp dport 22 accept', "Le pare-feu s'administre uniquement depuis le réseau d'administration.", 'The firewall is administered from the management network only.');
      if (src === 'lan' && svc === 'dns') return r(true, 'chain input\niifname "lan" udp dport { 53, 67 } accept', 'Le pare-feu donne le DNS (et le DHCP) au LAN.', 'The firewall gives DNS (and DHCP) to the LAN.');
      if ((src === 'lan' || src === 'mgmt') && svc === 'ping') return r(true, 'chain input\niifname { "lan", "mgmt" } icmp type echo-request limit rate 10/second accept', 'Ping accepté depuis les zones internes, avec une limite de débit.', 'Ping accepted from inside zones, rate-limited.');
      return r(false, 'chain input  (policy drop)\nlimit rate 5/second log prefix "FW-DROP in: " level info\ncounter name drop_input drop',
        'Aucune règle input ne l\'autorise : le paquet est journalisé puis rejeté.', 'No input rule allows it: the packet is logged, then dropped.');
    }
    if (src === 'lan' && dst === 'wan') return r(true, 'chain forward\niifname "lan" oifname "wan" accept\n\ntable ip nat · postrouting\noifname "wan" ip saddr { $LAN_NET, $DMZ_NET, $MGMT_NET } masquerade', "Le LAN sort vers Internet, caché derrière l'adresse du pare-feu (NAT source).", "The LAN goes out to the internet, hidden behind the firewall's address (source NAT).");
    if (src === 'lan' && dst === 'dmz' && web) return r(true, 'chain forward\niifname "lan" oifname "dmz" ip daddr $DMZ_WEB tcp dport { 80, 443 } accept', 'Les postes du LAN atteignent le site web de la DMZ, pas ses autres services.', "LAN clients reach the DMZ web site, not the server's other services.");
    if (src === 'mgmt' && (dst === 'dmz' || dst === 'lan') && svc === 'ssh') return r(true, 'chain forward\niifname "mgmt" oifname { "dmz", "lan" } tcp dport 22 accept', "SSH vers les serveurs et le LAN uniquement depuis l'administration.", 'SSH to the servers and the LAN from management only.');
    if (src === 'mgmt' && (dst === 'dmz' || dst === 'lan') && svc === 'ping') return r(true, 'chain forward\niifname "mgmt" oifname { "dmz", "lan" } icmp type echo-request accept', "Ping autorisé depuis l'administration.", 'Ping allowed from management.');
    if (src === 'dmz' && dst === 'wan' && web) return r(true, 'chain forward\niifname "dmz" oifname "wan" tcp dport { 80, 443 } accept', 'La DMZ peut télécharger ses mises à jour en HTTP/HTTPS.', 'The DMZ may fetch updates over HTTP/HTTPS.');
    if (src === 'dmz' && (dst === 'lan' || dst === 'mgmt')) return r(false, 'chain forward\niifname "dmz" oifname { "lan", "mgmt" } counter name dmz_to_lan_blocked log prefix "FW-DROP dmz->inside: " level warn drop', "Un serveur DMZ compromis ne doit jamais atteindre l'intérieur : bloqué, compté et journalisé.", 'A compromised DMZ server must never reach inside: dropped, counted and logged.', { dmzBlock: true });
    var why = (src === 'wan' && dst === 'dmz')
      ? ["Depuis Internet, seul le port 80 de l'adresse publique (203.0.113.2) mène à la DMZ.", 'From the internet, only port 80 on the public address (203.0.113.2) leads to the DMZ.']
      : ['Aucune règle forward ne l\'autorise : politique drop.', 'No forward rule allows it: drop policy.'];
    return r(false, 'chain forward  (policy drop)\nlimit rate 5/second log prefix "FW-DROP fwd: " level info\ncounter name drop_forward drop', why[0], why[1]);
  }

  var fw = { src: 'wan', dst: 'fw', svc: 'http' };
  var count = { acc: 0, drop: 0, dmz: 0 };
  var last = null;
  function syncSeg() {
    $$('.seg').forEach(function (seg) {
      var g = seg.dataset.group;
      $$('button', seg).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.v === fw[g]));
        if (g === 'dst') b.disabled = b.dataset.v === fw.src;
      });
    });
    $$('.fw-map .node').forEach(function (n) {
      n.classList.toggle('src', n.dataset.zone === fw.src);
      n.classList.toggle('dst', n.dataset.zone === fw.dst);
      n.classList.remove('hit-ok', 'hit-bad');
    });
    $$('.fw-map .links path').forEach(function (p) { p.classList.remove('on', 'off'); });
  }
  $$('.seg').forEach(function (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      fw[seg.dataset.group] = b.dataset.v;
      if (fw.src === fw.dst) fw.dst = fw.src === 'fw' ? 'wan' : 'fw';
      syncSeg();
    });
  });

  var POS = { wan: [85, 135], fw: [280, 135], dmz: [470, 52], lan: [470, 135], mgmt: [470, 218] };
  var packet = $('.fw-map .packet');
  function animate(points, done) {
    if (reduced || !packet.animate) { done(); return; }
    var frames = points.map(function (p) { return { transform: 'translate(' + (p[0] - 85) + 'px,' + (p[1] - 135) + 'px)', opacity: 1 }; });
    frames[frames.length - 1].opacity = 1;
    var a = packet.animate(frames, { duration: 420 * (points.length - 1), easing: 'ease-in-out', fill: 'forwards' });
    a.onfinish = function () { done(); setTimeout(function () { packet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards', delay: 600 }); }, 0); };
  }
  function show(res) {
    var v = $('#fw-verdict');
    v.textContent = res.ok ? 'ACCEPT' : 'DROP';
    v.className = res.ok ? 'ok' : 'bad';
    $('#fw-why').textContent = res[lang()];
    $('#fw-rule').textContent = res.rule;
    var id = TESTS[fw.src + '|' + fw.dst + '|' + fw.svc];
    $('#fw-test').textContent = id
      ? t('Ce flux est vérifié par le test automatique ' + id + ' (tests/policy.tsv).', 'This flow is checked by automated test ' + id + ' (tests/policy.tsv).')
      : t('Ce flux ne fait pas partie des 17 tests : la décision vient directement des règles.', 'This flow is not one of the 17 tests: the decision comes straight from the rules.');
    $('#c-acc').textContent = count.acc; $('#c-drop').textContent = count.drop; $('#c-dmz').textContent = count.dmz;
  }
  $('#fw-send').addEventListener('click', function () {
    syncSeg();
    var res = decide(fw.src, fw.dst, fw.svc);
    last = res;
    if (res.ok) count.acc++; else count.drop++;
    if (res.dmzBlock) count.dmz++;
    var linkOf = function (z) { return z === 'fw' ? null : $('#l-' + z); };
    var path = [POS[fw.src], POS.fw];
    var inLink = linkOf(fw.src), outLink = linkOf(res.to);
    if (res.ok && res.to !== 'fw') path.push(POS[res.to]);
    if (inLink) inLink.classList.add(res.ok ? 'on' : 'off');
    if (outLink && res.ok) outLink.classList.add('on');
    var fwNode = $('.fw-map .fwnode');
    var endNode = $('.fw-map .node[data-zone="' + (res.ok ? res.to : 'fw') + '"]');
    if (fw.src === 'fw') path = [POS.fw, POS[res.to]];
    animate(path, function () {
      if (res.ok) endNode.classList.add('hit-ok'); else fwNode.classList.add('hit-bad');
      show(res);
    });
  });
  // The source "fw" is not offered; keep the map in sync at load.
  syncSeg();
  langListeners.push(function () { if (last) show(last); });

  /* ---------- Monitoring simulation ----------
     Thresholds from 06-monitoring-alerting-backup: ServiceProbeFailed after 30 s,
     SSHBruteForce when more than 5 failed logins in 2 minutes (Loki), RestoreTestFailed
     at once, BackupTooOld after 26 hours. Alertmanager sends critical alerts at once
     and sends "resolved" notifications. Simulated time runs 5x faster than real time. */
  var SPEED = 5;
  var sim = { t: 0, webUp: true, webDownAt: null, fails: [], corrupt: false, lastBackup: 0, restoreOk: true, alerts: {}, };
  var RULES = {
    ServiceProbeFailed: { sev: 'critical', fr: 'La sonde HTTP vers web:8080 échoue', en: 'Black-box probe to web:8080 fails' },
    SSHBruteForce: { sev: 'critical', fr: 'Plus de 5 échecs SSH en 2 minutes depuis 198.51.100.7', en: 'More than 5 failed SSH logins in 2 minutes from 198.51.100.7' },
    RestoreTestFailed: { sev: 'critical', fr: "Le dernier test de restauration n'a pas rendu des fichiers identiques", en: 'The last restore test did not give back identical files' },
    BackupTooOld: { sev: 'critical', fr: 'La dernière sauvegarde réussie date de plus de 26 h', en: 'Last successful backup is more than 26 hours old' }
  };
  var fmt = function (s) {
    s = Math.floor(s); var d = Math.floor(s / 86400); s %= 86400;
    var h = String(Math.floor(s / 3600)).padStart(2, '0'), m = String(Math.floor(s % 3600 / 60)).padStart(2, '0'), x = String(s % 60).padStart(2, '0');
    return (d ? t('J+', 'D+') + d + ' ' : '') + h + ':' + m + ':' + x;
  };
  var logEl = $('#m-log');
  function notify(name, firing) {
    var li = document.createElement('li');
    li.className = firing ? 'f' : 'r';
    li.textContent = fmt(sim.t) + '  ' + (firing ? 'FIRING ' : 'RESOLVED ') + name;
    logEl.prepend(li);
    while (logEl.children.length > 8) logEl.lastChild.remove();
  }
  function setAlert(name, active, forSeconds) {
    var a = sim.alerts[name];
    if (active) {
      if (!a) { a = sim.alerts[name] = { since: sim.t, state: forSeconds ? 'pending' : 'firing' }; if (!forSeconds) notify(name, true); }
      else if (a.state === 'pending' && sim.t - a.since >= forSeconds) { a.state = 'firing'; notify(name, true); }
    } else if (a) {
      if (a.state === 'firing') notify(name, false);
      delete sim.alerts[name];
    }
  }
  function evaluate() {
    var windowStart = sim.t - 120;
    sim.fails = sim.fails.filter(function (x) { return x > windowStart; });
    setAlert('ServiceProbeFailed', !sim.webUp, 30);
    setAlert('SSHBruteForce', sim.fails.length > 5, 0);
    setAlert('RestoreTestFailed', !sim.restoreOk, 0);
    setAlert('BackupTooOld', sim.t - sim.lastBackup > 26 * 3600, 0);
    render();
  }
  function render() {
    $('#m-clock').textContent = fmt(sim.t);
    var tw = $('#t-web'); tw.classList.toggle('bad', !sim.webUp); $('b', tw).textContent = sim.webUp ? 'UP' : 'DOWN';
    var ts = $('#t-ssh'); ts.classList.toggle('bad', sim.fails.length > 5); ts.classList.toggle('warn', sim.fails.length > 0 && sim.fails.length <= 5); $('b', ts).textContent = sim.fails.length;
    var age = sim.t - sim.lastBackup;
    var tb = $('#t-bak'); tb.classList.toggle('bad', age > 26 * 3600);
    $('b', tb).textContent = age < 60 ? t("à l'instant", 'just now') : age < 3600 ? Math.floor(age / 60) + ' min' : Math.floor(age / 3600) + ' h';
    var tr = $('#t-rst'); tr.classList.toggle('bad', !sim.restoreOk); $('b', tr).textContent = sim.restoreOk ? 'OK' : t('ÉCHEC', 'FAILED');
    $('#m-web').innerHTML = sim.webUp ? '<span>' + t('Arrêter le site web', 'Stop the web site') + '</span>' : '<span>' + t('Redémarrer le site web', 'Restart the web site') + '</span>';
    var ul = $('#m-alerts'); ul.innerHTML = '';
    var names = Object.keys(sim.alerts);
    if (!names.length) { var e = document.createElement('li'); e.className = 'empty'; e.textContent = t('Aucune alerte', 'No alerts'); ul.appendChild(e); }
    names.forEach(function (n) {
      var a = sim.alerts[n], li = document.createElement('li');
      li.className = a.state;
      var st = document.createElement('span'); st.className = 'st'; st.textContent = a.state;
      var nm = document.createElement('b'); nm.textContent = n;
      var sm = document.createElement('span'); sm.className = 'sum'; sm.textContent = RULES[n][lang()] + (a.state === 'pending' ? t(' (attente 30 s)', ' (waiting 30 s)') : '');
      li.appendChild(st); li.appendChild(nm); li.appendChild(sm); ul.appendChild(li);
    });
  }
  $('#m-web').addEventListener('click', function () { sim.webUp = !sim.webUp; evaluate(); });
  $('#m-ssh').addEventListener('click', function () { sim.fails.push(sim.t); evaluate(); });
  $('#m-corrupt').addEventListener('click', function () { sim.corrupt = true; say(t('Un fichier du dépôt de sauvegarde est modifié.', 'A file in the backup repository is changed.')); });
  $('#m-backup').addEventListener('click', function () {
    sim.lastBackup = sim.t; sim.restoreOk = !sim.corrupt;
    say(sim.restoreOk ? t('Sauvegarde faite, fichiers restaurés identiques.', 'Backup done, restored files identical.') : t('Les fichiers restaurés diffèrent.', 'The restored files differ.'));
    sim.corrupt = false; evaluate();
  });
  $('#m-skip').addEventListener('click', function () { sim.t += 12 * 3600; sim.lastBackup = Math.min(sim.lastBackup, sim.t); evaluate(); });

  var monVisible = false;
  var tick = function () { if (monVisible && !document.hidden) { sim.t += SPEED; evaluate(); } };
  setInterval(tick, 1000);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { monVisible = e[0].isIntersecting; }, { threshold: 0.2 }).observe($('#essai-supervision'));
  } else monVisible = true;
  langListeners.push(render);
  render();

  /* ---------- Skills: where I used them ---------- */
  var projects = $$('[data-tools]').map(function (el) {
    var title = el.tagName === 'ARTICLE' ? $('h3', el) : $('summary b', el);
    return { el: el, title: title, id: el.id, tools: el.dataset.tools.split(',').map(function (s) { return s.trim(); }) };
  });
  var usage = {};
  projects.forEach(function (p) { p.tools.forEach(function (tool) { (usage[tool] = usage[tool] || []).push(p); }); });
  var tools = Object.keys(usage).filter(function (k) { return usage[k].length >= 2; })
    .sort(function (a, b) { return usage[b].length - usage[a].length || a.localeCompare(b); });
  var cloud = $('#cloud'), usedIn = $('#used-in');
  function pick(tool) {
    $$('button', cloud).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tool === tool)); });
    var list = usage[tool];
    usedIn.innerHTML = '';
    var head = document.createElement('p');
    head.innerHTML = '<b></b> ';
    head.firstChild.textContent = tool;
    head.appendChild(document.createTextNode(t(', utilisé dans ' + list.length + ' projets', ', used in ' + list.length + ' projects')));
    var ul = document.createElement('ul');
    list.forEach(function (p) {
      var li = document.createElement('li'), a = document.createElement('a');
      var span = $$('span[lang="' + lang() + '"]', p.title)[0];
      a.textContent = span ? span.textContent : p.title.textContent;
      a.href = p.id ? '#' + p.id : '#projets';
      if (!p.id) a.addEventListener('click', function () { p.el.open = true; setTimeout(function () { p.el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); }, 0); });
      li.appendChild(a); ul.appendChild(li);
    });
    usedIn.appendChild(head); usedIn.appendChild(ul);
    cloud.dataset.current = tool;
  }
  tools.forEach(function (tool) {
    var n = usage[tool].length, b = document.createElement('button');
    b.type = 'button'; b.dataset.tool = tool;
    b.style.setProperty('--fs', Math.min(34, 15 + n * 3.4) + 'px');
    b.textContent = tool;
    var sup = document.createElement('sup'); sup.textContent = n; b.appendChild(sup);
    b.addEventListener('click', function () { pick(tool); });
    cloud.appendChild(b);
  });
  if (tools.length) pick(tools[0]);
  langListeners.push(function () { if (cloud.dataset.current) pick(cloud.dataset.current); });
})();
