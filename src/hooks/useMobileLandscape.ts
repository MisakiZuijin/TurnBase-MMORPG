import { useEffect, useState } from 'react';

export interface MobileLayoutState {
  /** True on phones/tablets with touch input or compact landscape screens */
  isMobileTouch: boolean;
  /** True when mobile device is currently held vertically (portrait) */
  isPortrait: boolean;
  /** True when viewport height is compact (typical phone landscape <= 540px) */
  isCompactLandscape: boolean;
  viewportW: number;
  viewportH: number;
}

function readMobileState(): MobileLayoutState {
  if (typeof window === 'undefined') {
    return {
      isMobileTouch: false,
      isPortrait: false,
      isCompactLandscape: false,
      viewportW: 1280,
      viewportH: 720,
    };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);

  // Treat as mobile touch device when coarse pointer / touch points on phone or compact tablet size
  const isMobileTouch =
    (hasCoarsePointer && shortSide <= 768) ||
    (maxTouch > 0 && shortSide <= 620 && longSide <= 1180) ||
    shortSide <= 500;

  const isPortrait = isMobileTouch && h > w * 1.05;
  const isCompactLandscape = isMobileTouch && w >= h && h <= 540;

  return {
    isMobileTouch,
    isPortrait,
    isCompactLandscape,
    viewportW: w,
    viewportH: h,
  };
}

export function useMobileLandscape(): MobileLayoutState {
  const [state, setState] = useState<MobileLayoutState>(() => readMobileState());

  useEffect(() => {
    const update = () => setState(readMobileState());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', update);
    }
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', update);
      }
    };
  }, []);

  return state;
}

/**
 * Best-effort request for fullscreen + landscape orientation lock on mobile browsers
 * (works on Android Chrome/Edge; gracefully no-ops on iOS Safari).
 */
export async function requestMobileLandscapeFullscreen(): Promise<void> {
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen may be unavailable or blocked on iOS Safari — continue gracefully
  }
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock requires fullscreen or supported mobile browser
  }
}
