# RushKit

**The video editor's toolkit, in your browser.**

Animated subtitles transcribed on your own machine, overlays ready to composite, color grading from your camera's LOG profile, and the small tools editors reach for every day. Nothing to install, no account, nothing uploaded to a server.

**→ [rushkit.vercel.app](https://rushkit.vercel.app)** · **▶ [Watch the presentation video](docs/rushkit-presentation.mp4)**

[![RushKit presentation video](docs/screenshots/home.jpg)](docs/rushkit-presentation.mp4)

---

## What RushKit does

### Animated subtitles

![Subtitles](docs/screenshots/subtitles.jpg)

- **Local transcription** with Whisper (via transformers.js), on the GPU when WebGPU is available. Your video never leaves your computer.
- **Word-by-word styles**: Viral, Karaoke, Bubble, Apple and Cinema.
- **Subtitling rules**: characters per line, number of lines, minimum duration, gap between subtitles. Subtitles that are too fast to read are flagged.
- **Exports**: `.srt` and `.vtt` for an editable track in Premiere, Resolve or Final Cut; animated subtitles alone as a transparent PNG sequence; or the full subtitled video as an MP4.

### Animated overlays (Assets)

![Assets](docs/screenshots/assets.jpg)

- **17 templates**: iMessage bubbles, Twitch chat, X post, highlighted article, timeline, lower third, kinetic title, countdown…
- **Formats** 16:9, 9:16, 1:1 and 4:5, at your timeline's **exact frame rate** (23.976 to 60 fps).
- **Exports**: transparent PNG sequence, transparent WebM, green-screen MP4, After Effects script (`.jsx`) or Fusion macro (`.setting`).

### Color grading

![Color grading](docs/screenshots/color-grading.jpg)

- **Camera profiles** S-Log3, V-Log, LogC3, C-Log3, Apple Log and N-Log, converted to Rec.709 before grading.
- **Real-time WebGL preview** with Before / After, waveform, RGB parade and vectorscope.
- **Film look**: halation, bloom, grain, vignette, chromatic aberration.
- **Exports** to Premiere Pro (`.prfpset`), After Effects (`.jsx`), DaVinci Resolve (`.dctl`), Fusion (`.setting`) and a universal 3D LUT (`.cube`, LOG conversion included).

### Tools

TikTok / Reels / Shorts safe zones, LUT creator by color transfer, video converter and compressor, LUFS loudness meter (EBU R128, true peak), editor calculators (file size, timecode, slow motion, aspect ratio) and a frame grabber.

### And also

Interface in English, French, Spanish and German (switch from the ••• menu), light and dark appearance, and a short tutorial the first time you open each tool.

---

## Run it locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # TypeScript check + production build in dist/
```

The site is 100% static: the `dist/` folder can be deployed as-is to Vercel, Netlify or any static file host.

## Under the hood

- **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**
- **WebGL2** for the grading preview, **Canvas 2D** for overlays and subtitles
- **[mediabunny](https://mediabunny.dev)** for video decoding and encoding (WebCodecs)
- **[transformers.js](https://huggingface.co/docs/transformers.js)** for Whisper, in a Web Worker
- Loudness measured per **ITU-R BS.1770 / EBU R128**

```
src/
├── assets/       overlay templates (Canvas rendering + exports)
├── subtitles/    transcription, rules, rendering and subtitle exports
├── engine/       WebGL engine, camera profiles, Film Match
├── compilers/    .prfpset, .jsx, .dctl, .setting and .cube generators
├── tools/        the six tools
├── components/   interface
└── lib/          frame-by-frame export, languages, theme, preferences
```

Interface strings are written in place as `L('français', 'English')`, so each text sits next to its translation (`src/lib/i18n.ts`). Spanish and German come from `src/lib/locales/es.json` and `de.json`, keyed by the English text; `node scripts/extract-strings.mjs` lists the strings they must cover.

Dark mode is generated from the interface palette: after adding new colors, run `python scripts/gen-dark-css.py` again.

## License

[MIT](LICENSE). Third-party software logos are only used to show which apps the exported files work with, and remain the property of their owners (see [public/logos/README.md](public/logos/README.md)).

Designed and built by **Pyrod** · [X](https://x.com/Pyrod_) · [GitHub](https://github.com/akameeeeeeee)
