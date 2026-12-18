import { doc, writeBatch, Timestamp as FsTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from './firestoreWrite';
import { ImportPlan, PlannedDoc } from './importData';

const BATCH_SIZE = 400; // Firestore allows 500 writes per batch

/**
 * Write an import plan. Like every other write in the app it's applied to the
 * on-device cache at once and synced in the background, so it works offline.
 * Returns the number of logs/ingredients written.
 */
export function commitImport(plan: ImportPlan): number {
  const all: PlannedDoc[] = [...plan.newNutrients, ...plan.docs];
  const now = FsTimestamp.now();
  for (let i = 0; i < all.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const d of all.slice(i, i + BATCH_SIZE)) {
      const ref = d.id ? doc(db, d.collection, d.id) : newDocRef(d.collection);
      const data: Record<string, unknown> = { ...d.data, createdAt: now };
      if (data.timestamp instanceof Date) data.timestamp = FsTimestamp.fromDate(data.timestamp);
      if (d.collection === 'ingredients') data.updatedAt = now;
      batch.set(ref, data);
    }
    syncWrite(batch.commit(), `Import (part ${i / BATCH_SIZE + 1})`);
  }
  return plan.docs.length;
}
