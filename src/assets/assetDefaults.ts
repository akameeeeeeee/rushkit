import type { AssetCategory, AssetConfig, AssetMeta } from './types';
import { L } from '../lib/i18n';

/** Display name of each category (the ids stay French). */
export const CATEGORY_LABEL: Record<AssetCategory, string> = {
  Messageries: L('Messageries', 'Messaging'),
  'Réseaux & Web': L('Réseaux & Web', 'Social & Web'),
  Documentaire: L('Documentaire', 'Documentary'),
  'Data & Habillage': L('Data & Habillage', 'Data & Graphics'),
  Motion: 'Motion',
};

export const ASSET_CATALOG: AssetMeta[] = [
  {
    id: 'imessage',
    name: L('Bulles iMessage', 'iMessage bubbles'),
    category: 'Messageries',
    tagline: L('Conversation iOS avec bulles à ressort et indicateur de saisie', 'iOS conversation with springy bubbles and typing indicator'),
    accent: '#007AFF',
    defaultDurationSec: 6,
  },
  {
    id: 'twitch',
    name: 'Chat Twitch',
    category: 'Messageries',
    tagline: L('Flux de messages en direct avec badges Mod, VIP et Sub', 'Live message feed with Mod, VIP and Sub badges'),
    accent: '#9146FF',
    defaultDurationSec: 6,
  },
  {
    id: 'discord',
    name: L('Message Discord', 'Discord message'),
    category: 'Messageries',
    tagline: L('Message de salon avec rôle coloré et réactions animées', 'Channel message with a colored role and animated reactions'),
    accent: '#5865F2',
    defaultDurationSec: 5,
  },
  {
    id: 'tweet',
    name: L('Post X / Tweet', 'X post / Tweet'),
    category: 'Réseaux & Web',
    tagline: L('Carte éditoriale vérifiée avec surlignage fluide et compteurs', 'Verified post card with smooth highlight and counters'),
    accent: '#1D9BF0',
    defaultDurationSec: 6,
  },
  {
    id: 'notification',
    name: L('Notification iOS', 'iOS notification'),
    category: 'Réseaux & Web',
    tagline: L('Bannière verre dépoli tombant du haut avec rebond physique', 'Frosted-glass banner dropping in with a physical bounce'),
    accent: '#FF3B30',
    defaultDurationSec: 4,
  },
  {
    id: 'youtube-comment',
    name: L('Commentaire YouTube', 'YouTube comment'),
    category: 'Réseaux & Web',
    tagline: L('Commentaire épinglé avec cœur créateur animé', 'Pinned comment with an animated creator heart'),
    accent: '#FF0033',
    defaultDurationSec: 5,
  },
  {
    id: 'google-search',
    name: L('Barre de Recherche', 'Search bar'),
    category: 'Réseaux & Web',
    tagline: L('Frappe en direct, curseur clignotant et suggestions déroulantes', 'Live typing, blinking cursor and dropdown suggestions'),
    accent: '#4285F4',
    defaultDurationSec: 5,
  },
  {
    id: 'press-article',
    name: L('Article Surligné', 'Highlighted article'),
    category: 'Documentaire',
    tagline: L('Extrait papier style Vox avec coup de stabilo et zoom caméra', 'Vox-style press clipping with highlighter stroke and camera zoom'),
    accent: '#FACC15',
    defaultDurationSec: 6,
  },
  {
    id: 'redacted',
    name: L('Dossier Confidentiel', 'Classified file'),
    category: 'Documentaire',
    tagline: L('Archive déclassifiée avec barres noires et tampon rouge', 'Declassified record with black bars and a red stamp'),
    accent: '#DC2626',
    defaultDurationSec: 6,
  },
  {
    id: 'timeline',
    name: L('Frise Chronologique', 'Timeline'),
    category: 'Documentaire',
    tagline: L('Axe historique animé glissant étape par étape', 'Animated history axis sliding step by step'),
    accent: '#0071E3',
    defaultDurationSec: 7,
  },
  {
    id: 'counter',
    name: L('Compteur & Courbe', 'Counter & chart'),
    category: 'Data & Habillage',
    tagline: L('Chiffres défilants haute précision et courbe boursière lumineuse', 'Rolling digits and a glowing stock-style chart'),
    accent: '#34C759',
    defaultDurationSec: 5,
  },
  {
    id: 'lower-third',
    name: L('Tiers Inférieur', 'Lower third'),
    category: 'Data & Habillage',
    tagline: L('Habillage Keynote, Documentaire ou Podcast avec flèche dessinée', 'Keynote, documentary or podcast style with a drawn arrow'),
    accent: '#0071E3',
    defaultDurationSec: 5,
  },
  {
    id: 'kinetic-title',
    name: L('Titre Cinétique', 'Kinetic title'),
    category: 'Motion',
    tagline: L('Texte animé mot par mot : révélation, rebond ou impact', 'Word-by-word animated text: reveal, bounce or impact'),
    accent: '#FF375F',
    defaultDurationSec: 4,
  },
  {
    id: 'chapter-bar',
    name: L('Barre de Chapitres', 'Chapter bar'),
    category: 'Motion',
    tagline: L('Progression par chapitres façon YouTube, avec étiquette', 'YouTube-style chapter progress with a label'),
    accent: '#0071E3',
    defaultDurationSec: 5,
  },
  {
    id: 'countdown',
    name: L('Compte à Rebours', 'Countdown'),
    category: 'Motion',
    tagline: L('Anneau Apple ou amorce de pellicule cinéma', 'Apple ring or film leader'),
    accent: '#FF9500',
    defaultDurationSec: 5,
  },
  {
    id: 'quote',
    name: L('Citation Animée', 'Animated quote'),
    category: 'Motion',
    tagline: L('Grande citation éditoriale révélée mot par mot', 'Large editorial quote revealed word by word'),
    accent: '#AF52DE',
    defaultDurationSec: 6,
  },
  {
    id: 'light-leak',
    name: 'Light Leaks',
    category: 'Motion',
    tagline: L('Fuites de lumière, brûlure de pellicule ou flare (mode Écran)', 'Light leaks, film burn or flare (Screen blend)'),
    accent: '#FF9F0A',
    defaultDurationSec: 5,
  },
];

export const DEFAULT_ASSET_CONFIG: AssetConfig = {
  assetId: 'press-article',
  theme: 'light',
  backdrop: 'transparent',
  durationSec: 6,
  accentColor: '#0071E3',
  scale: 1.0,
  imessage: {
    contactName: L('Lucas (Montage)', 'Lucas (Editing)'),
    statusText: L('iMessage · Aujourd’hui 21:42', 'iMessage · Today 9:42 PM'),
    showTyping: true,
    messages: [
      {
        sender: 'other',
        text: L(
          'Tu as vu les chiffres de la dernière vidéo ? On vient de passer les 500K en 48h.',
          'Did you see the numbers on the last video? We just passed 500K in 48 hours.'
        ),
        time: '21:42',
      },
      {
        sender: 'me',
        text: L(
          'Sérieux ?! L’intro avec l’article surligné a scotché tout le monde.',
          'Seriously?! The intro with the highlighted article hooked everyone.'
        ),
        time: '21:43',
      },
      {
        sender: 'other',
        text: L(
          'Clairement. On garde exactement ce rythme pour l’épisode de dimanche.',
          'Totally. We keep exactly that pace for Sunday’s episode.'
        ),
        time: '21:43',
      },
    ],
  },
  twitch: {
    channelName: 'studio_live',
    messages: [
      {
        user: 'KuroVFX',
        color: '#9146FF',
        badge: 'mod',
        text: L('Le transitions pack sur la timeline est beaucoup trop propre !', 'That transitions pack on the timeline is way too clean!'),
      },
      {
        user: 'SoraEdit',
        color: '#00C7AC',
        badge: 'vip',
        text: L('ATTENDS il vient vraiment de faire ça en 10 secondes ??', 'WAIT did he really just do that in 10 seconds??'),
      },
      {
        user: 'Nox_FR',
        color: '#FF6B6B',
        badge: 'sub',
        text: L('W montage, le rythme est incroyable ce soir 🔥', 'W edit, the pacing is unreal tonight 🔥'),
      },
      {
        user: 'Maxime_Cut',
        color: '#F59E0B',
        badge: 'sub',
        text: L('Quelqu’un a le nom de la police sur le tiers inférieur ?', 'Anyone know the font on the lower third?'),
      },
      {
        user: 'LunaMotion',
        color: '#38BDF8',
        badge: 'none',
        text: L('Export transparent direct dans Resolve, zéro galère !', 'Transparent export straight into Resolve, zero hassle!'),
      },
    ],
  },
  discord: {
    channel: L('annonces-prod', 'prod-announcements'),
    author: L('Camille · Réalisation', 'Camille · Director'),
    roleColor: '#5865F2',
    roleBadge: 'ADMIN',
    timestamp: L('Aujourd’hui à 18:15', 'Today at 6:15 PM'),
    text: L(
      'Le nouveau master 4K ProRes est validé par l’équipe. Tous les habillages motion et les SFX 48 kHz sont synchronisés dans le dossier final.',
      'The new 4K ProRes master is approved by the team. All motion graphics and 48 kHz SFX are synced in the final folder.'
    ),
    reactions: [
      { emoji: '🔥', count: 42 },
      { emoji: '🎬', count: 19 },
      { emoji: '✅', count: 27 },
    ],
  },
  tweet: {
    name: L('Léo Marchand', 'Leo Marshall'),
    handle: L('@leomarchand', '@leomarshall'),
    verified: 'blue',
    text: L(
      'On passe souvent 3 heures sur des effets complexes alors qu’un montage clair, un son propre et un habillage lisible font 90 % de la rétention.',
      'We often spend 3 hours on complex effects when a clear edit, clean sound and readable graphics drive 90% of retention.'
    ),
    highlightPhrase: L('un habillage lisible font 90 % de la rétention', 'readable graphics drive 90% of retention'),
    likes: L('18,4 K', '18.4K'),
    retweets: L('2 910', '2,910'),
    views: L('1,2 M', '1.2M'),
    date: L('14:28 · 18 nov. 2026', '2:28 PM · Nov 18, 2026'),
  },
  notification: {
    app: 'Messages',
    title: L('Client — Campagne Q4', 'Client — Q4 campaign'),
    body: L(
      'On adore la V2 du montage ! Vous pouvez livrer l’export final ce soir ?',
      'We love V2 of the edit! Can you deliver the final export tonight?'
    ),
    timeLabel: L('À l’instant', 'Now'),
  },
  youtubeComment: {
    author: '@thomas_cinema',
    timeAgo: L('il y a 2 heures', '2 hours ago'),
    text: L(
      'La qualité visuelle de cette chaîne est hallucinante. Le passage avec les archives et les compteurs animés mérite un documentaire Netflix.',
      'The visual quality of this channel is insane. The part with the archives and animated counters deserves a Netflix documentary.'
    ),
    likes: L('4,8 K', '4.8K'),
    pinned: true,
    hearted: true,
  },
  googleSearch: {
    query: L('comment la mission apollo 11 a changé le cinéma', 'how the apollo 11 mission changed cinema'),
    suggestions: [
      L('comment la mission apollo 11 a changé le cinéma', 'how the apollo 11 mission changed cinema'),
      L('comment la mission apollo 11 a été filmée en 70mm', 'how the apollo 11 mission was filmed in 70mm'),
      L('comment la mission apollo 11 a inspiré la science-fiction', 'how the apollo 11 mission inspired science fiction'),
      L('comment trouver des archives libres de droits nasa', 'how to find royalty-free nasa archives'),
    ],
  },
  pressArticle: {
    publication: L('LE QUOTIDIEN · ARCHIVES', 'THE DAILY · ARCHIVES'),
    date: L('21 JUILLET 1969 — ÉDITION SPÉCIALE', 'JULY 21, 1969 — SPECIAL EDITION'),
    headline: L(
      'Comment une caméra de 70 mm a gravé la conquête spatiale dans la mémoire collective',
      'How a 70 mm camera etched the space race into our collective memory'
    ),
    body: L(
      'Au-delà de l’exploit technologique, les ingénieurs avaient compris une vérité essentielle : sans des images d’une netteté absolue, l’Histoire s’efface en une génération. Chaque plan a été pensé pour traverser le siècle.',
      'Beyond the technical feat, the engineers understood one essential truth: without perfectly sharp images, history fades within a generation. Every shot was designed to last the century.'
    ),
    highlightPhrase: L(
      'sans des images d’une netteté absolue, l’Histoire s’efface en une génération',
      'without perfectly sharp images, history fades within a generation'
    ),
    highlightColor: '#FACC15',
    cameraZoom: true,
  },
  redacted: {
    docCode: L('ARCHIVE N° 69-ALPHA · SECTEUR 04', 'ARCHIVE NO. 69-ALPHA · SECTOR 04'),
    title: L('RAPPORT INTERNE — OPÉRATION LUMIÈRE', 'INTERNAL REPORT — OPERATION LIGHT'),
    lines: [
      L('DATE D’EXÉCUTION : [14 NOVEMBRE 1974] — UNITÉ SPECIALE.', 'EXECUTION DATE: [NOVEMBER 14, 1974] — SPECIAL UNIT.'),
      L('ORIGINE DU SIGNAL IDENTIFIÉE À [48.8566° N, 2.3522° E].', 'SIGNAL ORIGIN IDENTIFIED AT [48.8566° N, 2.3522° E].'),
      L('LE BUDGET TOTAL ALLOUÉ S’ÉLÈVE À [42 MILLIONS DE DOLLARS].', 'TOTAL ALLOCATED BUDGET AMOUNTS TO [42 MILLION DOLLARS].'),
      L('TOUTE DIFFUSION PUBLIQUE RESTE [STRICTEMENT INTERDITE] AVANT 2030.', 'ANY PUBLIC RELEASE REMAINS [STRICTLY FORBIDDEN] BEFORE 2030.'),
    ],
    stampText: L('CONFIDENTIEL', 'CLASSIFIED'),
    revealMode: true,
  },
  timeline: {
    heading: L('L’évolution du montage numérique', 'The evolution of digital editing'),
    milestones: [
      {
        year: '1989',
        title: L('Montage non-linéaire', 'Non-linear editing'),
        subtitle: L('Les premières stations numériques remplacent la pellicule.', 'The first digital workstations replace film.'),
      },
      {
        year: '2007',
        title: L('Ère HD & Web', 'HD & web era'),
        subtitle: L('YouTube démocratise le documentaire indépendant en 1080p.', 'YouTube opens independent documentary to everyone in 1080p.'),
      },
      {
        year: '2018',
        title: L('Cinéma 4K RAW', '4K RAW cinema'),
        subtitle: L('L’étalonnage cinéma devient accessible aux créateurs solo.', 'Cinema-grade color becomes accessible to solo creators.'),
      },
      {
        year: '2026',
        title: L('Workflow temps réel', 'Real-time workflow'),
        subtitle: L('Motion design, archives et habillages exportés en un clic.', 'Motion design, archives and graphics exported in one click.'),
      },
    ],
  },
  counter: {
    label: L('REVENU CUMULÉ · 12 DERNIERS MOIS', 'TOTAL REVENUE · LAST 12 MONTHS'),
    prefix: L('', '$'),
    startValue: 0,
    endValue: 1450000,
    suffix: L(' €', ''),
    deltaText: L('+184,6 % cette année', '+184.6% this year'),
    showChart: true,
    chartPositive: true,
  },
  lowerThird: {
    style: 'apple',
    name: 'Clara Delacroix',
    role: L('Directrice de la photographie · Paris', 'Director of photography · Paris'),
    showCalloutArrow: true,
  },
  kineticTitle: {
    style: 'reveal',
    text: L('Le montage, c’est *l’écriture* finale du film.', 'Editing is the final *rewrite* of a film.'),
    subtitle: L('Épisode 3 · Le rythme', 'Episode 3 · Pacing'),
  },
  chapterBar: {
    prefix: L('Chapitre', 'Chapter'),
    chapters: L('Introduction|Le tournage|Le montage|L’étalonnage|Conclusion', 'Introduction|The shoot|The edit|Color grading|Conclusion').split('|'),
    current: 2,
  },
  countdown: {
    style: 'ring',
    from: 5,
    label: L('Le direct commence', 'Going live in'),
  },
  quote: {
    text: L(
      'Le cinéma, c’est l’art de montrer ce qui se passe *entre les images*.',
      'Cinema is the art of showing what happens *between the frames*.'
    ),
    author: L('Un monteur anonyme', 'An anonymous editor'),
    source: L('Carnet de notes, 2026', 'Notebook, 2026'),
  },
  lightLeak: {
    style: 'leak',
    warmth: 0.85,
    intensity: 0.9,
  },
};
