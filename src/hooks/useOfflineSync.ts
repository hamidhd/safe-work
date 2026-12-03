import { useEffect, useState } from 'react';
import { healthApi } from '@/lib/api';

export const useOfflineSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount] = useState(0);

  const checkServer = async () => {
    try {
      const res = await healthApi.get();
      setIsOnline(Boolean(res?.ok));
    } catch {
      setIsOnline(false);
    }
  };

  useEffect(() => {
    checkServer();
    const updateOnlineStatus = () => {
      if (navigator.onLine) {
        checkServer();
      } else {
        setIsOnline(false);
      }
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    const interval = setInterval(checkServer, 30000);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      clearInterval(interval);
    };
  }, []);

  return {
    isOnline,
    pendingCount,
    syncNow: checkServer,
  };
};
