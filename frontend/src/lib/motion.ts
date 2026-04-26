export const duration = {
  fast: 0.10,
  base: 0.18,
  slow: 0.28,
  page: 0.48,
} as const;

export const ease = {
  standard: [0.4, 0, 0.2, 1] as [number, number, number, number],
  decelerate: [0, 0, 0.2, 1] as [number, number, number, number],
  anticipate: [0.6, -0.05, 0.5, 1.55] as [number, number, number, number],
  springSoft: { type: 'spring' as const, stiffness: 220, damping: 28 },
} as const;
