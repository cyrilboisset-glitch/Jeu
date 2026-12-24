/* ============================================================ Nébuleuse : calculée en shader puis figée dans une cubemap */
const PALETTES = [
  ['#00c8e8', '#e0108f', '#ff6a14'],
  ['#1b6cff', '#b414e0', '#00e8c8'],
  ['#ff5a10', '#d0105a', '#20a8ff'],
  ['#10e0a0', '#2050ff', '#ff30c0']
];
const nebulaMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uSeed: { value: 3.7 },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
    uDirA: { value: new V3() }, uDirB: { value: new V3() }, uDirC: { value: new V3() }
  },
  vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uSeed; uniform vec3 uA,uB,uC,uDirA,uDirB,uDirC; varying vec3 vDir;
    ${NOISE}
    float lobe(vec3 d, vec3 c, float k){ return pow(max(dot(d,c),0.), k); }
    void main(){
      vec3 d = normalize(vDir);
      vec3 p = d*2.4 + uSeed;
      vec3 w = vec3(fbm(p), fbm(p+5.2), fbm(p+9.4));
      float n  = fbm(p + w*2.2);
      float n2 = fbm(p*2.1 + w*3.0 + 11.);
      float filaments = pow(1.0 - abs(fbm(p*1.7 + w*2.6 + 23.)*2.0-1.0), 9.0);
      float cloud = smoothstep(.45,.86,n);
      float a = lobe(d,uDirA,4.0), b = lobe(d,uDirB,4.0), c = lobe(d,uDirC,6.0);
      float band = exp(-abs(d.y*1.9 + d.x*.45 - (fbm(d*3.1 + uSeed) - .5)*1.1)*4.2);   // voie lactée
      vec3 col = vec3(.0006,.0009,.0022);
      col += uA * cloud * (a*.75 + .004);
      col += uB * smoothstep(.44,.86,n2) * (b*.70 + .003);
      col += uC * cloud*cloud * c * .9;
      col += (uA*a + uB*b + uC*c) * filaments * (cloud*.9 + .012) * .55;
      col += vec3(1.,.8,.9) * pow(cloud, 5.0) * (a+b) * .25;           // coeurs brillants
      col += mix(uA, uB, smoothstep(.35,.65,n2)) * band * (.02 + .2*cloud + .1*filaments);
      col *= 1.0 - .88*smoothstep(.45,.75, fbm(p*3.3 + w*1.5 + 40.)); // lanes de poussière
      col *= .34;
      // étoiles fixes très lointaines
      vec3 g = d*260.; vec3 id = floor(g); float h = hash(id);
      float star = step(.9965,h) * smoothstep(.45,0., length(fract(g)-.5));
      col += star * mix(vec3(.6,.8,1.), vec3(1.,.75,.55), hash(id+7.)) * (.25 + 1.4*hash(id+3.));
      gl_FragColor = vec4(col, 1.);
    }`
});
const bakeScene = new THREE.Scene();
bakeScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), nebulaMat));
const pmrem = new THREE.PMREMGenerator(renderer);
let cubeRT = null, cubeCam = null, envRT = null, sector = 0;

function setSector(i) {
  const pal = PALETTES[i % PALETTES.length], u = nebulaMat.uniforms;
  u.uA.value.set(pal[0]); u.uB.value.set(pal[1]); u.uC.value.set(pal[2]);
  u.uSeed.value = 3.7 + i * 7.31;
  const flip = i % 2 ? -1 : 1;
  u.uDirA.value.set(-0.62 * flip, 0.24, -0.72).normalize();
  u.uDirB.value.set(0.86 * flip, -0.06, 0.42).normalize();
  u.uDirC.value.set(-0.25 * flip, -0.2, 0.94).normalize();
  rimLight.color.set(pal[1]); fillLight.color.set(pal[0]);
}
function createNebulaTarget() {
  if (cubeRT) cubeRT.dispose();
  cubeRT = new THREE.WebGLCubeRenderTarget(Q.nebula, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  cubeCam = new THREE.CubeCamera(0.1, 100, cubeRT);
}
function refreshEnvironment() {
  const old = envRT;
  envRT = pmrem.fromCubemap(cubeRT.texture);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 6;
  if (old) old.dispose();
}
function bakeNebula() {
  createNebulaTarget();
  cubeCam.update(renderer, bakeScene);
  refreshEnvironment();
  scene.background = cubeRT.texture;
}
