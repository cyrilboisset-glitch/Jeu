/* ============================================================ Objectifs : histoire et contrats partagent les mêmes briques */
const RT = { story: null, contract: null };
const chapter = () => G.story < STORY.length ? STORY[G.story] : null;
function taskOf(src) {
  if (src === 'story') return G.active && chapter() ? chapter().steps[G.step] : null;
  return G.contract ? G.contract.stages[G.contract.stage] : null;
}
const dataOf = rt => rt.src === 'story' ? G.data : G.contract.data;
const atVec = a => new V3(a[0], a[1], a[2]);
const stationMark = id => { const s = stationObj(id); return { p: s.dock, label: s.def.name }; };
const padPoint = new V3(0, PAD_Y + 2, 0);

function dropRt(src) {
  const rt = RT[src];
  if (!rt) return;
  RT[src] = null;
  if (rt.entered) TASKS[rt.task.type].exit?.(rt);
}
function syncTasks() {
  for (const src of ['story', 'contract']) {
    const task = taskOf(src);
    if (RT[src] && RT[src].task !== task) dropRt(src);
    if (task && !RT[src]) RT[src] = { src, task, entered: false };
  }
}
function resetTasks() { dropRt('story'); dropRt('contract'); ally = null; clearItems(); mines = []; removeBoss(); }
function updateTasks(dt) {
  syncTasks();
  for (const src of ['story', 'contract']) {
    const rt = RT[src];
    if (!rt || (env !== 'space' && rt.task.type !== 'land' && !TASKS[rt.task.type].onSurface)) continue;
    const handler = TASKS[rt.task.type];
    if (!rt.entered) {
      rt.entered = true;
      handler.enter?.(rt);
      if (src === 'story' && rt.task.say && !G.data.said) { G.data.said = true; say(rt.task.say); }
    }
    handler.update?.(rt, dt);
  }
}
function emit(event, arg) {
  let used = false;
  for (const src of ['story', 'contract']) {
    const rt = RT[src];
    if (!rt || (!rt.entered && (event === 'kill' || event === 'item'))) continue;
    if (TASKS[rt.task.type][event]?.(rt, arg)) used = true;
  }
  return used;
}
const padAt = new V3(), padSeen = () => padAt.copy(padPoint).sub(air.off);              // la plateforme, dans le repère du vaisseau, même en pleine descente
function taskMarks(rt) {
  if (!rt) return [];
  if (env === 'surface' && TASKS[rt.task.type].surfMarks && planetHere.id === rt.task.planet) return rt.at && !air.on ? TASKS[rt.task.type].surfMarks(rt) : [];
  if (env === 'surface') return rt.task.type === 'land' && planetHere.id === rt.task.planet ? [{ p: padSeen(), label: 'Plateforme' }] : [];
  return TASKS[rt.task.type].marks?.(rt) || [];
}
function taskText(src) {
  const rt = RT[src], task = taskOf(src);
  if (!task) return null;
  const count = rt?.entered ? TASKS[task.type].count?.(rt) : null;
  return task.text + (count ? ` (${count})` : '');
}

function completeTask(rt) {
  if (RT[rt.src] !== rt) return;
  dropRt(rt.src);
  if (rt.src === 'story') {
    G.step++; G.data = {};
    if (G.step >= chapter().steps.length) completeChapter();
    else { banner('OBJECTIF ATTEINT', chapter().steps[G.step].text, '#4dffa6', 2600); Sound.fx.clear(); }
  } else {
    const c = G.contract;
    c.stage++; c.data = {};
    if (c.stage >= c.stages.length) {
      const pay = Math.round(c.reward * rewardK() * contractK(c.from) * bonusK(c));
      if (bonusK(c) > 1) toast('Prime obtenue : +35 %');
      runHooks('contractDone', c);
      earn(pay); gainXP(120);
      G.contract = null; G.contractSeq++; G.stats.contracts++;
      banner('CONTRAT REMPLI', `+ ${fmt(pay)} CR`, '#4dffa6', 3200);
      Sound.fx.cash();
    } else { banner('ÉTAPE VALIDÉE', c.stages[c.stage].text, '#4dffa6', 2400); Sound.fx.clear(); }
  }
  syncTasks();
  saveGame();
}
function completeChapter() {
  const c = chapter(), pay = Math.round(c.reward * rewardK());
  earn(pay);
  Sound.fx.victory();
  banner('MISSION ACCOMPLIE', `${c.title} : + ${fmt(pay)} CR`, '#ffb23e', 4200);
  gainXP(260);
  say(c.outro);
  G.story++; G.step = 0; G.active = false; G.data = {};
  G.track = G.contract ? 'contract' : 'story';
}
function acceptStory() {
  if (G.active || !chapter()) return;
  G.active = true; G.step = 0; G.data = {}; G.track = 'story';
  banner('CHAPITRE ' + (G.story + 1), chapter().title, '#ffb23e', 3000);
  const c = chapter();
  syncTasks();
  saveGame();
  if (c.film) playFilm(FILMS[c.film](), () => say([[c.giver, c.brief]])); else say([[c.giver, c.brief]]);
}
function failTask(rt, message) {          // l'objectif recommence : on revient quand on veut
  toast(message);
  banner('ÉCHEC', message, '#ff3a5e', 3200);
  Sound.fx.over();
  const src = rt.src;
  dropRt(src);
  if (src === 'story') G.data = { said: true };
  else G.contract.data = {};
  syncTasks();
}

/* ---------- Vagues d'ennemis ---------- */
const waveTask = {
  enter(rt) { rt.t = -(rt.task.delay ?? 1.5); rt.list = []; rt.spawned = false; },
  update(rt, dt) {
    const t = rt.task, d = dataOf(rt), types = t.enemies || Array(t.n).fill('drone');
    d.n = d.n || 0;
    if (!rt.spawned) {
      const at = t.at ? atVec(t.at) : null;
      if (at && player.pos.distanceTo(at) > 1300) return;
      if ((rt.t += dt) < 0) return;
      if (player.cruise !== 'off') { player.auto = null; dropCruise('Interception ! Croisière coupée'); }
      rt.list = spawnGroup(types.slice(d.n), t.faction || 'pirates', at || pointAhead(390), 90);
      if (t.type === 'drones') for (const e of rt.list) { e.dmgK = .4; e.hp = e.max = 26; }
      rt.spawned = true;
      Sound.fx.alarm();
    } else if (rt.list.every(e => !e.alive)) {
      if (d.n >= types.length) completeTask(rt);
      else { rt.spawned = false; rt.t = -3; }
    }
  },
  kill(rt, e) { if (rt.list?.includes(e)) dataOf(rt).n = (dataOf(rt).n || 0) + 1; },
  exit(rt) { for (const e of rt.list) if (e.alive) removeEnemy(e); },
  marks: rt => !rt.spawned && rt.task.at ? [{ p: atVec(rt.task.at), label: 'Cible' }] : [],
  count: rt => `${dataOf(rt).n || 0}/${(rt.task.enemies || []).length || rt.task.n}`
};

const raceGeo = new THREE.TorusGeometry(17, .6, 6, 48);
const raceNext = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.3, .1) });
const raceLater = new THREE.MeshBasicMaterial({ color: new THREE.Color(.08, .8, 1.1) });

const TASKS = {
  beacons: {
    enter(rt) {
      const port = stationObj('port');
      rt.list = [850, 620, 390].map((dist, i) => {
        const b = beaconModel([.1, 2.6, 3.2]);
        b.group.position.copy(port.dock).addScaledVector(port.out, dist).add(new V3([0, 45, -40][i], [0, 16, -8][i], 0));
        b.group.scale.setScalar(2.2);
        scene.add(b.group);
        return b;
      });
    },
    update(rt, dt) {
      const d = dataOf(rt);
      d.n = d.n || 0;
      rt.list.forEach((b, i) => { b.group.visible = i >= d.n; b.spin.rotation.z += dt * (i === d.n ? 1.8 : .4); b.spin.rotation.y += dt * .5; });
      const next = rt.list[d.n];
      if (next && player.pos.distanceTo(next.group.position) < 24) {
        d.n++;
        Sound.fx.pickup();
        popup(`Balise ${d.n}/${rt.task.n}`, next.group.position, '#27f3ff');
      }
      if (d.n >= rt.task.n) completeTask(rt);
    },
    exit(rt) { for (const b of rt.list) { scene.remove(b.group); disposeGroup(b.group); } },
    marks: rt => { const b = rt.list?.[dataOf(rt).n || 0]; return b ? [{ p: b.group.position, label: 'Balise' }] : []; },
    count: rt => `${dataOf(rt).n || 0}/${rt.task.n}`
  },

  drones: waveTask,
  kill: waveTask,
  hunt: waveTask,

  dock: {
    update(rt) {
      const c = G.contract;
      if (rt.src !== 'contract' || !c.ambush || c.ambushed) return;
      if (player.pos.distanceTo(stationObj(rt.task.station).pos) < 3800 && !hostilesNear(900)) {
        c.ambushed = true;
        player.auto = null;
        dropCruise('Interception ! Des pillards vous barrent la route');
        spawnGroup(['fighter', 'fighter', 'drone'], c.foe, pointAhead(420), 100);
        Sound.fx.alarm();
      }
    },
    dock(rt, id) { if (rt.task.station === id) completeTask(rt); },
    marks: rt => [stationMark(rt.task.station)]
  },

  land: {
    land(rt, planetId) {
      if (planetId !== rt.task.planet) return;
      if (rt.src === 'contract' && rt.task.load) {
        const [good, n] = rt.task.load;
        if (cargoFree() < n) { toast(`Soute pleine : libérez ${n - cargoFree()} places, puis atterrissez à nouveau`); Sound.fx.deny(); return; }
        G.contract.hold = { good, n };
      }
      if (rt.src === 'story' && rt.task.landed) say(rt.task.landed);
      completeTask(rt);
    },
    marks: rt => { const p = planetById(rt.task.planet); return [{ p: p.pos, label: p.name }]; }
  },

  mine: {
    ore(rt, good) {
      const d = dataOf(rt);
      if (good !== rt.task.good || (d.n || 0) >= rt.task.n) return false;
      if (rt.src === 'contract') {
        if (cargoFree() < 1) { toast('Soute pleine'); return false; }
        G.contract.hold = G.contract.hold || { good, n: 0 };
        G.contract.hold.n++;
      }
      d.n = (d.n || 0) + 1;
      return true;
    },
    update(rt) { if ((dataOf(rt).n || 0) >= rt.task.n) completeTask(rt); },
    marks() {
      const rho = Math.hypot(player.pos.x, player.pos.z);
      if (Math.abs(rho - BELT.r) < 550) return [];
      return [{ p: new V3(player.pos.x / rho * BELT.r, 0, player.pos.z / rho * BELT.r), label: 'Ceinture' }];
    },
    count: rt => `${dataOf(rt).n || 0}/${rt.task.n}`
  },

  escort: {
    enter(rt) { rt.ship = null; rt.list = []; },
    update(rt, dt) {
      const s = stationObj(rt.task.station);
      if (!rt.ship) {
        if (player.pos.distanceTo(s.pos) > 1200) return;
        const group = freighterModel();
        group.scale.setScalar(2.4);
        rt.from = s.dock.clone().addScaledVector(s.out, 170);
        rt.to = rt.from.clone().addScaledVector(s.out, 1500).add(new V3(-s.out.z, .05, s.out.x).multiplyScalar(850));
        group.position.copy(rt.from);
        lookQuat(rt.from, rt.to, group.quaternion);
        scene.add(group);
        rt.ship = group; rt.k = 0; rt.wave = 0; rt.tick = 0;
        ally = { p: group.position, v: new V3().subVectors(rt.to, rt.from).normalize().multiplyScalar(24), r: 17, hp: 1300, max: 1300, name: 'Bellérophon', alive: true };
      }
      const len = rt.from.distanceTo(rt.to);
      rt.k = Math.min(1, rt.k + dt * 24 / len);
      rt.ship.position.lerpVectors(rt.from, rt.to, rt.k);
      for (let i = 0; i < 2; i++) exhaust.spawn(...tmp.set(rand(-1.7, 1.7), 0, 22).applyQuaternion(rt.ship.quaternion).add(rt.ship.position).toArray(), 0, 0, 0, rand(.4, .9), 1.4, .9, .35, .08, 0);
      const marks = [.04, .4, .72];
      const waves = [['drone', 'drone', 'fighter'], ['fighter', 'fighter', 'drone'], ['bomber', 'fighter', 'drone']];
      if (rt.wave < 3 && rt.k >= marks[rt.wave]) {
        const from = tmp.randomDirection().multiplyScalar(520).add(ally.p).clone();
        rt.list.push(...waves[rt.wave].map((type, i) => spawnGroup([type], 'pirates', from, 80, { prey: i !== 1 })[0]));
        rt.wave++;
        Sound.fx.alarm();
        toast('Pillards en approche !');
      }
      if (ally.hp <= 0) {
        explode(ally.p, 6, true); Sound.fx.boom(2.4);
        return failTask(rt, 'Le Bellérophon est perdu. Revenez à la station pour recommencer.');
      }
      if (rt.k >= 1 && rt.wave === 3 && rt.list.every(e => !e.alive)) completeTask(rt);
    },
    exit(rt) {
      if (rt.ship) { scene.remove(rt.ship); disposeGroup(rt.ship); }
      ally = null;
      for (const e of rt.list) if (e.alive) removeEnemy(e);
    },
    marks: rt => rt.ship ? [{ p: rt.ship.position, label: 'Bellérophon' }] : [stationMark(rt.task.station)],
    count: rt => rt.ship ? Math.round(rt.k * 100) + ' %' : null
  },

  scan: {
    enter(rt) {
      const c = planetById(rt.task.around);
      rt.list = [[1, .18, .1], [-.55, -.1, .83], [-.5, .25, -.82]].map(d => {
        const b = beaconModel([1.6, .5, 3]);
        b.group.position.copy(c.pos).addScaledVector(new V3(...d).normalize(), c.R * 1.85);
        b.group.scale.setScalar(2.4);
        scene.add(b.group);
        return { ...b, t: 0 };
      });
    },
    update(rt, dt) {
      const d = dataOf(rt);
      let done = 0, active = null;
      rt.list.forEach((b, i) => {
        const ok = d['s' + i];
        b.group.visible = !ok;
        b.spin.rotation.y += dt * (b.t > 0 ? 4 : .6);
        if (ok) { done++; return; }
        if (player.pos.distanceTo(b.group.position) < 110 && player.cruise === 'off') {
          b.t += dt; active = b;
          Sound.fx.scan();
          if (b.t >= 4) {
            d['s' + i] = true; done++;
            Sound.fx.pickup();
            const count = rt.list.filter((_, k) => d['s' + k]).length;
            popup(`Relevé ${count}/3`, b.group.position, '#b88cff');
            if (count < 3) spawnGroup(['fighter', 'fighter', 'drone'], 'consortium', pointAhead(440), 100);
          }
        } else b.t = Math.max(0, b.t - dt);
      });
      rt.progress = active ? active.t / 4 : null;
      if (done >= 3) completeTask(rt);
    },
    exit(rt) { for (const b of rt.list) { scene.remove(b.group); disposeGroup(b.group); } },
    marks: rt => (rt.list || []).filter((b, i) => !dataOf(rt)['s' + i]).map(b => ({ p: b.group.position, label: 'Relevé' })),
    count: rt => `${(rt.list || []).filter((_, i) => dataOf(rt)['s' + i]).length}/3`
  },

  derelict: {
    enter(rt) { rt.box = null; },
    update(rt) {
      if (rt.box || player.pos.distanceTo(derelict.position) > 1700) return;
      spawnMinefield(derelict.position, 24, 240);
      const box = crateModel();
      box.scale.setScalar(3.4);
      rt.box = spawnItem('blackbox', derelict.position.clone().add(new V3(34, 16, 6)), 'Boîte noire', box);
    },
    item(rt, it) { if (it === rt.box) completeTask(rt); },
    exit(rt) { mines = []; if (rt.box?.alive) removeItem(rt.box); },
    marks: rt => [rt.box ? { p: rt.box.p, label: 'Boîte noire' } : { p: derelict.position, label: 'Épave' }]
  },

  boss: {
    enter(rt) { rt.started = false; },
    update(rt) {
      const site = SITES[rt.task.at];
      if (rt.started || player.pos.distanceTo(site.pos) > 1200) return;
      if (player.cruise !== 'off') { player.auto = null; dropCruise('Signature massive détectée'); }
      rt.started = true;
      spawnBoss(rt.task.boss, site.pos.clone(), pos => { G.flags.podPos = pos.toArray(); completeTask(rt); });
    },
    exit(rt) { if (rt.started && boss.active && boss.phase !== 'dying') removeBoss(); },
    marks: rt => boss.active ? [] : [{ p: SITES[rt.task.at].pos, label: SITES[rt.task.at].name }]
  },

  pod: {
    enter(rt) {
      const p = G.flags.podPos ? atVec(G.flags.podPos) : SITES.leviathan.pos.clone();
      const model = podModel(C.MG);
      model.scale.setScalar(3);
      rt.pod = spawnItem('pod', p.add(new V3(30, 8, 20)), 'Capsule de Sacha', model);
    },
    item(rt, it) { if (it === rt.pod) completeTask(rt); },
    exit(rt) { if (rt.pod.alive) removeItem(rt.pod); },
    marks: rt => rt.pod ? [{ p: rt.pod.p, label: 'Capsule' }] : []
  },

  defend: {
    enter(rt) { rt.started = false; rt.list = []; rt.wave = 0; rt.t = 4; },
    update(rt, dt) {
      const s = stationObj(rt.task.station);
      if (!rt.started) {
        if (player.pos.distanceTo(s.pos) > 1300) return;
        rt.started = true;
        ally = { p: s.pos.clone(), v: new V3(), r: s.radius + 16, hp: 3200, max: 3200, name: s.def.name, alive: true };
      }
      if (ally.hp <= 0) {
        explode(s.pos, 8, true); Sound.fx.boom(2.6);
        return failTask(rt, 'Les défenses du port ont cédé. Rejoignez-le pour recommencer.');
      }
      if (!rt.list.every(e => !e.alive)) return;
      if (rt.wave >= rt.task.waves) return completeTask(rt);
      if ((rt.t -= dt) > 0) return;
      const waves = [['fighter', 'fighter', 'drone', 'drone'], ['fighter', 'fighter', 'fighter', 'bomber'], ['bomber', 'bomber', 'fighter', 'fighter', 'drone']];
      const from = tmp.randomDirection().setY(rand(-.3, .5)).normalize().multiplyScalar(560).add(s.pos).clone();
      rt.list = waves[rt.wave % 3].map((type, i) => spawnGroup([type], 'consortium', from, 90, { prey: i % 2 === 0 })[0]);
      rt.wave++; rt.t = 5;
      banner(`VAGUE ${rt.wave}/${rt.task.waves}`, 'Protégez le port', '#ff3a5e', 2000);
      Sound.fx.siren();
    },
    exit(rt) { ally = null; for (const e of rt.list) if (e.alive) removeEnemy(e); },
    marks: rt => rt.started ? [] : [stationMark(rt.task.station)],
    count: rt => rt.wave ? `vague ${rt.wave}/${rt.task.waves}` : null
  },

  choice: {
    enter(rt) { rt.shown = false; rt.t = 0; },
    update(rt, dt) {
      if (rt.shown || (rt.t += dt) < 1.5 || comms.cur) return;
      rt.shown = true;
      showChoice(pick => {
        G.flags.ending = pick;
        completeTask(rt);
        playFilm(FILMS.oracle(), () => showEnding(pick));
      });
    }
  },

  collect: {
    enter(rt) { rt.pods = []; rt.spawned = false; },
    update(rt) {
      const at = atVec(rt.task.at);
      if (rt.spawned || player.pos.distanceTo(at) > 1500) return;
      rt.spawned = true;
      const d = dataOf(rt), r = seeded(rt.task.at[0] + 7);
      for (let i = d.n || 0; i < rt.task.n; i++) {
        const m = podModel(C.OR);
        m.scale.setScalar(2.2);
        rt.pods.push(spawnItem('pod', new V3((r() - .5) * 360, (r() - .5) * 120, (r() - .5) * 360).add(at), 'Capsule', m));
      }
      spawnGroup(['drone', 'drone', 'fighter'], G.contract.foe, at, 160);
    },
    item(rt, it) {
      if (!rt.pods.includes(it)) return;
      const d = dataOf(rt);
      d.n = (d.n || 0) + 1;
      popup(`Capsule ${d.n}/${rt.task.n}`, it.p, '#ff9a2e');
      if (d.n >= rt.task.n) completeTask(rt);
    },
    exit(rt) { for (const p of rt.pods) if (p.alive) removeItem(p); },
    marks: rt => rt.spawned ? rt.pods.filter(p => p.alive).map(p => ({ p: p.p, label: 'Capsule' })) : [{ p: atVec(rt.task.at), label: 'Détresse' }],
    count: rt => `${dataOf(rt).n || 0}/${rt.task.n}`
  },

  race: {
    enter(rt) { rt.rings = null; rt.i = 0; rt.time = rt.task.time; },
    update(rt, dt) {
      const at = atVec(rt.task.at);
      if (!rt.rings) {
        if (player.pos.distanceTo(at) > 1600) return;
        const r = seeded(rt.task.seed), p = at.clone(), dir = at.clone().setY(0).normalize();
        rt.rings = [];
        for (let i = 0; i < rt.task.n; i++) {
          const ring = new THREE.Mesh(raceGeo, raceLater);
          ring.position.copy(p);
          dir.applyAxisAngle(UP, (r() - .5) * 1.25); dir.y = (r() - .5) * .55; dir.normalize();
          ring.lookAt(tmp.copy(p).add(dir));
          scene.add(ring);
          rt.rings.push(ring);
          p.addScaledVector(dir, 210);
        }
      }
      rt.rings.forEach((ring, i) => { ring.visible = i >= rt.i; ring.material = i === rt.i ? raceNext : raceLater; });
      const next = rt.rings[rt.i];
      if (next && player.pos.distanceTo(next.position) < 21) { rt.i++; Sound.fx.pickup(); }
      if (rt.i > 0 && rt.i < rt.task.n && (rt.time -= dt) <= 0) {
        toast('Temps écoulé : revenez au premier anneau'); Sound.fx.deny();
        rt.i = 0; rt.time = rt.task.time;
      }
      if (rt.i >= rt.task.n) completeTask(rt);
    },
    exit(rt) { rt.rings?.forEach(r => scene.remove(r)); },
    marks: rt => [{ p: rt.rings?.[rt.i]?.position || atVec(rt.task.at), label: rt.i ? 'Anneau' : 'Départ' }],
    count: rt => `${rt.i}/${rt.task.n}`,
    timer: rt => rt.i > 0 ? rt.time : null
  }
};

/* ============================================================ Contrats générés pour chaque station */
const CONTRACT_KINDS = {
  port: ['livraison', 'appro', 'prime', 'course', 'sauvetage'],
  forge: ['minage', 'livraison', 'appro', 'prime'],
  relais: ['course', 'sauvetage', 'appro', 'minage', 'livraison'],
  repaire: ['prime', 'livraison', 'minage', 'sauvetage'],
  citadelle: ['livraison', 'prime', 'appro', 'course']
};
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const round10 = v => Math.round(v / 10) * 10;
const arr = v => [Math.round(v.x), Math.round(v.y), Math.round(v.z)];

function makeContract(kind, id, r) {
  const here = stationById(id), others = STATIONS.filter(s => s.id !== id && !s.hidden && systemAt(s.pos) === systemAt(here.pos));
  const worlds = PLANETS.filter(p => systemAt(p.pos) === systemAt(here.pos));
  const pick = list => list[Math.floor(r() * list.length)];
  const around = (p, min, max) => { const a = r() * TAU, d = min + r() * (max - min); return p.clone().add(new V3(Math.cos(a) * d, (r() - .5) * 500, Math.sin(a) * d)); };
  const foe = id === 'repaire' ? 'consortium' : 'pirates';
  const base = { kind, from: id, foe, stage: 0, data: {}, hold: null };
  if (NEW_CONTRACTS[kind]) return NEW_CONTRACTS[kind](here, base, around, r, worlds);
  if (kind === 'livraison') {
    const to = pick(others), good = id === 'repaire' ? pick(['contrebande', 'medic']) : pick(['vivres', 'electro', 'medic', 'metaux', 'glace']), n = 4 + Math.floor(r() * 5);
    const ambush = r() < .6;
    return { ...base, title: 'Livraison : ' + GOODS[good].name, n, good, ambush,
      desc: `${n} caisses à porter à ${to.name}.${ambush ? ' Des pillards surveillent la route.' : ''}`,
      reward: round10(500 + here.pos.distanceTo(to.pos) * .045 + n * 45 + (ambush ? 400 : 0)),
      stages: [{ type: 'dock', station: to.id, text: `Livrez la cargaison à ${to.name}` }] };
  }
  if (kind === 'appro') {
    const planet = pick(worlds), good = { verdance: 'vivres', boree: 'glace', cendre: 'metaux', colosse: 'gaz', ossane: 'electro', ysol: 'perles', mycene: 'spores', scorie: 'metaux' }[planet.id], n = 4 + Math.floor(r() * 5);
    return { ...base, title: 'Approvisionnement : ' + GOODS[good].name,
      desc: `Allez charger ${n} caisses à ${planet.site} (${planet.name}) et rapportez-les ici.`,
      reward: round10(700 + here.pos.distanceTo(planet.pos) * .065 + n * 55),
      stages: [{ type: 'land', planet: planet.id, load: [good, n], text: `Chargez ${n} caisses à ${planet.site} (${planet.name})` },
               { type: 'dock', station: id, text: `Rapportez la cargaison à ${here.name}` }] };
  }
  if (kind === 'prime') {
    const n = 4 + Math.floor(r() * 3), enemies = Array.from({ length: n }, () => r() < .55 ? 'fighter' : 'drone');
    if (r() < .45) enemies.push('bomber');
    const reward = round10(enemies.reduce((s, t) => s + { drone: 160, fighter: 290, bomber: 850 }[t], 700));
    return { ...base, title: foe === 'pirates' ? 'Prime : bande de pillards' : 'Prime : patrouille du Consortium',
      desc: `${enemies.length} appareils hostiles signalés non loin. Payé dès le dernier abattu.`, reward,
      stages: [{ type: 'hunt', at: arr(around(here.pos, 2600, 4200)), enemies, faction: foe, text: 'Abattez les appareils signalés' }] };
  }
  if (kind === 'minage') {
    const good = r() < .35 ? 'cristal' : 'ferrite', n = good === 'cristal' ? 3 : 6 + Math.floor(r() * 4);
    return { ...base, title: 'Extraction : ' + (good === 'cristal' ? 'cristal' : 'ferrite'),
      desc: `${n} unités de ${good} à extraire dans la Ceinture et à rapporter ici.${good === 'cristal' ? ' Les veines bleues sont rares.' : ''}`,
      reward: good === 'cristal' ? round10(2100 + r() * 500) : round10(1000 + n * 130),
      stages: [{ type: 'mine', good, n, text: `Minez ${good === 'cristal' ? 'du cristal' : 'de la ferrite'} dans la Ceinture` },
               { type: 'dock', station: id, text: `Rapportez le minerai à ${here.name}` }] };
  }
  if (kind === 'sauvetage') {
    const planet = worlds.reduce((a, b) => a.pos.distanceTo(here.pos) < b.pos.distanceTo(here.pos) ? a : b);
    const at = around(planet.pos, planet.R * 2.2, planet.R * 3);
    return { ...base, title: 'Sauvetage : équipage à la dérive',
      desc: 'Trois capsules de détresse près de ' + planet.name + '. Des charognards rôdent.',
      reward: round10(1500 + here.pos.distanceTo(at) * .05),
      stages: [{ type: 'collect', at: arr(at), n: 3, text: 'Récupérez les capsules de détresse' },
               { type: 'dock', station: id, text: `Ramenez les naufragés à ${here.name}` }] };
  }
  return { ...base, title: 'Course : le circuit des anneaux',
    desc: 'Huit anneaux, quarante-cinq secondes. La postcombustion est conseillée.',
    reward: round10(1100 + r() * 600),
    stages: [{ type: 'race', at: arr(around(here.pos, 900, 1300)), n: 8, time: 45, seed: Math.floor(r() * 1e6), text: 'Franchissez les anneaux avant la fin du chrono' }] };
}
function contractOffers(id) {
  const r = seeded(hashStr(id) + G.contractSeq * 7919 + 13), kinds = [...CONTRACT_KINDS[id]];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const list = [...new Set(kinds)].slice(0, 4);
  return list.map(k => withBonus(makeContract(k, id, r), r));
}
function acceptContract(offer) {
  if (G.contract) return false;
  const c = JSON.parse(JSON.stringify(offer));
  if (c.kind === 'livraison') {
    if (cargoFree() < c.n) { toast(`Il faut ${c.n} places libres dans la soute`); Sound.fx.deny(); return false; }
    c.hold = { good: c.good, n: c.n };
  }
  G.contract = c;
  G.track = 'contract';
  syncTasks();
  saveGame();
  Sound.fx.ui();
  return true;
}
function abandonContract() {
  dropRt('contract');
  G.contract = null; G.contractSeq++;
  G.track = 'story';
  saveGame();
}

/* ---------- Vie du système : des pirates rôdent dans la Ceinture ---------- */
let ambientT = 45;
function updateAmbient(dt) {
  if (env !== 'space' || G.story < 3 || enemies.length || boss.active || player.cruise !== 'off' || G.rep?.pirates > 30) return;
  const inBelt = Math.abs(Math.hypot(player.pos.x, player.pos.z) - BELT.r) < 800;
  if (!inBelt || stationObjs.some(s => s.pos.distanceTo(player.pos) < 900) || (ambientT -= dt) > 0) return;
  ambientT = rand(55, 100);
  const from = tmp.randomDirection().setY(rand(-.2, .2)).normalize().multiplyScalar(600).add(player.pos).clone();
  spawnGroup(G.story > 6 ? ['fighter', 'fighter', 'drone'] : ['fighter', 'drone'], 'pirates', from, 90);
  toast('Des Corbeaux ont repéré vos tirs');
  Sound.fx.alarm();
}
