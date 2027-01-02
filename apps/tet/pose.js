// compares the person in the camera with the dummy, piece by piece. Points are local cm (x, -h) on the guest's plane.
const TOL = 15, ZERO = 65                        // degrees: full score below TOL, none above ZERO. 80% is 25 degrees.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0])
const diff = (a, b) => { let d = Math.abs(a - b) * 180 / Math.PI % 360; return d > 180 ? 360 - d : d }
const sc = d => clamp(1 - (d - TOL) / (ZERO - TOL), 0, 1)
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
// MediaPipe indices: shoulder, elbow, wrist, hip, knee, ankle
const IDX = { l: [11, 13, 15, 23, 25, 27], r: [12, 14, 16, 24, 26, 28] }
const LIMB = { ua: [0, 1], fa: [1, 2], th: [3, 4], sh: [4, 5] }, WT = { ua: 1, fa: 1, th: .6, sh: .6, torso: 1, head: .5 }
const DJ = { l: ['ua_l', 'fa_l', 'ha_l', 'th_l', 'sh_l', 'ft_l'], r: ['ua_r', 'fa_r', 'ha_r', 'th_r', 'sh_r', 'ft_r'] }

/** upper = only arms, torso and head count (the legs are behind a prop) */
export function score(person, dummy, H, upper = false) {
  const P = i => person[i], best = { s: -1 }, sh = mid(P(11), P(12)), hp = mid(P(23), P(24)), ds = mid(dummy.ua_l, dummy.ua_r), dh = mid(dummy.th_l, dummy.th_r)
  for (const swap of dummy.face || dummy.mirror ? [0, 1] : [0]) {   // side on, left and right are easily mixed up: take the better reading
    const part = {}; let sum = 0, w = 0
    for (const k of 'lr') {
      const I = IDX[swap ? (k === 'l' ? 'r' : 'l') : k]
      for (const g in LIMB) {
        if (upper && (g === 'th' || g === 'sh')) continue
        const [a, b] = LIMB[g], pa = P(I[a]), pb = P(I[b]), da = dummy[DJ[k][a]], db = dummy[DJ[k][b]], vis = Math.min(pa[2], pb[2])
        // a limb that points at the camera has no clear angle: go easy on it
        const len = dist(da, db), ez = clamp(len / 18, .35, 1), s = 1 - (1 - sc(diff(ang(pa, pb), ang(da, db)))) * ez
        part[g + '_' + k] = { s, vis }; if (vis > .35) { sum += s * WT[g] * vis; w += WT[g] * vis }
      }
    }
    const t = sc(diff(ang(hp, sh), ang(dh, ds)) * 1.6); part.torso = { s: t, vis: 1 }; sum += t * WT.torso; w += WT.torso
    const ear = mid(P(7), P(8)), f = (P(0)[0] - ear[0]) / (dist(sh, hp) || 1), hs = dummy.face === 0 ? sc(Math.abs(f) * 150) : clamp(.5 + f * dummy.face * 4, 0, 1); part.head = { s: hs, vis: 1 }; sum += hs * WT.head; w += WT.head
    const s = w ? sum / w : 0; if (s > best.s) { best.s = s; best.part = part }
  }
  const dl = dist(ds, dh); best.r = dist(sh, hp) / dl
  // standing in the right place and about the right size. Upper scenes: the hips are hidden, use the shoulders
  best.off = (upper ? dist(sh, ds) : dist(hp, dh)) / H; best.pos = clamp(1 - (best.off - .08) / .16, 0, 1) * clamp((best.r - .62) / .14, 0, 1) * clamp((1.52 - best.r) / .2, 0, 1); best.total = best.s * best.pos; return best
}
/** nearest person to the dummy */
export function nearest(people, dummy) { const ds = mid(dummy.ua_l, dummy.ua_r); let b = null, bd = 1e9; for (const p of people) { const d = dist(mid(p[11], p[12]), ds); if (d < bd) { bd = d; b = p } } return b }
/** steady when still, quick when moving */
export class OneEuro {
  constructor(min = 1.5, beta = .04) { this.min = min; this.beta = beta; this.x = null; this.dx = 0 }
  f(x, t) { if (this.x === null) { this.x = x; this.t = t; return x } const dt = Math.max(.004, t - this.t); this.t = t; const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)), d = (x - this.x) / dt; this.dx += (d - this.dx) * a(1); this.x += (x - this.x) * a(this.min + this.beta * Math.abs(this.dx)); return this.x }
}
/** worker wrapper: push video frames, get smoothed people */
export function tracker({ model = 'lite', hz = 14, noworker = false } = {}) {
  const T = { state: 'loading', people: [], ms: 0, hz: 0, seen: 0 }; let w, busy = false, last = 0, n = 0, t0 = performance.now(), prev = null, c2, snap = null, pend = null
  const onPage = async why => {                   // no worker on this browser: run on the page itself, less often
    if (w && w.page) return; w = { page: 1, postMessage() { } }; hz = 6; busy = false
    try {
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'pose_engine.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s) })
      const run = await self.poseEngine(model); w.postMessage = m => { try { got(run(m.bm, m.ts)) } catch (x) { got({ poses: [], err: String(x && x.message || x) }) } m.bm.close && m.bm.close() }; T.state = 'on'
    } catch (x) { T.state = 'off ' + why + ' ' + (x && x.message || x) }
  }
  const got = m => {
    if (m.ready) { T.state = 'on'; return }
    if (m.fail) { onPage(m.fail); return }
    busy = false; snap = pend; T.ms = m.ms || T.ms; n++; const t = performance.now(); if (t - t0 > 1000) { T.hz = n * 1000 / (t - t0); n = 0; t0 = t }
    if (m.err) T.err = m.err
    T.raw = m.poses; if (m.poses.length) T.seen = t
    const k = m.mask; if (k) { const o = T.mask; if (o && o.d.length === k.d.length) for (let i = 0; i < k.d.length; i++) k.d[i] = (k.d[i] * 3 + o.d[i]) >> 2; T.mask = k; T.maskNew = true }
  }
  if (noworker) onPage('test')
  else try { w = new Worker('pose_worker.js'); w.onerror = e => onPage(e.message || 'worker'); w.onmessage = e => got(e.data); w.postMessage({ init: 1, model }) } catch (e) { onPage('worker') }
  /** src = the camera video; snapshot() remembers where the camera was for this frame */
  T.push = (src, sw, sh, snapshot) => {
    const t = performance.now(); if (T.state !== 'on' || busy || t - last < 1000 / hz || !sw) return; last = t; busy = true
    const k = 384 / Math.max(sw, sh), W = Math.round(sw * k), H = Math.round(sh * k); if (!c2) c2 = document.createElement('canvas'); if (c2.width !== W || c2.height !== H) { c2.width = W; c2.height = H }
    c2.getContext('2d').drawImage(src, 0, 0, W, H); pend = snapshot(); createImageBitmap(c2).then(bm => w.postMessage({ bm, ts: t }, [bm]), () => { busy = false })
  }
  /** project(x, y, snapshot) turns a normalised picture point into local cm */
  T.read = project => {
    if (!T.raw || !snap || performance.now() - T.seen > 900) { prev = null; return [] }
    if (T.raw === T.last) return prev || []
    const cur = T.raw.map(p => p.map(q => [...project(q[0], q[1], snap), q[2]]))
    if (prev) for (const p of cur) { let b = null, bd = 60; for (const q of prev) { const d = dist(mid(p[23], p[24]), mid(q[23], q[24])); if (d < bd) { bd = d; b = q } } if (b) p.forEach((v, i) => { for (let j = 0; j < 3; j++) v[j] = b[i][j] + (v[j] - b[i][j]) * .6 }) }
    prev = cur; T.last = T.raw; return cur
  }
  return T
}
