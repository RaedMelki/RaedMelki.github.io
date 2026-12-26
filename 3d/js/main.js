// Page behaviour: language, chapter tracking, terminal, simulations, copy, mobile 3D lab.
// The 3D scene (js/scene.js) listens to the "portfolio:*" events dispatched here.
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = function () { return root.dataset.lang === 'en' ? 'en' : 'fr'; };
  var emit = function (name, detail) { window.dispatchEvent(new CustomEvent('portfolio:' + name, { detail: detail })); };

  /* ---------- Language ---------- */
  var TITLES = { fr: 'Raed Melki · Systèmes, réseaux et sécurité', en: 'Raed Melki · Systems, networking and security' };
  function setLang(l) {
    root.lang = l; root.dataset.lang = l; document.title = TITLES[l];
    try { localStorage.setItem('lang', l); } catch (e) {}
    var url = new URL(location.href);
    if (l === 'fr') url.searchParams.delete('lang'); else url.searchParams.set('lang', l);
    history.replaceState(null, '', url);
    emit('lang', l);
    runTerminal(true);
  }
  $('#lang-toggle').addEventListener('click', function () { setLang(lang() === 'fr' ? 'en' : 'fr'); });
  document.title = TITLES[lang()];

  /* ---------- Chapters: active tab, rail, reveal ---------- */
  var chapters = $$('.chapter');
  var links = $$('[data-chapter]').filter(function (el) { return el.tagName === 'A'; });
  var current = -1;
  var CHAPTER_COLORS = ['--c-home', '--c-term', '--c-win', '--c-lab', '--c-stack', '--c-up'];
  function setActive(i) {
    if (i === current) return;
    current = i;
    links.forEach(function (a) { a.classList.toggle('active', +a.dataset.chapter === i); });
    emit('chapter', i);
    var c = getComputedStyle(root).getPropertyValue(CHAPTER_COLORS[i]).trim();
    if (c) root.style.setProperty('--accent', c);
    if (i === 1) runTerminal(false);
  }
  var progress = $('.progress');
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
    var mid = window.innerHeight * 0.5, best = 0;
    chapters.forEach(function (c, i) { if (c.getBoundingClientRect().top <= mid) best = i; });
    setActive(best);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); reveal(e.target); } });
  }, { threshold: 0.12 }) : null;
  $$('.panel').forEach(function (p) { io ? io.observe(p) : p.classList.add('in'); });


  /* ---------- Reveal effects: kicker decode + stat count-up ---------- */
  var GLYPHS = '01<>/\\_#$%&*+=[]{}';
  function decode(el) {
    if (reduced) return;
    var spans = $$('span', el).filter(function (sp) { return sp.offsetParent !== null && sp.children.length === 0; });
    var nodes = [];
    (spans.length ? spans : [el]).forEach(function (n) { if (n.childNodes.length === 1 && n.firstChild.nodeType === 3) nodes.push({ n: n, t: n.textContent }); });
    if (!nodes.length) return;
    el.classList.add('decoding');
    var start = performance.now(), dur = 700;
    (function frame(now) {
      var k = Math.min(1, (now - start) / dur);
      nodes.forEach(function (o) {
        var keep = Math.floor(o.t.length * k), out = o.t.slice(0, keep);
        for (var i = keep; i < o.t.length; i++) out += o.t[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        o.n.textContent = out;
      });
      if (k < 1) requestAnimationFrame(frame);
      else { nodes.forEach(function (o) { o.n.textContent = o.t; }); el.classList.remove('decoding'); }
    })(start);
  }
  function countUp(el) {
    var to = +el.dataset.count; if (!to || reduced) return;
    var start = performance.now();
    (function f(now) { var k = Math.min(1, (now - start) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(start);
  }
  function reveal(panel) {
    var k = $('.kicker', panel); if (k) decode(k);
    $$('[data-count]', panel).forEach(countUp);
  }

  /* ---------- Pointer: panel spotlight + cursor glow (desktop) ---------- */
  if (window.matchMedia('(pointer: fine)').matches && !reduced) {
    var glow = $('.cursor-glow'), gx = -999, gy = -999, raf = 0;
    window.addEventListener('pointermove', function (e) {
      gx = e.clientX; gy = e.clientY;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (glow) { glow.style.setProperty('--gx', gx + 'px'); glow.style.setProperty('--gy', gy + 'px'); } });
      var panel = e.target.closest && e.target.closest('.panel');
      if (panel) { var r = panel.getBoundingClientRect(); panel.style.setProperty('--mx', (e.clientX - r.left) + 'px'); panel.style.setProperty('--my', (e.clientY - r.top + panel.scrollTop) + 'px'); }
    }, { passive: true });
  }

  /* ---------- Terminal (typed once per visit, re-runnable) ---------- */
  var TERM = {
    fr: [
      ['$ ', 'whoami'], ['', 'raed-melki · étudiant Mastère ASSIR (ISMAIK)'],
      ['$ ', 'cat focus.txt'], ['', 'systèmes · réseaux · sécurité · cloud · automatisation'],
      ['$ ', 'ls ~/labs'], ['', 'windows-ad/  hyperv-replica/  proxmox-nfs/  kvm-vagrant/\nansible/  docker-compose/  k3s/  aws-academy/\nnetwork-firewall/  monitoring-backup/'],
      ['$ ', 'echo $OBJECTIF'], ['ok', 'Stage PFE · Tunis · février – mai 2027']
    ],
    en: [
      ['$ ', 'whoami'], ['', "raed-melki · Master's student, ASSIR (ISMAIK)"],
      ['$ ', 'cat focus.txt'], ['', 'systems · networking · security · cloud · automation'],
      ['$ ', 'ls ~/labs'], ['', 'windows-ad/  hyperv-replica/  proxmox-nfs/  kvm-vagrant/\nansible/  docker-compose/  k3s/  aws-academy/\nnetwork-firewall/  monitoring-backup/'],
      ['$ ', 'echo $GOAL'], ['ok', 'Final-year internship (PFE) · Tunis · February – May 2027']
    ]
  };
  var termOut = $('#term-out'), termTimer = null, termDone = false;
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function runTerminal(force) {
    if (!termOut || (termDone && !force)) return;
    clearTimeout(termTimer);
    termDone = true;
    var lines = TERM[lang()], html = '', li = 0, ci = 0;
    if (reduced) {
      termOut.innerHTML = lines.map(function (l) {
        return l[0] === '$ ' ? '<span class="p">$</span> ' + esc(l[1]) : (l[0] === 'ok' ? '<span class="k">' + esc(l[1]) + '</span>' : esc(l[1]));
      }).join('\n');
      return;
    }
    (function step() {
      if (li >= lines.length) { termOut.innerHTML = html + '<span class="p">$</span> <span class="caret"></span>'; return; }
      var l = lines[li];
      if (l[0] === '$ ') {
        ci++;
        termOut.innerHTML = html + '<span class="p">$</span> ' + esc(l[1].slice(0, ci)) + '<span class="caret"></span>';
        if (ci < l[1].length) { termTimer = setTimeout(step, 38); return; }
        html += '<span class="p">$</span> ' + esc(l[1]) + '\n';
      } else {
        html += (l[0] === 'ok' ? '<span class="k">' + esc(l[1]) + '</span>' : esc(l[1])) + '\n';
      }
      li++; ci = 0;
      termOut.innerHTML = html;
      termTimer = setTimeout(step, l[0] === '$ ' ? 220 : 380);
    })();
  }
  $('#term-run').addEventListener('click', function () { runTerminal(true); });

  /* ---------- Simulations (illustrative only) ---------- */
  function logLines(el, steps, done) {
    el.innerHTML = ''; el.classList.add('open');
    var i = 0;
    (function next() {
      if (i >= steps.length) { if (done) done(); return; }
      el.innerHTML += steps[i] + '\n'; el.scrollTop = el.scrollHeight; i++;
      setTimeout(next, reduced ? 0 : 420);
    })();
  }
  var failoverState = false;
  var simFail = $('#sim-failover');
  simFail.querySelector('[data-sim]').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    var f = function (k) { return simFail.querySelector('[data-f="' + k + '"]'); };
    var toVM2 = !failoverState;
    var T = lang() === 'fr'
      ? (toVM2 ? ['<span class="p">PS&gt;</span> Stop-VM TestVM (VM1)', '<span class="w">Réplication des dernières modifications vers VM2…</span>', '<span class="p">PS&gt;</span> Start-VMFailover -Prepare  <span class="k">OK</span>', '<span class="p">PS&gt;</span> Start-VMFailover (VM2)  <span class="k">OK</span>', '<span class="p">PS&gt;</span> Start-VM TestVM (VM2)  <span class="k">Running</span>', '<span class="k">Basculement planifié terminé · aucune perte de données</span>']
               : ['<span class="p">PS&gt;</span> Set-VMReplication -Reverse', '<span class="w">Resynchronisation VM2 → VM1…</span>', '<span class="p">PS&gt;</span> Start-VMFailover (VM1)  <span class="k">OK</span>', '<span class="k">Retour sur le site principal · réplication NORMAL</span>'])
      : (toVM2 ? ['<span class="p">PS&gt;</span> Stop-VM TestVM (VM1)', '<span class="w">Replicating latest changes to VM2…</span>', '<span class="p">PS&gt;</span> Start-VMFailover -Prepare  <span class="k">OK</span>', '<span class="p">PS&gt;</span> Start-VMFailover (VM2)  <span class="k">OK</span>', '<span class="p">PS&gt;</span> Start-VM TestVM (VM2)  <span class="k">Running</span>', '<span class="k">Planned failover complete · no data loss</span>']
               : ['<span class="p">PS&gt;</span> Set-VMReplication -Reverse', '<span class="w">Resynchronizing VM2 → VM1…</span>', '<span class="p">PS&gt;</span> Start-VMFailover (VM1)  <span class="k">OK</span>', '<span class="k">Back on the primary site · replication NORMAL</span>']);
    f('health').textContent = 'SYNCING'; f('health').className = 'warn';
    emit('failover', { phase: 'start', toVM2: toVM2 });
    logLines(f('log'), T, function () {
      failoverState = toVM2;
      f('primary').textContent = toVM2 ? 'VM2' : 'VM1';
      f('replica').textContent = toVM2 ? 'VM1' : 'VM2';
      f('health').textContent = 'NORMAL'; f('health').className = 'ok';
      emit('failover', { phase: 'done', toVM2: toVM2 });
      btn.disabled = false;
      btn.innerHTML = toVM2 ? '<span lang="fr">Revenir sur VM1</span><span lang="en">Fail back to VM1</span>'
                            : '<span lang="fr">Simuler un basculement</span><span lang="en">Simulate failover</span>';
    });
  });

  var simAns = $('#sim-ansible');
  simAns.querySelector('[data-sim]').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    emit('ansible', { phase: 'start' });
    logLines(simAns.querySelector('[data-f="log"]'), [
      '<span class="p">$</span> ansible-playbook -i inventory.ini apache.yml',
      'PLAY [webservers] *************************************',
      'TASK [Gathering Facts]  <span class="k">ok: [client1]  ok: [client2]</span>',
      'TASK [Install apache2]  <span class="w">changed: [client1]  changed: [client2]</span>',
      'TASK [Ensure apache2 is running]  <span class="k">ok: [client1]  ok: [client2]</span>',
      'PLAY RECAP  <span class="k">client1 ok=3 changed=1 failed=0 · client2 ok=3 changed=1 failed=0</span>'
    ], function () { btn.disabled = false; emit('ansible', { phase: 'done' }); });
  });

  /* ---------- Copy email ---------- */
  var toast = $('#toast'), toastT;
  function showToast(msg) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('show'); }, 1800); }
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.copy;
      var phone = b.dataset.copyKind === 'phone';
      var ok = function () { showToast(phone ? (lang() === 'fr' ? 'Numéro copié' : 'Number copied') : (lang() === 'fr' ? 'Adresse copiée' : 'Address copied')); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(ok, function () { showToast(v); });
      else showToast(v);
    });
  });

  /* ---------- Dock (desktop 3D controls) ---------- */
  $$('.dock button').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      emit(b.id.replace('btn-', ''), on);
    });
  });

  /* ---------- Mobile 3D lab ---------- */
  var labClose = $('#lab-close');
  $('#open-lab').addEventListener('click', function () {
    if (root.classList.contains('no-webgl')) { showToast(lang() === 'fr' ? '3D non disponible sur cet appareil' : '3D not available on this device'); return; }
    root.classList.add('lab-open'); labClose.hidden = false; emit('lab', true);
  });
  labClose.addEventListener('click', function () { root.classList.remove('lab-open'); labClose.hidden = true; emit('lab', false); });

  /* ---------- Oscilloscope line in the dock ---------- */
  var osc = $('#osc-path'), t0 = 0;
  function drawOsc(t) {
    var d = 'M0 10';
    for (var x = 0; x <= 80; x += 2) d += ' L' + x + ' ' + (10 + Math.sin(x * 0.18 + t * 0.004) * 6 * Math.sin(t * 0.0013 + x * 0.03)).toFixed(1);
    osc.setAttribute('d', d);
    if (!reduced && !document.hidden) requestAnimationFrame(drawOsc);
  }
  if (osc && window.matchMedia('(min-width: 901px)').matches) requestAnimationFrame(drawOsc);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && osc && !reduced) requestAnimationFrame(drawOsc); });

  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  onScroll();
})();
