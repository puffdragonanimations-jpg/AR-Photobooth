// body tracking, off the main thread so the AR stays smooth. Nothing leaves the phone.
importScripts('pose_engine.js')
let run = null
onmessage = async ({ data: m }) => {
  if (m.init) { try { run = await poseEngine(m.model); postMessage({ ready: 1 }) } catch (x) { postMessage({ fail: String(x && x.message || x) }) } return }
  try { const r = run(m.bm, m.ts); m.bm.close && m.bm.close(); postMessage(r, r.mask ? [r.mask.d.buffer] : []) } catch (x) { postMessage({ poses: [], err: String(x && x.message || x) }) }
}
