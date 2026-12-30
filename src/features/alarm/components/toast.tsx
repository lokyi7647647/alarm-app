import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

const SHOW_MS = 3600;

export function useToast() {
  const [message, setMessage] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return {
    message,
    showToast: (text: string) => setMessage((last) => ({ id: (last?.id ?? 0) + 1, text })),
  };
}

type Props = { message: ReturnType<typeof useToast>['message']; top: number };

export function Toast({ message, top }: Props) {
  if (!message) return null;
  return (
    <Animated.View
      key={message.id}
      entering={FadeInDown.duration(200)}
      exiting={FadeOut.duration(150)}
      pointerEvents="none"
      style={[styles.toast, { top }]}>
      <Text accessibilityLiveRegion="polite" style={styles.text}>
        {message.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '90%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(6, 20, 34, 0.9)',
  },
  text: { fontSize: 15, fontWeight: '600', textAlign: 'center', color: '#FFFFFF' },
});
