export type AgentId =
  | 'muse'
  | 'chatgpt'
  | 'gemini'
  | 'studio'
  | 'flow'
  | 'deepseek'
  | 'claude';

export type TaskId =
  | 'orchestrate'
  | 'ideas_script'
  | 'visuals'
  | 'animation'
  | 'voice_srt'
  | 'seo'
  | 'qa';

export type SceneType =
  | 'intro_burst'
  | 'workspace_desk'
  | 'city_night'
  | 'chart_growth'
  | 'space_cosmos'
  | 'nature_sunrise'
  | 'split_compare'
  | 'finale_cta';

export type CharacterMood =
  | 'excited'
  | 'thinking'
  | 'explaining'
  | 'warning'
  | 'celebrating';

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface AgentProfile {
  id: AgentId;
  name: string;
  vendor: string;
  roleSummary: string;
  accentHex: string;
  enabled: boolean;
  customInstruction: string;
}

export interface TaskDefinition {
  id: TaskId;
  label: string;
  shortLabel: string;
  description: string;
  defaultAgent: AgentId;
}

export interface OrchestrationPlan {
  executiveSummary: string;
  contentAngle: string;
  targetAudience: string;
  hookStrategy: string;
  taskDirectives: Array<{
    taskId: TaskId;
    agentId: AgentId;
    directive: string;
    deliverable: string;
  }>;
}

export interface VideoIdea {
  title: string;
  hook: string;
  whyItWorks: string;
}

export interface AnimationScene {
  id: string;
  sceneNumber: number;
  visualTitle: string;
  narration: string;
  onScreenText: string;
  sceneType: SceneType;
  characterMood: CharacterMood;
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  durationSec: number;
  cameraMotion: 'zoom_in' | 'pan_right' | 'pan_left' | 'zoom_out' | 'static';
  visualNote: string;
}

export interface IdeasAndScriptResult {
  ideas: VideoIdea[];
  selectedIdeaIndex: number;
  scriptTitle: string;
  qualityImprovements: string[];
  scenes: AnimationScene[];
  fullNarration: string;
}

export interface ThumbnailSpec {
  headline: string;
  subline: string;
  kicker: string;
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  textColor: string;
  motif: 'rocket' | 'bolt' | 'chart' | 'bulb' | 'shield' | 'star' | 'compass';
  imagePrompt: string;
}

export interface SceneVisualEnhancement {
  sceneNumber: number;
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  lightingMood: string;
  artDirection: string;
}

export interface VisualsResult {
  styleTheme: string;
  thumbnail: ThumbnailSpec;
  sceneEnhancements: SceneVisualEnhancement[];
}

export interface SeoPackResult {
  titles: string[];
  recommendedTitleIndex: number;
  description: string;
  tags: string[];
  hashtags: string[];
  pinnedComment: string;
  category: string;
  bestUploadTime: {
    recommendedWindow: string;
    timezone: string;
    exactHourLabel: string;
    reason: string;
    backupWindow: string;
  };
  firstHourChecklist: string[];
}

export interface QaIssue {
  severity: 'high' | 'medium' | 'low';
  area: string;
  issue: string;
  fix: string;
}

export interface QaReviewResult {
  readinessStatus: 'ready' | 'needs_polish';
  summary: string;
  strengths: string[];
  issues: QaIssue[];
  finalVerdict: string;
}

export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface VoiceoverResult {
  audioBase64: string;
  mimeType: string;
  voice: VoiceName;
  language: string;
  srtText: string;
  cues: SrtCue[];
  estimatedDurationSec: number;
}

export interface VideoProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  topic: string;
  language: 'bn-BD' | 'en-US' | 'hi-IN';
  durationTargetSec: number;
  styleNote: string;
  voice: VoiceName;
  roleMap: Record<TaskId, AgentId>;
  orchestration?: OrchestrationPlan;
  ideasScript?: IdeasAndScriptResult;
  visuals?: VisualsResult;
  seo?: SeoPackResult;
  qa?: QaReviewResult;
  voiceover?: VoiceoverResult;
}

export type StepStatus = 'idle' | 'running' | 'done' | 'error';

export type NavSection = 'studio' | 'team' | 'animator' | 'upload' | 'projects';

export const DEFAULT_AGENTS: AgentProfile[] = [
  {
    id: 'muse',
    name: 'Muse AI',
    vendor: 'Orchestrator & Voice',
    roleSummary: 'সকল এআইকে কাজ বুঝিয়ে দেয়, ভয়েজওভার ও SRT সাবটাইটেল তৈরি করে।',
    accentHex: '#2563EB',
    enabled: true,
    customInstruction: 'পরিষ্কার বাংলায় সবাইকে কাজের স্পষ্ট নির্দেশ দাও এবং স্বাভাবিক উচ্চারণের ভয়েজওভার তৈরি করো।',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    vendor: 'Ideas & Quality',
    roleSummary: 'ভাইরাল ভিডিও আইডিয়া খুঁজে আনে এবং স্ক্রিপ্ট ও কোয়ালিটি উন্নত করে।',
    accentHex: '#0F766E',
    enabled: true,
    customInstruction: 'প্রথম ৫ সেকেন্ডে শক্তিশালী হুক রাখো ও সহজ আকর্ষণীয় ভাষায় স্ক্রিপ্ট সাজাও।',
  },
  {
    id: 'claude',
    name: 'Claude',
    vendor: '2D Animation & Render',
    roleSummary: 'আইডিয়া অনুযায়ী ২ডি অ্যানিমেশন তৈরি করে ও ভয়েজ+SRT সহ ভিডিও রেন্ডার করে।',
    accentHex: '#C2410C',
    enabled: true,
    customInstruction: 'প্রতিটি দৃশ্য ভিজ্যুয়ালি পরিষ্কার, ছন্দময় এবং সহজে বোঝা যায় এমন রাখো।',
  },
  {
    id: 'flow',
    name: 'Flow AI',
    vendor: 'Images & Thumbnail',
    roleSummary: 'প্রয়োজনীয় সিন কালার, আর্ট ডিরেকশন এবং হাই-CTR থাম্বনেইল তৈরি করে।',
    accentHex: '#7C3AED',
    enabled: true,
    customInstruction: 'কম টেক্সটে বড় ও পরিষ্কার থাম্বনেইল এবং উজ্জ্বল কনট্রাস্ট কালার ব্যবহার করো।',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'SEO & Upload Timing',
    roleSummary: 'টাইটেল, ডেসক্রিপশন, ট্যাগ, হ্যাশট্যাগ এবং আজকে আপলোডের সেরা সময় বলে দেয়।',
    accentHex: '#1D4ED8',
    enabled: true,
    customInstruction: 'সার্চ-ফ্রেন্ডলি বাংলা ও ইংরেজি কীওয়ার্ড মিশিয়ে বাস্তবসম্মত আপলোড সময় প্রস্তাব করো।',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    vendor: 'Quality Assurance',
    roleSummary: 'ভিডিও স্ক্রিপ্ট, সিন, ও এসইও খুঁটিয়ে দেখে কোথাও সমস্যা আছে কিনা জানায়।',
    accentHex: '#0369A1',
    enabled: true,
    customInstruction: 'ভুল তথ্য, দুর্বল হুক, বোরিং অংশ এবং ইউটিউব পলিসি ঝুঁকি নির্ভীকভাবে চিহ্নিত করো।',
  },
  {
    id: 'studio',
    name: 'Google AI Studio',
    vendor: 'Core Engine',
    roleSummary: 'সবগুলো ওয়ার্কফ্লো ও লাইভ মডেল এক্সিকিউশন একসাথে সমন্বয় করে।',
    accentHex: '#334155',
    enabled: true,
    customInstruction: 'স্থিতিশীল ও দ্রুত আউটপুট নিশ্চিত করতে প্রতিটি ধাপের ডেটা ফরম্যাট যাচাই করো।',
  },
];

export const TASK_DEFINITIONS: TaskDefinition[] = [
  {
    id: 'orchestrate',
    label: 'টাস্ক সমন্বয় ও পরিকল্পনা',
    shortLabel: 'সমন্বয়',
    description: 'সব এআইকে কাজের স্পষ্ট নির্দেশনা ও প্রোডাকশন রোডম্যাপ তৈরি',
    defaultAgent: 'muse',
  },
  {
    id: 'ideas_script',
    label: 'আইডিয়া ও স্ক্রিপ্ট উন্নয়ন',
    shortLabel: 'আইডিয়া ও স্ক্রিপ্ট',
    description: 'সেরা আইডিয়া নির্বাচন, কোয়ালিটি বৃদ্ধি ও দৃশ্যভিত্তিক স্ক্রিপ্ট লেখা',
    defaultAgent: 'chatgpt',
  },
  {
    id: 'visuals',
    label: 'ইমেজ ডিরেকশন ও থাম্বনেইল',
    shortLabel: 'ভিজ্যুয়াল',
    description: 'প্রতিটি সিনের কালার/আর্ট ডিরেকশন এবং হাই-CTR থাম্বনেইল ডিজাইন',
    defaultAgent: 'flow',
  },
  {
    id: 'animation',
    label: '২ডি অ্যানিমেশন ও রেন্ডার',
    shortLabel: '২ডি অ্যানিমেশন',
    description: 'সিন, ভয়েজওভার ও SRT জোড়া দিয়ে ডাউনলোডযোগ্য ভিডিও তৈরি',
    defaultAgent: 'claude',
  },
  {
    id: 'voice_srt',
    label: 'ভয়েজওভার ও SRT ফাইল',
    shortLabel: 'ভয়েজ ও SRT',
    description: 'স্বাভাবিক AI ভয়েজ অডিও (WAV) এবং টাইম-সিঙ্কড SRT সাবটাইটেল তৈরি',
    defaultAgent: 'muse',
  },
  {
    id: 'seo',
    label: 'SEO, ট্যাগ ও আপলোডের সময়',
    shortLabel: 'SEO ও সময়',
    description: 'টাইটেল, ডেসক্রিপশন, ট্যাগ, হ্যাশট্যাগ ও আজকে আপলোডের সেরা সময়',
    defaultAgent: 'gemini',
  },
  {
    id: 'qa',
    label: 'কোয়ালিটি চেক ও সমস্যা খোঁজা',
    shortLabel: 'রিভিউ (QA)',
    description: 'স্ক্রিপ্ট, সিন, ও এসইও পরীক্ষা করে ভুল ও উন্নতির পরামর্শ দেওয়া',
    defaultAgent: 'deepseek',
  },
];

export const DEFAULT_ROLE_MAP: Record<TaskId, AgentId> = {
  orchestrate: 'muse',
  ideas_script: 'chatgpt',
  visuals: 'flow',
  animation: 'claude',
  voice_srt: 'muse',
  seo: 'gemini',
  qa: 'deepseek',
};

export const VOICE_OPTIONS: Array<{ value: VoiceName; label: string; style: string }> = [
  { value: 'Kore', label: 'Kore — স্পষ্ট ও ভারসাম্যপূর্ণ', style: 'স্পষ্ট বর্ণনাকারী' },
  { value: 'Puck', label: 'Puck — উচ্ছ্বসিত ও প্রাণবন্ত', style: 'গল্পকার ও এনার্জেটিক' },
  { value: 'Charon', label: 'Charon — গম্ভীর ও তথ্যবহুল', style: 'ডকুমেন্টারি কণ্ঠ' },
  { value: 'Fenrir', label: 'Fenrir — শক্তিশালী ও ড্রামাটিক', style: 'ইতিহাস ও রহস্য' },
  { value: 'Zephyr', label: 'Zephyr — কোমল ও বন্ধুত্বপূর্ণ', style: 'টিউটোরিয়াল ও টিপস' },
];
