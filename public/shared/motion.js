// Feedback belongs to explicit actions, never to polling or list redraws.
const running = new WeakMap();
const motions = {
  cart: { duration: 240, frames: [
    { transform: 'scale(1)', offset: 0 },
    { transform: 'scale(.985, 1.035)', offset: .28 },
    { transform: 'scale(1.012, .99)', offset: .65 },
    { transform: 'scale(1)', offset: 1 }
  ] },
  notice: { duration: 180, frames: [
    { opacity: .5, transform: 'translateX(-50%) translateY(8px)' },
    { opacity: 1, transform: 'translateX(-50%) translateY(0)' }
  ] },
  dialog: { duration: 180, frames: [
    { opacity: .7, transform: 'translateY(8px) scale(.995)' },
    { opacity: 1, transform: 'translateY(0) scale(1)' }
  ] }
};

export function playFeedback(element, kind, env = globalThis) {
  const motion = motions[kind];
  if (!element || !motion || typeof element.animate !== 'function') return;
  running.get(element)?.cancel();
  // The visible state and status text still update when movement is disabled.
  if (env.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  running.set(element, element.animate(motion.frames, {
    duration: motion.duration, easing: 'cubic-bezier(.16, 1, .3, 1)'
  }));
}
