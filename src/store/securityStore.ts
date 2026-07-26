import {
  detectRootOrJailbreak,
  type RootDetectionFinding,
} from "@/services/rootDetection";
import { createSecureJSONStorage } from "@/services/secureStorage";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "./authStore";

type TrustLevel = "checking" | "trusted" | "untrusted";

type SecurityState = {
  trustLevel: TrustLevel;
  findings: RootDetectionFinding[];
  userAcknowledged: boolean;
  lastCheckedAt: number | null;
  isRecordingOrScreenshot: boolean;
  verifyDeviceTrust: () => Promise<void>;
  acknowledgeDanger: () => void;
  setIsRecordingOrScreenshot: (active: boolean) => void;
  signOut: () => Promise<void>;
};

export const useRootTrustStore = create<SecurityState>()(
  persist(
    (set, get) => ({
      trustLevel: "checking",
      findings: [],
      userAcknowledged: false,
      lastCheckedAt: null,
      isRecordingOrScreenshot: false,

      async verifyDeviceTrust() {
        set({ trustLevel: "checking" });
        const result = await detectRootOrJailbreak();
        if (result.detected && useAuthStore.getState().session) {
          try {
            await useAuthStore.getState().signOut();
          } catch {
            // ignore sign-out failures while enforcing device trust
          }
        }
        set({
          trustLevel: result.detected ? "untrusted" : "trusted",
          findings: result.findings,
          lastCheckedAt: Date.now(),
          userAcknowledged: false,
        });
      },

      acknowledgeDanger() {
        set({ userAcknowledged: true });
      },

      setIsRecordingOrScreenshot(active: boolean) {
        set({ isRecordingOrScreenshot: active });
      },

      async signOut() {
        try {
          const { useAuthStore } =
            require("./authStore") as typeof import("./authStore");
          await useAuthStore.getState().signOut();
        } catch {
          /* signOut might not be available during initial render in Expo Go */
        } finally {
          set({ userAcknowledged: false });
        }
      },
    }),
    {
      name: "zen-security-store",
      storage: createSecureJSONStorage() as Parameters<
        typeof persist<SecurityState>
      >[1] extends { storage?: infer S }
        ? S
        : never,
      partialize: (state) =>
        ({
          userAcknowledged: state.userAcknowledged,
          lastCheckedAt: state.lastCheckedAt,
          trustLevel: state.trustLevel,
          findings: state.findings,
        }) as unknown as SecurityState,
    },
  ),
);
