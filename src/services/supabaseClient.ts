import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import "react-native-url-polyfill/auto";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Add them to your .env file.",
  );
}

export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-key",
  {
    auth: {
      storage: {
        getItem: async (key: string) => {
          if (Platform.OS === "web") {
            return typeof window === "undefined"
              ? null
              : window.localStorage.getItem(key);
          }
          return AsyncStorage.getItem(key);
        },
        setItem: async (key: string, value: string) => {
          if (Platform.OS === "web") {
            if (typeof window !== "undefined") {
              window.localStorage.setItem(key, value);
            }
            return;
          }
          await AsyncStorage.setItem(key, value);
        },
        removeItem: async (key: string) => {
          if (Platform.OS === "web") {
            if (typeof window !== "undefined") {
              window.localStorage.removeItem(key);
            }
            return;
          }
          await AsyncStorage.removeItem(key);
        },
      },
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
