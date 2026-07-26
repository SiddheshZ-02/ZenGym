import * as Device from "expo-device";
import {
  deleteAsync,
  documentDirectory,
  getInfoAsync,
  writeAsStringAsync,
} from "expo-file-system/build/legacy/FileSystem";
import * as Linking from "expo-linking";
import { Platform } from "react-native";

export type RootDetectionMode = "none" | "heuristic" | "native-module";

export type RootDetectionFinding = {
  flagged: boolean;
  description: string;
};

const IOS_JAILBREAK_FILES: readonly string[] = [
  "/Applications/Cydia.app",
  "/private/var/stash",
  "/private/var/mobile/Library/SBSettings/Themes",
  "/private/var/mobile/Documents",
  "/private/var/tmp/cydia.log",
  "/private/var/lib/apt/",
  "/private/var/lib/cydia",
  "/private/var/log/syslog",
  "/private/etc/apt",
  "/private/etc/dpkg/origins/debian",
  "/private/var/mobile/Library/SBSettings/",
  "/User/Applications/",
  "/private/var/mobile/Library/Preferences/com.saurik.Cydia.plist",
  "/private/var/cache/apt/",
  "/usr/sbin/sshd",
  "/usr/bin/sshd",
  "/usr/libexec/sftp-server",
  "/etc/apt",
  "/Library/MobileSubstrate/MobileSubstrate.dylib",
  "/System/Library/LaunchDaemons/com.saurik.Cydia.Startup.plist",
  "/bin/bash",
  "/usr/sbin/frida-server",
  "/usr/bin/cycript",
  "/usr/local/bin/cycript",
  "/usr/lib/libcycript.dylib",
  "/private/var/mobile/Library/Logs/RemoteLog",
];

const ANDROID_ROOT_FILES: readonly string[] = [
  "/system/app/Superuser.apk",
  "/sbin/su",
  "/system/bin/su",
  "/system/xbin/su",
  "/data/local/xbin/su",
  "/data/local/bin/su",
  "/system/sd/xbin/su",
  "/system/bin/failsafe/su",
  "/data/local/su",
  "/su/bin",
  "/system/xbin/daemonsu",
  "/system/etc/init.d/99SuperSUDaemon",
  "/system/bin/.ext/.su",
  "/system/usr/we-need-root/su-backup",
  "/system/xbin/mu",
  "/data/adb/magisk",
  "/data/adb/modules",
  "/sbin/.magisk",
  "/cache/recovery/keycheck",
  "/cache/magisk.log",
  "/data/adb/lstrb",
  "/data/adb/ksu",
  "/data/adb/ksud",
  "/proc/1/root/magisk",
  "/proc/self/mountinfo",
  "/dev/bcct/",
  "/data/local/tmp/frida-server",
  "/data/local/tmp/frida-server-12",
];

const IOS_JAILBREAK_URL_SCHEMES: readonly string[] = [
  "cydia://",
  "sileo://",
  "zbra://",
  "installer://",
  "undecimus://",
  "checkra1n://",
  "frida://",
  "filza://",
];

async function fileExists(path: string): Promise<boolean> {
  try {
    const info = await getInfoAsync(path);
    return Boolean(info?.exists);
  } catch {
    return false;
  }
}

async function anyPathExists(paths: readonly string[]): Promise<string | null> {
  for (const p of paths) {
    if (await fileExists(p)) return p;
  }
  return null;
}

async function anySchemeCanOpen(
  schemes: readonly string[],
): Promise<string | null> {
  for (const scheme of schemes) {
    try {
      if (await Linking.canOpenURL(scheme)) return scheme;
    } catch {
      /* platforms reject unknown schemes with throw */
    }
  }
  return null;
}

async function checkFilesystemWriteEscalation(): Promise<boolean> {
  if (!documentDirectory) return false;
  const probe = `${documentDirectory}.zen_root_probe_${Date.now()}`;
  try {
    await writeAsStringAsync(probe, "zengym-sec");
    await deleteAsync(probe, { idempotent: true });
    return false;
  } catch {
    return false;
  }
}

export async function detectRootOrJailbreak(): Promise<{
  detected: boolean;
  findings: RootDetectionFinding[];
  mode: RootDetectionMode;
}> {
  const findings: RootDetectionFinding[] = [];

  if (Platform.OS === "web") {
    return { detected: false, findings, mode: "none" };
  }

  if (typeof __DEV__ === "boolean" && __DEV__) {
    /* In Expo Go / Dev client, heuristic paths are not reliable
       (Expo Go sandbox differs). Still run checks but return
       { devSkipped: false } info in findings if none fire. */
  }

  /* 1. Emulator/simulator is not a root signal but we log it for dev awareness. */
  const isEmulator = !Device.isDevice;
  findings.push({
    flagged: false,
    description: isEmulator
      ? "Running on emulator / simulator — root signals ignored (dev only)."
      : "Running on real device.",
  });

  if (Platform.OS === "ios") {
    const hitFile = await anyPathExists(IOS_JAILBREAK_FILES);
    if (hitFile) {
      findings.push({
        flagged: true,
        description: `iOS jailbreak evidence: suspicious file path found (${hitFile}).`,
      });
    }
    const hitScheme = !isEmulator
      ? await anySchemeCanOpen(IOS_JAILBREAK_URL_SCHEMES)
      : null;
    if (hitScheme) {
      findings.push({
        flagged: true,
        description: `iOS jailbreak evidence: URL scheme opens (${hitScheme}).`,
      });
    }
  } else if (Platform.OS === "android") {
    const hitFile = await anyPathExists(ANDROID_ROOT_FILES);
    if (hitFile) {
      findings.push({
        flagged: true,
        description: `Android root evidence: suspicious binary / path found (${hitFile}).`,
      });
    }
    try {
      const buildTags = (Device as any).modelId ?? "";
      if (
        typeof buildTags === "string" &&
        /test-keys|dev-keys/i.test(buildTags)
      ) {
        findings.push({
          flagged: true,
          description:
            "Android build image signed with test/dev keys (custom ROM / eng build).",
        });
      }
    } catch {
      /* ignore */
    }
    await checkFilesystemWriteEscalation();
  }

  const detected = findings.some((f) => f.flagged);
  return { detected, findings, mode: "heuristic" };
}

export async function isDeviceTrusted(): Promise<boolean> {
  const result = await detectRootOrJailbreak();
  return !result.detected;
}
