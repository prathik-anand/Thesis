import { describe, it, expect } from 'vitest';
import { duration, ease } from '../../../src/lib/motion';

describe('motion tokens', () => {
  it('exposes the four duration tokens in seconds', () => {
    expect(duration.fast).toBe(0.10);
    expect(duration.base).toBe(0.18);
    expect(duration.slow).toBe(0.28);
    expect(duration.page).toBe(0.48);
  });
  it('exposes three cubic-bezier easings and one soft-spring config', () => {
    expect(ease.standard).toEqual([0.4, 0, 0.2, 1]);
    expect(ease.decelerate).toEqual([0, 0, 0.2, 1]);
    expect(ease.anticipate).toEqual([0.6, -0.05, 0.5, 1.55]);
    expect(ease.springSoft).toEqual({ type: 'spring', stiffness: 220, damping: 28 });
  });
});
