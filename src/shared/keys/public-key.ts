import { getSetting } from '@/shared/db/settings';

/** The main public key. It is not secret, so it is readable without Face ID. */
export const getPublicKey = () => getSetting('public-key');
export const getDelegatePublicKey = (economy: string) => getSetting(`delegate-key:${economy}`);
