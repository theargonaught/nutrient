import { collection, doc, DocumentReference } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { db } from '../config/firebase';

/**
 * Hand a Firestore write off to sync in the background.
 *
 * With the persistent local cache on, a write is applied locally (and
 * onSnapshot listeners fire) immediately; the returned promise only resolves
 * once the *server* acknowledges it — which never happens while offline.
 * Awaiting it would leave "Saving…" buttons spinning until reconnect, so
 * callers fire-and-forget through here and only hear back on a real failure
 * (e.g. a rules rejection).
 */
export function syncWrite(write: Promise<unknown>, what: string): void {
  write.catch((err: unknown) => {
    console.error(`${what} failed to sync`, err);
    const msg = err instanceof Error ? err.message : String(err);
    toast.error(`${what} failed to save: ${msg}`);
  });
}

/** A new document reference with a client-generated id (works offline, unlike awaiting addDoc). */
export function newDocRef(collectionPath: string): DocumentReference {
  return doc(collection(db, collectionPath));
}
