import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withDelay, 
  Easing,
  runOnJS
} from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';

type Props = {
  onAnimationComplete: () => void;
};

export function AnimatedSplashScreen({ onAnimationComplete }: Props) {
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);

  useEffect(() => {
    // Hide the native splash screen as soon as this component mounts
    // This allows our Animated view to take over seamlessly
    SplashScreen.hideAsync().then(() => {
      // Start the animation
      scale.value = withDelay(
        150, 
        withTiming(1.5, { duration: 400, easing: Easing.out(Easing.ease) })
      );
      
      opacity.value = withDelay(
        250, 
        withTiming(0, { duration: 400, easing: Easing.out(Easing.ease) }, (finished) => {
          if (finished) {
            runOnJS(onAnimationComplete)();
          }
        })
      );
    });
  }, []);

  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      pointerEvents: opacity.value === 0 ? 'none' : 'auto',
    };
  });

  const animatedImageStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  return (
    <Animated.View style={[styles.container, animatedContainerStyle as any]}>
      <Animated.Image 
        source={require('../../assets/images/splash-icon.png')}
        style={[styles.image, animatedImageStyle]}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0B0B0D', // Match native splash background exactly
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  image: {
    width: 200,
    height: 200,
  }
});
