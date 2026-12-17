import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/** Thin bar shown while the device is offline; changes still save locally and sync later. */
export const OfflineBanner: React.FC = () => {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  if (online) return null;
  return (
    <div
      role="status"
      className="print:hidden flex items-center justify-center gap-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-sm px-4 py-1.5"
    >
      <WifiOff className="w-4 h-4 flex-shrink-0" />
      You're offline. Changes are saved on this device and will sync when you reconnect.
    </div>
  );
};
