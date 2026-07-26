import * as ScreenCapture from "expo-screen-capture";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

type ScreenCaptureSensitiveLevel = "none" | "capture-only" | "always";

let activeGlobalLevel: ScreenCaptureSensitiveLevel = "none";
let listenerInstalled = false;
let screenshotSubscription: ReturnType<
  typeof ScreenCapture.addScreenshotListener
> | null = null;
const pendingActiveListeners: Array<(recording: boolean) => void> = [];

function setSecureFlag(enabled: boolean) {
  if (Platform.OS === "web") return;
  try {
    if (enabled) {
      ScreenCapture.preventScreenCaptureAsync().catch(() => undefined);
    } else {
      ScreenCapture.allowScreenCaptureAsync().catch(() => undefined);
    }
  } catch {
    /* ignore — older RN versions may throw if not in foreground */
  }
}

async function ensureSubscription() {
  if (listenerInstalled) return;
  listenerInstalled = true;

  screenshotSubscription = ScreenCapture.addScreenshotListener(() => {
    pendingActiveListeners.forEach((fn) => fn(true));
    setTimeout(() => {
      pendingActiveListeners.forEach((fn) => fn(false));
    }, 1200);
  });
}

export function subscribeToCaptureChanges(
  listener: (isCapturingOrRecording: boolean) => void,
): () => void {
  pendingActiveListeners.push(listener);
  if (pendingActiveListeners.length === 1) {
    ensureSubscription();
  }
  return () => {
    const idx = pendingActiveListeners.indexOf(listener);
    if (idx >= 0) pendingActiveListeners.splice(idx, 1);
    if (pendingActiveListeners.length === 0 && screenshotSubscription) {
      screenshotSubscription.remove();
      screenshotSubscription = null;
      listenerInstalled = false;
    }
  };
}

export function setGlobalScreenCapturePolicy(
  level: ScreenCaptureSensitiveLevel,
) {
  if (level === activeGlobalLevel) return;
  activeGlobalLevel = level;
  setSecureFlag(level !== "none");
}

export function getGlobalScreenCapturePolicy() {
  return activeGlobalLevel;
}

export function useScreenGuard(options: {
  preventCapture?: boolean;
  onCaptureDetected?: () => void;
}): { isScreenCaptureActive: boolean } {
  const { preventCapture = false, onCaptureDetected } = options ?? {};
  const [isScreenCaptureActive, setIsScreenCaptureActive] = useState(false);
  const previousLevelRef = useRef<ScreenCaptureSensitiveLevel | null>(null);

  useEffect(() => {
    if (preventCapture && !previousLevelRef.current) {
      previousLevelRef.current = activeGlobalLevel;
      setGlobalScreenCapturePolicy("always");
    }
    return () => {
      if (previousLevelRef.current !== null) {
        setGlobalScreenCapturePolicy(previousLevelRef.current);
        previousLevelRef.current = null;
      }
    };
  }, [preventCapture]);

  useEffect(() => {
    return subscribeToCaptureChanges((active) => {
      setIsScreenCaptureActive(active);
      if (active) onCaptureDetected?.();
    });
  }, [onCaptureDetected]);

  return { isScreenCaptureActive };
}
