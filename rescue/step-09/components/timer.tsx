"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Countdown. `left` comes from the server in seconds, so it doesn't matter if the phone's clock is wrong.
// It is only a picture: the database is what closes the voting.
export function Timer({ left, className = "" }: { left: number; className?: string }) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(left);

  useEffect(() => {
    const end = performance.now() + left * 1000;
    let ending: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      const now = Math.max(0, (end - performance.now()) / 1000);
      setRemaining(now);
      if (now > 0) return;
      clearInterval(tick);
      ending = setTimeout(() => router.refresh(), 400);
    }, 200);
    return () => {
      clearInterval(tick);
      clearTimeout(ending);
    };
  }, [left, router]);

  const s = Math.ceil(remaining);
  return <span className={`font-semibold tabular-nums ${className}`} role="timer">{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span>;
}
