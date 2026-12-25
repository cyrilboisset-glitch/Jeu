/* ============================================================ Planètes : surfaces calculées par shader, atmosphère, nuages, anneaux */
const PLANET_TYPES = { lava: 0, terra: 1, desert: 2, ice: 3, gas: 4, moon: 5, ocean: 6, bio: 7 };
const bakeQuadScene = new THREE.Scene(), bakeQuadCam = new THREE.Camera();
const bakeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
bakeQuadScene.add(bakeQuad);
const surfaceBakeMat = new THREE.ShaderMaterial({
  uniforms: { uType: { value: 0 }, uSeed: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform int uType; uniform float uSeed; ${NOISE}
    void main(){
      float lon = vUv.x*6.2831853, lat = (vUv.y-.5)*3.14159265;
      vec3 p = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon));
      vec3 s = p + uSeed;
      vec3 col = vec3(0.); float sp = 0.;
      float w = fbm(s*2.6);
      if (uType == 0) {                 // lave
        float rock = fbm(s*6.+w*2.);
        col = mix(vec3(.025,.016,.015), vec3(.16,.085,.05), smoothstep(.3,.7,rock));
        float rivers = pow(1.0-abs(fbm(s*3.2+w*1.6)*2.-1.), 12.);
        float lakes = smoothstep(.62,.72, fbm(s*2.1+9.));
        sp = clamp(rivers + lakes, 0., 1.);
        col = mix(col, vec3(.3,.06,.01), sp);
      } else if (uType == 1) {          // océans et continents
        float h = fbm(s*2.2 + w*1.5);
        float land = smoothstep(.50,.512,h);
        vec3 ocean = mix(vec3(.003,.018,.075), vec3(.01,.11,.19), smoothstep(.40,.50,h));
        float veg = fbm(s*7.);
        vec3 ground = mix(vec3(.022,.095,.03), vec3(.17,.15,.065), smoothstep(.42,.6,veg));
        ground = mix(ground, vec3(.17,.12,.09), smoothstep(.6,.67,h));
        ground = mix(ground, vec3(.55,.62,.7), smoothstep(.69,.74,h));
        col = mix(ocean, ground, land);
        float polar = smoothstep(.8,.9, abs(p.y) + (veg-.5)*.2);
        col = mix(col, vec3(.62,.7,.78), polar);
        sp = smoothstep(.55,.72, fbm(s*13.)) * step(.55, noise(s*95.)) * land * (1.-smoothstep(.56,.65,h)) * (1.-polar);
      } else if (uType == 2) {          // désert
        float band = fbm(vec3(p.y*9. + w*3.2, w*2.2, uSeed));
        col = mix(vec3(.2,.075,.03), vec3(.5,.27,.1), smoothstep(.32,.66,band));
        col = mix(col, vec3(.42,.16,.12), smoothstep(.55,.7,fbm(s*3.+w*2.)));
        float canyon = pow(1.0-abs(fbm(s*4.+w*2.4)*2.-1.), 14.);
        col *= (1. - .7*canyon) * (.75 + .55*fbm(s*18.));
      } else if (uType == 3) {          // glace
        col = mix(vec3(.14,.28,.44), vec3(.66,.77,.88), smoothstep(.34,.66, fbm(s*3.+w)));
        float crack = pow(1.-abs(fbm(s*5.+w*2.)*2.-1.), 18.);
        col = mix(col, vec3(.015,.17,.36), crack); sp = crack;
        col *= .82 + .36*fbm(s*22.);
      } else if (uType == 4) {          // géante gazeuse
        float y = p.y + (fbm(s*3.5)-.5)*.16 + (fbm(s*9.)-.5)*.04;
        float b = noise(vec3(y*9., uSeed, 0.))*.6 + noise(vec3(y*27., 2., uSeed))*.4;
        col = mix(vec3(.09,.035,.12), vec3(.42,.17,.09), smoothstep(.3,.55,b));
        col = mix(col, vec3(.62,.42,.24), smoothstep(.55,.72,b));
        col = mix(col, vec3(.05,.17,.24), smoothstep(.62,.8, noise(vec3(y*5.+9., uSeed, 3.))));
        vec3 e = p - normalize(vec3(.8,-.28,.52)); float storm = 1.-smoothstep(.06,.24, length(e*vec3(1.,2.4,1.)) + (fbm(s*11.)-.5)*.12);
        col = mix(col, vec3(.65,.14,.09), storm*.85);
        col *= .8 + .4*fbm(vec3(p.x*4., p.y*40., p.z*4.) + uSeed);
      } else if (uType == 6) {          // monde-océan : hauts-fonds turquoise et chapelets d'îles
        float h = fbm(s*3.1 + w*2.2);
        float shallow = smoothstep(.46,.6,h), isle = smoothstep(.6,.615,h);
        col = mix(vec3(.002,.022,.07), vec3(.02,.24,.26), shallow);
        col = mix(col, mix(vec3(.36,.3,.16), vec3(.03,.13,.07), smoothstep(.62,.68,h)), isle);
        col = mix(col, vec3(.62,.72,.8), smoothstep(.84,.93, abs(p.y)));
        sp = isle * step(.6, noise(s*90.)) * .8;
      } else if (uType == 7) {          // jungle fongique
        float h = fbm(s*2.4 + w*1.8);
        col = mix(vec3(.02,.008,.05), vec3(.035,.13,.11), smoothstep(.42,.58,h));
        col = mix(col, vec3(.16,.05,.2), smoothstep(.56,.68, fbm(s*5.+w)));
        sp = smoothstep(.56,.72, fbm(s*9.+3.)) * step(.5, noise(s*70.));
      } else {                          // lune
        float a = fbm(s*3.), c = 1.-abs(noise(s*9.)*2.-1.);
        col = vec3(mix(.05,.24, a)) * vec3(1.,.95,.98) * (.75 + .5*noise(s*30.)) * (1. - .35*pow(c,6.));
      }
      gl_FragColor = vec4(col, sp);
    }`
});
const cloudBakeMat = new THREE.ShaderMaterial({
  vertexShader: surfaceBakeMat.vertexShader,
  fragmentShader: /* glsl */`
    varying vec2 vUv; ${NOISE}
    void main(){
      float lon = vUv.x*6.2831853, lat = (vUv.y-.5)*3.14159265;
      vec3 p = vec3(cos(lat)*cos(lon), sin(lat)*1.8, cos(lat)*sin(lon));
      float w = fbm(p*2.2+4.);
      float c = smoothstep(.5,.78, fbm(p*3.2 + w*2.6 + 31.));
      gl_FragColor = vec4(vec3(c), 1.);
    }`
});
function bakeTexture(material, width) {
  const rt = new THREE.WebGLRenderTarget(width, width / 2, { depthBuffer: false, type: THREE.HalfFloatType });
  rt.texture.wrapS = THREE.RepeatWrapping;
  bakeQuad.material = material;
  renderer.setRenderTarget(rt);
  renderer.render(bakeQuadScene, bakeQuadCam);
  renderer.setRenderTarget(null);
  return rt;
}

const worldVert = /* glsl */`
  varying vec3 vN, vW, vObj; varying vec2 vUv;
  void main(){ vUv = uv; vObj = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w; }`;
function planetMaterial(type, sunDir, atmoColor, cloud) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uCloud: { value: null }, uCloudAmt: { value: cloud }, uSun: { value: sunDir },
                uRot: { value: 0 }, uTime: { value: 0 }, uType: { value: PLANET_TYPES[type] }, uAtmo: { value: new THREE.Color(atmoColor) } },
    vertexShader: worldVert,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uCloud; uniform vec3 uSun, uAtmo; uniform float uRot, uTime, uCloudAmt; uniform int uType;
      varying vec3 vN, vW, vObj; varying vec2 vUv; ${NOISE}
      void main(){
        vec4 t = texture2D(uMap, vec2(vUv.x + uRot, vUv.y));
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float nl = dot(n, uSun);
        float day = smoothstep(-.1,.55,nl);
        float a = uRot*6.2831853, ca = cos(a), sa = sin(a);
        vec3 q = vec3(vObj.x*ca - vObj.z*sa, vObj.y, vObj.x*sa + vObj.z*ca);
        float det = noise(q*70.)*.6 + noise(q*260.)*.4;                  // grain visible de près
        vec3 base = t.rgb * (uType == 4 ? .9 + .2*det : .66 + .68*det);
        vec3 col = base * (day*1.3 + .006);
        if (uType == 0) col += vec3(1.,.26,.03) * t.a * (1.7 + .5*sin(uTime*1.7 + q.x*40.));
        if (uType == 1) {
          float water = step(t.r*1.8, t.b) * (1. - step(.3, t.g));
          col += vec3(1.,.82,.55) * pow(max(dot(reflect(-uSun,n), v), 0.), 60.) * water * day * 1.6;
          col += vec3(1.,.6,.2) * t.a * 2.4 * (1. - smoothstep(-.2,.12,nl));       // villes, côté nuit
        }
        if (uType == 3) col += vec3(.03,.5,.8) * t.a * .35 * (1.-day);
        if (uType == 6) col += vec3(.1,1.2,1.1) * t.a * 1.4 * (1. - smoothstep(-.2,.12,nl)) + vec3(.8,.95,1.) * pow(max(dot(reflect(-uSun,n), v), 0.), 40.) * step(t.r*1.8, t.b) * day * 1.2;
        if (uType == 7) col += mix(vec3(.3,1.3,1.1), vec3(1.4,.3,1.6), noise(q*9.)) * t.a * (1.7 - 1.4*day) * (.8 + .2*sin(uTime + q.x*30.));
        if (uCloudAmt > 0.) {
          float c = texture2D(uCloud, vec2(vUv.x + uRot*1.6 + .31, vUv.y)).r;
          col = mix(col, vec3(.74,.78,.9) * (day*1.15 + .012), c*uCloudAmt);
        }
        float fres = pow(clamp(1. - dot(n,v), 0., 1.), 3.);
        col += uAtmo * fres * (.04 + 1.15*smoothstep(-.35,.6,nl));
        col += vec3(1.,.25,.5) * fres * smoothstep(.35,0.,abs(nl+.02)) * .7;       // liseré crépusculaire
        gl_FragColor = vec4(col, 1.);
      }`
  });
}
function atmosphereMaterial(color, sunDir, center, R) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSun: { value: sunDir }, uCenter: { value: center }, uR: { value: R }, uColor: { value: new THREE.Color(color) } },
    vertexShader: worldVert,
    fragmentShader: /* glsl */`
      uniform vec3 uSun, uCenter, uColor; uniform float uR; varying vec3 vW;
      void main(){
        vec3 rd = normalize(vW - cameraPosition), oc = uCenter - cameraPosition;
        vec3 closest = cameraPosition + rd*max(dot(oc,rd), 0.);
        float h = (length(closest - uCenter) - uR) / (uR*.19);     // 0 au limbe, 1 au bord du halo
        if (h < 0.) discard;
        float glow = exp(-h*5.0) * (1.0 - smoothstep(.7,1.,h));
        float lit = dot(normalize(closest-uCenter), uSun);
        vec3 col = mix(uColor*.35, uColor*1.4, smoothstep(-.3,.7,lit));
        col = mix(col, vec3(1.0,.2,.55), smoothstep(.42,0.,abs(lit+.05)));
        gl_FragColor = vec4(col * glow * (.07 + 1.2*smoothstep(-.45,.8,lit)), 1.);
      }`
  });
}
const planetRingMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`varying float vR; void main(){ vR = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    varying float vR; ${NOISE}
    void main(){
      float t = (vR-1.4)/(2.3-1.4);
      float bands = noise(vec3(vR*34.,0,0))*.55 + noise(vec3(vR*130.,3,0))*.3 + noise(vec3(vR*520.,7,0))*.15;
      float a = smoothstep(0.,.08,t)*smoothstep(1.,.7,t)*smoothstep(.3,.8,bands);
      gl_FragColor = vec4(mix(vec3(.1,.5,.7), vec3(.8,.3,.45), t) * a * .5, 1.);
    }`
});
const planetGeo = new THREE.SphereGeometry(1, 96, 64);
const atmoGeo = new THREE.SphereGeometry(1.22, 64, 48);
const ringGeo = new THREE.RingGeometry(1.4, 2.3, 160, 1);

/* def : { type, pos, R, seed, atmo, clouds, ring } */
function makePlanet(def) {
  const group = new THREE.Group();
  group.position.copy(def.pos);
  const sunDir = sunOf(def.pos).pos.clone().sub(def.pos).normalize();
  const mat = planetMaterial(def.type, sunDir, def.atmo, def.clouds || 0);
  const mesh = new THREE.Mesh(planetGeo, mat);
  mesh.scale.setScalar(def.R);
  group.add(mesh);
  if (def.atmo !== '#000000') {
    const atmo = new THREE.Mesh(atmoGeo, atmosphereMaterial(def.atmo, sunDir, def.pos, def.R));
    atmo.scale.setScalar(def.R);
    group.add(atmo);
  }
  if (def.ring) {
    const ring = new THREE.Mesh(ringGeo, planetRingMat);
    ring.scale.setScalar(def.R);
    ring.rotation.set(-1.38, .2, 0);
    group.add(ring);
  }
  scene.add(group);
  return { group, mesh, mat, def, sunDir, rt: null };
}
let cloudRT = null;
function bakePlanets(list) {
  cloudRT?.dispose();
  cloudRT = bakeTexture(cloudBakeMat, Math.min(1024, Q.planet));
  for (const p of list) {
    p.rt?.dispose();
    surfaceBakeMat.uniforms.uType.value = PLANET_TYPES[p.def.type];
    surfaceBakeMat.uniforms.uSeed.value = p.def.seed;
    p.rt = bakeTexture(surfaceBakeMat, p.def.R < 300 ? Math.min(512, Q.planet) : Q.planet);
    p.mat.uniforms.uMap.value = p.rt.texture;
    p.mat.uniforms.uCloud.value = cloudRT.texture;
  }
}
