import { useEffect } from 'react';
import { useNotifications } from '../context/NotificationContext';
import { registerNotificationHandler } from '../lib/notify';

export default function NotificationBridge() {
  const { addNotification } = useNotifications();

  useEffect(() => {
    registerNotificationHandler(addNotification);
  }, [addNotification]);

  return null;
}
