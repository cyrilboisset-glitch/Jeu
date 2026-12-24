/* Halos « billboard » réutilisables */
const quadGeo = new THREE.PlaneGeometry(1, 1);
const billboardVert = /* glsl */`
  varying vec2 vUv;
  void main(){ vUv = uv;
    vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.);
    vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
    mv.xy += position.xy*s;
    gl_Position = projectionMatrix*mv; }`;
function glowMaterial(color, intensity, flare = 0) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uI: { value: intensity }, uFlare: { value: flare } },
    vertexShader: billboardVert,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uI, uFlare; varying vec2 vUv;
      void main(){
        vec2 p = vUv*2.-1.; float r = length(p);
        float fade = max(1.-r,0.);
        float g = exp(-r*r*18.)*1.0 + fade*fade*.18;
        float streak = uFlare * (exp(-abs(p.y)*90.)*pow(max(1.-abs(p.x),0.),2.) + exp(-abs(p.x)*130.)*pow(max(1.-abs(p.y)*2.2,0.),2.)*.5);
        gl_FragColor = vec4((uColor*(g+streak*.5) + vec3(exp(-r*r*140.))) * uI, 1.);
      }`
  });
}
