import React, { useEffect, useState } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { Motion, useNative, useReducedMotion } from './motion';

interface Props {
  children: React.ReactNode;
  /** Wait before starting (use staggerDelay(index) in lists). */
  delay?: number;
  duration?: number;
  /** Where the content arrives from. 'up' = rises into place (the default). */
  from?: 'up' | 'down' | 'none';
  /** Start slightly smaller, for cards and panels that "settle". */
  scale?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Fades and slides its children into place once, when first shown. */
export function FadeIn({ children, delay = 0, duration = Motion.duration.base, from = 'up', scale = false, style }: Props) {
  const reduced = useReducedMotion();
  const progress = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 0 : duration,
      delay: reduced ? 0 : delay,
      easing: Motion.easeOut,
      useNativeDriver: useNative,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, delay, duration, reduced]);

  const offset = from === 'none' || reduced ? 0 : from === 'up' ? Motion.distance : -Motion.distance;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] });
  const transform = scale && !reduced
    ? [{ translateY }, { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }]
    : [{ translateY }];

  return (
    <Animated.View style={[style, { opacity: progress, transform }]}>
      {children}
    </Animated.View>
  );
}
