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
