import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { BackHandler } from 'react-native';

// The stack keeps previous screens mounted. Only the focused screen handles Back.
export function useAndroidBack(handler: () => boolean) {
  const current = useRef(handler);
  current.current = handler;
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => current.current());
    return () => subscription.remove();
  }, []));
}
