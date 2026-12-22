import type { MantineColor } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';

type ToastVariant = 'default' | 'destructive' | 'neutral' | 'secondary' | 'warning';

type Toast = {
  title?: ReactNode;
  description?: ReactNode;
  variant?: ToastVariant;
  /** How long it stays, in milliseconds. */
  duration?: number;
  className?: string;
};

/**
 * Shows a toast through Mantine's notifications (`<Toaster />` draws them). The API is the one the
 * shadcn toast had, so its 140 callers stay as they are.
 */
const toast = ({ title, description, variant = 'default', duration = DEFAULT_DURATION, className }: Toast) => {
  const id = `toast-${++count}`;

  // One toast at a time, and the newest wins, as with the shadcn toaster. Mantine's `limit` would queue it.
  notifications.clean();

  notifications.show({
    id,
    // Mantine needs a message; a toast with only a title shows it as one.
    title: description ? title : undefined,
    message: description ?? title,
    color: COLORS[variant],
    autoClose: duration,
    className,
    // The E2E fixtures find toasts by this role (`fixtures/generic.ts`).
    role: 'status',
    closeButtonProps: { 'data-testid': 'toast-close', 'aria-label': 'Close' },
  });

  return {
    id,
    dismiss: () => notifications.hide(id),
  };
};

const useToast = () => ({
  toast,
  dismiss: (toastId?: string) => (toastId ? notifications.hide(toastId) : notifications.clean()),
});

export { useToast };

let count = 0;

// Radix's toast default, which callers that pass no duration were written against.
const DEFAULT_DURATION = 5000;

const COLORS: Record<ToastVariant, MantineColor | undefined> = {
  default: undefined,
  destructive: 'red',
  neutral: 'gray',
  secondary: 'blue',
  warning: 'yellow',
};
