import { isSigninEnabledForProvider } from '@graffiti/lib/constants/auth';
import { defineHandler, defineHead } from 'void';

export const head = defineHead(() => ({ title: 'Forgot Password' }));

export const loader = defineHandler((c) => {
  if (!isSigninEnabledForProvider('email')) {
    return c.redirect('/signin');
  }

  return {};
});
