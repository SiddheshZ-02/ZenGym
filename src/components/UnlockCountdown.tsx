import React, { useEffect, useState } from "react";
import { StyleProp, Text, TextStyle } from "react-native";

interface UnlockCountdownProps {
  expiresAt: number;
  onExpire: () => void;
  style?: StyleProp<TextStyle>;
  suffix?: string;
}

const getRemainingSeconds = (expiresAt: number) =>
  Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));

export default function UnlockCountdown({
  expiresAt,
  onExpire,
  style,
  suffix = "",
}: UnlockCountdownProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    getRemainingSeconds(expiresAt),
  );
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let expired = false;

    const updateCountdown = () => {
      const nextRemainingSeconds = getRemainingSeconds(expiresAt);
      setRemainingSeconds(nextRemainingSeconds);

      if (nextRemainingSeconds === 0 && !expired) {
        expired = true;
        if (interval) clearInterval(interval);
        onExpire();
      }
    };

    updateCountdown();
    if (expiresAt > Date.now()) {
      interval = setInterval(updateCountdown, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [expiresAt, onExpire]);

  if (remainingSeconds === 0) return null;

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return (
    <Text style={style}>
      {minutes}:{seconds.toString().padStart(2, "0")}
      {suffix}
    </Text>
  );
}
