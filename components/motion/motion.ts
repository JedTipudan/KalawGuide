import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Easing, Platform } from 'react-native';

/**
 * Shared motion tokens, so every animation in KalawGuide has the same rhythm.
 *  • Enter: decelerate (ease-out). Exit: ~65% of the enter time, accelerate.
 *  • Lists: 40 ms between items, capped so long lists don't wait.
 *  • Press: springy scale to 0.97, released with a spring.
 *  • Only transform and opacity are animated, on the native driver where available.
 */
export const Motion = {
  duration: { fast: 140, base: 260, slow: 380 },
  exit: (enterMs: number) => Math.round(enterMs * 0.65),
  stagger: 40,
  maxStaggerItems: 8,
  distance: 14,
  pressScale: 0.97,
  easeOut: Easing.bezier(0.2, 0.8, 0.2, 1),
  easeIn: Easing.bezier(0.4, 0, 1, 1),
  spring: { speed: 28, bounciness: 6 },
} as const;

/** The native driver is not available on web; Animated falls back to JS there. */
export const useNative = Platform.OS !== 'web';

/**
 * Delay for item `index` in a staggered list. Only the first screenful is staggered; items further
 * down (mounted later while scrolling) appear without waiting.
 */
export function staggerDelay(index: number, base = 0): number {
  return index > Motion.maxStaggerItems ? base : base + Math.max(index, 0) * Motion.stagger;
}

// One shared Reduce Motion listener for the whole app (many cards use these hooks at once).
let reducedMotion = false;
let started = false;
const listeners = new Set<() => void>();
function setReduced(v: boolean) {
  if (v === reducedMotion) return;
  reducedMotion = v;
  listeners.forEach(l => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then(v => setReduced(!!v)).catch(() => {});
    AccessibilityInfo.addEventListener?.('reduceMotionChanged', v => setReduced(!!v));
  }
  return () => { listeners.delete(listener); };
}

/** True when the user turned on Reduce Motion (iOS/Android) or prefers-reduced-motion (web). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => reducedMotion, () => false);
}
