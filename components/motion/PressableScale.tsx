import React, { useState } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { Motion, useNative, useReducedMotion } from './motion';

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Style for the outer touch area (e.g. flex: 1 so a card fills its grid cell). */
  outerStyle?: StyleProp<ViewStyle>;
  /** How far it shrinks while held (0.95–0.98 reads as "pressed" without feeling bouncy). */
  pressedScale?: number;
  children?: React.ReactNode;
};

/**
 * A Pressable that gently shrinks while held and springs back on release: the touch feedback
 * used by buttons and cards. Interruptible: a new press restarts from wherever it is.
 */
export function PressableScale({ style, outerStyle, pressedScale = Motion.pressScale, children, disabled, onPressIn, onPressOut, ...rest }: Props) {
  const reduced = useReducedMotion();
  const scale = useState(() => new Animated.Value(1))[0];
  const opacity = useState(() => new Animated.Value(1))[0];

  const animateTo = (s: number, o: number) => {
    if (reduced) { opacity.setValue(o); return; }
    Animated.parallel([
      Animated.spring(scale, { toValue: s, ...Motion.spring, useNativeDriver: useNative }),
      Animated.timing(opacity, { toValue: o, duration: Motion.duration.fast, useNativeDriver: useNative }),
    ]).start();
  };

  return (
    <Pressable
      {...rest}
      style={outerStyle}
      disabled={disabled}
      onPressIn={e => { animateTo(pressedScale, 0.9); onPressIn?.(e); }}
      onPressOut={e => { animateTo(1, 1); onPressOut?.(e); }}
    >
      <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
