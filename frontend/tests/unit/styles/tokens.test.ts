import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const tokensPath = path.resolve(__dirname, '../../../src/styles/tokens.css');
const tokens = readFileSync(tokensPath, 'utf-8');

describe('design tokens (The Brief)', () => {
  it('declares paper, ink, rule, and accent token families', () => {
    for (const name of [
      '--color-paper',
      '--color-paper-subtle',
      '--color-paper-raised',
      '--color-paper-overlay',
      '--color-ink',
      '--color-ink-secondary',
      '--color-ink-tertiary',
      '--color-ink-disabled',
      '--color-ink-inverse',
      '--color-rule-faint',
      '--color-rule',
      '--color-rule-strong',
      '--color-rule-focus',
      '--color-accent',
      '--color-accent-emphasis',
      '--color-accent-subtle',
    ]) {
      expect(tokens).toContain(`${name}:`);
    }
  });

  it('declares semantic color tokens (bull/bear/warn/info/neutral) with emphasis and subtle', () => {
    for (const family of ['bull', 'bear', 'warn', 'info', 'neutral']) {
      expect(tokens).toContain(`--color-${family}:`);
      expect(tokens).toContain(`--color-${family}-emphasis:`);
      expect(tokens).toContain(`--color-${family}-subtle:`);
    }
  });

  it('declares font, spacing, radius, elevation, and motion tokens', () => {
    for (const name of [
      '--font-serif',
      '--font-display',
      '--font-sans',
      '--font-mono',
      '--space-1',
      '--space-32',
      '--radius-xs',
      '--radius-full',
      '--elev-1',
      '--elev-4',
      '--dur-fast',
      '--dur-page',
      '--ease-standard',
      '--ease-anticipate',
    ]) {
      expect(tokens).toContain(`${name}:`);
    }
  });

  it('exposes a [data-theme="dark"] override that flips paper to dark and ink to bone', () => {
    expect(tokens).toMatch(/\[data-theme="dark"\]\s*\{/);
    const darkBlock = tokens.split('[data-theme="dark"]')[1];
    expect(darkBlock).toContain('--color-paper:');
    expect(darkBlock).toContain('--color-ink:');
  });

  it('zeroes motion durations under prefers-reduced-motion', () => {
    expect(tokens).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    const reducedMotionBlock = tokens.split('prefers-reduced-motion')[1];
    expect(reducedMotionBlock).toContain('--dur-fast: 0ms');
    expect(reducedMotionBlock).toContain('--dur-page: 0ms');
  });

  it('uses oklch color space exclusively for color tokens (no HSL or hex)', () => {
    const colorLines = tokens
      .split('\n')
      .filter((l) => /^\s*--color-/.test(l));
    expect(colorLines.length).toBeGreaterThan(20);
    for (const line of colorLines) {
      expect(line).toContain('oklch(');
    }
  });
});
