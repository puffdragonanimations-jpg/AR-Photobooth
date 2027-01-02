// the ten scenes. Coordinates are the approved drawings: x 0..240, h up, in cm. Angles are degrees, clockwise.
// E.s = flat piece, E.puff = Puff at real size, E.g = group. l:1 = in front of the person.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1)
export const ease = u => u * u * (3 - 2 * u)
export const back = (u, s = 1.5) => u <= 0 ? 0 : u >= 1 ? 1 : 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2
export const mix = (a, b, u) => a + (b - a) * u
export const keys = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i]; return mix(va, vb, ease(seg(t, a, b))) } return K.at(-1)[1] }
const sin = Math.sin, cos = Math.cos, exp = Math.exp, PI = Math.PI, deg = a => a * 180 / PI
const ring = (t, t0, a = .14, d = 5, w = 16) => t > t0 ? a * exp(-d * (t - t0)) * cos(w * (t - t0)) : 0
const pop = (t, t0, d = .6, ov = 1.6) => back(seg(t, t0, t0 + d), ov)
const br = t => .014 * sin(4.4 * t)
/** 0..1..0 every 2 seconds once the opening is over */
const W0 = 4.9, loop = (t, lag = 0) => t < W0 + lag ? 0 : ease(seg(t, W0 + lag, W0 + lag + .5)) * (.5 - .5 * cos(PI * (t - W0 - lag)))
const wob = (t, w = 1, ph = 0) => ease(seg(t, W0, W0 + .8)) * sin(PI * w * (t - W0) + ph)          // swings back and forth, whole loops
const drop = (t, t0, H = 430, d = .5, sq = .16) => { const q = seg(t, t0, t0 + d), k = t > t0 + d ? ring(t, t0 + d, sq) : 0; return { on: t > t0, h: H * (1 - q * q), sx: 1 + k, sy: 1 - k } }

export const SCENES = {
  A1: {
    name: 'Push midnight', half: 1, K: .86, floor: 'pink', build(E) {
      const burst = E.s('burst', 120, 262, { z: -.42, o: 4, sh: 0 }), don = E.s('donut', 120, 372, { z: -.34, o: 5 }), dial = E.s('dial', 120, 0, { z: -.26, o: 6 }), hand = E.s('hand', 120, 4, { z: -.12, o: 8 })
      const R = [[36, 322], [206, 312], [32, 226], [208, 226]].map(([x, h], i) => E.s('r' + i, x, h, { z: [-.1, -.5, .12, -.2][i], o: 7, sh: 0 })), pf = E.puff('P_A1d', 174, -1, 84, { z: .08, o: 11 })
      const push = t => t < 3.2 ? 0 : t < 3.9 ? 16 * ease(seg(t, 3.2, 3.9)) : t < 4.4 ? 16 - 9 * ease(seg(t, 3.9, 4.4)) : 7 + 23 * ease(seg(t, 4.4, 4.9))
      return t => {
        const p = t < W0 ? push(t) : 30 + 15 * loop(t), a = (-30 + p) * PI / 180
        dial.p(0, 0, 0, 1, back(seg(t, .9, 1.7))); hand.p(0, 0, -30 + p, back(seg(t, 1.4, 1.9))); burst.p(0, 0, 6 * wob(t), pop(t, 4.5, .5, 2))
        don.p(0, t < 1.7 ? 600 : 330 * (1 - back(seg(t, 1.7, 2.4), 1.1)), t > 2.2 ? 5 * exp(-1.1 * (t - 2.2)) * sin(5 * (t - 2.2)) + 3 * wob(t) : 0, t > 1.7 ? 1 : 0)
        R.forEach((r, i) => { const q = seg(t, 4.4 + .12 * i, 5 + .12 * i); r.p(0, 330 * (1 - ease(q)) + 5 * wob(t, 1, i), -90 * (1 - q) + 9 * wob(t, 1, i * 2), q > 0 ? 1 : 0) })
        if (t < 2.85) { const u = ease(seg(t, 1.95, 2.85)), r = mix(128, 26, u); pf.at(120 + r * sin(a) + 26, Math.max(-1, r * cos(a) - 12), -24 + 10 * u, back(seg(t, 1.8, 2.1), 1.3)) }
        else { const u = seg(t, 2.85, 3.25), x = mix(120 + 26 * sin(a) + 26, 174 + 26 * Math.tan(a), ease(u)), k = ring(t, 3.25, .1) + br(t) + .06 * loop(t); pf.at(x, mix(10, -1, u) + 16 * sin(PI * u), -14 * (1 - u) + (-30 + p) * .25 + 2 * sin(6 * t) * (t < 3.4), 1 + k, 1 - k) }
      }
    }
  },
  A2: {
    name: 'Light the rocket', half: 1, K: .86, floor: 'pink', build(E) {
      const SX = -22, burst = E.s('burst', 140, 272, { z: -.4, o: 4, sh: 0 }), G = E.g(138, 0), fire = E.s('fire', 139, 4, { z: -.06, o: 7, par: G, sh: 0 }), rk = E.s('rocket', 138, 0, { z: -.05, o: 8, par: G })
      const R = [[36, 330], [212, 320], [40, 232], [206, 214]].map(([x, h], i) => E.s('r' + i, x, h, { z: [-.2, -.5, .15, -.3][i], o: 6, sh: 0 })), p1 = E.puff('P_A2pb', 54, 0, 79, { z: .05, o: 10 }), p2 = E.puff('P_A2d', 68, 80, 84, { z: .08, o: 11 })
      return t => {
        const up = t < 4.2 ? 0 : t < W0 ? 96 * ease(seg(t, 4.2, W0)) : 96 - 52 * loop(t) + 3 * sin(5 * PI * (t - W0)) * seg(t, W0, 5.6), sh = t > 3.3 && t < 4.2 ? 2.5 * sin(60 * t) : 0
        burst.p(SX, 0, 4 * sin(3 * t), pop(t, 4.5, .5, 2)); G.p(sh + SX, up); rk.p(0, 0, 0, 1, back(seg(t, .9, 1.6), 1.3)); const k = t > 4.2 ? back(seg(t, 4.2, 4.6), 1.5) : 0; fire.p(0, 0, 0, k, k * (1 + .16 * sin(26 * t)))
        R.forEach((r, i) => { const q = seg(t, 4.5 + .12 * i, 5.1 + .12 * i); r.p(0, 330 * (1 - ease(q)) + 6 * wob(t, 1, i), 90 * (1 - q) + 10 * wob(t, 1, i), q > 0 ? 1 : 0) })
        const u = back(seg(t, 1.5, 2.1), 1.2), b = seg(t, 2.35, 2.6) * (1 - seg(t, 3.1, 3.3)); p1.at(mix(108, 40, u), 0, mix(10, -3, u) + 4 * b, t > 1.5 && t < 4 ? 1 : 0)
        const v = seg(t, 4, 4.25), lag = ease(seg(t, 4.25, 5)); p2.at(mix(42, 50, ease(v)), mix(0, 4, v) + 76 * lag - 44 * loop(t, .12) + (v < 1 ? 26 * sin(PI * v) : 4 * sin(5 * t)), mix(-6, 8, ease(v)) + 5 * wob(t, 1, .6) + (t > 4.4 ? 10 * exp(-3 * (t - 4.4)) * sin(9 * (t - 4.4)) : 0), t >= 4 ? 1 : 0)
      }
    }
  },
  A3: {
    name: 'Carry the year', half: 1, K: .86, floor: 'pink', build(E) {
      const two = E.s('two', 58, 420, { z: -.06, o: 8 }), D = E.g(173, 420), don = E.s('donut', 173, 420, { z: -.22, o: 6, par: D }), bite = E.s('bite', 173, 420, { z: -.22, o: 6, par: D }), face = E.s('face', 171, 258, { z: -.23, o: 5.5, par: D, sh: 0 })
      const R = [[118, 344], [120, 196], [122, 270]].map(([x, h], i) => E.s('r' + i, x, h, { z: [-.3, .1, -.15][i], o: 7, sh: 0 }))
      const t2 = E.s('two2', 52, -62, { z: .5, o: 14, l: 1 }), s7 = E.s('sev', 190, -62, { z: .5, o: 14, l: 1 }), pf = E.puff('P_A3b', 175, 71, 74, { z: .52, o: 15, l: 1 }), dn = E.s('dn', 173, 59, { z: .53, o: 16, l: 1, k: 1 / .86, sh: 0 })
      return t => {
        const hang = (t0, a) => ({ h: t < t0 ? 700 : 360 * (1 - back(seg(t, t0, t0 + .7), 1.1)), r: t > t0 ? 3 * exp(-1.2 * (t - t0)) * sin(6 * (t - t0)) + a : 0 })
        const b = E.body, a = hang(1, 2 * wob(t)), up = b.real && b.handsUp ? 1 : 0, f = E.ease('lift', up, 6); two.p(f * clamp(b.wr[0] - 62, -26, 26) * .9, a.h + f * clamp(b.wr[1] + 13 - 204, -34, 34) - 5 * loop(t) * (1 - f), a.r * (1 - f * .7))
        const c = hang(1.5, -4 * wob(t)); D.p(t > 3.8 ? 5 * exp(-6 * (t - 3.8)) * sin(40 * (t - 3.8)) : 0, c.h, c.r); don.p(0, 0, 0, t > 1.5 && t < 3.8 ? 1 : 0); bite.p(0, 0, 0, t >= 3.8 ? 1 : 0); face.p(0, 0, 0, t < 2.1 ? 0 : t < 3.65 ? back(seg(t, 2.1, 2.5), 1.3) : 1 - ease(seg(t, 3.65, 3.95)))
        R.forEach((r, i) => { const q = seg(t, 4.5 + .12 * i, 5.1 + .12 * i); r.p(0, 330 * (1 - ease(q)) + 6 * wob(t, 1, i), 90 * (1 - q) + 12 * wob(t, 1, i), q > 0 ? 1 : 0) })
        const j2 = drop(t, 2.5), j7 = drop(t, 2.9), hop = Math.abs(sin(PI * (t - W0))) * ease(seg(t, W0, 5.4)), k = .82
        t2.at(69, j2.h, 3 * wob(t), j2.on ? k * j2.sx : 0, k * j2.sy); s7.at(172, j7.h, -3 * wob(t, 1, .5), j7.on ? k * j7.sx : 0, k * j7.sy * (1 + .03 * hop))
        const u = seg(t, 3.95, 4.5), h = mix(230, 72, u * u) + 13 * hop, q = ring(t, 4.5, .16) + .02 * sin(13 * t) * (t > 4.9), sc = .62 + .38 * ease(seg(t, 3.95, 4.3)); pf.at(174, h, -30 * (1 - u) + 4 * wob(t, 2), t > 3.95 ? sc * (1 + q) : 0, sc * (1 - q)); dn.at(174 - 22 / .86 * sc, h + 25 / .86 * sc, 0, t > 3.95 ? sc : 0)
      }
    }
  },
  A4: {
    name: 'Bunting and balloons', half: 1, K: .86, floor: 'pink', build(E) {
      const B = [E.g(120, 430), E.g(120, 430)], st = [0, 1].map(i => E.s('s' + i, 120, 340, { z: -.2 + .06 * i, o: 5, par: B[i], sh: 0 })), F = []
      for (const n in E.anch) if (n[0] === 'f' && E.has(n)) { const r = +n[1], i = +n.split('_')[1], [x, h] = E.anch[n]; F.push({ r, i, s: E.s(n, x, h, { z: -.2 + .06 * r + .01, o: 6, par: B[r] }) }) }
      const C = [[20, 196], [112, 212], [58, 200]].map(([x, h], i) => E.s('r' + i, x, h, { z: [.2, -.4, -.1][i], o: 7, sh: 0 }))
      const G = E.g(184, 104), bal = ['b0', 'b1', 'b2'].map((n, i) => E.s(n, 184, 104, { z: .02 + .02 * i, o: 8 + i * .1, par: G })), P = E.g(184, 104, G), pf = E.puff('P_A4b', 161.6, 59.2, 80, { px: 184, ph: 104, z: .1, o: 11, par: P })
      const bm = E.s('bm', 46, 146, { z: .14, o: 20, l: 1, sh: 0 })
      return t => {
        B.forEach((g, r) => g.p(0, t < .8 + .4 * r ? 600 : 160 * (1 - back(seg(t, .8 + .4 * r, 1.4 + .4 * r), 1.1)))); st.forEach(s => s.p())
        F.forEach(({ r, i, s }) => s.p(0, 0, 5 * sin(3 * t + i * .8) + 8 * wob(t, 1, i * .9), 1, back(seg(t, 1.15 + .4 * r + .07 * i, 1.55 + .4 * r + .07 * i), 1.5)))
        C.forEach((r, i) => { const q = seg(t, 4.5 + .1 * i, 5.1 + .1 * i); r.p(0, 300 * (1 - ease(q)) + 6 * wob(t, 1, i), 110 * (1 - q) + 12 * wob(t, 1, i), q > 0 ? 1 : 0) })
        const u = ease(seg(t, 2.3, 3.5)), sw = t > 3.3 ? 7 * exp(-1.3 * (t - 3.3)) * sin(5 * (t - 3.3)) : -10 * (1 - u); G.p(150 * (1 - u), 34 * (1 - u) + 6 * sin(2.2 * t) + 9 * loop(t, .3), sw + 4 * wob(t), t > 2.3 ? 1 : 0)
        bal.forEach((b, i) => b.p(0, 0, 3 * wob(t, 1, i * 1.6))); pf.p(0, 0, -3 * wob(t, 1, .4), 1 + br(t), 1 - br(t))
        // the guest's blower: at the mouth, rolls out and back
        const b = E.body, k1 = t < W0 ? keys(t, [[1.9, 0], [2.3, 1], [2.9, 1], [3.2, .3], [4.2, .3], [4.6, 1.06]]) : .32 + .74 * (1 - loop(t, .5)); bm.at(b.mouth[0] + 2 * b.face, b.mouth[1], 0, k1 * b.a * b.k * b.face, Math.abs(k1 * b.a * b.k))
      }
    }
  },
  A5: {
    name: 'Hourglass', half: 1, K: .86, floor: 'pink', build(E) {
      const gl = E.s('glass', 156, 0, { z: -.1, o: 8 }), fall = E.s('fall', 156, 96, { z: -.09, o: 9, sh: 0 }), P = E.g(162, 234), pf = E.puff('P_A5b', 162, 234, 82, { z: -.02, o: 10, par: P }), h2 = E.s('h2', 139, 298, { z: 0, o: 11, par: P, k: 1 / .86, sh: 0 })
      const burstOf = (names, o, par, sh = 0) => names.map(([n, x, h, l], i) => ({ s: E.s(n, x, h, { z: .06 - .03 * (i % 5), o: l ? 18 : 6, l, par, sh }), x, h, o, i }))
      const G = E.g(47, 150), h1 = E.s('h1', 47, 150, { z: .14, o: 20, l: 1, par: G, sh: 0 }), m1 = [74, 206], m2 = [162 - 64 / .86, 234 + 90 / .86]
      const s1 = burstOf([['s0', 80, 206], ['s1', 74, 206]], m1, G), c1 = burstOf([['a0', 96, 236], ['a1', 50, 232], ['a2', 20, 240], ['a3', 104, 268], ['a4', 86, 262], ['a5', 62, 272]], m1, G)
      const X2 = m2[0] - 98, Y2 = m2[1] - 324, s2 = burstOf([['s2', 90, 328]], m2), c2 = burstOf([['c0', 76, 340], ['c1', 36, 342], ['c2', 48, 296], ['c3', 22, 300], ['c4', 108, 296]], m2)
      const shoot = (L, t, t0, dx = 0, dy = 0, pw = 1) => L.forEach(c => { const u = t < W0 ? seg(t, t0 + .03 * c.i, t0 + .03 * c.i + .7) : .18 + .82 * (1 - loop(t, .4)), e = 1 - (1 - u) ** 3, x = mix(c.o[0], c.x + dx, e), h = mix(c.o[1], c.h + dy, e) + 16 * sin(PI * u) * pw; c.s.at(x, h, 240 * (1 - e) + 8 * wob(t, 1, c.i), u > 0 && t > t0 ? .3 + .7 * e : 0) })
      const stream = (L, t, t0, dx = 0, dy = 0) => L.forEach(c => { const u = t < W0 ? ease(seg(t, t0 + .15 * c.i, t0 + .5 + .15 * c.i)) : .25 + .75 * (1 - loop(t, .4)); c.s.at(c.x + dx, c.h + dy, 6 * wob(t, 1, c.i), t > t0 ? u : 0) })
      return t => {
        gl.p(0, 0, 0, 1, pop(t, .8, .8, 1.1)); const ph = (t * .8) % 1; fall.p(0, mix(22, -30, ph), 0, t > 1.8 ? 1 : 0)
        const u = back(seg(t, 2.9, 3.4), 1.1), hop = 8 * loop(t, .4); P.at(162, 234 + (u < 1 ? 60 * sin(PI * Math.min(1, u)) : 0) + hop * .6, -4 * loop(t), t > 2.9 ? Math.max(.001, Math.min(1, u)) : 0); const k = br(t) + ring(t, 3.5, .09) + .05 * (1 - loop(t, .4)) * ease(seg(t, W0, 5.5)); pf.p(0, 0, 0, 1 - k, 1 + k); h2.at(162 - 26 / .86, 234 + 59 / .86, 0, pop(t, 4.0, .3, 1.4))
        const b = E.body, dx = (b.wr[0] - b.mouth[0]) * b.face, dh = b.wr[1] - b.mouth[1], far = Math.hypot(dx, dh), an = b.real && far > 9 ? clamp(mix(64, deg(Math.atan2(dh, dx)), .55), 34, 82) : 64, r = E.ease('horn', an, 8)
        G.at(b.mouth[0] + 1 * b.face, b.mouth[1], (64 - r) * b.face, b.a * b.k * b.face * pop(t, 2.3, .3, 1.3), b.a * b.k * pop(t, 2.3, .3, 1.3)); h1.p()
        stream(s1, t, 2.7); shoot(c1, t, 2.75); stream(s2, t, 4.3, X2, Y2); shoot(c2, t, 4.3, X2, Y2)
      }
    }
  },
  B1: {
    name: 'Blossom window', half: 1.02, K: .95, floor: 'teal', upper: true, build(E) {
      const G = E.g(150, 200), brn = E.s('branch', 150, 200, { z: -.07, o: 7, par: G }), fl = [[222, 286], [184, 322], [200, 256]].map(([x, h], i) => E.s('fl' + i, x, h, { z: -.04 + .03 * i, o: 8, par: G }))
      const env = E.s('env', 120, 0, { z: .12, o: 12, l: 1 }), pf = E.puff('P_B1c', 120, 205, 80, { z: .16, o: 14, l: 1 }), M = [[72, 302], [26, 236], [222, 206], [20, 150], [220, 124]].map(([x, h], i) => ({ x, h, s: E.s('m' + i, x, h, { z: [.05, .3, .22, .35, .28][i], o: 15, l: 1, sh: 0 }) }))
      return t => {
        env.p(0, 0, 0, 1, pop(t, .8, .8, 1.1)); G.p(0, 0, 2.5 * wob(t)); brn.p(0, 0, 0, ease(seg(t, 2.6, 3.3))); fl.forEach((f, i) => f.p(0, 0, 14 * wob(t, 1, i), pop(t, 3.1 + .15 * i, .5, 1.6)))
        const u = seg(t, 2.5, 3), hop = Math.abs(sin(PI * (t - W0))) * ease(seg(t, W0, 5.4)), k = ring(t, 3, .13) + br(t) + .05 * (1 - hop) * ease(seg(t, W0, 5.4)); pf.o.renderOrder = t < 2.95 ? 11 : 14; pf.at(120, mix(199, 254, back(u, 1.4)) + 26 * hop, 7 * wob(t, 1), t > 2.5 ? 1 + k : 0, 1 - k)
        M.forEach((m, i) => { const q = seg(t, 3.2 + .14 * i, 3.9 + .14 * i), e = 1 - (1 - q) ** 3, L = t < W0 ? 0 : loop(t, .1 * i) * .36; m.s.at(mix(mix(120, m.x, e), 120, L), mix(mix(257, m.h, e), 264, L) + 46 * sin(PI * q) * (1 - q) + 5 * sin(2.4 * t + i), 200 * (1 - e) + 70 * L + 7 * sin(2 * t + i), q > 0 ? (.3 + .7 * e) * (1 - .4 * L) : 0) })
      }
    }
  },
  B2: {
    name: 'Keep the fire going', half: 1.08, K: .86, floor: 'teal', build(E) {
      const O = 4, PX = 192, g = E.g(128 + O, 0), g0 = { par: g }, X = x => x + O
      const st = [[124, 206], [152, 246], [114, 290]].map(([x, h], i) => E.s('s' + i, x, h, { z: -.3 + .05 * i, o: 4, sh: 0 })), logs = E.s('logs', 128, 0, { z: -.02, o: 5 }), cake = [[108, 126], [154, 124]].map(([x, h], i) => E.s('c' + i, x, h, { z: -.08, o: 6 }))
      const pot = E.s('pot', 128, 60, { z: 0, o: 10 }), go = E.s('go', 128, -6, { z: .05, o: 11, sh: 0 })
      const pf = E.puff('P_B2c', 204, -2, 76, { z: .1, o: 13 }), soot = E.puff('P_B2c_s', 204, -2, 76, { z: .11, o: 14, sh: 0 }), fan = E.s('fan', 168, 36, { z: .13, o: 15, k: 1 / .86 }), smoke = E.s('smoke', 204, 20, { z: .16, o: 16, sh: 0 }), tube = E.s('tube', 57, 104, { z: .15, o: 20, l: 1, sh: 0 })
      return t => {
        const w = sin(PI * 2 * (t - W0)) * ease(seg(t, 3.9, 4.3)), L = loop(t), pw = t > 2.4 ? (t < W0 ? keys(t, [[2.4, 0], [2.8, .55], [3.6, .6], [3.9, .6], [4.5, 1]]) : 1.12 - .5 * L) : 0, fk = (s, v) => 1 + .05 * sin(v * t + s)
        st.forEach((s, i) => { const ph = t < 2.9 + .35 * i ? -1 : ((t - 2.9) * .5 + i / 3) % 1; s.at(X(128 + 10 * sin(5 * ph + i)), 150 + 170 * ph, 0, ph < 0 ? 0 : Math.min(1, ph * 3) * (1 - Math.max(0, (ph - .8) / .2))) })
        logs.at(X(128), 0, 0, pop(t, .6, .45)); go.at(X(128), -6, 0, fk(4, 21) * Math.min(1, pw * 3), pw * fk(5, 29))
        const d = drop(t, 1.3, 430, .45, .08); pot.at(X(128), 60 + d.h, 1.6 * sin(26 * t) * (t > 3.2 ? .5 : 0), d.on ? d.sx : 0, d.sy)
        cake.forEach((c, i) => { const q = drop(t, 1.9 + .25 * i, 330, .4); c.at(X(108 + 46 * i), 126 - 2 * i + q.h + 9 * Math.abs(sin(PI * (t - W0) + i)) * ease(seg(t, 3.4, 4)), 0, q.on ? q.sx : 0, q.sy) })
        const cl = seg(t, 3.35, 3.95), k = t > 2.7 ? back(seg(t, 2.7, 3.1), 1.2) * (1 - ease(cl)) : 0; smoke.at(PX + 14 * cl, 20 + 46 * cl, 0, k)
        const b1 = br(t) + .02 * w; pf.at(PX, -2, 2.5 * w, t > 3 ? 1 + b1 : 0, 1 - b1); soot.at(PX, -2, 2.5 * w, t > 4.7 ? 1 + b1 : 0, 1 - b1); fan.at(PX - 40, 36 + 6, -56 + 26 * w, pop(t, 3.6, .3, 1.3))
        // the bamboo tube: from the guest's mouth towards the hands
        const b = E.body, dx = (b.wr[0] - b.mouth[0]) * b.face, dh = b.wr[1] - b.mouth[1], an = b.real && Math.hypot(dx, dh) > 9 ? clamp(mix(-54.6, deg(Math.atan2(dh, dx)), .6), -78, -24) : -54.6, r = E.ease('tube', an, 8), s = b.a * b.k * pop(t, 2.5, .3, 1.3)
        tube.at(b.mouth[0] + 1.5 * b.face + 1.2 * w * b.face, b.mouth[1], -(r + 54.6) * b.face, s * b.face, Math.abs(s))
      }
    }
  },
  B3: {
    name: 'Tet boat', half: 1.02, K: .78, floor: 'sky', upper: true, build(E) {
      const W = E.g(122, 0), p = { par: W }, up = 14, line = E.s('line', 124, 328, { z: -.2, o: 4, par: W, sh: 0 }), fl = [0, 1, 2, 3, 4, 5].map(i => { const [x, h] = E.anch['p' + i]; return E.s('p' + i, x, h, { z: -.19, o: 5, par: W, sh: 0 }) })
      const mast = E.s('mast', 124, 60, { z: -.12, o: 6, par: W }), sail = E.s('sail', 170, 328, { z: -.1, o: 7, par: W }), tree = E.s('tree', 142, 96, { z: -.05, o: 8, par: W }), cake = E.s('cake', 26, 96, { z: -.05, o: 8, par: W })
      const slice = E.s('slice', 122, -10, { z: .14, o: 14, l: 1, par: W }), pf = E.puff('P_B3a', 200, 106, 80, { z: .16, o: 15, l: 1, par: W }), w2 = E.s('wave2', 122, -38, { z: .2, o: 16, l: 1, sh: 0 }), wv = E.s('wave', 122, -38, { z: .3, o: 17, l: 1, sh: 0 }), oar = E.s('oar', 92, 118, { z: .12, o: 13, l: 1, sh: 0 })
      return t => {
        const on = ease(seg(t, 1.4, 2.2)), bob = 3 * sin(2.3 * t + 1) * on * (1 - seg(t, W0, 5.4)) + 5 * wob(t, 1, 1), roll = 2.6 * sin(2.3 * t) * on * (1 - seg(t, W0, 5.4)) + 4 * wob(t); W.p(0, up + bob, roll)
        line.p(0, 0, 0, ease(seg(t, 2.3, 2.9))); fl.forEach((f, i) => f.p(0, 0, 9 * sin(4 * t + i), 1, back(seg(t, 2.5 + .09 * i, 2.9 + .09 * i), 1.5))); mast.p(0, 0, 0, 1, pop(t, 1.5, .5, 1)); sail.p(0, 0, 1.5 * wob(t, 1, .6), 1 + .02 * sin(3 * t), back(seg(t, 1.9, 2.5), 1.2))
        let d = drop(t, 2.2, 360, .5, .2); tree.p(0, d.h, 3 * sin(3 * t), d.on ? d.sx : 0, d.sy); d = drop(t, 2.5, 360); cake.p(0, d.h, 0, d.on ? d.sx : 0, d.sy); d = drop(t, .9, 470, .5, .07); slice.p(0, d.h, 0, d.on ? d.sx : 0, d.sy)
        const u = seg(t, 3.75, 4.3), hop = Math.abs(sin(PI * (t - W0))) * ease(seg(t, W0, 5.4)), k = ring(t, 4.3, .12) + br(t) + .05 * (1 - hop) * ease(seg(t, W0, 5.4)); pf.at(mix(160, 200, ease(u)), mix(100, 106, u) + 52 * sin(PI * u) + 20 * hop, -14 * sin(PI * u) + 6 * wob(t, 2), t > 3.75 ? 1 + k : 0, 1 - k)
        const q = ease(seg(t, .9, 1.3)); wv.p(7 * wob(t) + 3 * sin(1.7 * t), 38 + 2 * sin(2.2 * t), 0, q); w2.p(-8 * wob(t) - 3 * sin(1.5 * t), 46 + 2 * sin(2.2 * t + 2), 0, q)
        const b = E.body; oar.at(b.wr[0], b.wr[1], (9 * sin(2.3 * t) * (1 - seg(t, W0, 5.4)) + 16 * wob(t, 1, .4)) * b.face, b.a * b.face * pop(t, 2.4, .4, 1.2), b.a * pop(t, 2.4, .4, 1.2))
      }
    }
  },
  B4: {
    name: 'Three carps', half: 1.02, K: .86, floor: 'baby', upper: true, build(E) {
      const cl = [[30, 330], [34, 206], [214, 150]].map(([x, h], i) => E.s('cl' + i, x, h, { z: [-.4, .2, -.3][i], o: 4, sh: 0 })), fy = E.s('fy', 48, 262, { z: -.35, o: 5, sh: 0 }), G = E.g(112, 80), body = E.s('body', 112, 80, { z: .14, o: 14, l: 1, par: G })
      const H = E.g(186, 200), fb = E.s('fb', 186, 188, { z: -.16, o: 8, par: H }), pf = E.puff('P_B4b', 184, 226, 78, { z: -.12, o: 9, par: H }), hg = E.s('hg', 171, 296, { z: -.1, o: 10, par: H, k: 1 / .86, sh: 0 }), hr = E.s('hr', 90, 187, { z: .16, o: 21, l: 1, sh: 0 })
      return t => {
        const s = 1 - seg(t, W0, 5.4), b1 = 7 * sin(2.1 * t) * s + 9 * wob(t), b2 = 7 * sin(2.1 * t + 1.4) * s - 11 * wob(t, 1, .4), b3 = 5 * sin(2.1 * t + 2.6) + 8 * wob(t, 1, 2), r1 = 2.5 * sin(2.1 * t + .8) * s + 4 * wob(t, 1, .9)
        cl.forEach((c, i) => c.p(5 * sin(.9 * t + i) + 6 * wob(t, 1, i), 0, 0, pop(t, 1.2 + .3 * i))); const u1 = ease(seg(t, .9, 2)), u2 = ease(seg(t, 3, 4.1)), u3 = ease(seg(t, 2.2, 3.5))
        fy.p(230 * (1 - u3), -40 * (1 - u3) + b3, 4 * wob(t), t > 2.2 ? 1 : 0); G.p(330 * (1 - u1), b1, r1, t > .9 ? 1 : 0); body.p()
        H.p(170 * (1 - u2), 30 * (1 - u2) + b2, -8 * (1 - u2) + 4 * wob(t, 1, 2), t > 3 ? 1 : 0); fb.p(0, 0, 3 * wob(t, 2, 1)); const k = br(t); pf.p(0, 0, 5 * wob(t, 1, 1), 1 + k, 1 - k); const f = seg(t, 4.3, 4.7), jump = Math.abs(sin(PI * (t - W0))) * ease(seg(t, W0, 5.4)); hg.at(184 - 7 / .86, 226 + 72.5 / .86 - 1 + 230 * (1 - f * f) + 16 * jump, -3 + 8 * wob(t), t > 4.3 ? 1 + ring(t, 4.7, .12) : 0, 1 - ring(t, 4.7, .12))
        // the guest's hat: on the head, hops with the beat
        const b = E.body, q = seg(t, 2.7, 3.1); hr.at(b.top[0], b.top[1] + (b.real ? -7 : -1) + (b.real ? 0 : 260 * (1 - q * q)) + 5 * jump, b.lean, t > 2.7 ? b.a * b.k : 0)
      }
    }
  },
  B5: {
    name: 'Swing', half: 1, K: 1, floor: 'teal', build(E) {
      const L = E.s('treeL', 28, -4, { z: -.04, o: 6 }), R = E.s('treeR', 208, -4, { z: -.10, o: 6 }), F = [[47, 207, .06, 10], [91, 250, -.01, 30], [29, 112, .10, 0], [191, 203, -.05, 5], [166, 249, -.02, 20], [206, 112, -.04, 0]].map(([x, h, z, d], i) => ({ d, s: E.s('f' + i, x, h, { z, o: 10.5 }) }))
      const G = E.g(144, 238), pl = E.s('plank', 120, 238, { z: 0, o: 11, par: G, pos: [144, 238] }), pf = E.puff('P_B5a', 145, 113, 80, { z: .012, o: 11.5, par: G }), sw = E.s('ropes', 120, 238, { z: .014, o: 11.6, par: G, pos: [144, 238] }), fist = E.puff('P_B5a_f', 145, 113, 80, { z: .016, o: 11.7, par: G, sh: 0 }), pe = [[60, 250, 20, 1, 1], [96, 290, -30, .9, 1], [190, 240, 50, 1, 2], [170, 300, -12, .9, 2], [36, 230, 66, 1, 1], [206, 220, -50, .9, 2], [120, 300, 20, .9, 1]].map((p, i) => ({ p, s: E.s('pe' + p[4], 120, 100, { z: [-.5, .3, -.35, .45, .15, .25, -.2][i], o: 9, sh: 0 }) }))
      const TH = [[2.3, -70], [3.15, -2], [3.95, -31], [4.75, -5], [5.6, -20]], lp = t => -16 + 11 * cos(PI * (t - 4.75)), theta = t => t < 4.75 ? keys(t, TH) : t < 5.4 ? mix(keys(t, TH), lp(t), ease(seg(t, 4.75, 5.4))) : lp(t)
      return t => {
        L.p(0, 5, 0, ease(seg(t, .7, 1.5))); R.p(0, 5, 0, ease(seg(t, .9, 1.7))); F.forEach(({ d, s }, i) => s.p(0, 0, d + 4 * sin(2 * t + i), back(seg(t, 1.4 + .14 * i, 1.95 + .14 * i), 1.6)))
        const th = theta(t); G.p(0, 0, th, t > 2.25 ? 1 : 0); sw.p(); pl.p(); const b = br(t) * .5; for (const q of [pf, fist]) q.p(0, 0, 0, 1 + b, 1 - b)       // Puff holds the ropes, so no turning on the seat
        pe.forEach(({ p: [x, h, d, k], s }, i) => { const u = t < 3.2 + .3 * i ? 0 : ((t - 3.2 - .3 * i) % 3.6) / 1.9; s.at(120 + (x - 120) * .78 + 12 * sin(4 * u + i), (h - h * u) * .78, d + 260 * u, u > 0 && u < 1 ? k : 0, k, Math.min(1, (1 - u) * 4)) })
      }
    }
  }
}
