# Puff Dragon AR

One static site (no build step). Deploy the repo root on Vercel, GitHub Pages or any static host. Camera needs **HTTPS** (or `localhost`).

```
index.html          shell: intro video + tabs (reads apps.json)
apps.json           tab registry (add an app = copy folder to apps/<id>/ + one line here)
apps/tet/tet.html   AR Tết (New Year scenes, pose tracking, phone only)
apps/photobooth/    AR Photobooth
  photobooth.html   markup only
  photobooth.css    styles
  photobooth.js     logic (3 modes, wizard, capture, strip builder, export)
  puff*.webm        Puff videos with alpha (Chrome, Edge, Firefox, Android)
shared/             assets used by every app
  assets.json       sticker manifest
  fonts/ img/ stickers/ video/
vercel.json         headers (no-store on html/js/css/json, video MIME)
```

Run locally: `python3 -m http.server 8000`, then open `http://localhost:8000`.

## Behaviour
- Mobile: intro video, then 2 tabs (Tết, Photobooth). Desktop: Photobooth only; a QR dialog sends people to the phone (`shared/img/qr-photobooth.webp`).
- Photobooth flow: 1) Single photo or Photobooth strip, 2) style: Photo with Puff, Pose with a friend, Freestyle, 3) shoot, 4) frame colour + zoom, 5) Save (JPG `Puff Dragon_Selfie with Puff_N.jpg`).
- Photos are never stretched: camera frames are cover-cropped to the slot, Puff and stickers keep their aspect.
- Safari (iOS/macOS) has no VP9 alpha, so it shows a cut-out still (`shared/img/puff-still.webp`) instead of the Puff video.
- Desktop hides the Mirror button (auto mirror for the front camera still works).

## Size
Whole repo is about 11 MB, biggest file 1.4 MB (`puff3.webm`), so it fits GitHub's 100 MB limit and the 25 MB web-upload limit.
When you change an asset, bump `ASSET_VERSION` in `photobooth.js` and the `?v=` in `apps/photobooth/photobooth.html`.

## Assets to watch
- `shared/fonts/BeautifulFreak.otf`: the licence forbids web embedding without the author's written permission. Get it before going public (or remove the file and switch the titles).
- `shared/img/pose*.webp` (Pose with a friend cards) are still placeholders until the pose art is delivered.
