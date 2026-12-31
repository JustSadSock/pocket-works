import { houseDust } from './lamplight.mjs'
import * as T from './three.mjs'
export function optics(canvas, options) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: 'high-performance',
    antialias: false,
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(64, 1, 0.03, 42)
  scene.background = new T.Color(0x1e1917)
  scene.fog = new T.FogExp2(0x28241f, 0.065)
  const fill = new T.HemisphereLight(0xffebdc, 0x8a86b8, 0.46)
  const torch = new T.SpotLight(0xffefce, 2, 7, 0.46, 0.62, 1.72)
  scene.add(fill, torch, torch.target)
  const dust = houseDust(scene)
  const target = new T.WebGLRenderTarget(2, 2, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const u = {
    frame: { value: target.texture },
    t: { value: 0 },
    eye: { value: 0 },
    disturb: { value: 0 },
    wound: { value: 0 },
    side: { value: 0 },
    cold: { value: 0 },
  }
  const pass = new T.Scene(),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  pass.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
 varying vec2 tex;
 uniform sampler2D frame;
 uniform float t,eye,disturb,wound,side,cold;
 void main(){
 vec2 p=tex-.5;
 float r=dot(p,p);
 vec2 q=.5+p*(.984+.047*r+disturb*.018*sin(t*2.+tex.y*6.));
 float blind=eye*(1.-smoothstep(-.5,-.28,p.x+.27*p.y*p.y));
 q.x+=blind*.017*sin(p.y*4.);
 vec3 c=texture2D(frame,q).rgb;
 c.r=mix(c.r,texture2D(frame,q+p*(.003+disturb*.01)).r,.75);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(t*18.),vec2(.06711056,.00583715))))-.5;
 c=pow(max(vec3(.0),c),vec3(.465));
 c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,.88);
 c=(c-.24)*1.12+.23;
 c+=vec3(-.012,.009,.032)*(1.-c);
 c=mix(c,c.bgr,cold*.72);
 c*=max(.18,1.035-1.38*r)*(1.-.87*blind);
 c+=wound*(r+.18+side*p.x*.42)*vec3(.94,-.19,-.14);
 c+=grain*.056;
 gl_FragColor=vec4(c,1.);
 }`,
      }),
    ),
  )
  function resize() {
    let w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight
    let ratio = Math.min(
      devicePixelRatio,
      Math.sqrt(([370000, 890000, 1900000][options.quality] || 890000) / (w * h)),
    )
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
    target.setSize(canvas.width, canvas.height)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  function draw(g, menu, time) {
    let { p } = g
    torch.position.copy(camera.position)
    const look = camera.getWorldDirection(torch.target.position)
    const near = g.world.trace(
      camera.position.x,
      camera.position.y,
      camera.position.z,
      look.x,
      look.y,
      look.z,
      1.6,
    )
    torch.target.position.add(camera.position)
    // Limit glare on doors at arm’s length while keeping distant silhouettes readable.
    torch.intensity = menu || !p.torch ? 0 : 5.4 * Math.min(1, Math.max(0.048, (near / 1.6) ** 1.72))
    fill.intensity = menu ? 0.24 : 0.44
    renderer.setRenderTarget(target)
    dust(g.world.current, options.calm ? 0 : time, p, options.quality, canvas.height)
    renderer.render(scene, camera)
    if (!menu) g.gun.render(renderer)
    renderer.setRenderTarget(null)
    u.t.value = options.calm ? 0 : time
    u.eye.value = menu || p.body[0] ? 0 : 1
    u.disturb.value = options.calm ? 0 : p.stress + Math.max(0, 0.6 - (p.time - (p.recallAt ?? -1))) * 1.8
    u.wound.value = g.flash * (options.calm ? 0.3 : 1)
    u.side.value = g.side
    u.cold.value = p.slow > 0 ? 1 : 0
    renderer.render(pass, flat)
  }
  resize()
  return { scene, camera, draw, resize, renderer }
}
