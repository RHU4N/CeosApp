import { AccessibilityInfo } from 'react-native';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

const storageKey = 'ceos_tts_enabled';
let enabled = false;
let restored = false;
const listeners = new Set();

function notify() { listeners.forEach((listener) => listener(enabled)); }

async function restore() {
  if (restored) return;
  restored = true;
  enabled = (await AsyncStorage.getItem(storageKey)) === 'true';
  notify();
}

export function useTTS() {
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);

  useEffect(() => {
    const listener = (value) => setIsEnabled(value);
    listeners.add(listener);
    restore().catch(() => {});
    return () => listeners.delete(listener);
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => active && setScreenReaderEnabled(value))
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setScreenReaderEnabled,
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (screenReaderEnabled) Speech.stop();
  }, [screenReaderEnabled]);

  async function toggle() {
    enabled = !enabled;
    await AsyncStorage.setItem(storageKey, String(enabled));
    notify();
    if (enabled && !screenReaderEnabled) Speech.speak('Leitor de voz ativado', { language: 'pt-BR' });
    else Speech.stop();
  }

  function speak(text) {
    if (enabled && !screenReaderEnabled) Speech.speak(String(text), { language: 'pt-BR' });
  }

  return { enabled: isEnabled, toggle, speak };
}
