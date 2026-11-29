import { ProjectStatus, TopicCategory } from '../core/api/models';

const CATEGORY_SHORT: Record<TopicCategory, string> = {
  PROGRAMMING_FUNDAMENTALS: 'Fundamentals',
  SOFTWARE_ARCHITECTURE: 'Architecture',
  SOFTWARE_CRAFTSMANSHIP: 'Craftsmanship',
  MODERN_DEVELOPMENT: 'Modern dev',
};

/** Compact label for the four content pillars, e.g. on topic cards. */
export function categoryLabel(category: TopicCategory | null): string {
  return category ? CATEGORY_SHORT[category] : 'Uncategorised';
}

/** Random key so a double-submitted request returns the same server-side job. */
export function newIdempotencyKey(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

const LABEL_OVERRIDES: Record<string, string> = {
  LONG_FORM: 'Long-form (16:9)',
  SHORT: 'Short (9:16)',
  MIXED: 'Mixed (animation + code + diagrams)',
};

/** 'SCRIPT_REVIEW' → 'Script review'. */
export function humanize(value: string): string {
  if (LABEL_OVERRIDES[value]) {
    return LABEL_OVERRIDES[value];
  }
  const words = value.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** 540 → '9 min', 570 → '9m 30s', 45 → '45s'. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return seconds === 0 ? `${minutes} min` : `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/** Narration pace used for planning (PLAN.md: ~950–1,100 words for 8 minutes). */
export const WORDS_PER_MINUTE = 130;

export function estimateSpokenWords(totalSeconds: number): number {
  return Math.round((totalSeconds / 60) * WORDS_PER_MINUTE);
}

/** Spoken words in a piece of narration (whitespace-separated, as the backend counts them). */
export function countWords(text: string | null | undefined): number {
  const trimmed = (text ?? '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Seconds of narration for a word count at the given pace. */
export function estimateSeconds(words: number, wordsPerMinute = WORDS_PER_MINUTE): number {
  return Math.round((words * 60) / wordsPerMinute);
}

export type StatusTone = 'neutral' | 'info' | 'warn' | 'success' | 'danger' | 'muted';

/** Mirrors the backend ProjectStatus groupings used by the dashboard. */
export function statusTone(status: ProjectStatus): StatusTone {
  switch (status) {
    case 'DRAFT':
      return 'neutral';
    case 'SCRIPT_REVIEW':
    case 'VIDEO_REVIEW':
    case 'REQUIRES_REVISION':
      return 'warn';
    case 'APPROVED':
    case 'EXPORTED':
      return 'success';
    case 'FAILED':
      return 'danger';
    case 'CANCELLED':
      return 'muted';
    default:
      return 'info';
  }
}
