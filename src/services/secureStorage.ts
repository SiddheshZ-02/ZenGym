import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

type GetItem = (key: string) => Promise<string | null>;
type SetItem = (key: string, value: string) => Promise<void>;
type RemoveItem = (key: string) => Promise<void>;

export const secureStorage = {
  getItem: (async (key: string) => {
    if (Platform.OS === "web") {
      return typeof window === "undefined"
        ? null
        : window.localStorage.getItem(key);
    }

    try {
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      console.warn(`SecureStore getItem failed for key [${key}]:`, error);
      return null;
    }
  }) as GetItem,
  setItem: (async (key: string, value: string) => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(key, value);
      }
      return;
    }

    try {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED,
      });
    } catch (error) {
      console.warn(`SecureStore setItem failed for key [${key}]:`, error);
      throw error;
    }
  }) as SetItem,
  removeItem: (async (key: string) => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(key);
      }
      return;
    }

    try {
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.warn(`SecureStore removeItem failed for key [${key}]:`, error);
      throw error;
    }
  }) as RemoveItem,
};

export function createSecureJSONStorage<TState>() {
  return {
    getItem: async (name: string): Promise<TState | null> => {
      try {
        const raw = await secureStorage.getItem(name);
        if (!raw) return null;
        try {
          return JSON.parse(raw) as TState;
        } catch (parseErr) {
          console.warn(
            `Failed to parse secure JSON for key [${name}]:`,
            parseErr,
          );
          await secureStorage.removeItem(name);
          return null;
        }
      } catch {
        return null;
      }
    },
    setItem: async (name: string, value: TState): Promise<void> => {
      await secureStorage.setItem(name, JSON.stringify(value));
    },
    removeItem: async (name: string): Promise<void> => {
      await secureStorage.removeItem(name);
    },
  };
}
