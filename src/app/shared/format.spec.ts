import { estimateSpokenWords, formatDuration, humanize, statusTone } from './format';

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

  it('estimates spoken words at 125 wpm', () => {
    expect(estimateSpokenWords(480)).toBe(1000);
    expect(estimateSpokenWords(540)).toBe(1125);
  });

  it('maps statuses to the dashboard tones', () => {
    expect(statusTone('DRAFT')).toBe('neutral');
    expect(statusTone('RENDERING')).toBe('info');
    expect(statusTone('SCRIPT_REVIEW')).toBe('warn');
    expect(statusTone('EXPORTED')).toBe('success');
    expect(statusTone('FAILED')).toBe('danger');
    expect(statusTone('CANCELLED')).toBe('muted');
  });
});
