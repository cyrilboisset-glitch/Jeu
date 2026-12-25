/* particules étirées selon leur vitesse à l'écran : des traits de feu plutôt que des points */
const camVel = { value: new V3() };
function makeParticles(capacity, streak = 0) {
  const pos = new Float32Array(capacity * 3), col = new Float32Array(capacity * 3), dat = new Float32Array(capacity * 2);
  const vel = new Float32Array(capacity * 3), life = new Float32Array(capacity), max = new Float32Array(capacity),
        size = new Float32Array(capacity), base = new Float32Array(capacity * 3), drag = new Float32Array(capacity);
  const g = new THREE.BufferGeometry();
  g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3).setUsage(THREE.DynamicDrawUsage));
  const attr = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr(pos, 3));
  g.setAttribute('color', attr(col, 3));
  g.setAttribute('aData', attr(dat, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uScale: pointScale, uStreak: { value: streak }, uCamV: camVel },
    vertexShader: /* glsl */`
      attribute vec2 aData; attribute vec3 aVel; uniform float uScale, uStreak; uniform vec3 uCamV; varying vec3 vC; varying vec2 vDir; varying float vW;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.), mv2 = modelViewMatrix*vec4(position - (aVel - uCamV)*uStreak,1.);
        float z = max(-mv.z,.5), s = max(aData.x*uScale/z, 1.2);
        vec2 d = (mv.xy/z - mv2.xy/max(-mv2.z,.5))*uScale; float L = min(length(d), 150.);
        vDir = L > .01 ? normalize(d) : vec2(1.,0.);
        float size = min(s + L, 190.); vW = clamp(s/size, .02, 1.);
        vC = color * aData.y * min(1., aData.x*uScale/z/1.2 + .25);
        gl_PointSize = size;
        gl_Position = aData.y > 0. ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying vec2 vDir; varying float vW;
      void main(){
        vec2 p = vec2(gl_PointCoord.x*2.-1., 1.-gl_PointCoord.y*2.); float al = dot(p, vDir), pe = p.x*vDir.y - p.y*vDir.x;
        float d = length(vec2(max(abs(al) - (1.-vW), 0.), pe))/vW, a = max(1.-d, 0.);
        gl_FragColor = vec4((vC + .5*vC*vC)*a*a*1.7*mix(.8, 1., vW)*(.55 + .45*al*(1.-vW) + .45*vW), 1.);
      }`
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  actors.add(points);
  let head = 0;
  return {
    limit: capacity,
    spawn(x, y, z, vx, vy, vz, ttl, s, r, gr, b, dr = 0) {
      if (head >= this.limit) head = 0;
      const i = head++, k = i * 3;
      pos[k] = x; pos[k+1] = y; pos[k+2] = z;
      vel[k] = vx; vel[k+1] = vy; vel[k+2] = vz;
      base[k] = r; base[k+1] = gr; base[k+2] = b;
      life[i] = max[i] = ttl; size[i] = s; drag[i] = dr;
    },
    move(P, D) {                                              // changement de repère
      const v = new V3();
      for (let i = 0; i < this.limit; i++) { if (life[i] <= 0) continue; const k = i * 3; P(v.set(pos[k], pos[k+1], pos[k+2])); pos[k] = v.x; pos[k+1] = v.y; pos[k+2] = v.z; D(v.set(vel[k], vel[k+1], vel[k+2])); vel[k] = v.x; vel[k+1] = v.y; vel[k+2] = v.z; }
    },
    update(dt) {
      for (let i = 0; i < this.limit; i++) {
        if (life[i] <= 0) { dat[i*2+1] = 0; continue; }
        life[i] -= dt;
        const k = i * 3, t = Math.max(life[i] / max[i], 0), f = Math.exp(-drag[i] * dt);
        vel[k] *= f; vel[k+1] *= f; vel[k+2] *= f;
        pos[k] += vel[k] * dt; pos[k+1] += vel[k+1] * dt; pos[k+2] += vel[k+2] * dt;
        col[k] = base[k]; col[k+1] = base[k+1] * (.35 + .65*t); col[k+2] = base[k+2] * (.25 + .75*t);   // refroidit en brûlant
        dat[i*2] = size[i] * (.35 + .65*t);
        dat[i*2+1] = Math.min(t * 1.6, 1);
      }
      g.attributes.aVel.needsUpdate = g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.aData.needsUpdate = true;
      g.setDrawRange(0, this.limit);
    }
  };
}
