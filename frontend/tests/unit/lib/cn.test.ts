import { describe, it, expect } from 'vitest';
import { cn } from '../../../src/lib/cn';

describe('cn', () => {
  it('joins falsy-aware class names', () => {
    expect(cn('a', false && 'b', 'c')).toBe('a c');
  });
  it('resolves Tailwind conflicts (last wins)', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
  it('handles arrays and objects (clsx semantics)', () => {
    expect(cn(['a', { b: true, c: false }])).toBe('a b');
  });
});
