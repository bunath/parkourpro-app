// Voile de compte a rebours 3-2-1 affiche au demarrage d'une competition,
// dans la fenetre principale comme dans la fenetre scores.

import { useEffect, useState } from "react";

export function CountdownOverlay({
  competName,
  onDone,
}: {
  competName: string;
  onDone: () => void;
}) {
  const [count, setCount] = useState(3);

  useEffect(() => {
    if (count === 0) {
      const timer = window.setTimeout(onDone, 600);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setCount((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [count, onDone]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/95">
      <p className="mb-4 text-lg text-zinc-400">{competName}</p>
      <p
        className="text-8xl font-black tracking-tight text-amber-400 tabular-nums"
        aria-live="polite"
      >
        {count === 0 ? "C'est parti !" : count}
      </p>
    </div>
  );
}
