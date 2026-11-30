export type MotionAssetId =
  | 'imessage'
  | 'twitch'
  | 'discord'
  | 'tweet'
  | 'notification'
  | 'youtube-comment'
  | 'google-search'
  | 'press-article'
  | 'redacted'
  | 'timeline'
  | 'counter'
  | 'lower-third'
  | 'kinetic-title'
  | 'chapter-bar'
  | 'countdown'
  | 'quote'
  | 'light-leak';

export type AssetCategory =
  | 'Messageries'
  | 'Réseaux & Web'
  | 'Documentaire'
  | 'Data & Habillage'
  | 'Motion';

export type AssetBackdrop = 'transparent' | 'green' | 'dark' | 'light';

export interface AssetMeta {
  id: MotionAssetId;
  name: string;
  category: AssetCategory;
  tagline: string;
  accent: string;
  defaultDurationSec: number;
}

export interface ChatMessage {
  sender: 'me' | 'other';
  text: string;
  time?: string;
}

export interface TwitchMessage {
  user: string;
  color: string;
  badge?: 'mod' | 'vip' | 'sub' | 'none';
  text: string;
}

export interface TimelineMilestone {
  year: string;
  title: string;
  subtitle: string;
}

export interface AssetConfig {
  assetId: MotionAssetId;
  theme: 'light' | 'dark';
  backdrop: AssetBackdrop;
  durationSec: number;
  accentColor: string;
  scale: number;
  imessage: {
    contactName: string;
    statusText: string;
    showTyping: boolean;
    messages: ChatMessage[];
  };
  twitch: {
    channelName: string;
    messages: TwitchMessage[];
  };
  discord: {
    channel: string;
    author: string;
    roleColor: string;
    roleBadge: string;
    timestamp: string;
    text: string;
    reactions: { emoji: string; count: number }[];
  };
  tweet: {
    name: string;
    handle: string;
    verified: 'blue' | 'gold' | 'none';
    text: string;
    highlightPhrase: string;
    likes: string;
    retweets: string;
    views: string;
    date: string;
  };
  notification: {
    app: 'Messages' | 'X' | 'Mail' | 'YouTube' | 'Banque';
    title: string;
    body: string;
    timeLabel: string;
  };
  youtubeComment: {
    author: string;
    timeAgo: string;
    text: string;
    likes: string;
    pinned: boolean;
    hearted: boolean;
  };
  googleSearch: {
    query: string;
    suggestions: string[];
  };
  pressArticle: {
    publication: string;
    date: string;
    headline: string;
    body: string;
    highlightPhrase: string;
    highlightColor: string;
    cameraZoom: boolean;
  };
  redacted: {
    docCode: string;
    title: string;
    lines: string[];
    stampText: string;
    revealMode: boolean;
  };
  timeline: {
    heading: string;
    milestones: TimelineMilestone[];
  };
  counter: {
    label: string;
    prefix: string;
    startValue: number;
    endValue: number;
    suffix: string;
    deltaText: string;
    showChart: boolean;
    chartPositive: boolean;
  };
  lowerThird: {
    style: 'apple' | 'documentary' | 'podcast';
    name: string;
    role: string;
    showCalloutArrow: boolean;
  };
  kineticTitle: {
    style: 'reveal' | 'stagger' | 'impact';
    /** Words wrapped in *asterisks* are highlighted with the accent colour. */
    text: string;
    subtitle: string;
  };
  chapterBar: {
    prefix: string;
    chapters: string[];
    current: number;
  };
  countdown: {
    style: 'ring' | 'leader';
    from: number;
    label: string;
  };
  quote: {
    text: string;
    author: string;
    source: string;
  };
  lightLeak: {
    style: 'leak' | 'burn' | 'flare';
    warmth: number;
    intensity: number;
  };
}
