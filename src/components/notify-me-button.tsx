"use client";

import { useState } from "react";

export function NotifyMeButton({ colorVar }: { colorVar: string }) {
  const [notified, setNotified] = useState(false);

  return (
    <button
      type="button"
      onClick={() => setNotified((v) => !v)}
      className="mt-2 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition-colors"
      style={{
        color: notified ? "#1a1a1a" : colorVar,
        background: notified ? colorVar : "transparent",
        border: `1px solid color-mix(in oklch, ${colorVar} 55%, transparent)`,
      }}
    >
      {notified ? "✓ Notified" : "Notify me"}
    </button>
  );
}
