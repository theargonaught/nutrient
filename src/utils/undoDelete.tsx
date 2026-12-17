import { doc, writeBatch } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { db } from '../config/firebase';
import { syncWrite } from './firestoreWrite';

/** A document to delete, as loaded by a hook: `{ id, ...data }`. */
export interface Removable {
  collection: string;
  item: { id: string } & object;
}

const UNDO_MS = 5000;

/**
 * Delete documents immediately and show a 5-second "Removed. Undo" toast.
 * Undo writes the same documents back under the same ids, so anything that
 * references them (meal layout, logs) lines up again. Works offline: both
 * the delete and the restore go through the local cache first.
 */
export function removeWithUndo(docs: Removable[], what: string, onUndo?: () => void): void {
  const batch = writeBatch(db);
  for (const d of docs) batch.delete(doc(db, d.collection, d.item.id));
  syncWrite(batch.commit(), `Removing ${what}`);

  const undo = () => {
    const restore = writeBatch(db);
    for (const d of docs) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, ...data } = d.item;
      restore.set(doc(db, d.collection, d.item.id), data);
    }
    syncWrite(restore.commit(), `Restoring ${what}`);
    onUndo?.();
  };

  toast(
    (t) => (
      <span className="flex items-center gap-3 text-sm">
        <span>Removed.</span>
        <button
          type="button"
          onClick={() => {
            toast.dismiss(t.id);
            undo();
          }}
          className="font-semibold text-blue-600 hover:text-blue-700"
        >
          Undo
        </button>
      </span>
    ),
    { duration: UNDO_MS },
  );
}
