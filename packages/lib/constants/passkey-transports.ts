import type { AuthenticatorTransportFuture } from '@simplewebauthn/server';

export const AUTHENTICATOR_TRANSPORTS = [
  'ble',
  'cable',
  'hybrid',
  'internal',
  'nfc',
  'smart-card',
  'usb',
] as const satisfies ReadonlyArray<AuthenticatorTransportFuture>;
