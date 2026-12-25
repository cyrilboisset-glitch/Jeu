/* ============================================================ Sons et musique synthétisés (Web Audio, aucun fichier) */
const Sound = (() => {
  const BPM = 112, STEP = 60 / BPM / 4;
  let ctx = null, master, sfxBus, musicBus, noiseBuf, reverb, echo, engine = null;
  let sfxOn = store.get('nd.sfx') !== '0', musicOn = store.get('nd.music') !== '0';
  let nextT = 0, stepIdx = 0, level = 0, duck = 1, mood = {};
  const lastPlayed = {};
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

  const gainNode = (v, dest) => { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; };

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Safari uniquement */ }
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .2;
      comp.connect(ctx.destination);
      master = gainNode(.85, comp);
      sfxBus = gainNode(sfxOn ? 1 : 0, master);
      musicBus = gainNode(musicOn ? .5 : 0, master);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

      reverb = ctx.createConvolver();
      const ir = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const b = ir.getChannelData(c);
        for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3.2);
      }
      reverb.buffer = ir;
      reverb.connect(gainNode(.4, sfxBus));

      echo = ctx.createDelay(1); echo.delayTime.value = STEP * 3;
      const fb = gainNode(.34, echo); echo.connect(fb); echo.connect(gainNode(.5, musicBus));

      // grondement continu des réacteurs
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 46;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const eg = gainNode(0, sfxBus); osc.connect(lp); lp.connect(eg); osc.start();
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = .7;
      const ng = gainNode(0, sfxBus); src.connect(bp); bp.connect(ng); src.start();
      engine = { osc, lp, eg, bp, ng };

      setInterval(schedule, 40);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function env(g, t, vol, attack, dur) {
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  }
  function tone({ type = 'sine', f = 440, f1, dur = .2, vol = .2, when = 0, attack = .005, bus = sfxBus, lp, send, sendTo }) {
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, vol, attack, dur);
    let head = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); head = fl; }
    head.connect(g); g.connect(bus);
    if (send) g.connect(gainNode(send, sendTo || reverb));
    o.start(t); o.stop(t + dur + .05);
  }
  let wind = null, gust = null;
  function burst({ dur = .3, vol = .2, type = 'lowpass', f = 1000, f1, q = 1, when = 0, attack = .003, bus = sfxBus, send }) {
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, vol, attack, dur);
    src.connect(fl); fl.connect(g); g.connect(bus);
    if (send) g.connect(gainNode(send, reverb));
    src.start(t, Math.random()); src.stop(t + dur + .05);
  }
  /* limite la fréquence de déclenchement d'un même son */
  function ready(name, gap) {
    if (!ctx || ctx.state !== 'running' || !sfxOn) return false;
    const t = ctx.currentTime;
    if (t - (lastPlayed[name] || 0) < gap) return false;
    lastPlayed[name] = t;
    return true;
  }
  const arpeggio = (notes, step, vol, type = 'triangle') => notes.forEach((n, i) => tone({ type, f: mtof(n), dur: .3, vol, when: i * step, send: .5 }));

  const fx = {
    laser() { if (!ready('laser', .1)) return; tone({ type: 'square', f: 1250, f1: 190, dur: .09, vol: .028, lp: 3200 }); tone({ type: 'triangle', f: 640, f1: 120, dur: .11, vol: .05 }); },
    hit() { if (ready('hit', .045)) burst({ type: 'highpass', f: 2600, dur: .05, vol: .09 }); },
    clink() { if (ready('clink', .09)) tone({ type: 'square', f: 2100, f1: 1500, dur: .05, vol: .03 }); },
    boom(size = 1) {
      if (!ready(size > 1.4 ? 'bigboom' : 'boom', .05)) return;
      const k = Math.min(size, 2.6);
      burst({ f: 2600, f1: 60, dur: .35 + k * .4, vol: .2 + k * .14, send: k > 1.4 ? .8 : .2 });
      tone({ f: 140, f1: 28, dur: .3 + k * .3, vol: .22 + k * .12 });
      if (k > 1.4) burst({ type: 'bandpass', f: 800, f1: 180, q: 1.4, dur: 1.4, vol: .2, when: .08, send: .9 });
    },
    spread() { if (ready('spread', .15)) { burst({ type: 'bandpass', f: 1500, f1: 300, q: .8, dur: .18, vol: .2 }); tone({ type: 'square', f: 260, f1: 60, dur: .14, vol: .07, lp: 1600 }); } },
    ion() { if (ready('ion', .2)) { tone({ type: 'sawtooth', f: 320, f1: 48, dur: .3, vol: .11, lp: 2200 }); tone({ f: 1400, f1: 200, dur: .22, vol: .05 }); } },
    dodge() { if (ready('dodge', .3)) burst({ type: 'bandpass', f: 300, f1: 2600, q: 1.6, dur: .42, vol: .22, attack: .18 }); },
    drift() { if (ready('drift', .4)) { burst({ type: 'bandpass', f: 900, f1: 320, q: 2.2, dur: .7, vol: .16, attack: .12, send: .2 }); tone({ type: 'sawtooth', f: 150, f1: 70, dur: .55, vol: .06, lp: 700, attack: .08 }); } },
    perfect() { if (ready('perfect', .5)) arpeggio([81, 88, 93], .05, .1); },
    loot(rarity = 0) { if (ready('loot', .2)) arpeggio([76, 80, 83, 88, 92, 95].slice(0, 3 + rarity), .06, .1); },
    level() { if (ready('level', .8)) arpeggio([67, 72, 76, 79, 84, 88], .07, .12, 'square'); },
    enemyShot() { if (ready('eshot', .09)) tone({ type: 'sawtooth', f: 520, f1: 230, dur: .13, vol: .03, lp: 1800 }); },
    shield() {
      if (!ready('shield', .08)) return;
      tone({ type: 'sawtooth', f: 260, f1: 55, dur: .35, vol: .22, lp: 1400 });
      burst({ type: 'bandpass', f: 2200, f1: 400, q: 3, dur: .25, vol: .28 });
    },
    pickup() { if (ready('pick', .05)) arpeggio([72, 79, 84, 91], .055, .11); },
    missile() { if (ready('msl', .2)) burst({ type: 'bandpass', f: 500, f1: 2800, q: 2, dur: .35, vol: .1, attack: .05 }); },
    novaReady() { if (ready('nvr', 1)) arpeggio([76, 83, 88], .09, .1, 'square'); },
    nova() {
      if (!ready('nova', .5)) return;
      tone({ f: 50, f1: 900, dur: .4, vol: .25, send: .6 });
      burst({ f: 6000, f1: 80, dur: 1.8, vol: .6, when: .12, send: 1 });
      tone({ f: 90, f1: 24, dur: 1.4, vol: .5, when: .12 });
    },
    warp() {
      if (!ready('warp', 1)) return;
      tone({ type: 'sawtooth', f: 55, f1: 700, dur: .95, vol: .14, lp: 2400, attack: .6 });
      burst({ type: 'bandpass', f: 200, f1: 3200, q: 1.2, dur: .9, vol: .2, attack: .7 });
      tone({ f: 110, f1: 30, dur: .9, vol: .45, when: .9, send: .8 });
      burst({ type: 'bandpass', f: 1800, f1: 600, q: .8, dur: 2.1, vol: .18, when: .9, attack: .15 });
      tone({ f: 90, f1: 26, dur: 1, vol: .45, when: 3.1, send: .8 });
      burst({ f: 3000, f1: 100, dur: .8, vol: .25, when: 3.1, send: .6 });
    },
    siren() {
      if (!ready('siren', 2)) return;
      for (let i = 0; i < 3; i++) {
        tone({ type: 'sawtooth', f: 330, f1: 620, dur: .42, vol: .11, when: i * .7, lp: 1600, attack: .08, send: .5 });
        tone({ type: 'sawtooth', f: 165, f1: 310, dur: .42, vol: .09, when: i * .7, lp: 900, attack: .08 });
      }
    },
    charge(dur = 1.2) { if (ready('charge', .5)) { tone({ type: 'sawtooth', f: 90, f1: 1100, dur, vol: .09, lp: 2600, attack: dur * .8 }); burst({ type: 'bandpass', f: 300, f1: 4000, q: 4, dur, vol: .12, attack: dur * .85 }); } },
    beam(dur = 1.8) { if (ready('beam', .5)) { tone({ type: 'sawtooth', f: 68, f1: 60, dur, vol: .26, lp: 900, attack: .05 }); burst({ type: 'bandpass', f: 1400, f1: 500, q: .8, dur, vol: .26, attack: .05, send: .4 }); } },
    dock() { if (ready('dock', 1)) { tone({ f: 90, f1: 38, dur: .5, vol: .4, when: .05, send: .6 }); burst({ type: 'bandpass', f: 900, f1: 200, q: 1, dur: .7, vol: .22, send: .5 }); tone({ type: 'square', f: 880, dur: .08, vol: .05, when: .55 }); tone({ type: 'square', f: 1320, dur: .12, vol: .05, when: .66 }); } },
    cash() { if (ready('cash', .3)) { arpeggio([84, 88, 91, 96, 100], .045, .09, 'square'); burst({ type: 'highpass', f: 7000, dur: .12, vol: .07, when: .05 }); } },
    blip(pitch = 1) { if (ready('blip', .045)) tone({ type: 'square', f: 520 * pitch * (.9 + Math.random() * .25), dur: .035, vol: .022, lp: 2600 }); },
    radio() { if (ready('radio', .4)) { burst({ type: 'bandpass', f: 2400, q: 2, dur: .14, vol: .09 }); tone({ type: 'sine', f: 1200, dur: .07, vol: .05, when: .1 }); } },
    spool() { if (ready('spool', 1)) { tone({ type: 'sawtooth', f: 50, f1: 520, dur: 1.7, vol: .12, lp: 2200, attack: 1.2 }); burst({ type: 'bandpass', f: 150, f1: 2600, q: 1.4, dur: 1.7, vol: .18, attack: 1.3 }); } },
    drop() { if (ready('drop', 1)) { tone({ f: 100, f1: 26, dur: 1, vol: .45, send: .8 }); burst({ f: 3200, f1: 100, dur: .9, vol: .24, send: .6 }); } },
    thunder(d, k) { if (ready('thunder', .3)) { burst({ type: 'lowpass', f: 900, f1: 90, dur: .5, vol: .30 * k, when: d, send: .3 }); burst({ type: 'lowpass', f: 170, f1: 42, dur: 3.6, vol: .55 * k, when: d + .06, attack: .12, send: .35 }); burst({ type: 'lowpass', f: 110, f1: 40, dur: 2.6, vol: .3 * k, when: d + 1.1, attack: .5 }); } },
    reentry() { if (ready('reentry', 2)) { burst({ type: 'lowpass', f: 300, f1: 1400, dur: 2.6, vol: .5, attack: 1.1, send: .3 }); tone({ type: 'sawtooth', f: 40, f1: 70, dur: 2.6, vol: .2, lp: 300, attack: 1 }); } },
    thrusters() { if (ready('thr', 1)) burst({ type: 'lowpass', f: 1800, f1: 250, dur: 2.2, vol: .28, attack: .2, send: .4 }); },
    grab() { if (ready('grab', .07)) { tone({ type: 'sine', f: 700, f1: 1500, dur: .1, vol: .08 }); } },
    scan() { if (ready('scan', .45)) tone({ type: 'sine', f: 980, f1: 1480, dur: .16, vol: .07, send: .6 }); },
    lockBeep(k = 0) { if (ready('lockbeep', .07)) tone({ type: 'square', f: 1250 + k * 500, dur: .05, vol: .05, lp: 4200 }); },
    jet() { if (ready('jet', .09)) burst({ type: 'bandpass', f: 700, f1: 420, q: .8, dur: .2, vol: .07, attack: .03 }); },
    whoosh() { if (ready('whoosh', .25)) burst({ type: 'bandpass', f: 1800, f1: 260, q: .9, dur: .38, vol: .24, attack: .06 }); },
    crit() { if (ready('crit', .12)) tone({ type: 'triangle', f: 1900, f1: 2700, dur: .07, vol: .06 }); },
    alarm() { if (ready('alarm', 1.4)) { tone({ type: 'square', f: 740, dur: .16, vol: .07, lp: 2400 }); tone({ type: 'square', f: 560, dur: .16, vol: .07, lp: 2400, when: .2 }); } },
    deny() { if (ready('deny', .2)) tone({ type: 'square', f: 180, f1: 120, dur: .18, vol: .09, lp: 900 }); },
    ui() { if (ready('ui', .04)) tone({ type: 'triangle', f: 660, f1: 1320, dur: .09, vol: .09 }); },
    clear() { if (ready('clear', 1)) arpeggio([64, 69, 72, 76, 81], .09, .1); },
    victory() {                                            // fin de chapitre : une courte fanfare
      if (!ready('victory', 3)) return;
      for (const [n, when, dur] of [[57, 0, .3], [64, .16, .3], [69, .32, .3], [72, .48, .9], [76, .48, .9], [81, .48, 1.4]])
        for (const det of [-.05, .05]) tone({ type: 'sawtooth', f: mtof(n + det), dur, vol: .045, when, lp: 2600, send: .7 });
      tone({ f: mtof(33), dur: 1.6, vol: .3, when: .48, send: .4 });
    },
    over() { if (ready('over', 1)) { arpeggio([69, 65, 62, 57, 50], .2, .13, 'sawtooth'); tone({ f: 80, f1: 26, dur: 2, vol: .4, send: .7 }); } }
  };

  /* ---------- Musique procédurale : nappe, arpège, basse, batterie ---------- */
  const PROG = [[33, [57, 60, 64]], [29, [57, 60, 65]], [36, [55, 60, 64]], [31, [55, 59, 62]]];       // la mineur
  const BOSS = [[26, [50, 53, 57]], [27, [51, 55, 58]], [26, [50, 53, 57]], [24, [48, 51, 55]]];       // ré phrygien
  const CALM = [[33, [57, 60, 64, 71]], [36, [55, 60, 64, 71]], [29, [57, 60, 65, 72]], [31, [55, 59, 62, 69]]];
  const NADIR = [[28, [52, 55, 59, 66]], [30, [54, 57, 61, 64]], [26, [50, 54, 57, 64]], [23, [47, 54, 59, 62]]];      // plus étrange
  const LAND = [[31, [55, 59, 62, 66]], [36, [55, 60, 64, 67]], [33, [57, 60, 64, 67]], [38, [54, 57, 62, 66]]];       // plus ouvert, au sol
  function playStep(i, when) {
    if (mood.danger && i % 16 < 4 && i % 2 === 0) tone({ f: 68, f1: 38, dur: .16, vol: i % 16 === 0 ? .42 : .26, when, bus: musicBus });   // le cœur qui bat
    if (level === 4) {                          // épaves : bourdon, gouttes et silences
      const s = i % 32;
      if (s === 0) for (const n of [33, 34, 45]) tone({ type: 'sawtooth', f: mtof(n), dur: STEP * 34, vol: .03, when, attack: 2.5, lp: 260, bus: musicBus });
      if (s % 8 === 3 && Math.random() < .5) tone({ type: 'sine', f: mtof([69, 70, 76, 63][Math.floor(Math.random() * 4)]), dur: 1.4, vol: .018, when, bus: musicBus, send: 1, sendTo: echo });
      if (s % 16 === 9 && Math.random() < .4) burst({ type: 'bandpass', f: 300 + Math.random() * 900, q: 12, dur: .5, vol: .07, when, bus: musicBus });
      return;
    }
    if (level === 0 || level === 3) {           // exploration et stations : nappes lentes
      const s = i % 32, [root, chord] = (mood.surface ? LAND : mood.nadir ? NADIR : CALM)[Math.floor(i / 32) % 4];
      if (s === 0) {
        for (const n of chord) for (const det of [-.07, .07]) tone({ type: level === 3 ? 'triangle' : 'sawtooth', f: mtof(n + det), dur: STEP * 33, vol: level === 3 ? .022 : .012, when, attack: 1.6, lp: 900, bus: musicBus, send: .5 });
        tone({ type: 'sine', f: mtof(root), dur: STEP * 30, vol: .1, when, attack: .8, bus: musicBus });
      }
      if (level === 3 && s % 8 === 0) tone({ type: 'sine', f: mtof(root + 12), dur: .5, vol: .09, when, bus: musicBus });
      if (s % (level === 3 ? 4 : 6) === 2 && Math.random() < .7) tone({ type: 'sine', f: mtof(chord[Math.floor(Math.random() * 4)] + (Math.random() < .5 ? 12 : 24)), dur: .9, vol: .02, when, bus: musicBus, send: .9, sendTo: echo });
      return;
    }
    const prog = level === 2 ? BOSS : PROG;
    const s = i % 16, [root, chord] = prog[Math.floor(i / 16) % 4];
    if (s === 0) for (const n of chord) for (const det of [-.06, .06])
      tone({ type: 'sawtooth', f: mtof(n + det), dur: STEP * 16.5, vol: .017, when, attack: .5, lp: level === 2 ? 1300 : 850, bus: musicBus });
    {
      const n = chord[[0, 1, 2, 1][s % 4]] + (s % 8 < 4 ? 12 : 24);
      tone({ type: level === 2 ? 'square' : 'triangle', f: mtof(n), dur: .13, vol: level === 1 ? .026 : .02, when, bus: musicBus, send: .7, sendTo: echo });
    }
    if (s % 2 === 0) tone({ type: 'sawtooth', f: mtof(root + (s % 8 === 6 ? 12 : 0)), dur: STEP * 1.8, vol: .12, when, lp: 420, bus: musicBus });
    if (s % 4 === 0) tone({ f: 150, f1: 42, dur: .18, vol: .34, when, bus: musicBus });
    if (s % 4 === 2) burst({ type: 'highpass', f: 8000, dur: .05, vol: .07, when, bus: musicBus });
    if (s % 8 === 4) { burst({ type: 'bandpass', f: 1800, q: .8, dur: .16, vol: .17, when, bus: musicBus }); tone({ type: 'triangle', f: 210, f1: 120, dur: .1, vol: .1, when, bus: musicBus }); }
    if (level === 2 && s % 2 === 1) burst({ type: 'highpass', f: 9500, dur: .03, vol: .045, when, bus: musicBus });
    if (mood.crowd) {                           // mêlée : une seconde voix et une batterie plus serrée
      if (s % 2 === 1) tone({ type: 'square', f: mtof(chord[(s >> 1) % 3] + 24), dur: .09, vol: .012, when, bus: musicBus, send: .5, sendTo: echo });
      if (s % 4 === 3) burst({ type: 'highpass', f: 10000, dur: .025, vol: .05, when, bus: musicBus });
      if (s === 14) for (let k = 0; k < 4; k++) burst({ type: 'bandpass', f: 1600 - k * 200, q: 1, dur: .07, vol: .1, when: when + k * STEP / 2, bus: musicBus });
    }
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running' || !musicOn) return;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + .05;
    while (nextT < ctx.currentTime + .18) { playStep(stepIdx++, nextT - ctx.currentTime); nextT += STEP; }
  }

  return {
    init, fx,
    get sfxOn() { return sfxOn; },
    get musicOn() { return musicOn; },
    setSfx(on) { sfxOn = on; store.set('nd.sfx', on ? '1' : '0'); if (ctx) sfxBus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .03); },
    setMusic(on) { musicOn = on; store.set('nd.music', on ? '1' : '0'); if (ctx) musicBus.gain.setTargetAtTime(on ? .5 * duck : 0, ctx.currentTime, .05); },
    setLevel(l, m) { level = l; mood = m || {}; },
    setDuck(k) { duck = k; if (ctx && musicOn) musicBus.gain.setTargetAtTime(.5 * k, ctx.currentTime, .15); },
    /* pluie, vent, sable : un seul souffle filtré, accordé au temps qu'il fait */
    weather(kind, k) {
      if (!ctx || ctx.state !== 'running' || (!kind && !wind)) return;
      if (!wind) { const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = gainNode(0, sfxBus); src.buffer = noiseBuf; src.loop = true; fl.type = 'bandpass'; src.connect(fl); fl.connect(g); src.start(); wind = { fl, g }; }
      const t = ctx.currentTime, [f, q, v] = { rain: [2600, .35, .085], snow: [520, .9, .13], sand: [900, .7, .12], ash: [260, .8, .06], spores: [420, 1.2, .025] }[kind] || [600, 1, 0];
      wind.g.gain.setTargetAtTime(v * k * (kind === 'rain' ? 1 : .75 + .35 * Math.sin(t * .7) + .2 * Math.sin(t * 1.9)), t, .4); wind.fl.frequency.setTargetAtTime(f * (kind === 'rain' ? 1 : 1 + .35 * Math.sin(t * .53)), t, .3); wind.fl.Q.value = q;
    },
    airflow(v, turn) {                                        // le vent sur la coque : monte avec la vitesse, siffle dans les virages
      if (!ctx || ctx.state !== 'running' || (v < .01 && !gust)) return;
      if (!gust) { const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = gainNode(0, sfxBus); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = .8; fl.type = 'bandpass'; fl.Q.value = .55; src.connect(fl); fl.connect(g); src.start(); gust = { fl, g }; }
      const t = ctx.currentTime; gust.g.gain.setTargetAtTime(v * (.075 + .035 * turn), t, .12); gust.fl.frequency.setTargetAtTime(240 + 1150 * v + 420 * turn, t, .12);
    },
    engine(intensity, on) {
      if (!engine || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      engine.eg.gain.setTargetAtTime(on ? .045 + intensity * .09 : 0, t, .12);
      engine.ng.gain.setTargetAtTime(on ? .008 + intensity * .06 : 0, t, .12);
      engine.osc.frequency.setTargetAtTime(44 + intensity * 48, t, .2);
      engine.lp.frequency.setTargetAtTime(150 + intensity * 420, t, .2);
      engine.bp.frequency.setTargetAtTime(420 + intensity * 1500, t, .2);
    },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    get level() { return level; }
  };
})();
