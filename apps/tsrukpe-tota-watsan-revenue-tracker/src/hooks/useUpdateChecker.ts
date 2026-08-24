import { useState, useEffect, useCallback, useRef } from 'react';

// Simple hash of a string
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return hash.toString(36);
}

const CHECK_INTERVAL = 60_000; // 60 seconds

export function useUpdateChecker() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const initialHash = useRef<string | null>(null);

  const checkForUpdate = useCallback(async () => {
    try {
      const res = await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } });
      if (!res.ok) return;
      const html = await res.text();
      // Extract script src tags — they contain the build hash
      const scripts = html.match(/<script[^>]+src="[^"]+"/g)?.join('') ?? '';
      const hash = simpleHash(scripts);

      if (initialHash.current === null) {
        initialHash.current = hash;
      } else if (hash !== initialHash.current) {
        setUpdateAvailable(true);
      }
    } catch {
      // Network error — ignore
    }
  }, []);

  useEffect(() => {
    // Capture initial hash
    checkForUpdate();
    const interval = setInterval(checkForUpdate, CHECK_INTERVAL);
    return () => clearInterval(interval);
  }, [checkForUpdate]);

  const doUpdate = useCallback(() => {
    window.location.reload();
  }, []);

  return { updateAvailable, doUpdate };
}
