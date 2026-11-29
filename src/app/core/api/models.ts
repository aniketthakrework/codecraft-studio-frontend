/** Types mirroring the backend DTOs (com.algocraft.codecraft.dto.*). Keep in sync with the API. */

export const API_BASE = '/api/v1';

export const PROJECT_STATUSES = [
  'DRAFT',
  'RESEARCHING',
  'RESEARCH_READY',
  'SCRIPT_GENERATING',
  'SCRIPT_REVIEW',
  'SCRIPT_APPROVED',
  'ASSET_GENERATING',
  'VOICE_GENERATING',
  'READY_TO_RENDER',
  'RENDERING',
  'VIDEO_REVIEW',
  'APPROVED',
  'EXPORTED',
  'FAILED',
  'CANCELLED',
  'REQUIRES_REVISION',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const VIDEO_FORMATS = ['LONG_FORM', 'SHORT'] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

export const AUDIENCE_LEVELS = [
  'BEGINNER',
  'JUNIOR',
  'INTERMEDIATE',
  'SENIOR',
  'ARCHITECT',
] as const;
export type AudienceLevel = (typeof AUDIENCE_LEVELS)[number];

export const VISUAL_STYLES = [
  'MIXED',
  'ANIMATED_EXPLAINER',
  'CODE_DEMO',
  'ARCHITECTURE_DIAGRAM',
  'PRESENTER',
] as const;
export type VisualStyle = (typeof VISUAL_STYLES)[number];

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Channel {
  id: string;
  name: string;
  channelUrl: string | null;
  youtubeChannelId: string | null;
  description: string | null;
  defaultLanguage: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelRequest {
  name: string;
  channelUrl: string | null;
  youtubeChannelId: string | null;
  description: string | null;
  defaultLanguage: string;
  version?: number;
}

export interface Project {
  id: string;
  channelId: string;
  topicId: string | null;
  title: string;
  videoFormat: VideoFormat;
  targetDurationSeconds: number;
  language: string;
  audienceLevel: AudienceLevel;
  visualStyle: VisualStyle;
  status: ProjectStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectRequest {
  channelId: string;
  topicId?: string | null;
  title: string;
  videoFormat?: VideoFormat;
  targetDurationSeconds?: number;
  language?: string;
  audienceLevel?: AudienceLevel;
  visualStyle?: VisualStyle;
}

export interface UpdateProjectRequest {
  topicId: string | null;
  title: string;
  videoFormat: VideoFormat;
  targetDurationSeconds: number;
  language: string;
  audienceLevel: AudienceLevel;
  visualStyle: VisualStyle;
  version: number;
}

export interface DashboardSummary {
  totalProjects: number;
  drafts: number;
  inProduction: number;
  awaitingApproval: number;
  completed: number;
  failed: number;
  byStatus: Record<ProjectStatus, number>;
  recentProjects: Project[];
}

/** RFC 9457 problem detail as returned by GlobalExceptionHandler. */
export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
}

// ---------- Topics ----------

export const TOPIC_CATEGORIES = [
  'PROGRAMMING_FUNDAMENTALS',
  'SOFTWARE_ARCHITECTURE',
  'SOFTWARE_CRAFTSMANSHIP',
  'MODERN_DEVELOPMENT',
] as const;
export type TopicCategory = (typeof TOPIC_CATEGORIES)[number];

export const TOPIC_STATUSES = ['IDEA', 'SELECTED', 'ARCHIVED'] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];

export type TopicSource = 'AI' | 'MANUAL';

export interface Topic {
  id: string;
  title: string;
  /** One-sentence hook. */
  description: string | null;
  rationale: string | null;
  keyPoints: string[];
  category: TopicCategory | null;
  difficultyLevel: AudienceLevel | null;
  status: TopicStatus;
  source: TopicSource;
  generationJobId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateTopicsRequest {
  category?: TopicCategory | null;
  audienceLevel?: AudienceLevel | null;
  count?: number;
  focus?: string | null;
}

export interface CreateTopicRequest {
  title: string;
  description?: string | null;
  rationale?: string | null;
  keyPoints?: string[];
  category: TopicCategory;
  difficultyLevel: AudienceLevel;
}

// ---------- Jobs ----------

export const JOB_STATUSES = ['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export interface Job {
  id: string;
  projectId: string | null;
  type: string;
  status: JobStatus;
  progress: number;
  progressMessage: string | null;
  attempts: number;
  maxAttempts: number;
  cancelRequested: boolean;
  result: Record<string, unknown> | null;
  errorMessage: string | null;
  runAfter: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export function isTerminal(status: JobStatus): boolean {
  return status === 'SUCCEEDED' || status === 'FAILED' || status === 'CANCELLED';
}

// ---------- Research ----------

export type SourceType = 'OFFICIAL_DOCS' | 'SPECIFICATION' | 'SOURCE_CODE' | 'ARTICLE';
export type LinkStatus = 'UNCHECKED' | 'OK' | 'BROKEN' | 'BLOCKED';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type FactConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ResearchSource {
  id: string;
  url: string;
  title: string | null;
  sourceType: SourceType;
  origin: 'AI' | 'MANUAL';
  reason: string | null;
  linkStatus: LinkStatus;
  httpStatus: number | null;
  fetchedAt: string | null;
  excerptChars: number;
  factCount: number;
}

export interface ResearchFact {
  id: string;
  claim: string;
  explanation: string | null;
  confidence: FactConfidence;
  verificationStatus: VerificationStatus;
  reviewerNote: string | null;
  sourceId: string | null;
  kind: 'SOURCED' | 'AI_EXPLANATION';
  version: number;
}

export interface Research {
  projectId: string;
  projectStatus: ProjectStatus;
  summary: string | null;
  outline: string[];
  completedAt: string | null;
  activeJobId: string | null;
  counts: {
    pending: number;
    verified: number;
    rejected: number;
    sourced: number;
    aiExplanations: number;
  };
  sources: ResearchSource[];
  facts: ResearchFact[];
}

export interface AddSourceRequest {
  url: string;
  title?: string | null;
  sourceType?: SourceType | null;
  reason?: string | null;
}

// ---------- AI usage ----------

export interface AiUsage {
  month: string;
  provider: string;
  model: string;
  spentUsd: number;
  spentInr: number;
  budgetInr: number;
  remainingInr: number;
  operations: {
    provider: string;
    operation: string;
    calls: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
  }[];
}

// ---------- Script ----------

export type ScriptStatus = 'DRAFT' | 'APPROVED';
export type ScriptOrigin = 'GENERATED' | 'SECTION_REGENERATED' | 'EDITED' | 'RESTORED';
export type ScriptSectionKind =
  'HOOK' | 'INTRODUCTION' | 'EXPLANATION' | 'EXAMPLE' | 'USE_CASE' | 'SUMMARY';

export const SCRIPT_SECTION_KINDS: ScriptSectionKind[] = [
  'HOOK',
  'INTRODUCTION',
  'EXPLANATION',
  'EXAMPLE',
  'USE_CASE',
  'SUMMARY',
];

export interface ScriptSection {
  kind: ScriptSectionKind;
  heading: string;
  narration: string;
  factIds: string[];
  wordCount: number;
  estimatedSeconds: number;
}

export interface ScriptVersion {
  id: string;
  versionNumber: number;
  status: ScriptStatus;
  origin: ScriptOrigin;
  title: string;
  sections: ScriptSection[];
  wordCount: number;
  estimatedSeconds: number;
  basedOnVersion: number | null;
  changeNote: string | null;
  generationJobId: string | null;
  generationMetadata: Record<string, unknown>;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ScriptVersionSummary {
  versionNumber: number;
  status: ScriptStatus;
  origin: ScriptOrigin;
  wordCount: number;
  changeNote: string | null;
  createdAt: string;
}

export interface ScriptFactRef {
  id: string;
  claim: string;
  verificationStatus: VerificationStatus;
  sourceId: string | null;
  /** 0-based indexes of the current version's sections citing this fact. */
  usedInSections: number[];
}

export interface ScriptView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  wordsPerMinute: number;
  targetWords: number;
  targetSeconds: number;
  verifiedFactCount: number;
  current: ScriptVersion | null;
  versions: ScriptVersionSummary[];
  facts: ScriptFactRef[];
}

export interface GenerateScriptRequest {
  /** 0-based section to rewrite; omit to (re)write the whole script. */
  sectionIndex?: number | null;
  instructions?: string | null;
}

export interface UpdateScriptRequest {
  version: number;
  title: string;
  sections: Pick<ScriptSection, 'kind' | 'heading' | 'narration' | 'factIds'>[];
  changeNote?: string | null;
}

// ---------- Scenes ----------

export type VisualType =
  'PRESENTER' | 'ANIMATION' | 'DIAGRAM' | 'CODE_DEMO' | 'IMAGE' | 'VIDEO_CLIP';
export const VISUAL_TYPES: VisualType[] = [
  'PRESENTER',
  'ANIMATION',
  'DIAGRAM',
  'CODE_DEMO',
  'IMAGE',
  'VIDEO_CLIP',
];
export type SceneStatus = 'PLANNED';

export interface Scene {
  id: string;
  sequenceNumber: number;
  /** 0-based script section the narration came from. */
  sectionIndex: number | null;
  title: string;
  narration: string;
  wordCount: number;
  durationSeconds: number;
  visualType: VisualType;
  visualPrompt: string;
  codeSnippet: string | null;
  codeLanguage: string | null;
  requiredAssets: string[];
  status: SceneStatus;
  edited: boolean;
  warnings: string[];
  version: number;
}

export interface ScenesView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  scriptVersion: number | null;
  scriptApproved: boolean;
  scriptWordCount: number;
  scenesFromVersion: number | null;
  /** The script has a newer version than the scenes were planned from. */
  stale: boolean;
  /** Why scenes cannot be (re)planned now; null when they can. */
  blockedReason: string | null;
  targetSeconds: number;
  totalSeconds: number;
  sceneWordCount: number;
  scenes: Scene[];
}

export interface UpdateSceneRequest {
  version: number;
  title: string;
  narration: string;
  visualType: VisualType;
  visualPrompt: string;
  codeSnippet: string | null;
  codeLanguage: string | null;
  requiredAssets: string[];
}

// ---------- Narration ----------

export interface VoiceSettings {
  stability: number;
  similarityBoost: number;
  style: number;
  speed: number;
  speakerBoost: boolean;
}

export interface VoiceProfile {
  id: string;
  name: string;
  voiceId: string | null;
  modelId: string | null;
  settings: VoiceSettings;
  isDefault: boolean;
  version: number;
}

export interface VoiceProfileRequest {
  name: string;
  voiceId: string | null;
  modelId: string | null;
  settings: VoiceSettings;
  makeDefault: boolean;
  version?: number;
}

export interface SceneAudioFile {
  assetId: string;
  url: string;
  mimeType: string;
  fileSize: number;
  durationMs: number | null;
  provider: string;
  voiceProfileId: string | null;
  voiceProfileName: string | null;
  /** Narration or voice changed since this file was made. */
  stale: boolean;
  createdAt: string;
}

export interface SceneAudio {
  sceneId: string;
  sequenceNumber: number;
  title: string;
  wordCount: number;
  estimatedSeconds: number;
  audio: SceneAudioFile | null;
}

export interface NarrationView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  provider: string;
  model: string;
  providerFree: boolean;
  blockedReason: string | null;
  profiles: VoiceProfile[];
  counts: { scenes: number; ready: number; stale: number; missing: number };
  totalDurationMs: number;
  estimatedSeconds: number;
  scenes: SceneAudio[];
}

export interface GenerateNarrationRequest {
  voiceProfileId?: string | null;
  sceneIds?: string[] | null;
  force?: boolean;
}

// ---------- Visuals ----------

export type VisualKind = 'CODE_CARD' | 'AI_DIAGRAM' | 'AI_ANIMATION' | 'AI_IMAGE' | 'PLACEHOLDER';

export interface VisualFrame {
  assetId: string;
  url: string;
  partIndex: number;
  /** When the frame appears, as a fraction of the scene. */
  atFraction: number;
  caption: string | null;
}

export interface SceneVisual {
  sceneId: string;
  sequenceNumber: number;
  title: string;
  visualType: VisualType;
  visualPrompt: string;
  kind: VisualKind | null;
  placeholder: boolean;
  stale: boolean;
  generatedAt: string | null;
  frames: VisualFrame[];
}

export interface VisualsView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  imageProvider: string;
  imageProviderFree: boolean;
  blockedReason: string | null;
  counts: { scenes: number; ready: number; stale: number; missing: number; placeholders: number };
  scenes: SceneVisual[];
}

// ---------- Render ----------

export interface RenderCheck {
  key: 'script' | 'scenes' | 'narration' | 'visuals' | 'ffmpeg' | 'job';
  label: string;
  ok: boolean;
  detail: string | null;
}

export interface RenderedVideo {
  assetId: string;
  url: string;
  subtitlesUrl: string | null;
  /** WebVTT version for the browser's video player. */
  subtitlesVttUrl: string | null;
  fileSize: number;
  durationMs: number;
  scenes: number;
  /** Narration or visuals changed after this render. */
  stale: boolean;
  renderedAt: string;
}

export interface RenderView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  ready: boolean;
  blockedReason: string | null;
  checklist: RenderCheck[];
  settings: {
    width: number;
    height: number;
    fps: number;
    subtitleTrack: boolean;
    sceneFadeSeconds: number;
  };
  music: Music | null;
  video: RenderedVideo | null;
}

export interface Music {
  assetId: string;
  url: string;
  originalName: string;
  license: string | null;
  /** Level under the narration before automatic ducking, 0–1. */
  volume: number;
  fileSize: number;
  uploadedAt: string;
}

// ---------- Thumbnail ----------

export interface ThumbnailCandidate {
  frameAssetId: string;
  url: string;
  sceneSequence: number;
  sceneTitle: string;
  kind: VisualKind | null;
}

export interface ThumbnailView {
  thumbnail: {
    assetId: string;
    url: string;
    text: string;
    frameAssetId: string | null;
    updatedAt: string;
  } | null;
  defaultText: string;
  candidates: ThumbnailCandidate[];
}

// ---------- YouTube metadata & export ----------

export interface YouTubeMetadata {
  title: string;
  titleOptions: string[];
  /** Body only; chapters, sources and hashtags are appended automatically. */
  description: string;
  tags: string[];
  hashtags: string[];
  includeChapters: boolean;
  includeSources: boolean;
  edited: boolean;
  updatedAt: string;
  version: number;
}

export interface MetadataView {
  projectId: string;
  activeJobId: string | null;
  metadata: YouTubeMetadata | null;
  chapters: { time: string; startMs: number; title: string }[];
  sources: { title: string; url: string }[];
  /** Exactly what goes into YouTube's description box. */
  fullDescription: string | null;
  warnings: string[];
}

export interface UpdateMetadataRequest {
  version: number;
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  includeChapters: boolean;
  includeSources: boolean;
}

export interface ExportView {
  projectId: string;
  projectStatus: ProjectStatus;
  activeJobId: string | null;
  ready: boolean;
  blockedReason: string | null;
  checklist: { key: string; label: string; ok: boolean; detail: string | null }[];
  latest: {
    id: string;
    /** Folder on this computer. */
    folder: string;
    files: { name: string; size: number; url: string }[];
    createdAt: string;
  } | null;
}
