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
corona2.renderOrder = -4;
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
      float r = length(vP), a = atan(vP.y, vP.x + 1e-5), dep = 1.15/(r + .16), T = uT;
      float tw = a + dep*1.5 - T*.35;                                             // on regarde au fond d'un puits de lumière
      vec3 q = vec3(cos(tw)*1.9, sin(tw)*1.9, dep*1.7 + T*.9);
      float n = fbmN(q, 4), m = noise(q*.6 + 11.), fil = pow(1. - abs(noise(vec3(cos(tw)*5., sin(tw)*5., dep*2.6 + T*1.6))*2.-1.), 9.);
      vec3 col = mix(vec3(.02,.32,1.0), vec3(.95,.08,.75), smoothstep(.35,.68,m))*pow(n, 2.2)*3.0 + vec3(.5,.9,1.4)*fil*.55*smoothstep(.0,.35,r);
      col += vec3(.75,.9,1.2)*exp(-r*r*34.)*1.9 + vec3(.1,.7,1.3)*exp(-abs(1.-r)*13.)*.85;
      col *= smoothstep(1.005,.985,r);
      gl_FragColor = vec4(col * uOpen, 1.);
    }`
});
function gateModel() {                                   // un anneau bien plus ancien que les stations : segments massifs, runes, quatre ancres
  const h = [], n = [], STONE = [.10, .11, .13], OLD = [.20, .19, .185], RUNE = [.10, .95, 1.5];
  h.push(paint(tube([[111, -9], [113, -12], [127, -12], [131, -8], [131, 8], [127, 12], [113, 12], [111, 9], [109, 5], [109, -5], [111, -9]], 0, 0, 0, 120), STONE));
  h.push(paint(tube([[131, -3], [134, -2.4], [134, 2.4], [131, 3]], 0, 0, 0, 120), OLD));
  const r = seeded(91);
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * TAU, big = i % 3 === 0, q = { h: [], n: [] };
    for (const s of [-1, 1]) {
      q.h.push(paint(box(big ? 14 : 9, big ? 15 : 9, 4, 0, 120, s * 12.6), big ? OLD : STONE), paint(box(big ? 9 : 5, 2.6, 2, 0, 128, s * 13), STONE));
      if (big) { q.h.push(paint(box(4, 9, 2, 0, 120, s * 15), STONE)); q.n.push(paint(box(.7, 7, .3, -3.6, 120, s * 14.7), RUNE), paint(box(.7, 7, .3, 3.6, 120, s * 14.7), RUNE), paint(box(2.2, .6, .3, 0, 124, s * 16.05), RUNE)); }
      else { q.n.push(paint(box(4.4, .5, .3, 0, 121 + r() * 3, s * 14.65), RUNE.map(v => v * .6))); if (r() < .6) q.n.push(paint(box(.5, 3, .3, r() * 4 - 2, 119, s * 14.65), RUNE.map(v => v * .6))); }
    }
    q.h.push(paint(box(big ? 6 : 3, big ? 7 : 4, big ? 20 : 12, 0, 132, 0), big ? STONE : OLD));
    if (big) q.h.push(paint(box(5, 6, 9, 0, 108.6, 0), OLD));
    putPart(h, n, q, mtx(0, 0, 0, 0, 0, a));
  }
  for (let i = 0; i < 4; i++) {
    const q = { h: [], n: [] };
    q.h.push(paint(plate([[-13, 128], [13, 128], [7, 176], [-7, 176]], 13, 0, .8).rotateX(Math.PI / 2).rotateX(0), STONE));
    q.h.push(paint(loft([{ z: -30, w: 2, h: 3, y: 0 }, { z: -20, w: 11, h: 10, y: 0 }, { z: 0, w: 14, h: 14, y: 0 }, { z: 20, w: 11, h: 10, y: 0 }, { z: 30, w: 2, h: 3, y: 0 }]).translate(0, 184, 0), OLD), paint(box(4, 34, 5, 0, 206, 0), STONE), paint(box(2, 22, 3, 0, 226, 0), OLD));
    for (const s of [-1, 1]) q.n.push(paint(ball(3, 0, 184, s * 26, 14, 10), [2.2, .75, .14]), paint(box(.8, 38, .4, 0, 152, s * 6.95), RUNE), paint(box(.5, 26, .4, s * 2.05, 206, 0), RUNE));
    putPart(h, n, q, mtx(0, 0, 0, 0, 0, i / 4 * TAU + Math.PI / 4));
  }
  n.push(paint(hoop(108.6, .55, 0, 0, 4, 120), RUNE), paint(hoop(108.6, .55, 0, 0, -4, 120), RUNE));
  const g = new THREE.Group();
  meshPair(g, h, n, [.02, .08, .12], .07, 0);
  g.add(new THREE.Mesh(new THREE.CircleGeometry(108, 72), gateSwirl));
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
  return ['Traverser la Porte', () => startJump(here())];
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
    html += `<div class="card"><h3 style="color:${f.color}">${f.name}<em>${standing(v)} · ${v > 0 ? '+' : ''}${v}</em></h3><p>${f.desc}</p><div class="rep"><i style="left:${50 + Math.min(0, v) / 2}%;width:${Math.abs(v) / 2}%;background:${f.color}"></i></div>` +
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
  return [`Soudoyer · ${fmt(cost)} CR`, () => {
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
  if (on) { setText('scanname', smuggled() ? 'Scan du Consortium · Contrebande à bord' : 'Contrôle du Consortium'); gauge('scanfill', patrol.scan / (smuggled() ? 7 : 3)); }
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
/* nuages en volume : on avance dans la densité, éclairée par le soleil et par les éclairs */
const cloudSteps = { value: 14 }, cloudFlash = { value: 0 }, cloudFlashAt = { value: new V3() };
function cloud(zone, color, dark, seed, dens) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uC: { value: zone.pos }, uR: { value: zone.r * 1.12 }, uColor: { value: new THREE.Color(color) }, uDark: { value: new THREE.Color(dark) }, uSunAt: { value: sunOf(zone.pos).pos }, uT: { value: 0 }, uSeed: { value: seed % 61 }, uDens: { value: dens }, uSteps: cloudSteps, uFlash: cloudFlash, uFlashAt: cloudFlashAt },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      uniform vec3 uC, uColor, uDark, uSunAt, uFlashAt; uniform float uR, uT, uSeed, uDens, uFlash; uniform int uSteps; varying vec3 vW; ${NOISE}
      float dens(vec3 p, float r){                          // p en rayons
        vec3 q = p*2.6 + uSeed; q += (noise(q*.9 + uT*.012) - .5)*1.7;
        float n = noise(q)*.52 + (1. - abs(noise(q*2.3 + uT*.02)*2.-1.))*.22 + (1. - abs(noise(q*5.1)*2.-1.))*.13 + noise(q*11.3)*.07;
        return smoothstep(.0,.42, n - .37 - r*r*r*.40);
      }
      void main(){
        vec3 ro = (cameraPosition - uC)/uR, rd = normalize(vW - cameraPosition);
        float b = dot(ro, rd), c = dot(ro, ro) - 1., h = b*b - c; if (h < 0.) discard; h = sqrt(h);
        float t0 = max(-b - h, .012), t1 = -b + h, n = float(uSteps), st = (t1 - t0)/n;
        float t = t0 + st*fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
        vec3 L = normalize(uSunAt - uC), acc = vec3(0.); float tr = 1., mu = dot(rd, L), ph = .55 + .9*pow(max(mu,0.), 5.) + .25*mu*mu;
        for (int i=0;i<28;i++) {
          if (i >= uSteps || tr < .03) break;
          vec3 p = ro + rd*t; float r = length(p), d = dens(p, r);
          if (d > .004) {
            float s = dens(p + L*.09, length(p + L*.09)) + dens(p + L*.26, length(p + L*.26)), lit = exp(-s*2.6)*(.35 + .65*d);
            float fd = distance(p*uR + uC, uFlashAt)/uR;
            vec3 e = uDark*(.5 + .8*(1.-d)) + mix(uColor, vec3(1.,.93,.86), .22*lit)*lit*ph*.62 + vec3(.55,.62,1.1)*uFlash*exp(-fd*fd*60.)*2.2;
            float k = 1. - exp(-d*st*uDens*smoothstep(.0,.30,t)); acc += tr*k*e; tr *= 1. - k;
          }
          t += st;
        }
        gl_FragColor = vec4(acc, 1. - tr);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(zone.r * 1.14, 32, 20), mat);
  mesh.position.copy(zone.pos); mesh.renderOrder = -2;
  scene.add(mesh);
  return mesh;
}
/* trou noir : la lumière est suivie pas à pas le long de sa trajectoire courbée ; le disque se voit donc aussi par-dessus et par-dessous */
const accretionMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uT: { value: 0 }, uSky: skyQuad.material.uniforms.uSky, uSteps: { value: 48 } },
  vertexShader: 'varying vec3 vL, vC; void main(){ vL = position; vC = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */`
    uniform float uT; uniform highp samplerCube uSky; uniform int uSteps; uniform mat4 modelMatrix; varying vec3 vL, vC; ${NOISE}
    const float RS = 31.5;
    vec4 disk(vec3 p, vec3 v){
      float r = length(p.xz), t = (r - 2.75)/9.; if (t < 0. || t > 1.) return vec4(0.);
      float w = 1.9/pow(r, 1.5), a = atan(p.z, p.x), sp = a + uT*w*1.6;
      float n = noise(vec3(cos(sp)*2.6, sin(sp)*2.6, r*2.2))*.5 + noise(vec3(cos(sp)*6., sin(sp)*6., r*6.5))*.3 + noise(vec3(cos(sp)*13., sin(sp)*13., r*17.))*.2;
      vec3 c = mix(vec3(1.75,1.25,.78), vec3(1.25,.42,.10), smoothstep(0.,.32,t)); c = mix(c, vec3(.42,.055,.05), smoothstep(.30,1.,t));
      vec3 vel = normalize(vec3(-p.z, 0., p.x)); float dop = 1. + dot(vel, -v)*.62*sqrt(2.6/r);                          // le côté qui vient vers nous est plus vif
      float al = smoothstep(0.,.05,t)*smoothstep(1.,.30,t)*(.20 + 1.25*smoothstep(.30,.72,n));
      return vec4(c*pow(dop, 3.2)*(.45 + 1.3*n*n*2.), clamp(al, 0., 1.));
    }
    void main(){
      vec3 ro = vC/RS, rd = normalize(vL - vC); float B = dot(ro, rd), R = 14.6, h = B*B - dot(ro,ro) + R*R; if (h < 0.) discard;
      vec3 p = ro + rd*max(-B - sqrt(h), 0.), v = rd; float bi = length(cross(ro, rd));
      vec3 hh = cross(p, v); float h2 = dot(hh, hh), tr = 1.; vec3 acc = vec3(0.); bool fell = false; float n = float(uSteps);
      for (int i=0;i<72;i++) {
        if (i >= uSteps) break;
        float r = length(p); if (r < 1.02) { fell = true; break; } if (r > R + .3 && dot(p, v) > 0.) break;
        float dt = clamp(r*r*.045, .06, 1.) * 52./n*(r > 5. ? 1.25 : 1.);
        vec3 a = -1.5*h2*p/(r*r*r*r*r), q = p + v*dt + a*dt*dt*.5; v = normalize(v + a*dt);
        if (p.y*q.y < 0.) { float k = p.y/(p.y - q.y); vec4 d = disk(mix(p, q, k), v); acc += tr*d.a*d.rgb; tr *= 1. - d.a*.88; if (tr < .02) break; }
        p = q;
      }
      float edge = smoothstep(R, R*.72, bi);                                   // la déformation s'efface vers le bord
      vec3 dir = normalize(mix(rd, v, edge)); float cover = fell ? 1. : edge;
      if (!fell) { vec3 w = normalize(mat3(modelMatrix)*dir); acc += tr*textureLod(uSky, w, 0.).rgb*edge; }
      acc += vec3(1.,.55,.25)*exp(-abs(bi - 2.62)*7.)*.05*tr;
      gl_FragColor = vec4(acc, max(1. - tr, cover));
    }`.replace('uniform mat4 modelMatrix;', 'uniform mat4 uM;').replace('mat3(modelMatrix)*dir', 'mat3(uM)*dir')
});
accretionMat.uniforms.uM = { value: new THREE.Matrix4() };
function holeModel(zone) {
  const g = new THREE.Mesh(new THREE.SphereGeometry(470, 48, 32), accretionMat);
  g.rotation.set(.30, 0, -.20);
  g.scale.setScalar(zone.k);
  g.position.copy(zone.pos);
  g.onBeforeRender = () => { accretionMat.uniforms.uM.value.copy(g.matrixWorld); accretionMat.uniformsNeedUpdate = true; };
  g.renderOrder = -3;
  scene.add(g);
  return { group: g };
}
for (const z of ZONES) {
  if (z.type === 'hole') { z.model = holeModel(z); BODIES.push({ c: z.pos, r: 460 * z.k }); }
  else if (z.type === 'storm') z.cloud = cloud(z, '#6a5ab8', '#07061a', z.r + 5, 6);
  else z.cloud = z.id === 'linceul' ? cloud(z, '#4a8f86', '#03100f', z.r + 9, 11) : cloud(z, '#c06a3a', '#120604', z.r + 9, 11);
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
  lightning.t = .2; cloudFlash.value = 1; cloudFlashAt.value.copy(p[0]);
}
let inZone = null, holeTick = 0, zoneJam = false;
function updateZones(dt) {
  let jam = false, found = null;
  accretionMat.uniforms.uT.value = worldTime; accretionMat.uniforms.uSteps.value = Q.fireSteps * 5; cloudSteps.value = Q.fireSteps * 2;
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
  cloudFlash.value *= Math.exp(-dt * 7);
  lightning.t -= dt;
  for (let i = 0; i < 6; i++) {
    if (on) stretchBeam(boltBeams[i], lightning.pts[i], lightning.pts[i + 1], .18 + Math.random() * .22, worldTime + i);
    else boltBeams[i].visible = false;
  }
});

/* ============================================================ Créatures du vide */
const bellGeo = (() => {                                   // cloche nervurée, bord festonné, rentré vers l'intérieur
  const g = new THREE.SphereGeometry(1, 48, 22, 0, TAU, 0, Math.PI * .62), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = Math.max(0, .5 - y), f = 1 + Math.cos(a * 16) * .035 * Math.min(1, r * 1.2) * (.4 + k) - Math.max(0, -y - .05) * .5; p.setXYZ(i, x * f, y * .86 + Math.cos(a * 8) * .05 * Math.max(0, .1 - y), z * f); }
  g.computeVertexNormals(); return g;
})();
const tentacleGeo = (() => {                               // rubans fins au bord, bras plissés au centre
  const parts = [], strip = (a, R, len, w0, w1, frill, tag) => {
    const g = new THREE.PlaneGeometry(1, len, 1, 22).toNonIndexed(), p = g.attributes.position, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i) / len, w = lerp(w0, w1, t) * p.getX(i) * 2, off = Math.sin(t * 34 + a * 3) * frill * (1 - t * .5); p.setXYZ(i, (R + off) * c - w * s, .02 - t * len, (R + off) * s + w * c); }
    g.setAttribute('aTag', new THREE.BufferAttribute(new Float32Array(p.count).fill(tag), 1)); g.deleteAttribute('uv'); parts.push(g);
  };
  for (let i = 0; i < 22; i++) strip(i / 22 * TAU, .84, 2.6 + (i * 7 % 5) * .45, .012, .003, .012, 0);
  for (let i = 0; i < 5; i++) for (const q of [0, 1.2]) strip(i / 5 * TAU + q * .3, .16, 1.9 + (i % 2) * .5, .13, .03, .07, 1);
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
})();
function jellyMaterial(tentacle) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */`
      uniform float uT; ${tentacle ? 'attribute float aTag; varying float vTag;' : ''} varying vec3 vN, vV, vP; varying float vS;
      void main(){
        vec3 p = position; float seed = instanceMatrix[3].x*.13 + instanceMatrix[3].z*.07;
        float beat = pow(sin(uT*1.05 + seed)*.5 + .5, 3.);
        ${tentacle ? 'float k = -p.y; float R = 1. - .22*beat*exp(-k*.8); p.xz *= R; p.x += sin(uT*1.3 + seed + p.y*1.7)*.13*k; p.z += cos(uT*1.1 + seed*1.3 + p.y*1.4)*.13*k; p.y += beat*.20*exp(-k*.5); vTag = aTag;'
          : 'float rim = smoothstep(.75,-.3,p.y); p.xz *= 1. + .10*(1.-beat) - .24*beat*rim; p.y *= 1. + .16*beat;'}
        vec4 mv = modelViewMatrix*instanceMatrix*vec4(p,1.);
        vN = normalize(normalMatrix*mat3(instanceMatrix)*normal); vV = -mv.xyz; vP = position; vS = fract(seed);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT; varying vec3 vN, vV, vP; varying float vS; ${tentacle ? 'varying float vTag;' : ''} ${NOISE}
      void main(){
        float nv = abs(dot(normalize(vN), normalize(vV))), f = pow(1. - nv, 2.4);
        vec3 cA = mix(vec3(.05,.55,.95), vec3(.85,.12,.75), vS), cB = mix(vec3(.55,.95,1.), vec3(1.,.55,.30), vS);
        ${tentacle ? `float k = -vP.y, pulse = smoothstep(.75,1., sin(k*3.2 - uT*2.6 + vS*9.)*.5 + .5);
        vec3 col = mix(cA*(.32*exp(-k*.55) + pulse*.55*exp(-k*.3)), cB*(.20 + .30*noise(vP*9.))*exp(-k*.75), vTag);`
        : `float a = atan(vP.z, vP.x), r = length(vP.xz);
        float ribs = pow(abs(cos(a*8.)), 26.)*smoothstep(.1,.5,r), veins = smoothstep(.72,.95, 1. - abs(noise(vec3(cos(a)*r*5., sin(a)*r*5., vP.y*4. + vS*9.))*2.-1.));
        float gon = exp(-pow((r - .36 - .10*cos(a*4.))*13., 2.))*smoothstep(.3,.7,vP.y);                 // les quatre anneaux du centre
        float edge = smoothstep(-.18,-.36,vP.y), dots = pow(abs(cos(a*16.)), 40.)*smoothstep(-.10,-.24,vP.y);
        vec3 col = cA*(.05 + f*.75 + ribs*.16 + veins*.09) + cB*(gon*.55 + dots*.9 + edge*.10) + cB*f*f*.35;`}
        gl_FragColor = vec4(col*smoothstep(3., 14., length(vV)), 1.);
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
const whaleSec = z => {                                  // demi-largeur, demi-hauteur, axe : tête bombée, pédoncule fin
  const t = (z + 46) / 96, k = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, .62))), .72);
  return [.25 + 10.6 * k * (1 - .25 * t), .3 + 8.6 * k * (1 - .12 * t), -1.2 * Math.sin(t * 2.6) + 2.4 * t * t];
};
function whaleModel(tint) {
  const NU = 56, NV = 90, pos = [], idx = [], tag = [];
  for (let j = 0; j <= NV; j++) {
    const z = lerp(-46, 50, Math.pow(j / NV, 1.05)), [w, hh, y] = whaleSec(z), mouth = smoothstepJ(-10, -34, z);
    for (let i = 0; i <= NU; i++) {
      const a = i / NU * TAU, c = Math.cos(a), s = Math.sin(a), belly = s < 0 ? 1 : 0;
      let x = Math.sign(c) * Math.pow(Math.abs(c), .86) * w, v = Math.sign(s) * Math.pow(Math.abs(s), belly ? .74 : .95) * hh * (belly ? .86 : 1);
      const lip = Math.exp(-Math.pow((s + .22 - .3 * mouth * 0) * 9, 2)) * mouth; x *= 1 - lip * .06;                                   // commissure
      if (s > .6) v += Math.exp(-Math.pow((z - 14) / 5, 2)) * (s - .6) * 9 * Math.exp(-Math.pow(c * 6, 2)) + (z > 18 ? Math.pow(Math.max(0, Math.sin(z * 1.15)), 3) * (s - .6) * 1.9 * Math.exp(-Math.pow(c * 7, 2)) : 0);     // aileron, crête
      pos.push(x, y + v, z); tag.push(0);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const body = new THREE.BufferGeometry(); body.setIndex(idx);
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('aTag', new THREE.Float32BufferAttribute(tag, 1)); body.computeVertexNormals();
  const nr = body.attributes.normal; for (let j = 0; j <= NV; j++) { const a = j * (NU + 1), b = a + NU; nr.setXYZ(b, nr.getX(a), nr.getY(a), nr.getZ(a)); }
  const parts = [body.toNonIndexed()];
  const fin = (span, chord, sweep, thick, curl, tube1, place, tg) => {       // voile en aile : profil fin, bord d'attaque bosselé
    const nu = 18, nv = 26, P = [], I = [], T = [];
    for (let j = 0; j <= nv; j++) { const t = j / nv, ch = chord * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), .5) * (1 - t * .25), le = sweep * t * t - Math.sin(t * 40) * .22 * (1 - t);
      for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, u = (1 - Math.cos(a)) / 2, th = Math.sin(a) * thick * (1 - t * .8) * Math.sqrt(Math.max(0, 1 - u)) * Math.pow(u + .02, .3); P.push(t * span, th + curl * t * t, le + u * ch - chord * .4); T.push(tg * t); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aTag', new THREE.Float32BufferAttribute(T, 1)); g.computeVertexNormals();
    parts.push(place(g).toNonIndexed());
  };
  const flip = g => { const q = g.scale(-1, 1, 1), i = q.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } q.computeVertexNormals(); return q; };
  for (const s of [1, -1]) {
    const side = g => s > 0 ? g : flip(g);
    fin(27, 8, 13, 1.1, -4, 0, g => side(g.rotateZ(-.28).translate(7.6, -4.2, -17)), 1);
    fin(17, 9, 10, .8, 2, 0, g => side(g.translate(.4, 1.4, 48)), 2);
  }
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .42, metalness: 0, clearcoat: .5, clearcoatRoughness: .3, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWhale = whaleUniform; sh.uniforms.tNoise = noiseTex; sh.uniforms.uGlow = { value: new THREE.Color(...tint) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTag; uniform float uWhale; varying vec3 vObj; varying float vTg;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObj = position; vTg = aTag; float tl = smoothstep(-14., 52., position.z);
        transformed.y += sin(uWhale*.9 - position.z*.055)*tl*tl*7.5 + (aTag > 0. && aTag <= 1. ? sin(uWhale*.9 + .8)*aTag*aTag*5. : 0.);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWhale; uniform vec3 uGlow; varying vec3 vObj; varying float vTg; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wp = vObj; float up = normalize(vec3(wp.x, wp.y + .6, 0.)).y, bellyM = smoothstep(.12,-.42, up + (noise(wp*.24)-.5)*.35)*step(vTg, .01);
        float mot = noise(wp*.16)*.5 + noise(wp*.55)*.3 + noise(wp*1.7)*.2, sc = smoothstep(.78,.90, 1. - abs(noise(vec3(wp.x*.35, wp.y*.35, wp.z*.05) + 7.)*2.-1.))*.35;
        float gr = bellyM*smoothstep(6.,-8.,wp.z); float pl = abs(fract(wp.x*.62)-.5)*2.;                             // plis de la gorge
        vec3 skin = mix(vec3(.030,.052,.085), vec3(.075,.115,.155), mot) + sc*vec3(.05,.07,.08);
        skin = mix(skin, vec3(.40,.43,.42)*(.7 + .5*mot), bellyM*.8); skin *= 1. - gr*.55*smoothstep(.35,0.,pl);
        float bar = smoothstep(.80,.88, noise(wp*.8 + 3.))*smoothstep(-20.,-38.,wp.z)*step(up, .7); skin = mix(skin, vec3(.46,.45,.40), bar*.7);     // bernacles
        float eye = length(vec3(abs(wp.x) - whaleX(wp.z), wp.y + 2.6, wp.z + 27.)*vec3(.3,1.,1.)); skin *= smoothstep(.55,.8,eye);
        diffuseColor.rgb = skin;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec3 q = vObj*1.1; float e0 = noise(q)*.6 + noise(q*3.1)*.25; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(e0), hy = dFdy(e0);
          vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1); normal = normalize(abs(dt)*normal - .16*sign(dt)*(hx*r1 + hy*r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 cl = floor(vObj*vec3(.9,.9,.55)), fr = fract(vObj*vec3(.9,.9,.55)) - .5; float rnd = hash(cl + 3.);
        float spots = step(.80, rnd)*smoothstep(.30,.06,length(fr + (vec3(hash(cl+1.),hash(cl+2.),hash(cl+5.))-.5)*.4))*smoothstep(-.35,.25,normalize(vec3(vObj.x, vObj.y + .6, 0.)).y);
        float line = exp(-pow((vObj.y + 1.2 - sin(vObj.z*.11)*1.1)*2.4, 2.))*step(vTg,.01)*(.25 + .75*smoothstep(.5,.9,noise(vec3(vObj.z*.9, 2., 5.))));
        float edge = vTg > .01 ? pow(fract(min(vTg,1.999)), 5.)*.8 : 0., wave = .35 + .65*pow(.5 + .5*sin(uWhale*1.6 - vObj.z*.13), 3.);
        totalEmissiveRadiance += uGlow*(spots*.55 + line*.7 + edge)*wave*.75;`)
      .replace('void main() {', 'float whaleX(float z){ float t = (z + 46.)/96.; float k = pow(sin(3.14159*min(1., pow(t, .62))), .72); return .25 + 10.6*k*(1. - .25*t); }\nvoid main() {');
  };
  mat.customProgramCacheKey = () => 'nd-whale-2';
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
Object.assign(CONTRACT_KINDS, { arche: ['livraison', 'appro', 'prime', 'sauvetage', 'course', 'raid', 'poursuite'], observatoire: ['convoi', 'raid', 'appro', 'course', 'sauvetage', 'prime', 'livraison'] });
