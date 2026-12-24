function makeParticles(capacity) {
  const pos = new Float32Array(capacity * 3), col = new Float32Array(capacity * 3), dat = new Float32Array(capacity * 2);
  const vel = new Float32Array(capacity * 3), life = new Float32Array(capacity), max = new Float32Array(capacity),
        size = new Float32Array(capacity), base = new Float32Array(capacity * 3), drag = new Float32Array(capacity);
  const g = new THREE.BufferGeometry();
  const attr = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr(pos, 3));
  g.setAttribute('color', attr(col, 3));
  g.setAttribute('aData', attr(dat, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uScale: pointScale },
    vertexShader: /* glsl */`
      attribute vec2 aData; uniform float uScale; varying vec3 vC;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        vC = color * aData.y;
        gl_PointSize = min(aData.x*uScale / max(-mv.z,.5), 180.);
        gl_Position = aData.y > 0. ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      void main(){ float r = length(gl_PointCoord-.5)*2.; float a = max(1.-r,0.); gl_FragColor = vec4(vC*a*a*1.6, 1.); }`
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
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.aData.needsUpdate = true;
      g.setDrawRange(0, this.limit);
    }
  };
}
