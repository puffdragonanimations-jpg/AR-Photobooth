const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
self.poseEngine = async model => {
  const { FilesetResolver, PoseLandmarker } = await import(V + '/vision_bundle.mjs')
  const fs = await FilesetResolver.forVisionTasks(V + '/wasm')
  const lm = await PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${model}/float16/1/pose_landmarker_${model}.task`, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 2, outputSegmentationMasks: true, minPoseDetectionConfidence: .5, minTrackingConfidence: .5 })
  return (img, ts) => {
    const t = performance.now(), r = lm.detectForVideo(img, ts), poses = r.landmarks.map(p => p.map(q => [q.x, q.y, q.visibility]))
    // who is in the picture: lets the page draw the AR behind people
    let mask = null; const S = r.segmentationMasks
    if (S && S.length) { const w = S[0].width, h = S[0].height, d = new Uint8Array(w * h); for (const q of S) { const f = q.getAsFloat32Array(); for (let i = 0; i < d.length; i++) { const v = f[i] * 255; if (v > d[i]) d[i] = v } } mask = { w, h, d } }
    r.close && r.close(); return { poses, ms: performance.now() - t, mask }
  }
}
