import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useNative, useReducedMotion } from './motion';

/** Three dots that rise in turn: "Kiko is thinking". Static dots when Reduce Motion is on. */
export function TypingDots({ color, size = 7 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  const dots = useState(() => [0, 1, 2].map(() => new Animated.Value(0)))[0];

  useEffect(() => {
    if (reduced) return;
    const loops = dots.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 140),
      Animated.timing(v, { toValue: 1, duration: 280, useNativeDriver: useNative }),
      Animated.timing(v, { toValue: 0, duration: 280, useNativeDriver: useNative }),
      Animated.delay((2 - i) * 140),
    ])));
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [dots, reduced]);

  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dots.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            width: size, height: size, borderRadius: size / 2, backgroundColor: color,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.6] }) }],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 14 } });
