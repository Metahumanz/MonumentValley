const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => !!preference?.matches;
