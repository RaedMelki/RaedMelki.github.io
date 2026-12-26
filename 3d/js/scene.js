// 3D "server room" for the portfolio. Original code, built only from Three.js primitives.
// Loaded as an ES module. On phones the Three.js library is only downloaded when the visitor opens the 3D lab.

const root = document.documentElement;
const canvas = document.getElementById('scene');
const tooltip = document.getElementById('tooltip');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const desktopMQ = window.matchMedia('(min-width: 901px)');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

// Bloom post-processing (optional: the scene still renders if this fails to load).
function loadPost() {
  return Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/OutputPass.js')
  ]).then(([a, b, c, d]) => ({ EffectComposer: a.EffectComposer, RenderPass: b.RenderPass, UnrealBloomPass: c.UnrealBloomPass, OutputPass: d.OutputPass }))
    .catch(() => null);
}

if (!hasWebGL()) {
  root.classList.add('no-webgl');
} else {
  let started = null;
  const start = () => { if (!started) started = Promise.all([import('three'), loadPost(), document.fonts ? document.fonts.ready : null]).then(([THREE, PP]) => build(THREE, PP)).catch((e) => { console.warn(e); root.classList.add('no-webgl'); }); return started; };
  if (desktopMQ.matches) start();
  desktopMQ.addEventListener('change', (e) => { if (e.matches) start(); });
  window.addEventListener('portfolio:lab', (e) => { if (e.detail) start(); });
}

function build(THREE, PP) {
  const lang = () => (root.dataset.lang === 'en' ? 'en' : 'fr');

  /* ---------- Renderer, scene, camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const NIGHT = { bg: new THREE.Color('#0b0f12'), hemi: 0.95, key: 1.3, fill: 0.5, exp: 1.1 };
  const DAY = { bg: new THREE.Color('#202a31'), hemi: 1.7, key: 2.0, fill: 0.9, exp: 1.25 };
  scene.background = NIGHT.bg.clone();
  scene.fog = new THREE.Fog(NIGHT.bg.clone(), 38, 85);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

  const hemi = new THREE.HemisphereLight('#cfe9ff', '#0a0d10', NIGHT.hemi);
  const key = new THREE.DirectionalLight('#ffffff', NIGHT.key); key.position.set(10, 22, 14);
  const fill = new THREE.DirectionalLight('#7fe7da', NIGHT.fill); fill.position.set(-16, 10, -8);
  scene.add(hemi, key, fill);

  /* ---------- Palette: one accent per zone (matches the page chapters) ---------- */
  const PAL = { home: '#22d3ee', term: '#34d399', win: '#4f8cff', lab: '#fbbf24', stack: '#a78bfa', up: '#fb7185', backup: '#fb923c', red: '#f43f5e' };
  const ZONE_COLOR = [PAL.home, PAL.term, PAL.win, PAL.lab, PAL.stack, PAL.up];
  const basic = {};
  const accentMat = (hex) => basic[hex] || (basic[hex] = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }));

  /* ---------- Materials ---------- */
  const M = {
    floor: new THREE.MeshStandardMaterial({ color: '#151b20', roughness: 0.9, metalness: 0.1 }),
    wall: new THREE.MeshStandardMaterial({ color: '#10161a', roughness: 1 }),
    rack: new THREE.MeshStandardMaterial({ color: '#2c363e', roughness: 0.5, metalness: 0.35 }),
    rackFace: new THREE.MeshStandardMaterial({ color: '#0e1316', roughness: 0.4, metalness: 0.6 }),
    unit: new THREE.MeshStandardMaterial({ color: '#2a333a', roughness: 0.5, metalness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: '#59646b', roughness: 0.4, metalness: 0.8 }),
    desk: new THREE.MeshStandardMaterial({ color: '#8d979f', roughness: 0.75 }),
    dark: new THREE.MeshStandardMaterial({ color: '#0a0d0f', roughness: 0.6 }),
    chair: new THREE.MeshStandardMaterial({ color: '#1f6f66', roughness: 0.7 }),
    tray: new THREE.MeshStandardMaterial({ color: '#2b3338', roughness: 0.6, metalness: 0.6 }),
    teal: new THREE.MeshBasicMaterial({ color: '#2dd4bf' }),
    amber: new THREE.MeshBasicMaterial({ color: '#f5a524' }),
    cableT: new THREE.MeshStandardMaterial({ color: '#2a4f8f', roughness: 0.6, emissive: '#10285a', emissiveIntensity: 0.7 }),
    cableA: new THREE.MeshStandardMaterial({ color: '#a8731b', roughness: 0.6, emissive: '#3a2708', emissiveIntensity: 0.6 }),
    cableG: new THREE.MeshStandardMaterial({ color: '#3a4349', roughness: 0.7 })
  };

  const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };

  /* ---------- Room ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), M.floor);
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(80, 66, '#1f4a45', '#18262b');
  grid.position.y = 0.01; grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);
  box(80, 14, 0.4, M.wall, 0, 7, -24);
  box(0.4, 14, 60, M.wall, -30, 7, 0);

  // Floor markings (aisles)
  const strip = (w, d, x, z, mat = M.teal) => { const s = box(w, 0.02, d, mat, x, 0.02, z); s.material = mat.clone(); s.material.transparent = true; s.material.opacity = 0.55; return s; };
  strip(40, 0.08, 2, 4.2); strip(40, 0.08, 2, -15.6); strip(0.08, 20, 21.8, -6); strip(0.08, 20, -17.8, -6, M.amber);

  /* ---------- Text labels (canvas sprites) ---------- */
  const labels = [];
  function label(lines, opts = {}) {
    const pad = 18, fs = opts.size || 30, lh = fs * 1.25;
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    g.font = `500 ${fs}px "IBM Plex Mono", monospace`;
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2;
    c.width = Math.ceil(w); c.height = Math.ceil(lines.length * lh + pad * 1.4);
    g.fillStyle = 'rgba(8,12,14,0.86)'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = opts.color || '#2dd4bf'; g.fillRect(0, 0, 5, c.height);
    g.strokeStyle = 'rgba(233,237,232,0.25)'; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2);
    lines.forEach((l, i) => {
      g.font = `${i === 0 ? 500 : 400} ${fs}px "IBM Plex Mono", monospace`;
      g.fillStyle = i === 0 ? '#e9ede8' : '#9aa6a1';
      g.fillText(l, pad, pad * 0.7 + fs + i * lh - 4);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false, transparent: true, sizeAttenuation: false }));
    const k = (opts.scale || 1) * 0.00034;
    s.scale.set(c.width * k, c.height * k, 1);
    s.center.set(0.5, 0);
    s.userData.w = s.scale.x; s.userData.h = s.scale.y;
    s.renderOrder = 10; s.userData.zone = opts.zone; s.userData.op = 1; scene.add(s); labels.push(s); return s;
  }

  /* ---------- LEDs (one instanced mesh for the whole room) ---------- */
  const LED_MAX = 900;
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), new THREE.MeshBasicMaterial({ toneMapped: false }), LED_MAX);
  leds.count = 0; scene.add(leds);
  const ledMeta = []; // {group, base: Color, mode}
  const tmpM = new THREE.Matrix4(); const tmpC = new THREE.Color();
  const LED = { teal: new THREE.Color('#38f0d6'), green: new THREE.Color('#4ade80'), amber: new THREE.Color('#ffb02e'), red: new THREE.Color('#ff4d4a'), off: new THREE.Color('#123') };
  function addLed(x, y, z, group, color = LED.green) {
    if (leds.count >= LED_MAX) return;
    tmpM.makeTranslation(x, y, z); leds.setMatrixAt(leds.count, tmpM); leds.setColorAt(leds.count, color);
    ledMeta.push({ group, base: color.clone(), override: null }); leds.count++;
  }

  /* ---------- Hover targets ---------- */
  const pickables = [];
  const info = (obj, fr, en) => { obj.traverse((o) => { if (o.isMesh) { o.userData.info = { fr, en }; pickables.push(o); } }); };

  /* ---------- Rack builder ---------- */
  function rack(x, z, opts = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = opts.rot || 0; scene.add(g);
    const H = opts.h || 4.2, W = 1.5, D = 1.6;
    box(W, H, D, M.rack, 0, H / 2, 0, g);
    box(W - 0.16, H - 0.3, 0.04, M.rackFace, 0, H / 2, D / 2 + 0.01, g);
    const units = opts.units || 8, uh = (H - 0.6) / units;
    const ledsLocal = [];
    for (let i = 0; i < units; i++) {
      const y = 0.4 + i * uh + uh / 2;
      box(W - 0.3, uh * 0.72, 0.06, M.unit, 0, y, D / 2 + 0.04, g);
      for (let k = 0; k < 3; k++) ledsLocal.push([-0.5 + k * 0.12, y, D / 2 + 0.085]);
      ledsLocal.push([0.52, y, D / 2 + 0.085]);
    }
    // top accent strip
    const accent = box(W + 0.02, 0.07, 0.07, accentMat(opts.accent || PAL.home), 0, H - 0.03, D / 2 + 0.02, g);
    box(0.05, H - 0.2, 0.05, accentMat(opts.accent || PAL.home), -W / 2 - 0.01, H / 2, D / 2 + 0.01, g);
    box(W - 0.2, 0.02, D - 0.2, M.rackFace, 0, H + 0.01, 0, g);
    g.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    ledsLocal.forEach((p, i) => {
      v.set(p[0], p[1], p[2]).applyMatrix4(g.matrixWorld);
      addLed(v.x, v.y, v.z, opts.group || 'misc', i % 4 === 3 ? LED.teal : LED.green);
    });
    g.userData.accent = accent; g.userData.top = H;
    return g;
  }

  /* ---------- Zone: admin desk (chapters 0–1) ---------- */
  const DESK = new THREE.Vector3(-11, 0, 9);
  const desk = new THREE.Group(); desk.position.copy(DESK); desk.rotation.y = 0.5; scene.add(desk);
  box(5.2, 0.12, 2.2, M.desk, 0, 1.5, 0, desk);
  [[-2.4, -0.9], [2.4, -0.9], [-2.4, 0.9], [2.4, 0.9]].forEach(([x, z]) => box(0.1, 1.5, 0.1, M.steel, x, 0.75, z, desk));
  box(1.0, 1.1, 2.0, M.desk, 1.9, 0.6, 0, desk);
  // monitors with live canvas screens
  function screen(w, h) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return { c, g: c.getContext('2d'), t, mat: new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) };
  }
  const scrTerm = screen(1.9, 1.15), scrTopo = screen(1.9, 1.15);
  function monitor(x, rotY, scr) {
    const m = new THREE.Group(); m.position.set(x, 1.56, -0.55); m.rotation.y = rotY; desk.add(m);
    box(0.08, 0.5, 0.08, M.steel, 0, 0.25, 0, m); box(0.5, 0.03, 0.3, M.steel, 0, 0.01, 0, m);
    box(2.0, 1.25, 0.07, M.dark, 0, 1.15, 0, m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.13), scr.mat); p.position.set(0, 1.15, 0.04); m.add(p);
    return m;
  }
  monitor(-1.0, 0.18, scrTerm); monitor(1.1, -0.18, scrTopo);
  box(1.4, 0.04, 0.45, M.dark, -0.2, 1.58, 0.35, desk); // keyboard
  // chair
  const chair = new THREE.Group(); chair.position.set(-0.2, 0, 1.4); desk.add(chair);
  box(0.9, 0.12, 0.9, M.chair, 0, 0.95, 0, chair); box(0.9, 1.0, 0.12, M.chair, 0, 1.5, 0.45, chair);
  box(0.08, 0.9, 0.08, M.steel, 0, 0.45, 0, chair); box(0.9, 0.05, 0.08, M.steel, 0, 0.05, 0, chair); box(0.08, 0.05, 0.9, M.steel, 0, 0.05, 0, chair);
  // mini homelab switch on the desk
  const sw = box(1.2, 0.14, 0.5, M.rack, 1.9, 1.63, 0.1, desk);
  desk.updateMatrixWorld(true);
  { const v = new THREE.Vector3(); for (let i = 0; i < 8; i++) { v.set(1.42 + i * 0.12, 1.66, 0.36).applyMatrix4(desk.matrixWorld); addLed(v.x, v.y, v.z, 'desk', i % 3 ? LED.green : LED.amber); } }
  info(desk, ['Poste d\'administration', 'Console, PowerShell, SSH'], ['Admin workstation', 'Console, PowerShell, SSH']);
  info(sw, ['Switch de labo', 'TCP/IP · routage et commutation · IPv6'], ['Lab switch', 'TCP/IP · routing and switching · IPv6']);

  const termLines = ['$ whoami', 'raed-melki', '$ ls ~/labs', 'windows-ad  hyperv-replica', 'proxmox-nfs  ansible  k3s', '$ ping -c1 vm1.mydomain.local', '64 bytes: icmp_seq=1 ttl=128'];
  function drawTerm(t) {
    const { g, c } = scrTerm; g.fillStyle = '#04110f'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#2dd4bf'; g.fillRect(0, 0, c.width, 26); g.fillStyle = '#04110f'; g.font = '500 15px "IBM Plex Mono", monospace'; g.fillText('raed@homelab:~', 10, 18);
    const n = Math.floor(t / 900) % (termLines.length + 3);
    g.font = '15px "IBM Plex Mono", monospace';
    for (let i = 0; i < Math.min(n, termLines.length); i++) { g.fillStyle = termLines[i][0] === '$' ? '#7ff5e3' : '#9fb7b1'; g.fillText(termLines[i], 14, 52 + i * 24); }
    if (Math.floor(t / 450) % 2) { g.fillStyle = '#2dd4bf'; g.fillRect(14, 40 + Math.min(n, termLines.length) * 24, 9, 16); }
    // small sparkline
    g.strokeStyle = '#2dd4bf'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x < c.width - 28; x += 4) { const y = c.height - 34 + Math.sin(x * 0.05 + t * 0.004) * 10; x ? g.lineTo(14 + x, y) : g.moveTo(14, y); }
    g.stroke(); scrTerm.t.needsUpdate = true;
  }
  function drawTopo(t, primary) {
    const { g, c } = scrTopo; g.fillStyle = '#071014'; g.fillRect(0, 0, c.width, c.height);
    g.font = '500 14px "IBM Plex Mono", monospace'; g.fillStyle = '#9fb7b1'; g.fillText('mydomain.local · topology', 14, 24);
    const N = { vm1: [110, 120], vm2: [256, 120], vm3: [402, 120], pve: [180, 230], nfs: [330, 230] };
    const link = (a, b, col) => { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(...N[a]); g.lineTo(...N[b]); g.stroke(); };
    link('vm1', 'vm2', '#2dd4bf'); link('vm1', 'vm3', '#f5a524'); link('pve', 'nfs', '#2dd4bf'); link('vm2', 'pve', '#33424a'); link('vm3', 'nfs', '#33424a');
    Object.entries(N).forEach(([k, [x, y]]) => {
      const on = !(k === 'vm1' && primary === 'VM2');
      g.fillStyle = on ? '#0f2a27' : '#2a1312'; g.strokeStyle = on ? '#2dd4bf' : '#ff4d4a'; g.lineWidth = 2;
      g.fillRect(x - 40, y - 18, 80, 36); g.strokeRect(x - 40, y - 18, 80, 36);
      g.fillStyle = '#e9ede8'; g.fillText(k.toUpperCase(), x - 18, y + 5);
    });
    const px = (t * 0.12) % 146; g.fillStyle = '#2dd4bf'; g.fillRect(150 + px - 3, 117, 6, 6);
    scrTopo.t.needsUpdate = true;
  }

  /* ---------- Zone: Windows Server infrastructure (chapter 2) ---------- */
  const WIN = new THREE.Vector3(0, 0, 0);
  const plat = box(13, 0.06, 5.6, new THREE.MeshStandardMaterial({ color: '#0f1a2e', emissive: '#0c1f45', emissiveIntensity: 0.8 }), WIN.x, 0.03, WIN.z);
  const platEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(13, 0.06, 5.6)), new THREE.LineBasicMaterial({ color: PAL.win, toneMapped: false }));
  platEdge.position.copy(plat.position); scene.add(platEdge);
  const vm1 = rack(-4, 0, { group: 'vm1', accent: PAL.win }), vm2 = rack(0, 0, { group: 'vm2', accent: PAL.win }), vm3 = rack(4, 0, { group: 'vm3', accent: PAL.backup });
  info(vm1, ['VM1 · Windows Server', 'AD DS · DNS · DHCP (mydomain.local)', 'Hyper-V imbriqué · serveur principal'], ['VM1 · Windows Server', 'AD DS · DNS · DHCP (mydomain.local)', 'Nested Hyper-V · primary server']);
  info(vm2, ['VM2 · Windows Server', 'Membre du domaine · Hyper-V', 'Serveur Replica'], ['VM2 · Windows Server', 'Domain member · Hyper-V', 'Replica server']);
  info(vm3, ['VM3 · Windows Server', 'Windows Server Backup', 'Planification quotidienne · disque dédié'], ['VM3 · Windows Server', 'Windows Server Backup', 'Daily schedule · dedicated disk']);
  // backup disk next to VM3
  const disk = box(0.9, 0.5, 1.1, new THREE.MeshStandardMaterial({ color: '#3a2a12', roughness: 0.5, metalness: 0.4, emissive: '#2a1800', emissiveIntensity: 0.5 }), 5.6, 0.25, 0.9);
  info(disk, ['Disque de sauvegarde dédié', 'VM3 · Windows Server Backup'], ['Dedicated backup disk', 'VM3 · Windows Server Backup']);
  const lblWin = [
    label(['VM1 · AD DS / DNS / DHCP'], { zone: 2, color: PAL.win }).translateX(-4).translateY(4.45),
    label(['VM2 · REPLICA'], { zone: 2, color: PAL.win }).translateY(4.45),
    label(['VM3 · BACKUP'], { color: PAL.backup, zone: 2 }).translateX(4).translateY(4.45),
    label(['HOST · VMware Workstation', 'nested Hyper-V · mydomain.local'], { scale: 0.85, zone: 2, color: PAL.win })
  ];
  lblWin[3].position.set(-4.6, 0.7, 3.4);

  function zonePad(w, d, x, z, hex, emissive) {
    const m = box(w, 0.05, d, new THREE.MeshStandardMaterial({ color: '#0d1117', emissive, emissiveIntensity: 0.6 }), x, 0.025, z);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.05, d)), new THREE.LineBasicMaterial({ color: hex, toneMapped: false }));
    e.position.copy(m.position); scene.add(e); return m;
  }
  zonePad(10, 14, 14, -3, PAL.lab, '#2a1d05');
  zonePad(14, 5, 1, -12, PAL.stack, '#1b1236');
  zonePad(6, 4.4, -11, 9, PAL.term, '#06261b');

  /* ---------- Zone: Proxmox + Ansible (chapter 3) ---------- */
  const pve1 = rack(11, -7, { group: 'pve', h: 3.6, units: 6, accent: PAL.lab }), pve2 = rack(14, -7, { group: 'pve', h: 3.6, units: 6, accent: PAL.lab });
  const nfs = rack(17, -7, { group: 'nfs', h: 2.6, units: 4, accent: PAL.lab });
  info(pve1, ['pve-node1 · Proxmox VE 9', 'Cluster créé · serveur NFS'], ['pve-node1 · Proxmox VE 9', 'Cluster created · NFS server']);
  info(pve2, ['pve-node2 · Proxmox VE 9', 'Deuxième nœud installé'], ['pve-node2 · Proxmox VE 9', 'Second node installed']);
  info(nfs, ['Stockage NFS partagé', 'Ajouté au stockage Proxmox'], ['Shared NFS storage', 'Added as Proxmox storage']);
  label(['PROXMOX VE · 2 nodes + NFS'], { zone: 3, color: PAL.lab }).position.set(14, 4.7, -7);
  const ctl = rack(10, 1, { group: 'ansible', h: 2.2, units: 3, rot: 0.4, accent: PAL.lab });
  const cl1 = rack(15, 0, { group: 'client1', h: 2.6, units: 4, rot: -0.3, accent: PAL.lab }), cl2 = rack(17.5, 2.4, { group: 'client2', h: 2.6, units: 4, rot: -0.5, accent: PAL.lab });
  info(ctl, ['Nœud de contrôle Ansible', 'Inventaire · clés Ed25519'], ['Ansible control node', 'Inventory · Ed25519 keys']);
  info(cl1, ['client1 · Ubuntu', 'Apache installé par playbook'], ['client1 · Ubuntu', 'Apache installed by playbook']);
  info(cl2, ['client2 · Ubuntu', 'Apache installé par playbook'], ['client2 · Ubuntu', 'Apache installed by playbook']);
  label(['ANSIBLE · apache.yml'], { zone: 3, color: PAL.lab }).position.set(10, 3.3, 1);
  label(['client1'], { zone: 3, color: PAL.lab, scale: 0.8 }).position.set(15, 3.5, 0); label(['client2'], { zone: 3, color: PAL.lab, scale: 0.8 }).position.set(17.5, 3.5, 2.4);
  // KVM / Vagrant pair (small boxes)
  const kvm = new THREE.Group(); kvm.position.set(19.5, 0, -2); scene.add(kvm);
  box(1.0, 1.0, 1.0, M.rack, 0, 0.5, 0, kvm); box(1.0, 1.0, 1.0, M.rack, 0, 0.5, 1.4, kvm);
  info(kvm, ['KVM · 2 nœuds Vagrant', 'Authentification SSH par clés'], ['KVM · 2 Vagrant nodes', 'SSH key authentication']);
  label(['KVM · Vagrant'], { scale: 0.8, zone: 3, color: PAL.lab }).position.set(19.5, 1.9, -1.3);

  /* ---------- Zone: containers, K3s, cloud (chapter 4) ---------- */
  const k3s = [];
  const k3sGroup = new THREE.Group(); scene.add(k3sGroup);
  [[-4, -12], [-1.5, -12], [1, -12]].forEach(([x, z], i) => {
    const n = box(2, 0.7, 2, M.rack, x, 0.35, z, k3sGroup);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(n.geometry), new THREE.LineBasicMaterial({ color: PAL.stack, toneMapped: false })); edge.position.copy(n.position); k3sGroup.add(edge);
    for (let p = 0; p < (i === 0 ? 2 : 3); p++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: '#c4b5fd', emissive: '#7c3aed', emissiveIntensity: 0.6, roughness: 0.4 }));
      pod.position.set(x - 0.55 + p * 0.55, 1.0, z); pod.userData.phase = Math.random() * 6; k3sGroup.add(pod); k3s.push(pod);
    }
  });
  info(k3sGroup, ['Cluster Kubernetes K3s · 3 nœuds', 'Nœuds, pods, services vérifiés avec kubectl'], ['K3s Kubernetes cluster · 3 nodes', 'Nodes, pods, services checked with kubectl']);
  label(['K3s · kubectl get nodes'], { zone: 4, color: PAL.stack }).position.set(-1.5, 2.6, -12);

  const docker = new THREE.Group(); docker.position.set(6, 0, -12); scene.add(docker);
  [['#22d3ee', 'frontend'], ['#a78bfa', 'backend'], ['#fb7185', 'postgres']].forEach(([col], i) => {
    box(2.6, 0.8, 1.2, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.2, emissive: col, emissiveIntensity: 0.12 }), 0, 0.42 + i * 0.86, 0, docker);
  });
  info(docker, ['Docker Compose', 'Nginx · API Python · PostgreSQL', 'Vérifié du navigateur à la base'], ['Docker Compose', 'Nginx · Python API · PostgreSQL', 'Verified from browser to database']);
  label(['docker compose up', 'web · api · postgres'], { scale: 0.85, zone: 4, color: PAL.stack }).position.set(6, 3.4, -12);

  const cloud = new THREE.Group(); cloud.position.set(9, 6.5, -16); scene.add(cloud);
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.16, roughness: 1, emissive: '#a78bfa', emissiveIntensity: 0.2, depthWrite: false });
  [[0, 0, 0, 1.6], [1.6, -0.2, 0.2, 1.2], [-1.6, -0.3, 0, 1.1], [0.6, 0.8, -0.2, 1.1], [-0.7, 0.6, 0.3, 1]].forEach(([x, y, z, r]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), cloudMat); s.position.set(x, y, z); cloud.add(s);
  });
  const cloudWire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), new THREE.MeshBasicMaterial({ color: PAL.stack, toneMapped: false, wireframe: true, transparent: true, opacity: 0.25 }));
  cloud.add(cloudWire);
  info(cloud, ['Labs AWS Academy', 'EC2 · S3 · IAM · VPC · RDS · Lambda', 'CI/CD : CodePipeline'], ['AWS Academy labs', 'EC2 · S3 · IAM · VPC · RDS · Lambda', 'CI/CD: CodePipeline']);
  label(['AWS Academy · labs'], { zone: 4, color: PAL.stack }).position.set(9, 9.4, -16);

  /* ---------- Core switch + cable trays ---------- */
  const core = rack(-8, -4, { group: 'core', h: 3.2, units: 6, accent: PAL.home });
  info(core, ['Cœur de réseau', 'Routage et commutation · VLAN · IPv6'], ['Network core', 'Routing and switching · VLAN · IPv6']);
  label(['CORE · switch'], { zone: 1 }).position.set(-8, 4.2, -4);
  const trayY = 6.2;
  const trays = [[-8, -4, 17, -4], [-4, -4, -4, 0], [0, -4, 0, 0], [4, -4, 4, 0], [11, -4, 11, -7], [14, -4, 14, -7], [10, -4, 10, 1], [-8, -4, -8, -12], [-8, -12, 6, -12]];
  trays.forEach(([x1, z1, x2, z2]) => {
    const len = Math.hypot(x2 - x1, z2 - z1) + 0.4;
    const t = box(x1 === x2 ? 0.5 : len, 0.12, x1 === x2 ? len : 0.5, M.tray, (x1 + x2) / 2, trayY, (z1 + z2) / 2);
    t.material = M.tray;
  });

  /* ---------- Cables & packets ---------- */
  const flows = []; // {curve, color, speed, enabled, dir}
  function cable(points, mat, color, speed = 0.25, name = '') {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.045, 6, false), mat));
    const f = { curve, color: new THREE.Color(color), speed, enabled: true, dir: 1, name, burst: 0 };
    flows.push(f); return f;
  }
  const up = (x, z, y = trayY) => [x, y, z];
  const fRep = cable([[-4, 4.3, 0], up(-4, 0), up(-4, -4), up(0, -4), up(0, 0), [0, 4.3, 0]], M.cableT, PAL.win, 0.22, 'replica');
  const fBak = cable([[-4, 4.3, 0.3], up(-4, 0.3, 6.6), up(-2, -4.3, 6.6), up(4, -4.3, 6.6), up(4, 0.3, 6.6), [4, 4.3, 0.3]], M.cableA, PAL.backup, 0.14, 'backup');
  const fNfs1 = cable([[11, 3.7, -7], up(11, -7), up(11, -4), up(17, -4), [17, 2.7, -7]], M.cableT, PAL.lab, 0.18, 'nfs');
  const fNfs2 = cable([[14, 3.7, -7], up(14, -7, 6.0), up(17, -6.6, 6.0), [17, 2.7, -6.6]], M.cableT, PAL.lab, 0.2, 'nfs');
  const fAns1 = cable([[10, 2.3, 1], up(10, 1, 5.2), up(15, 0, 5.2), [15, 2.7, 0]], M.cableG, '#4ade80', 0.3, 'ansible');
  const fAns2 = cable([[10, 2.3, 1.2], up(10, 1.2, 5.0), up(17.5, 2.4, 5.0), [17.5, 2.7, 2.4]], M.cableG, '#4ade80', 0.3, 'ansible');
  const fCore = cable([[-8, 3.3, -4], up(-8, -4), up(-8, -12), up(-1.5, -12), [-1.5, 0.8, -12]], M.cableG, PAL.home, 0.2, 'core');
  const fCore2 = cable([[-8, 3.3, -3.8], up(-8, -3.8, 6.4), up(-4, -3.8, 6.4), [-4, 4.3, -0.2]], M.cableG, PAL.home, 0.25, 'core');
  const fDesk = cable([[-10.2, 1.7, 8.6], [-9.5, 0.05, 7], [-8, 0.05, 2], [-8, 0.05, -3], [-8, 0.6, -4]], M.cableG, PAL.term, 0.3, 'desk');
  fAns1.enabled = fAns2.enabled = false;

  const PK_MAX = 160;
  const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), PK_MAX);
  scene.add(packets);
  const pk = []; // {flow, t}
  flows.forEach((f) => { for (let i = 0; i < 5; i++) pk.push({ flow: f, t: i / 5 }); });
  const pos = new THREE.Vector3();

  /* ---------- Atmosphere: zone lights, pulse rings, scanner, particles ---------- */
  const ZONES = [
    { c: new THREE.Vector3(3, 0, -3), r: 16 },    // 0 overview
    { c: new THREE.Vector3(-11, 0, 9), r: 3.5 },  // 1 desk
    { c: new THREE.Vector3(0, 0, 0), r: 7 },      // 2 windows
    { c: new THREE.Vector3(14, 0, -3), r: 7 },    // 3 labs
    { c: new THREE.Vector3(1, 0, -12), r: 7 },    // 4 stack
    { c: new THREE.Vector3(3, 0, -3), r: 16 }     // 5 overview
  ];
  const zoneLights = ZONES.map((z, i) => {
    const l = new THREE.PointLight(ZONE_COLOR[i], 0, 22, 1.6); l.position.set(z.c.x, 5, z.c.z); scene.add(l); return l;
  });
  // expanding rings on the floor of the active zone
  const rings = [0, 1, 2].map((k) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: PAL.home, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.userData.k = k / 3; scene.add(m); return m;
  });
  // scanner beam sweeping the active zone
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 7), new THREE.MeshBasicMaterial({ color: PAL.home, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  beam.position.y = 3.5; scene.add(beam);
  // floating data motes
  const PN = 650, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(PN * 3), pSpd = new Float32Array(PN);
  for (let i = 0; i < PN; i++) { pPos[i * 3] = -26 + Math.random() * 52; pPos[i * 3 + 1] = Math.random() * 12; pPos[i * 3 + 2] = -22 + Math.random() * 40; pSpd[i] = 0.15 + Math.random() * 0.45; }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  const motes = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, color: PAL.home, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  scene.add(motes);
  const accentNow = new THREE.Color(PAL.home), accentWant = new THREE.Color(PAL.home);
  let zoneT = 0;
  function updateAtmosphere(dt, t) {
    const zi = labMode ? 0 : chapter;
    accentWant.set(ZONE_COLOR[zi]); accentNow.lerp(accentWant, Math.min(1, dt * 3));
    zoneLights.forEach((l, i) => { const want = i === zi ? [0, 10, 55, 55, 45, 0][i] : 0; l.intensity += (want - l.intensity) * Math.min(1, dt * 3); });
    const z = ZONES[zi];
    rings.forEach((m) => {
      m.material.color.copy(accentNow);
      if (reduced) { m.material.opacity = 0; return; }
      const k = ((t * 0.00035) + m.userData.k) % 1;
      const r = z.r * (0.3 + k * 0.9); m.scale.set(r, r, 1); m.position.x = z.c.x; m.position.z = z.c.z;
      m.material.opacity = (1 - k) * 0.55;
    });
    beam.material.color.copy(accentNow);
    if (!reduced && zi > 1 && zi < 5) {
      zoneT += dt * 0.35; const sweep = Math.sin(zoneT) * z.r;
      beam.position.set(z.c.x + sweep, 3.5, z.c.z + 2.6); beam.material.opacity = Math.min(0.35, beam.material.opacity + dt);
    } else beam.material.opacity = Math.max(0, beam.material.opacity - dt);
    motes.material.color.copy(accentNow);
    if (!reduced) {
      const a = pGeo.attributes.position.array;
      for (let i = 0; i < PN; i++) { a[i * 3 + 1] += pSpd[i] * dt; if (a[i * 3 + 1] > 12) a[i * 3 + 1] = 0; }
      pGeo.attributes.position.needsUpdate = true;
    }
  }

  /* ---------- Camera keyframes per chapter ---------- */
  const K = [
    { p: [26, 17, 27], t: [2, 1, -3] },       // 0 home: overview
    { p: [-7.8, 4.6, 17.8], t: [-12.6, 2.4, 8.6] },  // 1 terminal: admin desk
    { p: [-1.6, 5.6, 17.5], t: [-3.2, 2.2, 0] },  // 2 windows zone
    { p: [30, 12, 17], t: [13.5, 1.5, -3] },   // 3 proxmox + ansible
    { p: [-2.5, 9.5, -3], t: [0.5, 0.8, -13] },   // 4 containers / k3s / cloud
    { p: [6, 30, 22], t: [2, 0, -4] }         // 5 uplink: top view
  ];
  const kp = K.map((k) => ({ p: new THREE.Vector3(...k.p), t: new THREE.Vector3(...k.t) }));
  const camPos = reduced ? kp[0].p.clone() : new THREE.Vector3(70, 48, 62), camTgt = kp[0].t.clone();
  const wantPos = camPos.clone(), wantTgt = camTgt.clone();
  const sections = Array.from(document.querySelectorAll('.chapter'));
  const ease = (x) => x * x * (3 - 2 * x);
  function scrollProgress() {
    const y = window.scrollY + window.innerHeight * 0.45;
    let p = 0;
    for (let i = 0; i < sections.length; i++) {
      const top = sections[i].offsetTop, next = i + 1 < sections.length ? sections[i + 1].offsetTop : top + sections[i].offsetHeight;
      if (y >= top) p = i + Math.min(1, (y - top) / Math.max(1, next - top));
    }
    return Math.min(p, sections.length - 1);
  }
  function targetFromScroll() {
    // hold each chapter's view for the first half of its section, then travel to the next one
    const p = scrollProgress(), i = Math.min(Math.floor(p), K.length - 1), f = p - i;
    const j = Math.min(i + 1, K.length - 1), k = ease(Math.max(0, (f - 0.5) / 0.5));
    wantPos.lerpVectors(kp[i].p, kp[j].p, k); wantTgt.lerpVectors(kp[i].t, kp[j].t, k);
  }

  /* ---------- Mobile lab: drag to orbit ---------- */
  let labMode = root.classList.contains('lab-open'), orbitAngle = 0.7, orbitDrag = null;
  window.addEventListener('portfolio:lab', (e) => { labMode = !!e.detail; resize(); });
  canvas.addEventListener('pointerdown', (e) => { if (labMode) { orbitDrag = e.clientX; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', (e) => { if (labMode && orbitDrag !== null) { orbitAngle -= (e.clientX - orbitDrag) * 0.008; orbitDrag = e.clientX; } });
  canvas.addEventListener('pointerup', () => { orbitDrag = null; });

  /* ---------- Inspector (hover tooltips) ---------- */
  let inspect = false; const mouse = new THREE.Vector2(9, 9); const ray = new THREE.Raycaster(); let mx = 0, my = 0, px = 0, py = 0;
  window.addEventListener('pointermove', (e) => {
    mx = e.clientX; my = e.clientY;
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    px = mouse.x; py = mouse.y;
  }, { passive: true });
  window.addEventListener('portfolio:inspect', (e) => { inspect = !!e.detail; canvas.parentElement.style.pointerEvents = inspect ? 'auto' : ''; if (!inspect) tooltip.hidden = true; });
  function updateTooltip() {
    if (!inspect) return;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    if (hit && hit.object.userData.info) {
      const lines = hit.object.userData.info[lang()];
      tooltip.innerHTML = '<b>' + lines[0] + '</b>' + lines.slice(1).join('<br>');
      tooltip.hidden = false;
      tooltip.style.left = Math.min(mx + 16, window.innerWidth - 280) + 'px';
      tooltip.style.top = (my + 16) + 'px';
      canvas.style.cursor = 'help';
    } else { tooltip.hidden = true; canvas.style.cursor = ''; }
  }

  /* ---------- Dock: traffic + lights ---------- */
  let traffic = !reduced, lightsOn = false, lightK = 0;
  document.getElementById('btn-traffic').setAttribute('aria-pressed', String(traffic));
  window.addEventListener('portfolio:traffic', (e) => { traffic = !!e.detail; });
  window.addEventListener('portfolio:light', (e) => { lightsOn = !!e.detail; });

  /* ---------- Simulations from the page ---------- */
  let failPhase = null, primary = 'VM1';
  window.addEventListener('portfolio:failover', (e) => {
    const d = e.detail;
    if (d.phase === 'start') { failPhase = 'sync'; fRep.speed = 0.6; }
    else { failPhase = null; primary = d.toVM2 ? 'VM2' : 'VM1'; fRep.dir = d.toVM2 ? -1 : 1; fRep.speed = 0.22; }
  });
  let ansFlash = 0;
  window.addEventListener('portfolio:ansible', (e) => {
    if (e.detail.phase === 'start') { fAns1.enabled = fAns2.enabled = true; fAns1.burst = fAns2.burst = 4; }
    else { ansFlash = 2.5; setTimeout(() => { fAns1.enabled = fAns2.enabled = false; }, 2500); }
  });

  /* ---------- Labels follow the active chapter ---------- */
  let chapter = 0;
  window.addEventListener('portfolio:chapter', (e) => { chapter = e.detail; });
  function updateLabels(dt) {
    const overview = labMode || chapter === 0 || chapter === 5;
    labels.forEach((l) => {
      const want = overview ? (l.userData.zone === 1 ? 0 : 0.9) : (l.userData.zone === chapter ? 1 : 0);
      l.userData.op += (want - l.userData.op) * Math.min(1, dt * 6);
      l.material.opacity = l.userData.op; l.visible = l.userData.op > 0.02;
      const sc = overview ? 0.8 : 1; l.scale.x = l.userData.w * sc; l.scale.y = l.userData.h * sc;
    });
  }

  /* ---------- Bloom ---------- */
  let composer = null, bloom = null;
  if (PP) {
    composer = new PP.EffectComposer(renderer);
    composer.addPass(new PP.RenderPass(scene, camera));
    bloom = new PP.UnrealBloomPass(new THREE.Vector2(512, 512), 0.85, 0.55, 0.62);
    composer.addPass(bloom);
    composer.addPass(new PP.OutputPass());
  }

  /* ---------- Resize ---------- */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
    camera.aspect = w / h;
    // Shift the image right on desktop so the scene sits beside the text panel.
    camera.filmOffset = (!labMode && w > 900) ? -Math.min(7, w / 240) : 0;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  /* ---------- Loop ---------- */
  const clock = { last: performance.now(), elapsedTime: 0, getDelta() { const n = performance.now(), d = (n - this.last) / 1000; this.last = n; this.elapsedTime += d; return d; } };
  let lastLed = 0, lastScr = 0, visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { clock.getDelta(); requestAnimationFrame(loop); } });

  function updateLeds(t) {
    for (let i = 0; i < leds.count; i++) {
      const m = ledMeta[i];
      let c = m.base;
      if (m.group === 'vm1' && primary === 'VM2') c = LED.red;
      else if (failPhase === 'sync' && (m.group === 'vm1' || m.group === 'vm2')) c = (Math.random() < 0.5) ? LED.amber : LED.off;
      else if (ansFlash > 0 && (m.group === 'client1' || m.group === 'client2' || m.group === 'ansible')) c = Math.random() < 0.6 ? LED.green : LED.off;
      else if (!reduced && Math.sin(i * 0.9 - t * 0.006) > 0.82) c = LED.off;
      else if (!reduced && Math.random() < 0.05) c = LED.off;
      leds.setColorAt(i, c);
    }
    leds.instanceColor.needsUpdate = true;
  }

  function loop() {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime * 1000;
    if (canvas.offsetParent === null && !labMode) { requestAnimationFrame(loop); return; } // hidden (mobile, lab closed)

    // camera
    if (labMode) {
      const narrow = camera.aspect < 1, r = narrow ? 48 : 34; wantPos.set(Math.cos(orbitAngle) * r + 2, narrow ? 30 : 20, Math.sin(orbitAngle) * r - 4); wantTgt.set(3, 0, -4);
      if (!orbitDrag && !reduced) orbitAngle += dt * 0.08;
    } else targetFromScroll();
    const k = reduced ? 1 : 1 - Math.pow(0.0025, dt);
    camPos.lerp(wantPos, k); camTgt.lerp(wantTgt, k);
    camera.position.copy(camPos);
    if (!labMode && !reduced) camera.position.add(new THREE.Vector3(px * 0.6, py * 0.35, 0));
    camera.lookAt(camTgt);

    // lights (day/night)
    lightK += ((lightsOn ? 1 : 0) - lightK) * Math.min(1, dt * 4);
    hemi.intensity = THREE.MathUtils.lerp(NIGHT.hemi, DAY.hemi, lightK);
    key.intensity = THREE.MathUtils.lerp(NIGHT.key, DAY.key, lightK);
    fill.intensity = THREE.MathUtils.lerp(NIGHT.fill, DAY.fill, lightK);
    scene.background.lerpColors(NIGHT.bg, DAY.bg, lightK); scene.fog.color.copy(scene.background);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(NIGHT.exp, DAY.exp, lightK);

    // packets
    let n = 0;
    for (const p of pk) {
      const f = p.flow;
      if (!traffic || !f.enabled || n >= PK_MAX) continue;
      p.t = (p.t + dt * f.speed * (f.burst ? 2.2 : 1)) % 1;
      const u = f.dir > 0 ? p.t : 1 - p.t;
      f.curve.getPointAt(u, pos);
      tmpM.makeTranslation(pos.x, pos.y, pos.z); packets.setMatrixAt(n, tmpM);
      tmpC.copy(failPhase === 'sync' && f === fRep ? LED.amber : f.color); packets.setColorAt(n, tmpC); n++;
    }
    flows.forEach((f) => { if (f.burst) f.burst = Math.max(0, f.burst - dt); });
    packets.count = n; packets.instanceMatrix.needsUpdate = true; if (packets.instanceColor) packets.instanceColor.needsUpdate = true;

    // pods, cloud, accents
    if (!reduced) {
      k3s.forEach((pod) => { pod.position.y = 1.0 + Math.sin(t * 0.002 + pod.userData.phase) * 0.08; pod.rotation.y += dt * 0.4; });
      cloud.position.y = 6.5 + Math.sin(t * 0.0008) * 0.3; cloudWire.rotation.y += dt * 0.1;
    }
    vm1.userData.accent.material = accentMat(primary === 'VM2' ? PAL.red : PAL.win);
    if (ansFlash > 0) ansFlash -= dt;

    if (t - lastLed > 140) { updateLeds(t); lastLed = t; }
    if (t - lastScr > 120) { drawTerm(t); drawTopo(t, primary); lastScr = t; }
    updateTooltip(); updateLabels(dt);

    updateAtmosphere(dt, t);
    if (composer) composer.render(dt); else renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    drawTerm(0); drawTopo(0, primary); updateLeds(0);
    root.classList.add('scene-ready');
    requestAnimationFrame(loop);
  });
}
