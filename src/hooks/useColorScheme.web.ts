import { useEffect, useSyncExternalStore } from "react";
import { useColorScheme as useRNColorScheme } from "react-native";

let hydrated = false;
const hydrationListeners = new Set<() => void>();

function subscribeToHydration(listener: () => void) {
  hydrationListeners.add(listener);
  return () => hydrationListeners.delete(listener);
}

function getHydrationSnapshot() {
  return hydrated;
}

function getServerHydrationSnapshot() {
  return false;
}

export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot,
  );

  useEffect(() => {
    if (hydrated) return;
    hydrated = true;
    hydrationListeners.forEach((listener) => listener());
  }, []);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return "light";
}
