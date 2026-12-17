import React from 'react';
import { History } from 'lucide-react';
import { RECENT_DAYS } from '../hooks/useLog';

interface Props {
  historyFull: boolean;
  loadingHistory: boolean;
  onLoadFull: () => void;
}

/** "Showing the last 30 days · Load full history" bar for screens that summarise logs. */
export const HistoryNotice: React.FC<Props> = ({ historyFull, loadingHistory, onLoadFull }) => {
  if (historyFull) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm bg-gray-100 rounded-lg px-3 py-2">
      <span className="flex items-center gap-1.5 text-gray-600">
        <History className="w-4 h-4" />
        Showing the last {RECENT_DAYS} days.
      </span>
      <button
        type="button"
        onClick={onLoadFull}
        disabled={loadingHistory}
        className="font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
      >
        {loadingHistory ? 'Loading…' : 'Load full history'}
      </button>
    </div>
  );
};
