import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, StyleSheet, View } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface SnowflakeConfig {
  id: number;
  startX: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
}

interface SnowfallOverlayProps {
  count?: number;
}

function Snowflake({ flake }: { flake: SnowflakeConfig }) {
  const fallAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      const loop = Animated.loop(
        Animated.timing(fallAnim, {
          toValue: 1,
          duration: flake.duration,
          useNativeDriver: true,
        })
      );
      loop.start();
    }, flake.delay);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
      fallAnim.stopAnimation();
    };
  }, [fallAnim, flake.delay, flake.duration]);

  const translateY = fallAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-20, SCREEN_HEIGHT + 20],
  });

  const translateX = fallAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, flake.drift, -flake.drift * 0.5],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flake,
        {
          left: flake.startX,
          width: flake.size,
          height: flake.size,
          borderRadius: flake.size / 2,
          opacity: flake.opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
}

export default function SnowfallOverlay({ count = 24 }: SnowfallOverlayProps) {
  const flakes = useMemo<SnowflakeConfig[]>(() => {
    return Array.from({ length: count }, (_, idx) => {
      const seed = (idx * 9301 + 49297) % 233280;
      const rand1 = seed / 233280;
      const rand2 = ((seed * 7 + 13) % 233280) / 233280;
      const rand3 = ((seed * 11 + 29) % 233280) / 233280;

      return {
        id: idx,
        startX: rand1 * SCREEN_WIDTH,
        size: 4 + Math.round(rand2 * 3),
        opacity: 0.35 + rand3 * 0.3,
        duration: 7500 + Math.round(rand2 * 5000),
        delay: Math.round(rand1 * 3500),
        drift: (rand3 - 0.5) * 28,
      };
    });
  }, [count]);

  return (
    <View style={styles.overlay} pointerEvents="none">
      {flakes.map((flake) => (
        <Snowflake key={flake.id} flake={flake} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 50,
  },
  flake: {
    position: 'absolute',
    top: 0,
    backgroundColor: 'rgba(147, 197, 253, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    shadowColor: '#60A5FA',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 2,
  },
});
