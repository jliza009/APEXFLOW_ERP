import toast from 'react-hot-toast';

type AddFn = (n: { title: string; message: string; type: 'success' | 'error' | 'info' }) => void;

let pushNotification: AddFn | null = null;

export function registerNotificationHandler(fn: AddFn) {
  pushNotification = fn;
}

function push(title: string, message: string, type: 'success' | 'error' | 'info') {
  pushNotification?.({ title, message, type });
}

export const notify = {
  success: (message: string, title = 'Success') => {
    toast.success(message);
    push(title, message, 'success');
  },
  error: (message: string, title = 'Error') => {
    toast.error(message);
    push(title, message, 'error');
  },
  info: (message: string, title = 'Info') => {
    toast(message);
    push(title, message, 'info');
  },
};
