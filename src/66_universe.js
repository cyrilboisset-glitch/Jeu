/* ============================================================ Univers : second soleil, Porte, dangers, créatures, factions, contrebande */
const here = () => systemAt(player.pos);

/* ---------- Le soleil de Nadir et l'ambiance de chaque système ---------- */
const sun2Mat = sunMat.clone();
sun2Mat.uniforms.uLo.value.set(.08, .26, 1.0); sun2Mat.uniforms.uHi.value.set(1.4, 2.1, 3.2); sun2Mat.uniforms.uLimb.value.set(.4, .8, 2.8);
const sun2 = new THREE.Mesh(sunMesh.geometry, sun2Mat);
sun2.scale.setScalar(SUNS[1].r); sun2.position.copy(NADIR);
const corona2 = new THREE.Mesh(quadGeo, coronaMaterial('#6aa8ff', .42));
corona2.scale.setScalar(SUNS[1].r * 10.4); corona2.position.copy(NADIR); corona2.frustumCulled = false;
scene.add(sun2, corona2);
let skySystem = 0;
function applySystem(i) {
  skySystem = i;
  setSector(i ? 2 : 0); bakeNebula();
  sunLight.color.setHex(SUNS[i].light);
  $('maphead').firstElementChild.textContent = SYSTEM_NAMES[i];
}

/* ---------- La Porte ---------- */
const ACT1 = 12;                                        // chapitres du premier acte
const GATES = [{ pos: orbit(28500, 218, 250) }, { pos: nadirAt(9000, 205, 150) }];
const gateOpen = () => !G.arena && (G.story >= ACT1 || !!G.flags.gate);
const gateSwirl = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uOpen: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vP; void main(){ vP = position.xy/108.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT, uOpen; varying vec2 vP; ${NOISE}
    void main(){
      float r = length(vP), a = atan(vP.y, vP.x + 1e-5);
      float tw = a + r*7. - uT*1.3;
      float n = noise(vec3(cos(tw)*2.4, sin(tw)*2.4, r*6. - uT*1.7));
      float m = noise(vec3(cos(a*2. - r*11. + uT)*3., sin(a*2. - r*11. + uT)*3., uT*.4));
      vec3 col = mix(vec3(.05,.6,1.6), vec3(1.5,.15,1.3), m);
      float body = smoothstep(.3,.85,n) * smoothstep(1.,.75,r) + pow(max(1.-r, 0.), 3.)*1.4 + smoothstep(.1,0.,abs(r-.96))*.9;
      gl_FragColor = vec4(col * body * uOpen, 1.);
    }`
});
function gateModel() {
  const h = [], n = [];
  h.push(paint(new THREE.TorusGeometry(120, 9, 10, 72), C.H1), paint(new THREE.TorusGeometry(120, 3.5, 6, 72).translate(0, 0, 11), C.HR));
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; h.push(paint(box(12, 7, 24, Math.cos(a) * 126, Math.sin(a) * 126, 0, a + Math.PI / 2), i % 3 ? C.H2 : C.H3)); n.push(paint(box(5, 1, 1, Math.cos(a) * 126, Math.sin(a) * 126, 12.6, a + Math.PI / 2), i % 2 ? C.CY : C.MG)); }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + Math.PI / 4, x = Math.cos(a), y = Math.sin(a);
    h.push(paint(bar([x * 126, y * 126, 0], [x * 176, y * 176, 0], 5), C.H2), paint(box(24, 24, 36, x * 180, y * 180, 0, a), C.H1));
    n.push(paint(ball(5, x * 180, y * 180, 20), C.OR), paint(ball(5, x * 180, y * 180, -20), C.OR), paint(bar([x * 132, y * 132, 6], [x * 170, y * 170, 6], 1), C.CY));
  }
  n.push(paint(hoop(110, 1.4, 0, 0, 0, 96), C.CY), paint(hoop(131, .9, 0, 0, 9, 96), C.MG), paint(hoop(131, .9, 0, 0, -9, 96), C.MG));
  const group = model(h, n), g = new THREE.Group();
  const meshes = new THREE.Group();
  meshPair(meshes, h, n, [.2, .7, 1], .12, .7);
  const disk = new THREE.Mesh(new THREE.CircleGeometry(108, 72), gateSwirl);
  g.add(meshes, disk);
  return g;
}
GATES.forEach((gate, i) => {
  gate.mesh = gateModel();
  gate.mesh.position.copy(gate.pos);
  gate.mesh.lookAt(SUNS[i].pos);                       // on la traverse dans l'axe du soleil
  gate.axis = SUNS[i].pos.clone().sub(gate.pos).normalize();
  scene.add(gate.mesh);
});
let jumping = false;
function startJump(from) {
  if (jumping || mode !== 'flight' || !gateOpen()) return;
  jumping = true;
  const to = GATES[1 - from], start = player.pos.clone(), fromQ = player.q.clone();
  const inward = GATES[from].pos.clone().addScaledVector(GATES[from].axis, player.pos.clone().sub(GATES[from].pos).dot(GATES[from].axis) > 0 ? -60 : 60);
  const toQ = lookQuat(start, inward, new Quat());
  let switched = false;
  dropCruise(); player.auto = null; clearCombat();
  Sound.fx.spool(); Sound.fx.drop();
  startCine(5, (k, dt) => {
    if (k < .5) {
      player.q.slerpQuaternions(fromQ, toQ, smooth(k, 0, .2));
      player.pos.lerpVectors(start, inward, k * k * 4);
      player.vel.copy(inward).sub(start).setLength(60 + k * 500);
      warpForce = smooth(k, .08, .4);
      fx.trauma = Math.max(fx.trauma, k * .7); fx.aberr = Math.max(fx.aberr, k);
      chaseCamera(dt);
      fx.fade = smooth(k, .42, .5);
      return;
    }
    if (!switched) {
      switched = true;
      player.pos.copy(to.pos).addScaledVector(to.axis, 60);
      lookQuat(player.pos, tmp.copy(player.pos).add(to.axis), player.q);
      camQ.copy(player.q);
      applySystem(1 - from);
      player.throttle = .5;
      fx.flash = 1; fx.flashColor.set(.75, .85, 1);
      Sound.fx.boom(1.6);
    }
    forwardOf(player.q, fwdV);
    const u = (k - .5) / .5, speed = 420 * (1 - smooth(u, 0, .8)) + 60;
    player.pos.addScaledVector(fwdV, speed * dt);
    player.vel.copy(fwdV).multiplyScalar(speed);
    warpForce = 1 - smooth(u, 0, .35);
    fx.fade = 1 - smooth(u, 0, .2);
    chaseCamera(dt);
  }, () => {
    mode = 'flight'; jumping = false; warpForce = 0; fx.fade = 0;
    G.data.jumped = true; G.flags.visited = G.flags.visited || here() === 1;
    note('jump', here());
    banner(SYSTEM_NAMES[here()], here() ? 'Une étoile bleue. Des mondes que personne n’a cartographiés depuis des siècles.' : 'Retour à la maison', '#8fd8ff', 3600);
    saveGame();
  });
}
ACTIONS.push(() => {
  const gate = GATES[here()], d = player.pos.distanceTo(gate.pos);
  if (d > 420) return null;
  if (!gateOpen()) return ['LA PORTE EST INERTE', () => { toast('Elle attend quelque chose. Terminez l’histoire d’Orphée.'); Sound.fx.deny(); }];
  return ['TRAVERSER LA PORTE', () => startJump(here())];
});

/* ---------- Objectifs situés dans l'autre système : on montre la Porte ---------- */
function localMarks(marks) {
  return marks.map(m => systemAt(m.p) === here() ? m : { p: GATES[here()].pos, label: 'La Porte' });
}

/* ============================================================ Factions et réputation */
const FACTIONS = {
  libre:      { name: 'Marchands libres', color: '#27f3ff', desc: 'Stations, convois, colons. Leur estime fait de meilleurs prix.' },
  consortium: { name: 'Consortium', color: '#ff3a5e', desc: 'La loi, telle qu’il l’écrit. Fâché, il tire à vue et ferme sa citadelle.' },
  pirates:    { name: 'Corbeaux', color: '#ff2fc4', desc: 'Pillards avec un code. Bien vus, ils cessent de vous chasser.' }
};
const standing = v => v <= -50 ? 'Ennemi' : v <= -15 ? 'Méfiant' : v < 15 ? 'Neutre' : v < 50 ? 'Apprécié' : 'Allié';
hook('newGame', g => { g.rep = { libre: 0, consortium: 0, pirates: 0 }; g.zones = {}; });
function repAdd(f, n) {
  if (!G.rep || G.arena || G.flags.practice || !(f in G.rep)) return;
  const before = standing(G.rep[f]);
  G.rep[f] = clamp(G.rep[f] + n, -100, 100);
  const after = standing(G.rep[f]);
  if (after !== before) toast(`${FACTIONS[f].name} : ${after.toLowerCase()}`);
}
function priceK(station, dir) {                          // l'estime d'une faction se lit sur ses prix
  const r = G.rep?.[stationById(station)?.faction] || 0;
  return (dir > 0 ? 1 - r / 700 : 1 + r / 800) * (hasCrew('trader') ? 1 - .08 * dir : 1);   // Mira marchande pour vous
}
const contractK = station => 1 + Math.max(0, G.rep?.[stationById(station)?.faction] || 0) / 250;
const dockingRefused = def => def.faction === 'consortium' && (G.rep?.consortium ?? 0) < -60 && !(G.active && chapter()?.steps[G.step]?.station === def.id);
hook('enemyKilled', e => {
  if (e.faction === 'pirates') { repAdd('pirates', -2); repAdd('libre', 1); }
  else if (e.faction === 'consortium') { repAdd('consortium', -2); repAdd('pirates', 1); }
});
hook('contractDone', c => { repAdd(stationById(c.from)?.faction, 7); if (c.good === 'contrebande') { repAdd('pirates', 6); repAdd('consortium', -4); } });
function factionsHtml() {
  let html = '<h4 class="sect">Réputation</h4>';
  for (const [id, f] of Object.entries(FACTIONS)) {
    const v = Math.round(G.rep[id]);
    html += `<div class="card"><h3 style="color:${f.color}">${f.name}<em>${standing(v).toUpperCase()} · ${v > 0 ? '+' : ''}${v}</em></h3><p>${f.desc}</p><div class="rep"><i style="left:${50 + Math.min(0, v) / 2}%;width:${Math.abs(v) / 2}%;background:${f.color}"></i></div>` +
      (id === 'consortium' && v <= -15 ? `<div class="foot"><span>Effacer votre ardoise</span>${btn('fine', `Payer ${fmt(-v * 40)} CR`, '', G.credits < -v * 40)}</div>` : '') + '</div>';
  }
  return html;
}
STATION_ACTS.fine = () => {
  const cost = -Math.round(G.rep.consortium) * 40;
  if (cost <= 0 || G.credits < cost) return;
  G.credits -= cost; G.rep.consortium = -5; Sound.fx.cash(); toast('Amende réglée. Le Consortium vous oublie, pour l’instant.');
};
hook('station', tab => { if (tab === 'missions' && !G.arena) $('sbody').insertAdjacentHTML('beforeend', factionsHtml()); });

/* ============================================================ Patrouilles et contrebande */
const patrol = { t: 45, scan: 0, list: [] };
const smuggled = () => (G.cargo.contrebande || 0) + (G.contract?.hold?.good === 'contrebande' ? G.contract.hold.n : 0);
const bribeCost = () => 300 + smuggled() * 120;
function spawnPatrol(dist = 520) {
  const list = spawnGroup(['fighter', 'fighter'], 'consortium', pointAhead(dist, 30), 60, { noBounty: false });
  const angry = G.rep.consortium < -30;
  list.forEach((e, i) => { e.patrol = true; e.passive = !angry; e.side = i ? 1 : -1; });
  patrol.list = list; patrol.scan = 0;
  if (angry) { banner('PATROUILLE HOSTILE', 'Le Consortium vous a reconnu', '#ff3a5e', 2000); Sound.fx.alarm(); }
  else { toast(smuggled() ? 'Patrouille du Consortium : ils vont scanner votre soute' : 'Patrouille du Consortium en approche'); Sound.fx.radio(); }
}
function patrolLeaves() {
  for (const e of patrol.list) if (e.alive) { e.passive = true; e.leaving = 5; e.state = 'break'; e.timer = 9; e.away.subVectors(e.p, player.pos).normalize(); }
  patrol.scan = 0;
}
hook('provoke', e => {
  if (!e.patrol) return;
  for (const o of patrol.list) { o.passive = false; o.leaving = 0; }
  repAdd('consortium', -8);
  patrol.scan = 0;
  banner('PATROUILLE ALERTÉE', 'Vous avez ouvert le feu', '#ff3a5e', 1800);
});
function caught() {
  const n = smuggled(), fine = Math.min(G.credits, 500 + n * 160);
  delete G.cargo.contrebande;
  const contract = G.contract?.hold?.good === 'contrebande';
  if (contract) abandonContract();
  G.credits -= fine;
  repAdd('consortium', -12);
  banner('CARGAISON SAISIE', `${n} caisses confisquées, amende de ${fmt(fine)} CR${contract ? ' · contrat perdu' : ''}`, '#ff3a5e', 3400);
  Sound.fx.alarm();
  patrolLeaves();
  saveGame();
}
ACTIONS.push(() => {
  if (patrol.scan <= 0 || !smuggled()) return null;
  const cost = bribeCost();
  return [`SOUDOYER · ${fmt(cost)} CR`, () => {
    if (G.credits < cost) { toast('Pas assez de crédits'); Sound.fx.deny(); return; }
    G.credits -= cost; Sound.fx.cash(); toast('« Nous n’avons rien vu. »'); patrolLeaves(); saveGame();
  }];
});
function updatePatrol(dt) {
  if (env !== 'space' || G.arena || G.flags.practice || G.story < 2 || boss.active || here() !== 0) return;
  patrol.list = patrol.list.filter(e => e.alive);
  if (!patrol.list.length) {
    patrol.scan = 0;
    const busy = ['story', 'contract'].some(src => RT[src] && COMBAT_TASKS.includes(RT[src].task.type));
    if (busy || enemies.length || stationObjs.some(s => s.def.faction !== 'consortium' && s.pos.distanceTo(player.pos) < 700)) return;
    if (player.cruise === 'on') {                        // une soute suspecte attire les interceptions
      if (smuggled() && Math.random() < dt * .018) { dropCruise('Interception du Consortium !'); spawnPatrol(380); patrol.t = 60; }
      return;
    }
    if ((patrol.t -= dt) <= 0) { patrol.t = smuggled() ? rand(30, 55) : rand(110, 190); spawnPatrol(); }
    return;
  }
  let near = 1e9;
  for (const e of patrol.list) {
    const d = e.p.distanceTo(player.pos);
    near = Math.min(near, d);
    if (e.leaving > 0 && (e.leaving -= dt) <= 0) removeEnemy(e);
  }
  const scanning = patrol.list.some(e => e.passive && !(e.leaving > 0));
  if (!scanning) { patrol.scan = 0; return; }
  if (near < 430) {
    patrol.scan += dt;
    if (patrol.scan >= (smuggled() ? 7 : 3)) {
      if (smuggled()) caught();
      else { toast('« Contrôle terminé. Circulez. »'); patrolLeaves(); }
    }
  } else if (near > 850) { if (patrol.scan > 0) toast('Vous avez semé le scan'); patrolLeaves(); }
  else patrol.scan = Math.max(0, patrol.scan - dt * .7);
}
hook('flight', updatePatrol);
hook('reset', () => { patrol.list = []; patrol.scan = 0; patrol.t = 45; jumping = false; warpForce = 0; });
hook('hud', () => {
  const box = $('scanbox'), on = patrol.scan > 0;
  box.classList.toggle('hidden', !on);
  if (on) { setText('scanname', smuggled() ? 'SCAN DU CONSORTIUM · CONTREBANDE À BORD' : 'CONTRÔLE DU CONSORTIUM'); gauge('scanfill', patrol.scan / (smuggled() ? 7 : 3)); }
});

/* ============================================================ Dangers : trous noirs, orages, nuages brouilleurs */
const ZONES = [
  { id: 'siphon', type: 'hole', name: 'Le Siphon', pos: orbit(36000, 200, 650), r: 1500, k: .6 },
  { id: 'puits', type: 'hole', name: 'Le Puits', pos: nadirAt(21000, 95, -200), r: 2700, k: 1.25 },
  { id: 'tamar', type: 'storm', name: 'Orage de Tamar', pos: orbit(21800, 236, 150), r: 1400 },
  { id: 'fureur', type: 'storm', name: 'La Fureur', pos: nadirAt(14500, 248, 0), r: 1700 },
  { id: 'linceul', type: 'fog', name: 'Le Linceul', pos: orbit(24500, 62, 0), r: 1600 },
  { id: 'cendres', type: 'fog', name: 'Voile de Cendres', pos: nadirAt(13000, 105, 100), r: 1600 }
];
const puffTex = (() => {                                 // une bouffée de nuage peinte une fois pour toutes
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), r = seeded(77);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = Math.pow(r(), .7) * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 8 + r() * 22;
    const grd = g.createRadialGradient(x, y, 0, x, y, s);
    grd.addColorStop(0, `rgba(255,255,255,${.08 + r() * .14})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
  }
  return new THREE.CanvasTexture(cv);
})();
function cloud(zone, color, intensity, seed) {
  const n = 46, geo = new THREE.InstancedBufferGeometry(), r = seeded(seed);
  geo.index = quadGeo.index; geo.setAttribute('position', quadGeo.attributes.position); geo.setAttribute('uv', quadGeo.attributes.uv);
  const off = new Float32Array(n * 3), size = new Float32Array(n);
  const v = new V3();
  for (let i = 0; i < n; i++) {
    v.set(r() - .5, (r() - .5) * .55, r() - .5).normalize().multiplyScalar(zone.r * Math.pow(r(), .6) * .9);
    off.set([v.x, v.y, v.z], i * 3); size[i] = zone.r * (.45 + r() * .55);
  }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uMap: { value: puffTex }, uColor: { value: new THREE.Color(color) }, uI: { value: intensity }, uT: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec3 aOff; attribute float aSize; uniform float uT; varying vec2 vUv; varying float vFade;
      void main(){
        vec4 mv = modelViewMatrix*vec4(aOff,1.);
        float a = uT*.02 + aOff.x*.01, c = cos(a), s = sin(a);
        mv.xy += mat2(c,-s,s,c) * (position.xy * aSize);
        vUv = uv; vFade = smoothstep(30., aSize*.7, -mv.z);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`uniform sampler2D uMap; uniform vec3 uColor; uniform float uI; varying vec2 vUv; varying float vFade;
      void main(){ gl_FragColor = vec4(uColor * texture2D(uMap, vUv).a * uI * vFade, 1.); }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(zone.pos); mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
const accretionMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT; varying vec2 vP; ${NOISE}
    void main(){
      float r = length(vP), t = (r - 95.)/285.;
      float a = atan(vP.y, vP.x + 1e-5) + uT*(2.6/(.4+t*2.)) ;
      float n = noise(vec3(cos(a)*3.2, sin(a)*3.2, t*16.))*.65 + noise(vec3(cos(a)*9., sin(a)*9., t*44.))*.35;
      vec3 col = mix(vec3(3.2,2.1,1.1), mix(vec3(2.2,.6,.1), vec3(.7,.08,.9), smoothstep(.45,1.,t)), smoothstep(0.,.3,t));
      float alpha = smoothstep(0.,.04,t) * smoothstep(1.,.35,t) * smoothstep(.2,.9,n);
      gl_FragColor = vec4(col*alpha*.62, 1.);
    }`
});
const lensMat = new THREE.ShaderMaterial({              // halo en anneau : le cœur du trou reste noir
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: billboardVert,
  fragmentShader: /* glsl */`varying vec2 vUv; void main(){ float r = length(vUv*2.-1.); float g = exp(-pow((r-.25)*11., 2.))*.55 + smoothstep(.2,.27,r)*pow(max(1.-r,0.), 2.)*.3; gl_FragColor = vec4(vec3(1.,.55,.2)*g, 1.); }`
});
function holeModel(zone) {
  const g = new THREE.Group(), k = zone.k;
  const core = new THREE.Mesh(new THREE.SphereGeometry(82, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(88, 1.8, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.2, 1.2) }));
  const disk = new THREE.Mesh(new THREE.RingGeometry(95, 380, 128, 6), accretionMat);
  disk.rotation.set(-1.32, .24, 0);
  const halo = new THREE.Mesh(quadGeo, lensMat);
  halo.scale.setScalar(760); halo.frustumCulled = false;
  g.add(core, ring, disk, halo);
  g.scale.setScalar(k);
  g.position.copy(zone.pos);
  scene.add(g);
  return { group: g, ring };
}
for (const z of ZONES) {
  if (z.type === 'hole') { z.model = holeModel(z); BODIES.push({ c: z.pos, r: 460 * z.k }); }
  else if (z.type === 'storm') z.cloud = cloud(z, '#5a46d8', .19, z.r + 5);
  else z.cloud = cloud(z, z.id === 'linceul' ? '#3a9a78' : '#b0603a', .21, z.r + 9);
}
/* éclairs */
const boltBeams = Array.from({ length: 6 }, () => makeBeam('#8aa0ff', .8));
const lightning = { t: 0, next: 2, pts: Array.from({ length: 7 }, () => new V3()) };
function strike(target) {
  const p = lightning.pts;
  p[0].randomDirection().multiplyScalar(rand(70, 130)).add(player.pos);
  p[0].y += 60;
  p[6].copy(target);
  for (let i = 1; i < 6; i++) p[i].lerpVectors(p[0], p[6], i / 6).add(tmp.randomDirection().multiplyScalar(rand(4, 14)));
  lightning.t = .2;
}
let inZone = null, holeTick = 0, zoneJam = false;
function updateZones(dt) {
  let jam = false, found = null;
  accretionMat.uniforms.uT.value = worldTime;
  for (const z of ZONES) {
    const d = z.pos.distanceTo(player.pos);
    if (z.cloud) { z.cloud.visible = env === 'space' && d < z.r + 9000; z.cloud.material.uniforms.uT.value = worldTime; }
    if (env !== 'space' || d > z.r) continue;
    found = z;
    if (z.type === 'fog') jam = true;
    if (z.type === 'hole') {
      const near = 1 - d / z.r;
      tmp.subVectors(z.pos, player.pos).divideScalar(d || 1);
      const pull = 200 * near * near * z.k * (player.cruise === 'on' ? .3 : 1);
      player.pos.addScaledVector(tmp, pull * dt);
      fx.trauma = Math.max(fx.trauma, near * near * .7); fx.aberr = Math.max(fx.aberr, near * near);
      if (d < 140 * z.k && (holeTick -= dt) <= 0) { holeTick = .45; player.invuln = 0; damagePlayer(d < 90 * z.k ? 90 : 16, z.pos); }
    }
    if (z.type === 'storm' && (lightning.next -= dt) <= 0) {
      lightning.next = rand(.9, 2.8);
      const hit = Math.random() < .35;
      strike(hit ? tmp3.copy(player.pos).addScaledVector(forwardOf(player.q, fwdV), 6) : tmp2.randomDirection().multiplyScalar(rand(60, 130)).add(player.pos));
      if (hit) { player.invuln = 0; damagePlayer(9); fx.flash = .12; fx.flashColor.set(.6, .7, 1); zoneJam = 2.2; }
      Sound.fx.boom(hit ? .9 : 1.6);
    }
    /* une cache attend au cœur de chaque zone */
    if (!G.zones[z.id] && d < z.r * (z.type === 'hole' ? .32 : .35)) {
      G.zones[z.id] = true;
      const kinds = Object.keys(MODULES);
      const at = z.type === 'hole' ? tmp3.subVectors(player.pos, z.pos).setLength(230 * z.k).add(z.pos).clone() : pointAhead(120, rand(-15, 15));
      spawnLoot(at, { t: kinds[Math.floor(Math.random() * kinds.length)], r: z.id === 'puits' ? 3 : 2 });
      for (let i = 0; i < 6; i++) spawnChunk(at, 'cristal');
      gainXP(200);
      banner(z.name.toUpperCase(), 'Découverte : une cache dérive au cœur de la zone', '#b88cff', 3200);
      note('zone');
    }
  }
  if (found !== inZone) {
    inZone = found;
    if (found && G.zones[found.id]) toast(found.name);
    else if (found) banner(found.name.toUpperCase(), { hole: 'La gravité vous aspire. Gardez vos distances.', storm: 'Orage ionique : les éclairs frappent.', fog: 'Vos capteurs sont aveugles.' }[found.type], '#ffb23e', 2800);
  }
  zoneJam = Math.max(0, (zoneJam || 0) - dt);
  radarJam = jam || zoneJam > 0;
}
hook('flight', updateZones);
hook('always', dt => {
  const on = lightning.t > 0 && env === 'space';
  lightning.t -= dt;
  for (let i = 0; i < 6; i++) {
    if (on) stretchBeam(boltBeams[i], lightning.pts[i], lightning.pts[i + 1], .18 + Math.random() * .22, worldTime + i);
    else boltBeams[i].visible = false;
  }
});

/* ============================================================ Créatures du vide */
const bellGeo = new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI * .56);
const tentacleGeo = mergeGeometries(Array.from({ length: 8 }, (_, i) => {
  const a = i / 8 * TAU;
  return new THREE.CylinderGeometry(.045, .006, 2.6, 4, 6, true).translate(Math.cos(a) * .62, -1.4, Math.sin(a) * .62);
}));
function jellyMaterial(tentacle) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */`
      uniform float uT; varying vec3 vN, vV; varying float vY, vS;
      void main(){
        vec3 p = position; float seed = instanceMatrix[3].x*.13 + instanceMatrix[3].z*.07;
        float beat = sin(uT*2.1 + seed);
        ${tentacle ? 'p.x += sin(uT*2.1 + seed + p.y*2.4)*.16*(-p.y); p.z += cos(uT*1.7 + seed + p.y*2.)*.16*(-p.y);' : 'p.xz *= 1. + beat*.13; p.y *= 1. - beat*.1;'}
        vec4 mv = modelViewMatrix*instanceMatrix*vec4(p,1.);
        vN = normalize(normalMatrix*mat3(instanceMatrix)*normal); vV = -mv.xyz; vY = position.y; vS = fract(seed);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vV; varying float vY, vS;
      void main(){
        float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
        vec3 col = mix(vec3(.1,.9,1.3), vec3(1.3,.2,1.1), vS);
        float a = ${tentacle ? '.55*(1. + vY/2.8)' : '.12 + f*.95 + smoothstep(.55,1.,vY)*.25'};
        gl_FragColor = vec4(col*max(a, 0.), 1.);
      }`
  });
}
const JELLY_N = 16;
const jellyBell = instanced(bellGeo, jellyMaterial(false), JELLY_N, scene), jellyArms = instanced(tentacleGeo, jellyMaterial(true), JELLY_N, scene);
const NURSERIES = [{ pos: towardSun(planetById('boree'), 2600, -1500, 300), active: false }, { pos: nadirAt(17000, 150, 200), active: false }];
const jellies = Array.from({ length: JELLY_N }, () => ({ alive: false, p: new V3(), v: new V3(), r: 4, hp: 30, s: 4 }));
for (const j of jellies) j.hurt = dmg => {
  if ((j.hp -= dmg) > 0) return;
  j.alive = false;
  explode(j.p, .8, false); Sound.fx.pickup();
  for (let i = 0; i < 2; i++) spawnChunk(j.p, 'spores');
  note('creature');
};
CHUNK_COLORS.spores = new THREE.Color(1.4, .5, 2.6);
TARGETS.push(() => jellies);
let stingT = 0;
function updateJellies(dt) {
  for (const nest of NURSERIES) {
    const d = nest.pos.distanceTo(player.pos);
    if (!nest.active && d < 1400 && !G.arena) {
      nest.active = true;
      for (const j of jellies) {
        j.alive = true; j.s = rand(3, 7.5); j.r = j.s * 1.1; j.hp = j.s * 6;
        j.p.randomDirection().multiplyScalar(rand(20, 190)).add(nest.pos); j.v.randomDirection().multiplyScalar(rand(2, 7)); j.home = nest.pos;
      }
    } else if (nest.active && d > 3000) { nest.active = false; for (const j of jellies) if (j.home === nest.pos) j.alive = false; }
  }
  stingT -= dt;
  let n = 0;
  for (const j of jellies) {
    if (!j.alive) continue;
    j.v.addScaledVector(tmp.subVectors(j.home, j.p), dt * .004);
    j.p.addScaledVector(j.v, dt);
    j.p.y += Math.sin(worldTime * 2.1 + j.p.x * .13) * dt * 1.6;
    if (stingT <= 0 && j.p.distanceTo(player.pos) < j.r + 4) { stingT = 1; damagePlayer(8, j.p); toast('Les méduses piquent'); }
    dummy.position.copy(j.p); dummy.rotation.set(Math.sin(j.p.z * .05) * .3, 0, Math.sin(j.p.x * .05) * .3); dummy.scale.setScalar(j.s); dummy.updateMatrix();
    jellyBell.setMatrixAt(n, dummy.matrix); jellyArms.setMatrixAt(n, dummy.matrix);
    n++;
  }
  jellyBell.count = jellyArms.count = n;
  jellyBell.instanceMatrix.needsUpdate = jellyArms.instanceMatrix.needsUpdate = true;
  jellyBell.material.uniforms.uT.value = jellyArms.material.uniforms.uT.value = worldTime;
}
hook('flight', dt => { if (env === 'space') updateJellies(dt); });

/* ---------- Les baleines stellaires : paisibles, immenses, à observer ---------- */
const whaleUniform = { value: 0 };
function whaleModel(tint) {
  const body = new THREE.SphereGeometry(1, 48, 28);
  const p = body.attributes.position, col = new Float32Array(p.count * 3), v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = v.z;                                       // -1 : tête, +1 : queue
    const taper = t > 0 ? 1 - Math.pow(t, 1.6) * .86 : 1 - Math.pow(-t, 4) * .35;
    v.x *= 11 * taper; v.y *= 8 * taper * (v.y < 0 ? .8 : 1); v.z *= 44;
    p.setXYZ(i, v.x, v.y, v.z);
    const k = v.y < -2 ? .55 : .22;
    col.set([k * .5, k * .6, k], i * 3);
  }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  body.computeVertexNormals();
  const fin = (pts, y, z, tilt) => {
    const s = new THREE.Shape(pts.map(([x, w]) => new THREE.Vector2(x, w)));
    const g = new THREE.ExtrudeGeometry(s, { depth: .6, bevelEnabled: false }).rotateX(Math.PI / 2).rotateZ(tilt).translate(0, y, z);
    g.deleteAttribute('uv');
    const c = new Float32Array(g.attributes.position.count * 3).fill(.16);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g.index ? g.toNonIndexed() : g;
  };
  const skin = body.toNonIndexed(); skin.deleteAttribute('uv');
  const parts = [skin,
    fin([[0, -4], [24, 6], [22, 9], [0, 7]], -3, -12, -.18), fin([[0, -4], [-24, 6], [-22, 9], [0, 7]], -3, -12, .18),
    fin([[0, -3], [17, 6], [13, 9], [0, 3], [-13, 9], [-17, 6]], 0, 42, 0)];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .35 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWhale = whaleUniform; sh.uniforms.tNoise = noiseTex;
    sh.uniforms.uGlow = { value: new THREE.Color(...tint) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWhale; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nfloat tail = smoothstep(-10., 50., position.z);\ntransformed.y += sin(uWhale*1.25 - position.z*.07) * tail * 7.;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWhale; uniform vec3 uGlow; varying vec3 vObj; ${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float spot = smoothstep(.78,.9, noise(vObj*.42)) + smoothstep(.06,0., abs(abs(vObj.x)-6.5-sin(vObj.z*.2))) * step(-30.,vObj.z) * step(vObj.y,1.);
        totalEmissiveRadiance += uGlow * spot * (.7 + .5*sin(uWhale*2. - vObj.z*.15));`);
  };
  mat.customProgramCacheKey = () => 'nd-whale-' + tint.join();
  const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
  mesh.frustumCulled = false;
  return mesh;
}
const WHALES = [
  { id: 'aube', name: 'Baleine d’Aube', center: towardSun(planetById('colosse'), 6500, 3200, 300), radius: 800, speed: .018, phase: 1, tint: [.2, 1.8, 2.4], reward: 2500 },
  { id: 'aieule', name: 'L’Aïeule', center: nadirAt(15000, 70, 300), radius: 1100, speed: .012, phase: 3, tint: [1.6, .4, 2.4], reward: 5000 }
];
for (const w of WHALES) {
  w.mesh = whaleModel(w.tint); scene.add(w.mesh);
  w.p = w.mesh.position; w.alive = true; w.r = 14; w.watch = 0;
  w.hurt = () => {
    if ((w.anger || 0) > worldTime) return;
    w.anger = worldTime + 8;
    player.invuln = 0; damagePlayer(30, w.p);
    fx.flash = .5; fx.flashColor.set(...w.tint.map(c => c / 2.4)); fx.trauma = 1;
    toast('La créature se défend d’une onde qui secoue toute la coque');
    repAdd('libre', -5);
    Sound.fx.drop();
  };
}
TARGETS.push(() => WHALES);
function placeWhale(w, t) {
  const a = w.phase + t * w.speed;
  w.p.set(Math.cos(a) * w.radius, Math.sin(a * 2.3) * 90, Math.sin(a) * w.radius).add(w.center);
  w.mesh.rotation.set(Math.cos(a * 2.3) * .08, -a, Math.sin(t * .2) * .05);
}
function updateWhales(dt) {
  whaleUniform.value = worldTime;
  for (const w of WHALES) {
    placeWhale(w, worldTime);
    const d = w.p.distanceTo(player.pos);
    w.mesh.visible = env === 'space' && d < 9000;
    w.near = d < 190 && env === 'space';
    if (w.near && !G.zones['whale-' + w.id] && !(w.anger > worldTime)) {
      w.watch += dt;
      if (w.watch >= 5) {
        G.zones['whale-' + w.id] = true;
        const pay = Math.round(w.reward * rewardK());
        earn(pay); gainXP(250); Sound.fx.cash(); note('whale');
        banner(w.name.toUpperCase(), `Observation transmise à l’Observatoire : + ${fmt(pay)} CR`, '#8fd8ff', 3400);
        saveGame();
      }
    } else w.watch = Math.max(0, w.watch - dt);
    if (d < 34 && d > .1) player.pos.addScaledVector(tmp.subVectors(player.pos, w.p).divideScalar(d), (34 - d) * Math.min(1, dt * 4));
  }
}
hook('flight', updateWhales);
hook('markers', () => {
  if (env !== 'space') return;
  const gate = GATES[here()], dg = gate.pos.distanceTo(player.pos);
  if (dg > 400 && dg < 6000 && !enemies.length) mark(gate.pos, 'place', 'La Porte', '#8fd8ff', false);
  for (const w of WHALES) {
    const d = w.p.distanceTo(player.pos);
    if (d < 2200 && !G.zones['whale-' + w.id]) mark(w.p, 'loot', w.watch > 0 ? `Observation ${Math.min(99, Math.round(w.watch / 5 * 100))} %` : w.name, '#8fd8ff', false);
  }
});

/* ---------- Ce que l'on voit hors de la partie (titre, chargement) et changement de système ---------- */
let gateOpenness = 0;
hook('always', dt => {
  sun2Mat.uniforms.uT.value = worldTime;
  gateOpenness = damp(gateOpenness, G && gateOpen() ? 1 : .0, 2, dt);
  gateSwirl.uniforms.uT.value = worldTime; gateSwirl.uniforms.uOpen.value = gateOpenness;
  for (const g of GATES) g.mesh.visible = g.pos.distanceTo(player.pos) < 30000;
  if (env === 'space' && mode !== 'title' && here() !== skySystem) applySystem(here());
  if (mode === 'title' && skySystem) applySystem(0);
  for (const w of WHALES) if (mode !== 'flight') placeWhale(w, worldTime);
  if (mode === 'flight' && env === 'space' && gateOpen() && !jumping) {
    const gate = GATES[here()];
    tmp.subVectors(player.pos, gate.pos);
    if (tmp.length() < 100 && Math.abs(tmp.dot(gate.axis)) < 14 && player.speed > 5) startJump(here());
  }
});
Object.assign(CONTRACT_KINDS, { arche: ['livraison', 'appro', 'prime', 'sauvetage', 'course'], observatoire: ['appro', 'course', 'sauvetage', 'prime', 'livraison'] });
