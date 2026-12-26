"use client";

import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";

// Listens to the database's notices and reads the page again when something changes.
// The notice carries no data: anyone could send a fake one. It only says “look again”; the truth is read from the database.
export function Live({ channel, className = "text-stone-600" }: { channel: "room" | "screen"; className?: string }) {
  const router = useRouter();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let last = 0;
    let wait: ReturnType<typeof setTimeout> | undefined;
    // If a hundred notices arrive together, it reads only once per second. In the room, each phone waits a little differently.
    const read = () => {
      if (wait) return;
      const delay = Math.max(0, last + 1000 - Date.now()) + (channel === "room" ? Math.random() * 600 : 0);
      wait = setTimeout(() => {
        wait = undefined;
        last = Date.now();
        router.refresh();
      }, delay);
    };
    const ifVisible = () => {
      if (document.visibilityState === "visible") read();
    };

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const listener = supabase.channel(channel).on("broadcast", { event: "change" }, read).subscribe((status) => {
      setConnected(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") read();
    });
    // In case a notice is lost or the phone was locked.
    const backup = setInterval(ifVisible, 15_000);
    document.addEventListener("visibilitychange", ifVisible);
    return () => {
      clearTimeout(wait);
      clearInterval(backup);
      document.removeEventListener("visibilitychange", ifVisible);
      supabase.removeChannel(listener);
    };
  }, [channel, router]);

  return (
    <p className={`flex items-center gap-2 text-sm ${className}`} role="status">
      <span className={`size-2.5 rounded-full ${connected ? "bg-green-500" : "bg-amber-500"}`} aria-hidden />
      {connected ? "Live" : "Connecting…"}
    </p>
  );
}
