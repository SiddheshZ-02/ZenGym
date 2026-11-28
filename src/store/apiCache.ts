import AsyncStorage from "@react-native-async-storage/async-storage";

export interface ApiCacheEntry<T> {
  value: T;
  updatedAt: number;
}

const STORAGE_PREFIX = "@zengym/api-cache/";
const memoryCache = new Map<string, ApiCacheEntry<unknown>>();
const pendingRequests = new Map<string, Promise<unknown>>();

export function createApiCacheKey(...parts: string[]): string {
  return parts.map((part) => encodeURIComponent(part)).join(":");
}

export async function readApiCache<T>(
  key: string,
): Promise<ApiCacheEntry<T> | null> {
  const cached = memoryCache.get(key);
  if (cached) return cached as ApiCacheEntry<T>;

  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("value" in parsed) ||
      !("updatedAt" in parsed) ||
      typeof parsed.updatedAt !== "number"
    ) {
      await AsyncStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }

    const entry = parsed as ApiCacheEntry<T>;
    memoryCache.set(key, entry);
    return entry;
  } catch (error) {
    console.error("Failed to read API cache:", error);
    return null;
  }
}

export async function writeApiCache<T>(key: string, value: T): Promise<void> {
  const entry: ApiCacheEntry<T> = { value, updatedAt: Date.now() };
  memoryCache.set(key, entry);

  try {
    await AsyncStorage.setItem(
      `${STORAGE_PREFIX}${key}`,
      JSON.stringify(entry),
    );
  } catch (error) {
    console.error("Failed to persist API cache:", error);
  }
}

export function isApiCacheFresh(
  entry: ApiCacheEntry<unknown>,
  maxAgeMs: number,
): boolean {
  const age = Date.now() - entry.updatedAt;
  return age >= 0 && age < maxAgeMs;
}

export async function dedupeApiRequest<T>(
  key: string,
  request: () => Promise<T>,
): Promise<T> {
  const pending = pendingRequests.get(key);
  if (pending) return pending as Promise<T>;

  const currentRequest = Promise.resolve().then(request);
  pendingRequests.set(key, currentRequest);

  try {
    return await currentRequest;
  } finally {
    if (pendingRequests.get(key) === currentRequest) {
      pendingRequests.delete(key);
    }
  }
}

export async function clearUserApiCache(userId: string): Promise<void> {
  const userPrefix = createApiCacheKey("user", userId);
  const keyPrefix = `${userPrefix}:`;

  for (const key of memoryCache.keys()) {
    if (key.startsWith(keyPrefix)) memoryCache.delete(key);
  }

  try {
    const storagePrefix = `${STORAGE_PREFIX}${keyPrefix}`;
    const keys = await AsyncStorage.getAllKeys();
    const userKeys = keys.filter((key) => key.startsWith(storagePrefix));
    if (userKeys.length > 0) await AsyncStorage.multiRemove(userKeys);
  } catch (error) {
    console.error("Failed to clear user API cache:", error);
  }
}
