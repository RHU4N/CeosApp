import { useCallback } from 'react';

// Compatibility shim while screens are migrated away from the former TTS API.
// Accessibility announcements are provided by TalkBack and VoiceOver.
export function useTTS() {
  const noop = useCallback(() => {}, []);
  return { enabled: false, toggle: noop, speak: noop };
}
