import { useEffect, useState } from 'react';

export function useDeferredMount(active = true): boolean {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!active) {
      setIsReady(false);
      return undefined;
    }
    const frameId = requestAnimationFrame(() => {
      setIsReady(true);
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [active]);

  return active && isReady;
}
