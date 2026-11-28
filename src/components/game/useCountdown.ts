"use client";

import { useEffect, useState } from "react";

export function useCountdown(deadline: number | undefined) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!deadline) return;
    let timer: number;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const remaining = deadline - time;
      if (remaining > 0) timer = window.setTimeout(tick, remaining % 1000 || 1000);
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [deadline]);

  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
}
