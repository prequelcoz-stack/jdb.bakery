import { useEffect, useState } from 'react';
import { JdebLogo } from './JdebLogo';

export function LoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(false), 680);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#2C1A12] pointer-events-none animate-loader-fade"
    >
      <JdebLogo variant="light" size="lg" />
      <p className="mt-4 font-display text-lg tracking-wide text-[#FAF6F0]">
        JDB Bakery and Fruits Stall
      </p>
    </div>
  );
}
