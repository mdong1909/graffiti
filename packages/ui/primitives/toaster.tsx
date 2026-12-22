import '@mantine/notifications/styles.layer.css';

import { Notifications } from '@mantine/notifications';

// One toast at a time, as before: a newer one replaces the one on screen.
export const Toaster = () => <Notifications position="bottom-right" limit={1} zIndex={1100} />;
