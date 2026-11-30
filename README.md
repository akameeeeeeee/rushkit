# RushKit

**La boîte à outils du monteur, dans votre navigateur.**

Sous-titres animés transcrits sur votre machine, overlays prêts à incruster, étalonnage depuis votre profil LOG et petits outils de monteur. Sans installation, sans compte, sans rien envoyer sur un serveur.

**→ [rushkit.vercel.app](https://rushkit.vercel.app)**

![Accueil de RushKit](docs/screenshots/accueil.jpg)

*[English version below](#english)*

---

## Ce que fait RushKit

### Sous-titres animés

![Sous-titres](docs/screenshots/sous-titres.jpg)

- **Transcription locale** avec Whisper (via transformers.js), sur la carte graphique quand WebGPU est disponible. La vidéo ne quitte jamais l'ordinateur.
- **Styles** Viral, Karaoké, Bulle, Apple et Cinéma, mot par mot.
- **Règles de sous-titrage** : caractères par ligne, nombre de lignes, durée minimale, écart entre sous-titres. Les sous-titres trop rapides à lire sont signalés.
- **Exports** : `.srt` et `.vtt` pour une piste modifiable dans Premiere, Resolve ou Final Cut ; sous-titres animés seuls en séquence PNG transparente ; ou vidéo complète sous-titrée en MP4.

### Overlays animés (Assets)

![Assets](docs/screenshots/assets.jpg)

- **17 modèles** : bulles iMessage, chat Twitch, post X, article surligné, frise chronologique, tiers inférieur, titre cinétique, compte à rebours…
- **Formats** 16:9, 9:16, 1:1 et 4:5, à la **cadence exacte** de la timeline (23,976 à 60 im/s).
- **Exports** : séquence PNG transparente, WebM transparent, MP4 fond vert, script After Effects (`.jsx`) ou macro Fusion (`.setting`).

### Étalonnage (Color Grading)

![Color Grading](docs/screenshots/etalonnage.jpg)

- **Profils caméra** S-Log3, V-Log, LogC3, C-Log3, Apple Log et N-Log, convertis en Rec.709 avant l'étalonnage.
- **Aperçu WebGL** en temps réel avec Avant / Après, forme d'onde, parade RVB et vectorscope.
- **Rendu cinéma** : halation, bloom, grain, vignettage, aberration chromatique.
- **Exports** vers Premiere Pro (`.prfpset`), After Effects (`.jsx`), DaVinci Resolve (`.dctl`), Fusion (`.setting`) et LUT 3D universelle (`.cube`, conversion LOG incluse).

### Outils

Zones de sécurité TikTok / Reels / Shorts, créateur de LUT par transfert de couleurs, convertisseur et compresseur vidéo, mesure du volume LUFS (EBU R128, crête réelle), calculateurs de monteur (poids, timecode, ralenti, ratio) et extracteur d'images.

### Et aussi

Interface en français et en anglais, mode clair / sombre, tutoriel à la première visite de chaque outil.

---

## Lancer le projet

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # vérification TypeScript + build de production dans dist/
```

Le site est 100 % statique : le dossier `dist/` se déploie tel quel sur Vercel, Netlify ou n'importe quel hébergeur de fichiers.

## Sous le capot

- **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**
- **WebGL2** pour l'aperçu d'étalonnage, **Canvas 2D** pour les overlays et les sous-titres
- **[mediabunny](https://mediabunny.dev)** pour le décodage et l'encodage vidéo (WebCodecs)
- **[transformers.js](https://huggingface.co/docs/transformers.js)** pour Whisper, dans un Web Worker
- Mesure du volume selon **ITU-R BS.1770 / EBU R128**

```
src/
├── assets/       modèles d'overlays (rendu Canvas + exports)
├── subtitles/    transcription, règles, rendu et exports des sous-titres
├── engine/       moteur WebGL, profils caméra, Film Match
├── compilers/    générateurs .prfpset, .jsx, .dctl, .setting, .cube
├── tools/        les six outils
├── components/   interface
└── lib/          export image par image, langues, thème, préférences
```

Le mode sombre est généré à partir de la palette de l'interface : après avoir ajouté de nouvelles couleurs, relancez `python scripts/gen-dark-css.py`.

## Licence

[MIT](LICENSE). Les logos de logiciels tiers servent uniquement à indiquer la compatibilité des fichiers exportés et restent la propriété de leurs détenteurs (voir [public/logos/README.md](public/logos/README.md)).

Conçu et développé par **Pyrod** · [X](https://x.com/Pyrod_) · [GitHub](https://github.com/akameeeeeeee)

---

## English

**The video editor's toolkit, in your browser.** RushKit runs entirely client-side: nothing is uploaded, no account is needed.

- **Animated subtitles**: local Whisper transcription (WebGPU when available), Viral / Karaoke / Cinema styles, subtitling rules (line length, reading speed), export to `.srt`, `.vtt`, transparent PNG sequence or burned-in MP4.
- **Animated overlays**: 17 templates (iMessage, Twitch chat, X post, highlighted article, lower third, kinetic title…) in 16:9, 9:16, 1:1 or 4:5 at your timeline's exact frame rate, exported as a transparent PNG sequence, WebM, green-screen MP4, After Effects script or Fusion macro.
- **Color grading**: camera LOG profiles (S-Log3, V-Log, LogC3, C-Log3, Apple Log, N-Log) to Rec.709, live WebGL preview with waveform, RGB parade and vectorscope, exported to Premiere Pro, After Effects, DaVinci Resolve, Fusion and a universal `.cube` LUT.
- **Tools**: social safe zones, LUT creator, video converter, LUFS loudness meter, editor calculators, frame grabber.

The interface is available in French and English (switch from the ••• menu), with light and dark appearance.

```bash
npm install && npm run dev
```

MIT licensed.
