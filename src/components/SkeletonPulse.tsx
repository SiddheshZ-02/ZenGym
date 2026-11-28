import React, { ReactNode, useEffect, useState } from "react";
import { Animated, StyleProp, ViewStyle } from "react-native";

interface SkeletonPulseProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const SkeletonPulse = ({ children, style }: SkeletonPulseProps) => {
  const [opacity] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 750,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      accessible
      accessibilityLabel="Loading content"
      accessibilityRole="progressbar"
      pointerEvents="none"
      style={[{ opacity }, style]}
    >
      {children}
    </Animated.View>
  );
};

export default SkeletonPulse;
