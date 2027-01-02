// grabs about two seconds of the AR canvas and builds a forward / backward loop as an mp4
const FPS = 30
export async function codecFor(w, h) {
  if (!('VideoEncoder' in self) || !('VideoFrame' in self)) return null
  for (const codec of ['avc1.640028', 'avc1.640032', 'avc1.4d0028', 'avc1.42e028', 'avc1.42002a']) {
    const cfg = { codec, width: w, height: h, bitrate: 24e6, framerate: FPS, avc: { format: 'avc' }, latencyMode: 'quality' }
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg } catch (e) { }
  }
  return null
}
export function size(cw, ch) { const k = Math.min(1, 1920 / Math.max(cw, ch)); return [Math.round(cw * k / 2) * 2, Math.round(ch * k / 2) * 2] }

/** every frame is a key frame, so playing it backwards is only a matter of order */
export function recorder(canvas, cfg, seconds) {
  const [w, h] = size(canvas.width, canvas.height), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { alpha: false })
  const R = { t: [], chunks: [], bm: [], done: false, w, h, seconds }; let desc = null, err = null, enc = null, next = 0
  if (cfg && cfg.width === w && cfg.height === h) {
    enc = new VideoEncoder({ output: (ch, meta) => { if (meta && meta.decoderConfig && meta.decoderConfig.description) { const d = meta.decoderConfig.description; desc = new Uint8Array(d instanceof ArrayBuffer ? d.slice(0) : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) } const b = new Uint8Array(ch.byteLength); ch.copyTo(b); R.chunks.push({ ts: ch.timestamp, b, key: ch.type === 'key' }) }, error: e => { err = e } })
    enc.configure(cfg)
  }
  /** call right after the frame is drawn. el = seconds since the start. returns true when enough is recorded */
  R.grab = el => {
    if (R.done) return true
    if (el >= next && el < seconds) {
      g.drawImage(canvas, 0, 0, w, h); next = Math.max(next + 1 / FPS, el + .012); R.t.push(el)
      if (enc) { const f = new VideoFrame(c, { timestamp: Math.round(el * 1e6) }); enc.encode(f, { keyFrame: true }); f.close() } else R.bm.push(createImageBitmap(c))
    }
    if (el >= seconds) R.done = true
    return R.done
  }
  R.finish = async (loops = 2) => {
    const n = R.t.length; if (n < 4) throw new Error('too few frames')
    const dur = R.t.map(() => seconds / n), idx = []      // even spacing: plays smoothly everywhere
    for (let l = 0; l < loops; l++) { for (let i = 0; i < n; i++) idx.push(i); for (let i = n - 2; i > 0; i--) idx.push(i) }
    if (enc) {
      await Promise.race([enc.flush(), new Promise((_, j) => setTimeout(() => j(new Error('encoder timed out')), 15000))]); enc.close(); if (err) throw err
      R.chunks.sort((a, b) => a.ts - b.ts); if (R.chunks.length !== n || !desc || !R.chunks.every(x => x.key)) throw new Error('encoder returned ' + R.chunks.length + ' of ' + n)
      const small = await Promise.race([squeeze(R.chunks, desc, cfg, idx, w, h, seconds / n).catch(() => null), new Promise(r => setTimeout(() => r(null), 12000))])   // slow phone: keep the quick file instead of waiting
      if (small) return new Blob([mp4(w, h, small.desc, small.b, idx.map(i => dur[i]), small.key)], { type: 'video/mp4' })
      return new Blob([mp4(w, h, desc, idx.map(i => R.chunks[i].b), idx.map(i => dur[i]))], { type: 'video/mp4' })
    }
    // old browsers: play the frames into a recorder
    const bm = await Promise.all(R.bm), st = c.captureStream(FPS), type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(x => self.MediaRecorder && MediaRecorder.isTypeSupported(x)), m = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 12e6 }), parts = []
    m.ondataavailable = e => parts.push(e.data); const end = new Promise(r => { m.onstop = r }); g.drawImage(bm[0], 0, 0); m.start()
    for (const i of idx) { g.drawImage(bm[i], 0, 0); await new Promise(r => setTimeout(r, dur[i] * 1000)) }
    m.stop(); await end; bm.forEach(b => b.close && b.close()); return new Blob(parts, { type: type.split(';')[0] })
  }
  return R
}

/** decodes the key frames in loop order and encodes them again with P-frames: a phone's 120 MB file becomes ~6 MB. null = keep the key-frame file */
async function squeeze(chunks, desc, cfg, idx, w, h, step) {
  if (!('VideoDecoder' in self) || !('EncodedVideoChunk' in self)) return null
  const dc = { codec: cfg.codec, codedWidth: w, codedHeight: h, description: desc }, ec = { ...cfg, bitrate: 6e6, bitrateMode: 'variable' }
  if (!(await VideoDecoder.isConfigSupported(dc)).supported) return null
  if (!(await VideoEncoder.isConfigSupported(ec)).supported) delete ec.bitrateMode
  if (!(await VideoEncoder.isConfigSupported(ec)).supported) return null
  const out = [], us = Math.round(step * 1e6); let d2 = null, err = null, k = 0
  const enc = new VideoEncoder({ output: (ch, meta) => { if (meta && meta.decoderConfig && meta.decoderConfig.description) { const d = meta.decoderConfig.description; d2 = new Uint8Array(d instanceof ArrayBuffer ? d.slice(0) : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) } const b = new Uint8Array(ch.byteLength); ch.copyTo(b); out.push({ ts: ch.timestamp, b, key: ch.type === 'key' }) }, error: e => { err = e } })
  const dec = new VideoDecoder({ output: f => { if (!err) enc.encode(f, { keyFrame: k % 30 === 0 }); k++; f.close() }, error: e => { err = e } })
  try {
    enc.configure(ec); dec.configure(dc)
    for (let j = 0; j < idx.length; j++) {
      dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: j * us, data: chunks[idx[j]].b }))
      while (!err && dec.decodeQueueSize + enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 4))
      if (err) break
    }
    await dec.flush(); await enc.flush()
  } finally { if (dec.state !== 'closed') dec.close(); if (enc.state !== 'closed') enc.close() }
  // an encoder that reorders frames (B-frames) would need a ctts box: keep the key-frame file then
  if (err || !d2 || out.length !== idx.length || !out[0].key || out.some((o, i) => i && o.ts <= out[i - 1].ts)) return null
  return { desc: d2, b: out.map(o => o.b), key: out.map(o => o.key) }
}

// ---------------------------------------------------------------- small mp4 writer (one H.264 track)
const u8 = (...a) => new Uint8Array(a), u16 = n => u8(n >> 8 & 255, n & 255), u32 = n => u8(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), str = s => Uint8Array.from(s, x => x.charCodeAt(0))
const cat = a => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); n = 0; for (const x of a) { o.set(x, n); n += x.length } return o }
const box = (t, ...a) => { const b = cat(a); return cat([u32(b.length + 8), str(t), b]) }, z = n => new Uint8Array(n)
const MAT = cat([u32(65536), z(12), u32(65536), z(12), u32(0x40000000)])
function mp4(w, h, avcc, samples, durs, keys = null) {
  const TS = 90000, d = durs.map(x => Math.max(1, Math.round(x * TS))), total = d.reduce((a, b) => a + b, 0), ms = Math.round(total / TS * 1000)
  const sync = keys ? keys.flatMap((k, i) => k ? [i + 1] : []) : []
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'))
  const build = off => {
    const avc1 = box('avc1', z(6), u16(1), z(16), u16(w), u16(h), u32(0x480000), u32(0x480000), z(4), u16(1), z(32), u16(24), u16(0xffff), box('avcC', avcc), box('colr', str('nclx'), u16(1), u16(1), u16(1), u8(0)))
    const stts = []; for (let i = 0; i < d.length;) { let j = i; while (j < d.length && d[j] === d[i]) j++; stts.push(u32(j - i), u32(d[i])); i = j }
    const stbl = box('stbl', box('stsd', z(4), u32(1), avc1), box('stts', z(4), u32(stts.length / 2), ...stts), ...(keys ? [box('stss', z(4), u32(sync.length), ...sync.map(u32))] : []), box('stsc', z(4), u32(1), u32(1), u32(samples.length), u32(1)), box('stsz', z(4), u32(0), u32(samples.length), ...samples.map(s => u32(s.length))), box('stco', z(4), u32(1), u32(off)))
    const minf = box('minf', box('vmhd', u32(1), z(8)), box('dinf', box('dref', z(4), u32(1), box('url ', u32(1)))), stbl)
    const mdia = box('mdia', box('mdhd', z(12), u32(TS), u32(total), u16(0x55c4), z(2)), box('hdlr', z(8), str('vide'), z(12), str('v\0')), minf)
    const trak = box('trak', box('tkhd', u32(3), z(8), u32(1), z(4), u32(ms), z(16), MAT, u32(w * 65536 >>> 0), u32(h * 65536 >>> 0)), mdia)
    return box('moov', box('mvhd', z(12), u32(1000), u32(ms), u32(65536), u16(256), z(10), MAT, z(24), u32(2)), trak)
  }
  const len = build(0).length, off = ftyp.length + len + 8, body = cat(samples)
  return cat([ftyp, build(off), u32(body.length + 8), str('mdat'), body])
}
