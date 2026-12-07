import { useCallback, useState } from 'react';
import { Animated } from 'react-native';
import { Motion, useNative, useReducedMotion } from './motion';

/**
 * A short sideways shake, used when a form is rejected (wrong password, locked account),
 * so the error is felt where the user is looking. Returns the style to apply and a trigger.
 */
export function useShake() {
  const reduced = useReducedMotion();
  const x = useState(() => new Animated.Value(0))[0];

  const shake = useCallback(() => {
    if (reduced) return;
    x.setValue(0);
    const step = (to: number) => Animated.timing(x, { toValue: to, duration: 45, easing: Motion.easeOut, useNativeDriver: useNative });
    Animated.sequence([step(10), step(-8), step(6), step(-4), step(0)]).start();
  }, [reduced, x]);

  return { shakeStyle: { transform: [{ translateX: x }] }, shake };
}
