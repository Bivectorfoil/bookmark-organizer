import { fade } from 'svelte/transition';

/** Match the CSS surface entrance while accounting for changes to the system preference. */
export function fadeOut(node) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return fade(node, { duration: reduced ? 0 : 120, easing: t => 1 - (1 - t) ** 2 });
}
