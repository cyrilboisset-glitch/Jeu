/* ============================================================ Vol dans l'air : vent, vapeur, mur du son, effet de sol, turbulences, écume et poussière */
const airflow = { boomed: false, cone: 0, bump: 0, bumpX: 0, bumpZ: 0, low: 0, near: 1e3, wet: false };

/* volutes : écume, poussière, neige soulevée. Des bouffées éclairées par le lieu, opaques (le reste du jeu n'a que des étincelles additives) */
const WAKE_N = 260;
const wake = (() => {
  const g = new THREE.InstancedBufferGeometry(), P = new Float32Array(WAKE_N * 4), C = new Float32Array(WAKE_N * 4), st = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(P, 4).setUsage(THREE.DynamicDrawUsage), aC = new THREE.InstancedBufferAttribute(C, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aC', aC);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uLight: { value: new THREE.Color() }, uAmbC: { value: new THREE.Color() } },
    vertexShader: 'attribute vec4 aP, aC; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ vQ = position.xy; vC = aC; vS = fract(aP.x*.37 + aP.z*.71); vec4 mv = modelViewMatrix*vec4(aP.xyz, 1.); mv.xy += position.xy*aP.w; vC.a *= smoothstep(2., 9., -mv.z); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform vec3 uLight, uAmbC; varying vec2 vQ; varying vec4 vC; varying float vS; ${NOISE}
      void main(){ float r = length(vQ); if (r > 1.) discard; float n = noise(vec3(vQ*1.7 + vS*40., vS*9.))*.6 + noise(vec3(vQ*4.3 + vS*70., vS*5.))*.4, a = smoothstep(1., .15, r + (n - .5)*.9)*vC.a; vec3 N = vec3(vQ, sqrt(max(1. - r*r, 0.)));
        gl_FragColor = vec4(vC.rgb*(uAmbC + uLight*(.35 + .65*clamp(N.y*.8 + .3, 0., 1.))*(.6 + .6*n)), a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; actors.add(mesh);
  for (let i = 0; i < WAKE_N; i++) st.push({ p: new V3(), v: new V3(), t: 0, T: 1, s: 1, grow: 1, c: [1, 1, 1], a: 0, fall: 0 });
  let head = 0, live = 0;
  return {
    mesh,
    puff(x, y, z, vx, vy, vz, T, s, grow, c, a, fall = 0) { const o = st[head = (head + 1) % (settings.quality === 'low' ? 110 : WAKE_N)]; o.p.set(x, y, z); o.v.set(vx, vy, vz); o.t = o.T = T; o.s = s; o.grow = grow; o.c = c; o.a = a; o.fall = fall; },
    clear() { for (const o of st) o.t = 0; },
    update(dt) {
      live = 0;
      for (const o of st) {
        if (o.t <= 0) continue; o.t -= dt; const k = 1 - o.t / o.T, f = Math.exp(-(o.fall ? .7 : .9) * dt); o.v.x *= f; o.v.z *= f; o.v.y = o.v.y * f - o.fall * dt; o.p.addScaledVector(o.v, dt);
        const i = live++ * 4; P[i] = o.p.x; P[i + 1] = o.p.y; P[i + 2] = o.p.z; P[i + 3] = o.s + o.grow * Math.sqrt(k); C[i] = o.c[0]; C[i + 1] = o.c[1]; C[i + 2] = o.c[2]; C[i + 3] = o.a * Math.min(1, k * 9) * (1 - k) * (1 - k * .4);
      }
      mesh.visible = live > 0; g.instanceCount = live; if (!live) return;
      aP.needsUpdate = aC.needsUpdate = true; m.uniforms.uLight.value.copy(groundUniforms.uSunCol.value); m.uniforms.uAmbC.value.copy(groundUniforms.uSky.value).multiplyScalar(1.1);
    }
  };
})();
const WAKE_TINT = { terra: [.50, .48, .38], desert: [.86, .56, .34], lava: [.26, .21, .20], ice: [.96, .98, 1.0], ocean: [.82, .74, .58], bio: [.36, .46, .50], moon: [.36, .35, .34], gas: [.78, .62, .52] }, FOAM = [.92, .97, 1.0];

/* cône de vapeur au passage du son */
const coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color() } },
  vertexShader: 'varying float vU; varying vec3 vP, vN, vV; void main(){ vU = uv.y; vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: `uniform float uK; uniform vec3 uC; varying float vU; varying vec3 vP, vN, vV; ${NOISE} void main(){ float n = noise(vP*.9)*.6 + noise(vP*2.4)*.4, e = smoothstep(0., .25, vU)*smoothstep(1., .55, vU); gl_FragColor = vec4(uC, e*smoothstep(.20, .62, n + uK*.30)*uK*.95*(1. - .35*abs(dot(normalize(vN), vV)))); }` });
const coneMesh = new THREE.Mesh(new THREE.LatheGeometry([[.9, -1.6], [1.9, -.9], [3.3, -.1], [4.7, .6], [5.5, .9]].map(([r, y]) => new THREE.Vector2(r, y)), 48).rotateX(Math.PI / 2), coneMat);
coneMesh.visible = false; coneMesh.frustumCulled = false; coneMesh.renderOrder = 6; shipRoot.add(coneMesh);

const flowD = new V3(), flowR = new V3();
const inAir = () => env === 'surface' && surfType !== 'moon';
const airDensity = () => !inAir() ? 0 : air.on ? 1 - smooth(airH(), 1400, 4300) : 1;
hook('flight', dt => {
  const rho = airDensity(), sp = player.speed, F = airflow;
  Sound.airflow?.(rho * smooth(sp, 40, 320), clamp(Math.abs(player.yr) + Math.abs(player.pr), 0, 2));
  if (env !== 'surface') { F.boomed = false; return; }
  /* mur du son */
  const mach = sp / (ST.speed * 1.55);
  if (rho > .25 && mach > 1 && !F.boomed) { F.boomed = true; F.cone = 1; Sound.fx.boom(1.5); vibrate(40); fx.trauma = Math.min(1, fx.trauma + .42); fx.aberr = Math.max(fx.aberr, .7); popup('MUR DU SON', player.pos, '#cfefff'); }
  if (mach < .8) F.boomed = false;
  /* effet de sol : souffle sur l'eau, le sable, la neige */
  if (air.on) { F.near = 1e3; } else {
    const gx = player.pos.x, gz = player.pos.z, sea = surfType === 'terra' || surfType === 'ocean', h = heightAt(gx, gz), y = sea ? Math.max(h, 1.2) : surfType === 'gas' ? -58 : h;
    F.wet = sea && h < 1; F.near = player.pos.y - y;
    const k = (1 - smooth(F.near, 9, 34)) * smooth(sp, 55, 170);
    F.low = damp(F.low, k, 5, dt);
    if (F.low > .03 && Math.hypot(gx, gz) > 60) {
      forwardOf(player.q, flowD).setY(0).normalize(); flowR.set(-flowD.z, 0, flowD.x);
      const n = dt * (F.wet ? 150 : 105) * F.low * (settings.quality === 'low' ? .55 : 1); let m = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (m-- > 0) {
        const s = Math.random() < .5 ? -1 : 1, back = rand(-30, 1), side = rand(1, 3) + (back + 30) * .13, x = gx - flowD.x * back + flowR.x * s * side, z = gz - flowD.z * back + flowR.z * s * side, out = rand(8, 20), pull = rand(.80, .95);        // l'air entraîné suit un instant le vaisseau
        wake.puff(x, y + rand(.2, 1), z, player.vel.x * pull + flowR.x * s * out, F.wet ? rand(11, 21) : rand(5, 12), player.vel.z * pull + flowR.z * s * out, F.wet ? rand(.5, 1.0) : rand(.7, 1.5), rand(.4, 1.0), F.wet ? rand(1.8, 3.8) : rand(3, 6.5), F.wet ? FOAM : WAKE_TINT[surfType], (F.wet ? .62 : .5) * F.low, F.wet ? 16 : 0);
      }
      note('low');
    }
  }
  /* turbulences : dans l'orage, et en traversant les nuages */
  const b = weather.b, rough = (b.rain || b.sand || b.snow ? .55 : b.ash ? .3 : 0) * (air.on ? 1 - smooth(airH(), 1900, 2700) : 1) + (air.on && b.cloud < 1 ? (.75 - b.cloud) * smooth(airH(), 1100, 1300) * (1 - smooth(airH(), 2100, 2400)) : 0);
  if (rough > .02 && !player.auto) {
    if ((F.bump -= dt) <= 0) { F.bump = rand(.25, 1.1); F.bumpX = rand(-1, 1); F.bumpZ = rand(-1, 1); if (Math.random() < rough) { fx.trauma = Math.max(fx.trauma, rand(.10, .26) * rough * 1.8); player.vel.y += rand(-9, 9) * rough; } }
    player.q.multiply(tmpQ.setFromEuler(tmpE.set(F.bumpX * .10 * rough * dt * 4, 0, F.bumpZ * .16 * rough * dt * 4)));
  }
});
const tmpE = new THREE.Euler();
hook('always', (g, dt) => {
  if (wake.mesh.visible || airflow.low > .02 || env === 'surface') wake.update(mode === 'pause' ? 0 : g ?? dt);
  airflow.cone = Math.max(0, airflow.cone - dt * 1.5); coneMesh.visible = airflow.cone > .01 && shipBody.visible;
  if (coneMesh.visible) { const k = airflow.cone; coneMat.uniforms.uK.value = Math.sin(Math.PI * Math.min(1, (1 - k) * 1.6 + .12)) * smooth(k, 0, .3); coneMat.uniforms.uC.value.copy(groundUniforms.uSunCol.value).multiplyScalar(.55).add(tmpColor.copy(groundUniforms.uSky.value).multiplyScalar(1.2)); coneMesh.scale.setScalar(.75 + (1 - k) * .45); coneMesh.position.z = (1 - k) * 2.2; }
});
