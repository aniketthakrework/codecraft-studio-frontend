import {
  countWords,
  estimateSeconds,
  estimateSpokenWords,
  formatDuration,
  humanize,
  statusTone,
} from './format';

describe('format helpers', () => {
  it('humanizes enum values', () => {
    expect(humanize('SCRIPT_REVIEW')).toBe('Script review');
    expect(humanize('BEGINNER')).toBe('Beginner');
    expect(humanize('LONG_FORM')).toBe('Long-form (16:9)');
  });

  it('formats durations', () => {
    expect(formatDuration(540)).toBe('9 min');
    expect(formatDuration(570)).toBe('9m 30s');
    expect(formatDuration(65)).toBe('1m 05s');
    expect(formatDuration(45)).toBe('45s');
  });

  it('estimates spoken words at 130 wpm', () => {
    expect(estimateSpokenWords(480)).toBe(1040);
    expect(estimateSpokenWords(540)).toBe(1170);
  });

  it('maps statuses to the dashboard tones', () => {
    expect(statusTone('DRAFT')).toBe('neutral');
    expect(statusTone('RENDERING')).toBe('info');
    expect(statusTone('SCRIPT_REVIEW')).toBe('warn');
    expect(statusTone('EXPORTED')).toBe('success');
    expect(statusTone('FAILED')).toBe('danger');
    expect(statusTone('CANCELLED')).toBe('muted');
  });

  it('counts spoken words like the backend', () => {
    expect(countWords('  You call map dot\nput.  ')).toBe(5);
    expect(countWords('')).toBe(0);
    expect(countWords(null)).toBe(0);
    expect(estimateSeconds(130)).toBe(60);
  });
});
