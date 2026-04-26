import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { formatRelativeTime } from '../../../src/utils/formatRelativeTime';

describe('formatRelativeTime', () => {
  const NOW = new Date('2026-04-17T12:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const toDateString = (date: Date) =>
    date.toISOString().replace('Z', '').replace('T', 'T').slice(0, 19);

  it('returns "just now" for 0 seconds ago', () => {
    const input = toDateString(new Date(NOW.getTime()));
    expect(formatRelativeTime(input)).toBe('just now');
  });

  it('returns "just now" for 30 seconds ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 30_000));
    expect(formatRelativeTime(input)).toBe('just now');
  });

  it('returns "just now" for 59 seconds ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 59_000));
    expect(formatRelativeTime(input)).toBe('just now');
  });

  it('returns "1m ago" for exactly 60 seconds ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 60_000));
    expect(formatRelativeTime(input)).toBe('1m ago');
  });

  it('returns "30m ago" for 30 minutes ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 30 * 60_000));
    expect(formatRelativeTime(input)).toBe('30m ago');
  });

  it('returns "59m ago" for 59 minutes ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 59 * 60_000));
    expect(formatRelativeTime(input)).toBe('59m ago');
  });

  it('returns "1h ago" for exactly 60 minutes ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 60 * 60_000));
    expect(formatRelativeTime(input)).toBe('1h ago');
  });

  it('returns "5h ago" for 5 hours ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 5 * 3600_000));
    expect(formatRelativeTime(input)).toBe('5h ago');
  });

  it('returns "23h ago" for 23 hours ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 23 * 3600_000));
    expect(formatRelativeTime(input)).toBe('23h ago');
  });

  it('returns "yesterday" for exactly 24 hours ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 24 * 3600_000));
    expect(formatRelativeTime(input)).toBe('yesterday');
  });

  it('returns "3d ago" for 3 days ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 3 * 86400_000));
    expect(formatRelativeTime(input)).toBe('3d ago');
  });

  it('returns "6d ago" for 6 days ago', () => {
    const input = toDateString(new Date(NOW.getTime() - 6 * 86400_000));
    expect(formatRelativeTime(input)).toBe('6d ago');
  });

  it('returns locale date string for exactly 7 days ago', () => {
    const sevenDaysAgo = new Date(NOW.getTime() - 7 * 86400_000);
    const input = toDateString(sevenDaysAgo);
    const result = formatRelativeTime(input);
    expect(result).toBe(new Date(sevenDaysAgo.getTime() + 0).toLocaleDateString());
  });

  it('returns locale date string for 30 days ago', () => {
    const thirtyDaysAgo = new Date(NOW.getTime() - 30 * 86400_000);
    const input = toDateString(thirtyDaysAgo);
    expect(formatRelativeTime(input)).toBe(thirtyDaysAgo.toLocaleDateString());
  });
});
