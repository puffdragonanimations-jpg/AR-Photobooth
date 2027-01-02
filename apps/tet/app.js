import * as THREE from 'three'
import { SCENES, clamp, ease, seg, back, mix } from './scenes.js'
import { score, nearest, tracker, OneEuro } from './pose.js'
import { codecFor, recorder, size } from './boomerang.js'
THREE.ColorManagement.enabled = false; window.THREE = THREE
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), SIM = window.SIM
if (Q.has('dbg')) document.body.classList.add('dbg')   // fps / match readout for phone tests
let FRONT = !!window.FRONT, rad = THREE.MathUtils.degToRad
const now = () => performance.now() / 1000, wait = ms => new Promise(r => setTimeout(r, ms))
const REC = 2, READY = 5.4, VER = '7'
const [META, DUM] = await Promise.all(['tex/meta.json', 'dummies.json'].map(u => fetch(u + '?' + VER).then(r => r.json())))

// ---------------------------------------------------------------- materials: premultiplied alpha, exact colours
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const FS = `uniform sampler2D map; uniform float op; varying vec2 vUv; void main(){ gl_FragColor=texture2D(map,vUv)*op; }`
const CUT = c => `uniform sampler2D map; uniform float op; varying vec2 vUv; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=${c}; }`
const PRE = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }
const tl = new THREE.TextureLoader(), cache = new Map(), IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), INAPP = /Instagram|FBAN|FBAV|musical_ly|BytedanceWebview|TikTok|Zalo|Line\/|Lark|; wv\)/i.test(navigator.userAgent)   // "; wv)" marks any Android in-app WebView
// a way out of an in-app browser into the phone's own browser, where the camera and Save work
const OUT = /Android/i.test(navigator.userAgent) ? { name: 'Chrome', url: `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end` } : IOS ? { name: 'Safari', url: 'x-safari-' + location.href } : null
const outBtn = () => { const b = document.createElement('button'); b.textContent = 'Open in ' + OUT.name; b.onclick = () => { location.href = OUT.url }; return b }
function tex(u, load, urls) {
  urls?.add(u)
  if (!cache.has(u)) cache.set(u, new Promise((ok, no) => { const t = tl.load(u + '?' + VER, () => ok(t), undefined, () => no(new Error('texture ' + u))); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; cache.set(u + '#', t) }))
  load.push(cache.get(u)); return cache.get(u + '#')
}
const mat = (map, o = {}) => new THREE.ShaderMaterial({ ...PRE, vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: map }, op: { value: 1 } }, ...o })
const SH = new THREE.Matrix4().set(1, .42, 0, 0, 0, 0, 0, .002, 0, .26, 1, 0, 0, 0, 0, 1), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3()

// ---------------------------------------------------------------- a scene: flat pieces standing on the floor
const stage = new THREE.Scene(); let S = null
class Node3 {                                // shared by pieces and groups: place, turn and scale about an anchor
  init(E, o, ax, ah, par, z) { this.E = E; this.o = o; this.ax = ax; this.ah = ah; this.par = par; this.z = z; (par ? par.o : E.root).add(o); this.p() }
  at(x, h, r, sx, sy, op) { return this.p(x - this.ax, h - this.ah, r, sx, sy, op) }
  p(x = 0, h = 0, r = 0, sx = 1, sy = sx, op = 1) {
    const { o, E } = this, px = this.par ? this.par.ax : 120, ph = this.par ? this.par.ah : 0; o.visible = Math.abs(sx) > .002 && Math.abs(sy) > .002 && op > .003; if (!o.visible) return
    o.position.set((this.ax + x - px) * E.U, (this.ah + h - ph) * E.U, this.z); o.rotation.z = -rad(r); o.scale.set(sx, sy, 1); if (this.op !== op) { this.op = op; if (o.material) o.material.uniforms.op.value = op }
  }
}
class Build {
  constructor(id) { this.id = id; this.def = SCENES[id]; this.U = this.def.K / 100; this.root = new THREE.Group(); this.root.visible = false; this.load = []; this.urls = new Set(); this.sh = []; this.front = false; this.anch = META.anchors; this.fr = 0; this.es = {}; this.body = { mouth: [0, 0], top: [0, 0], wr: [0, 0], a: 1, k: 1, face: 1, lean: 0, real: false, handsUp: false } }
  has(n) { return !!META[this.id][n] }
  mesh(g, map, { z = 0, o = 10, l = 0, sh = 1 }) {
    const m = new THREE.Mesh(g, mat(map)); m.renderOrder = o; m.layers.set(l); m.frustumCulled = false; if (l) this.front = true
    if (sh) { const s = new THREE.Mesh(g, mat(map, { fragmentShader: CUT('vec4(0.,0.,0.,.28)'), stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 1, stencilZPass: THREE.IncrementStencilOp })); s.matrixAutoUpdate = false; s.renderOrder = 2; s.frustumCulled = false; this.root.add(s); this.sh.push([s, m]) }
    return m
  }
  s(n, ax, ah, o = {}) {
    const b = META[this.id][n], k = (o.k || 1) * this.U, g = new THREE.PlaneGeometry((b[2] - b[0]) * k, (b[3] - b[1]) * k); g.translate(((b[0] + b[2]) / 2 - ax) * k, ((b[1] + b[3]) / 2 - ah) * k, 0)
    const N = new Node3(), pos = o.pos || [ax, ah]; N.init(this, this.mesh(g, tex(`tex/${this.id}/${n}.webp`, this.load, this.urls), o), pos[0], pos[1], o.par, o.z || 0); return N
  }
  puff(n, cx, h0, H, o = {}) {                 // real height in cm: half of a 165 cm person
    const [pw, ph] = META[this.id][n], w = H * pw / ph / 100, h = H / 100, ax = o.px ?? cx, ah = o.ph ?? h0, g = new THREE.PlaneGeometry(w, h); g.translate((cx - ax) / 100, (h0 - ah) / 100 + h / 2, 0)
    const N = new Node3(); N.init(this, this.mesh(g, tex(`tex/${this.id}/${n}.webp`, this.load, this.urls), o), ax, ah, o.par, o.z || 0); return N
  }
  g(ax, ah, par) { const N = new Node3(); N.init(this, new THREE.Group(), ax, ah, par, 0); return N }
  ease(n, target, rate) { const e = this.es[n] || (this.es[n] = { v: target, f: -1 }); if (e.f !== this.fr) { e.f = this.fr; e.v += (target - e.v) * Math.min(1, rate * this.dt) } return e.v }
  floor() {
    const n = this.def.floor, b = META.floor[n], w = 2.3 * this.def.half, g = new THREE.PlaneGeometry(w, w * .66); g.rotateX(-Math.PI / 2); const t = tex(`tex/floor/${n}.webp`, this.load, this.urls); this.flTex = t
    const a = new THREE.Mesh(g, mat(t)), st = new THREE.Mesh(g, mat(t, { fragmentShader: CUT('vec4(0.)'), stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp })); a.position.y = .001; st.position.y = .001; a.renderOrder = 0; st.renderOrder = 1; this.root.add(a, st); this.fl = [a, st]
  }
  async make() {
    this.floor(); this.run = this.def.build(this); await Promise.all(this.load); stage.add(this.root); const d = this.d = DUM[this.id], J = {}; for (const b in d.J) J[b] = [d.x * 100 + d.J[b][0], -d.J[b][1]]; J.face = d.face; J.mirror = FRONT; this.J = J; this.HT = 165; return this
  }
  /** scene coordinates of a point given in local cm (x, -h) */
  sc([x, y]) { return [x / this.def.K + 120, -y / this.def.K] }
  update(t) {
    const f = Math.max(back(seg(t, .15, .95), 1), .0001); for (const m of this.fl) m.scale.setScalar(f)
    this.run(t); this.root.updateMatrixWorld(true); m4.copy(this.root.matrixWorld).invert()
    for (const [s, m] of this.sh) { let v = true; for (let o = m; o && o !== this.root; o = o.parent) v = v && o.visible; s.visible = v; if (!v) continue; s.matrix.multiplyMatrices(m4, m.matrixWorld).premultiply(SH); s.matrixWorld.multiplyMatrices(this.root.matrixWorld, s.matrix) }
  }
  free(keep) { stage.remove(this.root); this.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); for (const u of this.urls) if (!keep?.urls.has(u)) { cache.get(u + '#')?.dispose(); cache.delete(u); cache.delete(u + '#') } }
}

// ---------------------------------------------------------------- AE style motion blur, two layers: behind the person (cut by the person mask) and in front
const SHUTTER = .026; let Nmax = Q.has('blur') ? +Q.get('blur') : IOS ? 6 : 10
let rtA, rtB, rtC, rtw = 0, rth = 0; const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), cc = new THREE.Color()
const QV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`
const addM = new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 vUv; void main(){ gl_FragColor=texture2D(map,vUv)*k; }`, uniforms: { map: { value: null }, k: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor })
const outM = new THREE.ShaderMaterial({ ...PRE, vertexShader: QV, fragmentShader: `uniform sampler2D map,mask; uniform float k,mir; uniform vec2 ms; varying vec2 vUv; void main(){ vec2 u=(vUv-.5)*ms+.5; float m=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?0.:texture2D(mask,vec2(mir>.5?1.-u.x:u.x,1.-u.y)).r; gl_FragColor=texture2D(map,vUv)*(1.-k*smoothstep(.38,.68,m)); }`, uniforms: { map: { value: null }, mask: { value: null }, k: { value: 0 }, mir: { value: 0 }, ms: { value: new THREE.Vector2(1, 1) } } })
const topM = new THREE.ShaderMaterial({ ...PRE, vertexShader: QV, fragmentShader: FS, uniforms: { map: { value: null }, op: { value: 1 } } })
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addM); quad.frustumCulled = false; qs.add(quad)
let rtR = null
function targets(r) {
  if (r !== rtR) { rtR = r; rtw = rth = 0 }
  const s = r.getDrawingBufferSize(new THREE.Vector2()), k = Math.min(1, (IOS ? 1200 : 1600) / Math.max(s.x, s.y)), w = Math.round(s.x * k), h = Math.round(s.y * k); if (w === rtw && h === rth) return; rtw = w; rth = h; for (const t of [rtA, rtB, rtC]) t?.dispose()
  const hf = !IOS && r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'), T = { depthBuffer: false, type: hf ? THREE.HalfFloatType : THREE.UnsignedByteType }
  rtA = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: true }); rtB = new THREE.WebGLRenderTarget(w, h, T); rtC = new THREE.WebGLRenderTarget(w, h, T)
}
function drawAR(r, cam, t) {
  if (!S || !S.root.visible) return
  r.resetState(); targets(r); const ac = r.autoClear, lm = cam.layers.mask, ca = r.getClearAlpha(); r.getClearColor(cc); r.autoClear = false; r.setClearColor(0, 0)
  const N = Math.max(1, Nmax); addM.uniforms.map.value = rtA.texture; addM.uniforms.k.value = 1 / N; r.setRenderTarget(rtB); r.clear(true, false, false); if (S.front) { r.setRenderTarget(rtC); r.clear(true, false, false) }
  for (let i = 0; i < N; i++) {
    S.update(Math.max(0, N > 1 ? t + ((i + .5) / N - .5) * SHUTTER : t))
    for (const [l, rt] of S.front ? [[0, rtB], [1, rtC]] : [[0, rtB]]) { cam.layers.set(l); r.setRenderTarget(rtA); r.clear(true, true, true); r.render(stage, cam); r.setRenderTarget(rt); quad.material = addM; r.render(qs, qcam) }
  }
  cam.layers.mask = lm; r.setRenderTarget(null); outM.uniforms.map.value = rtB.texture; quad.material = outM; r.render(qs, qcam)
  if (S.front) { topM.uniforms.map.value = rtC.texture; quad.material = topM; r.render(qs, qcam) }
  r.setClearColor(cc, ca); r.autoClear = ac
}
/** people stay in front of the AR: cut the back layer with the person mask from the body tracker */
function people() {
  const u = outM.uniforms, M = TK && TK.mask, src = video()
  if (M && src && TK.maskNew) {
    if (!u.mask.value || u.mask.value.image.width !== M.w || u.mask.value.image.height !== M.h) { u.mask.value?.dispose(); const t = new THREE.DataTexture(M.d, M.w, M.h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; u.mask.value = t } else u.mask.value.image.data = M.d
    u.mask.value.needsUpdate = true; TK.maskNew = false; const [sw, shh] = dims(src), cw = canvas.width, ch = canvas.height, k = fitK(cw, ch, sw, shh); u.ms.value.set(cw / (sw * k), ch / (shh * k))
  }
  u.k.value += ((M && performance.now() - TK.seen < 450 && !Q.has('nomask') ? 1 : 0) - u.k.value) * .12
}

// ---------------------------------------------------------------- state and the frame loop
let mode = 'menu', t0 = 0, placed = false, camera, renderer, canvas = $('#cam'), track = '', TK = null, vid = null
const ON = []                                 // canvas listeners, moved to each new canvas
const video = () => vid || window.TESTSRC, dims = v => [v.videoWidth || v.width, v.videoHeight || v.height]
const clock = () => window.FIX != null ? window.FIX : now() - t0
let pctV = -1   // live pose match in the hint bubble: green once the dummy turns green
const pct = (v, good) => { const i = $('#hint i'); if (v == null) { if (pctV !== -1) { i.className = ''; pctV = -1 } return } v = Math.round(v * 100); if (v !== pctV || i.classList.contains('ok') !== !!good) { pctV = v; i.textContent = v + '%'; i.className = good ? 'on ok' : 'on' } }
const hint = (s, keep) => { $('#hint').classList.toggle('on', !!s); const t = $('#hint span'), m = /^(Perfect!)(.*)$/.exec(s || ''); t.textContent = ''; if (m) { const e = document.createElement('em'); e.textContent = m[1]; t.append(e, m[2]) } else t.textContent = s || ''; if (!keep) pct(null) }
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2()
function floorAt(nx, ny) { nd.set(nx, ny); ray.setFromCamera(nd, camera); const p = ray.ray.intersectPlane(ground, hit); return p && p.distanceTo(camera.position) < 12 ? p : null }
const retScene = new THREE.Scene(), ret = new THREE.Mesh(new THREE.RingGeometry(.24, .36, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff100, transparent: true, depthTest: false, side: THREE.DoubleSide })); ret.renderOrder = 30; ret.visible = false
// easier to see on any floor: a navy outline around the yellow ring and a dot in the middle
for (const [g, c, o] of [[new THREE.RingGeometry(.36, .42, 48), 0x060d3d, 29.5], [new THREE.RingGeometry(.19, .24, 48), 0x060d3d, 29.5], [new THREE.CircleGeometry(.07, 24), 0xfff100, 30]]) { const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = o; ret.add(m) }
const prev = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.52).rotateX(-Math.PI / 2), mat(null)); prev.material.uniforms.op.value = .6; prev.visible = false; prev.renderOrder = 29; retScene.add(prev, ret)
/** distance at which the scene just fills this screen, in metres */
const fitD = () => 1.12 * Math.max((S ? S.def.half : 1) * camera.projectionMatrix.elements[0], 1.5 * camera.projectionMatrix.elements[5])
function spot(nx, ny) {                       // where a tap lands: same direction, never further than the fit distance
  nd.set(nx, ny); ray.setFromCamera(nd, camera); const p = ray.ray.intersectPlane(ground, hit), o = camera.position, D = fitD(); let dx = ray.ray.direction.x, dz = ray.ray.direction.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
  const d = p ? clamp(Math.hypot(p.x - o.x, p.z - o.z), .9 * D, 1.1 * D) : 1.1 * D; return new THREE.Vector3(o.x + dx * d, 0, o.z + dz * d)
}
function place(p) {
  const r = S.root; r.position.set(p.x, 0, p.z); r.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z); r.scale.setScalar(1); fit.off = false; fit.to = 0; fit.r = []; r.visible = true; placed = true; ret.visible = prev.visible = false; mode = 'play'; t0 = now(); say = ''; bar(true); hint('Tilt up until you see the whole scene. Pinch to resize.'); prepare(); const s = S; setTimeout(() => { if (mode === 'play' && S === s) mode = 'preview' }, READY * 1000)
}
const recIdle = () => { $('#rec').className = capMode === 'photo' ? 'photo' : '' }
const bar = on => { $('#bar').classList.toggle('on', on); $('#top').classList.toggle('on', on || mode === 'aim' || mode === 'scan'); if (on) recIdle() }
function aim() { mode = 'aim'; placed = false; if (S) S.root.visible = false; bar(false); hint('Point your phone down at the floor, then tap where Puff should stand') }
let frames = 0, ft = now(), fps = 0, slow = 0, lastT = now()
function tick(r, cam) {
  renderer = r; camera = cam; const n = now(), dt = Math.min(.1, n - lastT); lastT = n
  if (mode === 'aim' && S) { const q = spot(0, -.12); ret.visible = prev.visible = true; ret.position.set(q.x, .003, q.z); prev.position.set(q.x, .002, q.z); prev.rotation.y = Math.atan2(camera.position.x - q.x, camera.position.z - q.z); if (prev.material.uniforms.map.value !== S.flTex) prev.material.uniforms.map.value = S.flTex; ret.scale.setScalar(1 + .06 * Math.sin(n * 5)) }
  people(); if (S && placed) { S.fr++; S.dt = dt; body(cam, dt) } drawAR(r, cam, clock()); grab(); overlay(cam)
  if (ret.visible) { const ac = r.autoClear; r.autoClear = false; r.render(retScene, cam); r.autoClear = ac }
  frames++; if (n - ft > 1) { fps = frames / (n - ft); frames = 0; ft = n; if (placed && fps < 34 && Nmax > 1) { if (++slow >= 2) { Nmax = Nmax > 6 ? 6 : Nmax > 3 ? 3 : 1; slow = 0 } } $('#fps').textContent = `${vid ? vid.videoWidth + 'x' + vid.videoHeight : ''} ${canvas.width}x${canvas.height} ${S ? S.id : ''} ${fps.toFixed(0)} fps  blur ${Nmax}  ${track}\nbody ${TK ? TK.state : '-'} ${TK && TK.hz ? TK.hz.toFixed(0) + '/s ' + TK.ms.toFixed(0) + 'ms' : ''}  match ${last ? Math.round(last.total * 100) + '% (size ' + last.r.toFixed(2) + ', pose ' + Math.round(last.s * 100) + ', place ' + Math.round(last.pos * 100) + ')' : '-'}` }
}

// ---------------------------------------------------------------- body tracking: landmarks on the plane where the guest stands, in scene space
let last = null, who = null, crowd = [], near = false, euro = {}, pa = 0, wasReal = false
/** once a guest stands still in the scene, bring the scene to the guest's size. Pinching switches this off. */
const fit = { r: [], to: 0, off: false, raw: null, done: false }
function autoFit(dt) {
  if (fit.to) { const k = S.root.scale.x, n = k + (fit.to - k) * Math.min(1, 4 * dt); S.root.scale.setScalar(n); if (Math.abs(n - fit.to) < .004) { fit.to = 0; fit.r = [] } return }
  if (fit.off || mode !== 'preview' || !last || last.off > .6) { if (fit.r.length) fit.r = []; return }
  if (TK.raw === fit.raw) return; fit.raw = TK.raw; fit.r.push(last.r); if (fit.r.length < 18) return
  const a = [...fit.r].sort((x, y) => x - y), m = a[9], spread = (a[15] - a[2]) / m; fit.r.shift(); if (spread < .12 && Math.abs(m - 1) > .09) { const to = clamp(S.root.scale.x * m, .5, 1.08); if (Math.abs(to - S.root.scale.x) > .03) fit.to = to }      // never grows past the screen
}
const snapOf = cam => ({ w: cam.matrixWorld.clone(), p: cam.projectionMatrixInverse.clone() })
/** a point of the camera picture -> local cm (x, -h) on the plane z = .03 */
function unproject(sx, sy, snap, inv) {
  v3.set(sx, sy, .5).applyMatrix4(snap.p).applyMatrix4(snap.w).applyMatrix4(inv); v3b.setFromMatrixPosition(snap.w).applyMatrix4(inv); const k = (.03 - v3b.z) / (v3.z - v3b.z); return [(v3b.x + (v3.x - v3b.x) * k) * 100, -(v3b.y + (v3.y - v3b.y) * k) * 100]
}
function body(cam, dt) {
  const src = video(); cam.updateMatrixWorld()
  if (TK && src) {
    const [sw, sh] = dims(src); TK.push(src, sw, sh, () => snapOf(cam))
    const inv = m4.copy(S.root.matrixWorld).invert().clone(), cw = canvas.width, ch = canvas.height, k = fitK(cw, ch, sw, sh), ox = (cw - sw * k) / 2, oy = (ch - sh * k) / 2
    crowd = TK.read((x, y, snap) => unproject(((FRONT ? 1 - x : x) * sw * k + ox) / cw * 2 - 1, 1 - (y * sh * k + oy) / ch * 2, snap, inv))
  }
  who = crowd.length ? nearest(crowd, S.J) : null; last = who ? score(who, S.J, S.HT, !!S.d.upper) : null; autoFit(dt); near = !!last && last.off < (near ? .8 : .65)                // in the scene: props move to the guest
  // what the props hang on: the guest when there is one, the dummy otherwise
  const b = S.body, J = S.J, real = near, M = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; if (real !== wasReal) { pa = 0; wasReal = real; euro = {} } pa = Math.min(1, pa + dt / .35)
  let mouth, top, w1, w2, up, ear; const P = who
  if (real) { mouth = M(P[9], P[10]); ear = M(P[7], P[8]); const sh = M(P[11], P[12]); up = [ear[0] - sh[0], ear[1] - sh[1]]; top = [ear[0] + up[0] * .52, ear[1] + up[1] * .52]; w1 = M(P[15], P[19]); w2 = M(P[16], P[20]); const f = P[0][0] - ear[0]; b.face = S.d.face ? (Math.abs(f) > 2.5 ? Math.sign(f) : b.face || 1) : 1; b.k = clamp(last.r, .6, 1.4); b.handsUp = w1[1] < ear[1] - 4 && w2[1] < ear[1] - 4 }
  else { mouth = J.mouth; top = J.top; ear = J.head; up = [0, -1]; w1 = J.ha_l; w2 = J.ha_r; b.face = 1; b.k = 1; b.handsUp = false }
  const fl = (n, v) => real ? v.map((q, i) => (euro[n + i] || (euro[n + i] = new OneEuro(1.5, .04))).f(q, now())) : v
  const sc = (n, v) => S.sc(fl(n, v)); b.mouth = sc('m', mouth); b.top = sc('t', top); b.wr = sc('w', [(w1[0] + w2[0]) / 2, (w1[1] + w2[1]) / 2]); b.lean = clamp(fl('u', [Math.atan2(up[0], -up[1]) * 180 / Math.PI])[0], -40, 40); b.real = real; b.a = real || mode !== 'rec' ? Math.max(.001, back(pa, 1.6)) : 0
}

// ---------------------------------------------------------------- the dummy: svg over the canvas, so it is never recorded
const PX = 5, dum = $('#dum'), lmx = new THREE.Matrix4(), mm = new THREE.Matrix4(); let el = {}, cols = {}, FAR = {}, ok = false, okAt = 0, say = '', sayAt = 0, inside = false
const COL = { none: ['#FFFFFF', '#E6EBF3'], red: ['#FF3348', '#E81F38'], green: ['#28BE3A', '#1BA82C'] }
function setDummy() {
  const d = S.d; dum.setAttribute('viewBox', d.box.join(' ')); dum.style.width = d.box[2] * PX + 'px'; dum.style.height = d.box[3] * PX + 'px'
  dum.innerHTML = (d.clip ? `<clipPath id="dc"><path d="${d.clip}"/></clipPath>` : '') + `<g${d.clip ? ' clip-path="url(#dc)"' : ''}>` + d.pieces.map(q => `<path d="${q.d}" data-g="${q.g}"/>`).join('') + '</g>'; el = {}; cols = {}; for (const n of dum.querySelectorAll('[data-g]')) el[n.dataset.g] = n; FAR = Object.fromEntries(d.pieces.map(q => [q.g, q.far])); ok = inside = near = false; okAt = 0
}
function paint(g, k) { if (cols[g] === k || !el[g]) return; cols[g] = k; el[g].style.fill = COL[k][FAR[g] ? 1 : 0] }
function overlay(cam) {
  if (!S || !placed || !S.root.visible || clock() < 1.6 || mode === 'aim' || (SIM && !Q.has('guide'))) { if (dum.style.display !== 'none') dum.style.display = 'none'; return }
  const d = S.d, W = canvas.clientWidth, H = canvas.clientHeight, k = 1 / (PX * 100); cam.updateMatrixWorld()
  lmx.set(k, 0, 0, d.x + d.box[0] / 100, 0, -k, 0, -d.box[1] / 100, 0, 0, 1, .02, 0, 0, 0, 1); mm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(S.root.matrixWorld).multiply(lmx)
  const e = mm.elements, w0 = e[15]; if (w0 <= .05) { dum.style.display = 'none'; return }
  const x = i => (.5 * W * (e[i] + e[i + 3]) / w0).toFixed(7), y = i => (.5 * H * (e[i + 3] - e[i + 1]) / w0).toFixed(7), w = i => (e[i + 3] / w0).toFixed(9); dum.style.transform = `matrix3d(${x(0)},${y(0)},0,${w(0)},${x(4)},${y(4)},0,${w(4)},0,0,1,0,${x(12)},${y(12)},0,1)`; dum.style.display = 'block'; colour(); debug(cam, W, H)
}
function colour() {
  const n = now(); if (!last) { ok = inside = false; for (const g in el) paint(g, 'none'); if (mode === 'preview') { tell('Step into the outline. Pinch until it fits.'); pct(null) } return }
  inside = last.pos > (inside ? .4 : .55); if (ok ? last.total < .7 : last.total >= .8) { if (!okAt) okAt = n; if (n - okAt > .18) { ok = !ok; okAt = 0 } } else okAt = 0
  for (const g in el) { const [a, k2] = g.split('_'), key = a === 'ha' ? 'fa_' + k2 : a === 'ft' ? 'sh_' + k2 : g, q = last.part[key]; if (ok) paint(g, 'green'); else if (!inside) paint(g, 'red'); else { const s = q && q.vis > .3 ? q.s : last.s; paint(g, s >= (cols[g] === 'green' ? .7 : .8) ? 'green' : 'red') } }
  if (mode === 'preview') pct(last.total, ok)
  if (mode === 'preview') tell(ok ? 'Perfect! Hit the button.' : !inside ? (last.r > 1.3 ? 'Too close. Take a step back.' : last.r < .72 ? 'Too far. Come closer.' : 'Stand inside the outline. Pinch or drag to fit.') : 'Copy the pose. Red parts are not right yet.')
}
function tell(t) { if (t === say || now() - sayAt < .6) return; say = t; sayAt = now(); hint(t, true) }
const dbg = Q.has('dbg') && $('#skel')
function debug(cam, W, H) {
  if (!dbg) return; const px = q => { v3.set(q[0] / 100, -q[1] / 100, .03).applyMatrix4(S.root.matrixWorld).project(cam); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H] }
  dbg.innerHTML = crowd.map(p => { const q = p.map(px); return [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [23, 24], [11, 23], [12, 24], [23, 25], [25, 27], [24, 26], [26, 28], [7, 0], [8, 0], [9, 10]].map(([a, b]) => `<line x1="${q[a][0]}" y1="${q[a][1]}" x2="${q[b][0]}" y2="${q[b][1]}" stroke="${p[a][2] > .35 && p[b][2] > .35 ? '#0ff' : '#f0f'}" stroke-width="2"/>`).join('') }).join('') + Object.values(S.J).filter(Array.isArray).map(q => { const c = px(q); return `<circle cx="${c[0]}" cy="${c[1]}" r="3" fill="#ff0"/>` }).join('')
}

// ---------------------------------------------------------------- touch: tap to place, drag to move, pinch to resize
const pts = new Map(); let pd = 0, ps = 1, moved = 0
onCanvas('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pts.size === 2 && S) { const [a, b] = [...pts.values()]; pd = Math.hypot(a[0] - b[0], a[1] - b[1]); ps = S.root.scale.x } })
onCanvas('pointermove', e => {
  if (!pts.has(e.pointerId)) return; const o = pts.get(e.pointerId); moved += Math.hypot(e.clientX - o[0], e.clientY - o[1]); pts.set(e.pointerId, [e.clientX, e.clientY]); if (!S || (mode !== 'preview' && mode !== 'play')) return
  if (pts.size === 2) { const [a, b] = [...pts.values()]; S.root.scale.setScalar(clamp(ps * Math.hypot(a[0] - b[0], a[1] - b[1]) / pd, .35, 1.8)); fit.off = true }
  else if (pts.size === 1 && moved > 14 && !SIM) { const p0 = floorAt(o[0] / innerWidth * 2 - 1, 1 - o[1] / innerHeight * 2)?.clone(), p1 = floorAt(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (p0 && p1) { S.root.position.x += p1.x - p0.x; S.root.position.z += p1.z - p0.z } }
})
onCanvas('pointerup', e => { if (pts.has(e.pointerId) && pts.size === 1 && moved < 12 && mode === 'aim' && S) place(spot(0, -.12)); pts.delete(e.pointerId) }); onCanvas('pointercancel', e => pts.delete(e.pointerId))
$('#move').onclick = () => { if (counting) counting.cancel(); if (mode !== 'rec' && !switching) FRONT ? stand() : aim() }

// ---------------------------------------------------------------- boomerang and photo: only the canvas is saved
let cfg = null, cap = null, want = null, file, sheet = false
async function prepare() { const [w, h] = size(canvas.width, canvas.height); if (!cfg || cfg.width !== w || cfg.height !== h) cfg = await codecFor(w, h) }
function grab() {
  if (want) { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0); const r = want; want = null; c.toBlob(r, 'image/jpeg', .93) }
  if (!cap) return; const e = now() - cap.t0; $('#rec').style.setProperty('--p', Math.min(1, e / REC)); if (cap.r.grab(e)) { const c = cap; cap = null; done(c.r) }
}
async function done(r) { beep(1320, .08); setTimeout(() => beep(1320, .08), 140); $('#rec').className = 'wait'; bar(false); $('#top').classList.remove('on'); hint('Making your boomerang'); try { show(await Promise.race([r.finish(2), new Promise((_, j) => setTimeout(() => j(new Error('took too long, try again')), 45000))]), 'video') } catch (e) { hint('Recording failed: ' + (e.message || e)); await wait(2500); mode = 'preview'; bar(true) } }
// same naming as the Photobooth AR: "Puff Dragon_Selfie with Puff_<N>.jpg" (shared counter)
function saveName(kind, ext) {
  let n; try { n = parseInt(localStorage.getItem('puff_capture_counter') || '0', 10) + 1; localStorage.setItem('puff_capture_counter', String(n)) } catch (e) { n = Date.now() % 100000 }
  return `Puff Dragon_${kind === 'photo' ? 'Selfie' : 'Boomerang'} with Puff_${n}.${ext}`
}
function show(blob, kind) {
  const ext = kind === 'photo' ? 'jpg' : blob.type.includes('mp4') ? 'mp4' : 'webm'; file = new File([blob], saveName(kind, ext), { type: blob.type.split(';')[0] }); const u = URL.createObjectURL(blob); $('#media').innerHTML = '<div class="pic">' + (kind === 'photo' ? `<img src="${u}" alt="">` : `<video src="${u}" autoplay loop muted playsinline></video>`) + `<span class="stk">${kind === 'photo' ? 'PHOTO' : 'BOOMERANG ↻'}</span></div>`
  const can = !!(navigator.canShare && navigator.canShare({ files: [file] }))
  // on iPhone a download lands in Files, where nobody looks; the share sheet has Save Image / Save Video, which go to Photos
  sheet = IOS && can
  $('#save').href = u; $('#save').download = file.name; $('#save').type = file.type
  // inside Zalo, Messenger, Lark and other in-app browsers the Save link can do nothing, so say what does work
  const tip = $('#tip'); tip.textContent = INAPP ? (kind === 'photo' ? 'Save not working? Press and hold the photo, or open this page in ' : 'Save not working? Open this page in ') + (OUT ? OUT.name + '.' : 'Safari or Chrome.') : ''
  if (INAPP && OUT) tip.appendChild(outBtn())
  // the frame is sized from the picture's own ratio: Safari can lay an image out before it has decoded and leave the frame 0 px wide
  picAR = canvas.width / canvas.height; const m = $('#media').firstChild.firstChild
  if (kind === 'photo') m.onload = () => { if (m.naturalWidth) { picAR = m.naturalWidth / m.naturalHeight; fitPic() } }
  else m.onloadedmetadata = () => { if (m.videoWidth) { picAR = m.videoWidth / m.videoHeight; fitPic() } }
  $('#res').classList.add('on'); hint(''); fitPic()
}
let picAR = 0
function fitPic() {
  const p = $('#media .pic'), m = $('#media'); if (!p || !picAR || !$('#res').classList.contains('on')) return
  const B = 8, W = m.clientWidth - B - 10, H = m.clientHeight - B; let h = H, w = h * picAR; if (w > W) { w = W; h = w / picAR }
  p.style.width = Math.round(w + B) + 'px'; p.style.height = Math.round(h + B) + 'px'
}
addEventListener('resize', () => setTimeout(fitPic, 100))
$('#save').onclick = e => { if (!sheet) return; e.preventDefault(); navigator.share({ files: [file] }).catch(err => { if (err.name !== 'AbortError') { sheet = false; $('#save').click() } }) }
// the photo can be pressed and held to save it: the fallback where the Save link does nothing
$('#again').onclick = () => { $('#res').classList.remove('on'); $('#media').innerHTML = ''; mode = 'preview'; say = ''; bar(true) }
$('#other').onclick = () => { $('#res').classList.remove('on'); $('#media').innerHTML = ''; menu() }
// ---------------------------------------------------------------- self timer: the person in front of the phone only sees its back, so the count is heard as well as shown
let timer = 0, counting = null, AC = null
try { timer = +localStorage.getItem('puff-timer') || 0 } catch (e) { }
const showTimer = () => { $('#timer span').textContent = timer ? `${timer}s` : 'Off'; $('#timer').classList.toggle('set', !!timer) }; showTimer()
$('#timer').onclick = () => { if (counting || cap) return; timer = timer === 0 ? 3 : timer === 3 ? 10 : 0; showTimer(); sound(); try { localStorage.setItem('puff-timer', timer) } catch (e) { } }
function sound() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) { } try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch (e) { } }
function beep(f = 880, d = .12, v = .6) {
  if (!AC) return; try { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .03) } catch (e) { }
}
/** counts down, one beep a second, a higher beep on the last; resolves false if cancelled */
function countdown(n) {
  sound(); const c = $('#count'); let stop = false; counting = { cancel: () => { stop = true } }; c.classList.add('on'); hint(''); $('#rec').className = capMode === 'photo' ? 'busy photo' : 'busy'; $('#rec').style.setProperty('--p', 0)
  return (async () => { for (let i = n; i > 0 && !stop; i--) { c.textContent = i; beep(i <= 1 ? 1320 : 880, i <= 1 ? .3 : .12); for (let k = 0; k < 10 && !stop; k++) await wait(100) } c.classList.remove('on'); counting = null; return !stop })()
}
function startRec() { if (clock() < READY) t0 = now() - READY; mode = 'rec'; hint(''); $('#rec').className = 'busy'; $('#top').classList.remove('on'); cap = { r: recorder(canvas, cfg, REC), t0: now() } }
let capMode = 'boom'
try { capMode = localStorage.getItem('puff-cap') || 'boom' } catch (e) { }
const modeUi = () => { for (const b of $('#modes').children) b.classList.toggle('on', b.dataset.m === capMode); recIdle(); $('#rec').setAttribute('aria-label', capMode === 'photo' ? 'Take a photo' : 'Record a boomerang') }
for (const b of $('#modes').children) b.onclick = () => { if (cap || counting) return; capMode = b.dataset.m; modeUi(); try { localStorage.setItem('puff-cap', capMode) } catch (e) { } }
$('#rec').onclick = async () => {
  if (counting) { counting.cancel(); return }
  if (cap || !S || (mode !== 'preview' && mode !== 'play')) return
  if (capMode === 'photo') return photo()
  if (!timer) return startRec()
  const m = mode; mode = 'count'; const go = await countdown(timer); if (!go) { mode = m; recIdle(); say = ''; return } startRec()
}
async function photo() { if (cap || counting || !S) return; if (timer) { const m = mode; mode = 'count'; const go = await countdown(timer); mode = m; recIdle(); if (!go) return } want = b => { beep(1320, .08); setTimeout(() => beep(1320, .08), 140); show(b, 'photo') } }

// ---------------------------------------------------------------- menu
function menu() { mode = 'menu'; placed = false; if (S) S.root.visible = false; ret.visible = prev.visible = false; dum.style.display = 'none'; bar(false); $('#top').classList.remove('on'); hint(''); if (S) tab(S.id[0] === 'B' ? 'g2' : 'g1'); $('#menu').classList.add('on') }
$('#scenes').onclick = () => { if (counting) counting.cancel(); if (mode !== 'rec') menu() }
const cards = ids => ids.map(id => `<button class="card" data-id="${id}" disabled><img src="tex/tile/${id}.webp?${VER}" alt="" width="300" height="450"><b>${SCENES[id].name}</b></button>`).join('')
$('#g1').innerHTML = cards(['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5'])   // New Year + Tet in one grid
function tab() { $('#menu').classList.add('t1') }

tab()
const PUFF = { A1: 'P_A1d', A2: 'P_A2d', A3: 'P_A3b', A4: 'P_A4b', A5: 'P_A5b', B1: 'P_B1c', B2: 'P_B2c', B3: 'P_B3a', B4: 'P_B4b', B5: 'P_B5a' }
let busy = false, ran = false
async function pick(id) {
  if (dead) return location.reload()
  if (busy) return; busy = true; const c = $(`.card[data-id="${id}"]`); c?.classList.add('load')
  try {
    const first = !ran && !SIM; if (first && !FRONT) await permissions()
    if (!S || S.id !== id) { const n = await new Build(id).make(); if (S) S.free(n); S = n; prev.material.uniforms.map.value = null } setDummy(); $('#scenes img').src = `tex/tile/${id}.webp?${VER}`; $('#hint img').src = `tex/${id}/${PUFF[id]}.webp?${VER}`; if (SIM) { $('#menu').classList.remove('on'); return }
    if (first) { if (FRONT) await startFront(); else await startRear(); ran = true }
    $('#menu').classList.remove('on'); if (FRONT) stand(); else if (!first) aim()
  }
  catch (e) { fail(e.message || why(e)) } finally { busy = false; c?.classList.remove('load') }
}
for (const c of document.querySelectorAll('.card')) c.onclick = () => pick(c.dataset.id)
const camUi = () => { $('#flip').setAttribute('aria-label', FRONT ? 'Switch to the back camera' : 'Switch to the front camera'); $('#move').textContent = FRONT ? 'Reset' : 'Move' }; camUi()
$('#flip').onclick = () => { if (mode !== 'rec') switchCam(!FRONT) }

// ---------------------------------------------------------------- phone: 8th Wall world tracking
const why = e => { if (!e) return 'unknown'; if (e.message) return e.message; try { return [e.type, e.permission, e.name, e.status, JSON.stringify(e)].filter(Boolean).join(' ').slice(0, 220) } catch (x) { return String(e) } }
const fail = m => { $('#menu').classList.add('on'); $('#warn').style.display = 'block'; $('#warn').innerHTML = ''; $('#warn').append(m + ' '); const b = document.createElement('button'); b.textContent = 'Reload'; b.onclick = () => location.reload(); $('#warn').append(b); $('#menu').scrollTop = 0 }
async function permissions() { for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) if (E && E.requestPermission) try { await E.requestPermission() } catch (e) { } }
function pipe() {
  return {
    name: 'puff',
    onStart: () => { const x = XR8.Threejs.xrScene(); x.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; x.camera.position.set(0, 1.4, 0); XR8.XrController.updateCameraProjectionMatrix({ origin: x.camera.position, facing: x.camera.quaternion }); mode = 'scan'; $('#top').classList.add('on'); hint('Move your phone slowly, left and right'); setTimeout(() => { if (mode === 'scan') aim() }, 3500) },
    onRender: () => { const x = XR8.Threejs.xrScene(); tick(x.renderer, x.camera) },
    onException: e => { console.error('XR', e); fail(e && e.type === 'permission' ? (/orient|motion/.test(e.permission) ? 'Motion sensors are blocked. Allow motion access for this site, then reload.' : 'The camera is blocked. Allow the camera for this site, then reload.') : 'Something went wrong: ' + why(e)) },
    onCameraStatusChange: ({ status, video }) => { if (video) vid = video; if (status === 'failed') fail('The camera did not open. Allow the camera, or open this page in Safari or Chrome.') },
    listeners: [{ event: 'reality.trackingstatus', process: ({ detail }) => { track = `${detail.status || ''} ${detail.reason || ''}` } }]
  }
}
/** canvas sized for the screen, not for the camera: the AR art stays crisp while the camera picture keeps the engine's size */
function screenCanvas() {
  const fit = () => { const dpr = devicePixelRatio || 1, w = innerWidth * dpr, h = innerHeight * dpr, k = Math.min(1, (IOS ? 1280 : 1600) / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H } }
  return { name: 'screencanvas', onAttach: fit, onCameraStatusChange: fit, onVideoSizeChange: fit, onUpdate: fit, onCanvasSizeChange: () => { } }
}
/** a light unsharp mask on the camera picture as the engine draws it: sharper look, no extra memory */
const SHARP = `precision mediump float;
varying vec2 texUv;
uniform sampler2D sampler;
void main() {
  vec2 d = vec2(${IOS ? '1.0 / 760.0' : '1.0 / 1000.0'});
  vec4 c = texture2D(sampler, texUv);
  vec4 b = (texture2D(sampler, texUv + vec2(d.x, 0.)) + texture2D(sampler, texUv - vec2(d.x, 0.)) + texture2D(sampler, texUv + vec2(0., d.y)) + texture2D(sampler, texUv - vec2(0., d.y))) * .25;
  gl_FragColor = vec4(clamp(c.rgb + (c.rgb - b.rgb) * ${Q.get('sharp') || '0.75'}, 0., 1.), c.a);
}
`
function run() {
  if (XR8.XrDevice && !XR8.XrDevice.isDeviceBrowserCompatible()) return fail('This browser cannot run the AR. Open the page in Safari or Chrome.')
  XR8.XrController.configure({ scale: 'responsive' }); TK = TK || tracker({ model: Q.get('model') || 'lite', hz: IOS ? 12 : 20, noworker: Q.has('noworker') })
  if (Q.get('sharp') !== '0') XR8.GlTextureRenderer.configure({ fragmentSource: SHARP })
  XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), Q.has('big') ? screenCanvas() : window.XRExtras && XRExtras.FullWindowCanvas.pipelineModule(), pipe()].filter(Boolean)); XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().MOBILE })
}

// ---------------------------------------------------------------- the two cameras. Each runs on its own canvas; switching throws the old one away, so only one uses memory at a time.
function onCanvas(t, fn) { ON.push([t, fn]); canvas.addEventListener(t, fn) }
/** a fresh canvas for the camera that starts next (the first one in the page is used as it is) */
function newCanvas() {
  if (!canvas.dataset.used) { canvas.dataset.used = '1'; return canvas }
  const c = document.createElement('canvas'); c.id = 'cam'; c.dataset.used = '1'; document.body.prepend(c); canvas = c; for (const [t, fn] of ON) c.addEventListener(t, fn); return c
}
/** let the graphics memory of a camera that stopped go right away */
function retire(c) {
  c.dataset.retired = '1'
  try { const g = c.getContext('webgl2') || c.getContext('webgl'); g?.getExtension('WEBGL_lose_context')?.loseContext() } catch (e) { }
  c.remove()
}
const xrReady = () => window.loadXR()
function startRear() {
  return xrReady().then(() => { newCanvas(); vid = null; outM.uniforms.mir.value = 0; run() })
}
function stopRear() { try { XR8.stop() } catch (e) { } try { XR8.clearCameraPipelineModules() } catch (e) { } retire(canvas); vid = null }
let fcam = null, FR = null, wide = false
const fitK = (cw, ch, sw, sh) => (FRONT && wide ? Math.min : Math.max)(cw / sw, ch / sh)
async function startFront() {
  const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.setAttribute('playsinline', ''); v.autoplay = true
  try { v.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }) }
  catch (e) { throw new Error(e && e.name === 'NotAllowedError' ? 'The camera is blocked. Allow the camera for this site, then reload.' : 'The front camera did not open: ' + why(e)) }
  await v.play().catch(() => { }); vid = v; newCanvas()
  const r = new THREE.WebGLRenderer({ canvas, antialias: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false
  const cam = new THREE.PerspectiveCamera(64, 1, .05, 60); fcam = cam
  const vt = new THREE.VideoTexture(v); vt.colorSpace = THREE.NoColorSpace; vt.minFilter = vt.magFilter = THREE.LinearFilter
  // the picture is mirrored like any selfie camera; in the wide view the bands above and below show a dimmed blur of it
  const bgM = new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: `uniform sampler2D map; uniform vec2 sc,sc2; uniform float wide; varying vec2 vUv;
vec4 tap(vec2 u){ return texture2D(map, vec2(1.-u.x,u.y)); }
void main(){ vec2 u=(vUv-.5)*sc+.5; if(wide<.5||(u.x>=0.&&u.x<=1.&&u.y>=0.&&u.y<=1.)){ gl_FragColor=tap(clamp(u,0.,1.)); return; }
  vec2 w=(vUv-.5)*sc2+.5; vec4 c=vec4(0.); for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) c+=tap(clamp(w+vec2(float(i),float(j))*.02,0.,1.)); gl_FragColor=vec4(c.rgb/25.*.5,1.); }`,
    uniforms: { map: { value: vt }, sc: { value: new THREE.Vector2(1, 1) }, sc2: { value: new THREE.Vector2(1, 1) }, wide: { value: 0 } }, depthTest: false, depthWrite: false })
  const bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgM); bq.frustumCulled = false; const bs = new THREE.Scene(); bs.add(bq)
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 3), k = Math.min(1, (IOS ? 1280 : 1600) / (Math.max(innerWidth, innerHeight) * dpr)); r.setPixelRatio(dpr * k); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
  addEventListener('resize', fit); fit(); outM.uniforms.mir.value = 1; track = 'FRONT'; TK = TK || tracker({ model: Q.get('model') || 'lite', hz: IOS ? 12 : 20, noworker: Q.has('noworker') })
  r.setAnimationLoop(() => {
    const vw = v.videoWidth, vh = v.videoHeight
    if (vw) {
      const cw = canvas.width, ch = canvas.height, kc = Math.max(cw / vw, ch / vh), kw = Math.min(cw / vw, ch / vh), k = wide ? kw : kc, u = bgM.uniforms
      u.sc.value.set(cw / (vw * k), ch / (vh * k)); u.sc2.value.set(cw / (vw * kc), ch / (vh * kc)); u.wide.value = wide ? 1 : 0
    }
    r.resetState(); r.setRenderTarget(null); r.setClearColor(0, 1); r.clear(); r.render(bs, qcam); tick(r, cam)
  })
  FR = { r, v, fit }
}
function stopFront() { if (!FR) return; FR.r.setAnimationLoop(null); try { FR.v.srcObject.getTracks().forEach(t => t.stop()) } catch (e) { } removeEventListener('resize', FR.fit); FR.r.dispose(); retire(canvas); FR = null; vid = null }
/** front camera: the scene is set up at once, a fixed distance in front of the virtual camera */
function stand() { const c = fcam; camera = c; c.position.set(0, 1.4, fitD()); c.lookAt(0, 1.4, 0); c.updateMatrixWorld(); place(new THREE.Vector3(0, 0, 0)); S.root.rotation.y = 0; hint('Stand back until you fit the outline.') }
let switching = false
async function switchCam(toFront) {
  if (switching || cap || toFront === FRONT) return; if (counting) counting.cancel(); switching = true
  FRONT = toFront; camUi(); const u = new URL(location.href); if (FRONT) u.searchParams.set('front', '1'); else u.searchParams.delete('front'); u.searchParams.delete('s'); history.replaceState(null, '', u)
  if (!ran) { switching = false; return }                                       // at the menu: only the choice changes
  const first = FRONT ? null : permissions()                                    // asked inside the tap, as iOS wants
  placed = false; bar(false); if (S) S.root.visible = false; dum.style.display = 'none'; hint('Switching camera')
  try {
    await first
    if (FRONT) { stopRear(); await startFront() } else { stopFront(); await startRear() }
    if (TK) { TK.raw = null; TK.seen = 0 } euro = {}; crowd = []
    if (S) { S.J.mirror = FRONT; if (FRONT) stand() }
  } catch (e) { fail(e.message || why(e)) } finally { switching = false }
}

// ---------------------------------------------------------------- desktop preview (?sim&s=A1) for testing
async function sim() {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false
  const cam = new THREE.PerspectiveCamera(64, 1, .05, 60), bg = new THREE.Scene(); bg.background = new THREE.Color('#dfe5ec'); bg.add(new THREE.GridHelper(30, 60, 0x9aa7b5, 0xc3ccd6)); camera = cam
  const fit = () => { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }; addEventListener('resize', fit); fit()
  const c = window.SIMCAM = { az: +(Q.get('az') || 0), d: 0, y: 1.4, look: 1.4 }, frame = () => { if (S) { const d = c.d || fitD(); cam.position.set(Math.sin(rad(c.az)) * d, c.y, Math.cos(rad(c.az)) * d); cam.lookAt(0, c.look, 0); cam.updateMatrixWorld() } r.resetState(); r.setRenderTarget(null); r.clear(); r.render(bg, cam); tick(r, cam) }
  if (Q.has('pose')) TK = tracker({ model: Q.get('model') || 'lite', hz: 20 })
  window.AR = { go: async (id, fix) => { $('#menu').classList.remove('on'); await pick(id); cam.position.set(0, 1.4, fitD()); place(new THREE.Vector3(0, 0, 0)); S.root.rotation.y = 0; window.FIX = fix ?? null; if (fix != null) mode = 'preview' }, get S() { return S }, info: () => ({ last, TK: TK && { state: TK.state, ms: TK.ms, hz: TK.hz, err: TK.err }, cols, ok, near, mode, body: S && S.body }) }
  r.setAnimationLoop(frame); await AR.go(Q.get('s') || 'A1', Q.has('fix') ? +Q.get('fix') : null); if (Q.has('noui')) document.body.classList.add('noui'); document.title = 'ready'
}

let dead = false
onCanvas('webglcontextlost', e => { if (e.target.dataset.retired) return; e.preventDefault(); dead = true; fail('The phone ran out of graphics memory. Close other tabs, then tap Reload.') })
modeUi(); camUi()
// ---------------------------------------------------------------- boot
if (SIM) sim()
else if (FRONT) {
  $('#menu').classList.add('on'); document.body.classList.add('ready'); for (const c of document.querySelectorAll('.card')) c.disabled = false
  if (Q.get('s') && SCENES[Q.get('s')]) pick(Q.get('s'))
}
else if (!window.TOUCH) { $('#desk').classList.add('on'); $('#qr').innerHTML = '<img src="../../shared/img/qr-photobooth.webp" alt="QR code">' }
else {
  $('#menu').classList.add('on'); if (INAPP) { const w = $('#warn'); w.style.display = 'block'; w.textContent = OUT ? `You are inside another app, so the camera or Save may not work here. ` : 'You are inside another app. If the camera does not open or your photo does not save, tap the menu and choose Open in browser.'; if (OUT) w.appendChild(outBtn()) }
  document.body.classList.add('ready'); for (const c of document.querySelectorAll('.card')) c.disabled = false
}
