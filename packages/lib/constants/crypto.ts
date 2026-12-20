import { env } from '../utils/env';

export const GRAFFITI_ENCRYPTION_KEY = env('NEXT_PRIVATE_ENCRYPTION_KEY');

export const GRAFFITI_ENCRYPTION_SECONDARY_KEY = env('NEXT_PRIVATE_ENCRYPTION_SECONDARY_KEY');

// if (typeof window === 'undefined') {
//   if (!GRAFFITI_ENCRYPTION_KEY || !GRAFFITI_ENCRYPTION_SECONDARY_KEY) {
//     throw new Error('Missing GRAFFITI_ENCRYPTION_KEY or GRAFFITI_ENCRYPTION_SECONDARY_KEY keys');
//   }

//   if (GRAFFITI_ENCRYPTION_KEY === GRAFFITI_ENCRYPTION_SECONDARY_KEY) {
//     throw new Error(
//       'GRAFFITI_ENCRYPTION_KEY and GRAFFITI_ENCRYPTION_SECONDARY_KEY cannot be equal',
//     );
//   }
// }

// if (GRAFFITI_ENCRYPTION_KEY === 'CAFEBABE') {
//   console.warn('*********************************************************************');
//   console.warn('*');
//   console.warn('*');
//   console.warn('Please change the encryption key from the default value of "CAFEBABE"');
//   console.warn('*');
//   console.warn('*');
//   console.warn('*********************************************************************');
// }
