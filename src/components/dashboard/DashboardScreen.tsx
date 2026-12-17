import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { Tracker } from '../../types';
import { useLog } from '../../hooks/useLog';
import { useTrackers, computeTrackerValue } from '../../hooks/useTrackers';
import { useAppStore } from '../../stores/appStore';
import { TrackerCard } from './TrackerCard';
import { WeightChart } from './WeightChart';
import { TrackerForm } from './TrackerForm';
import { DateRangePicker } from './DateRangePicker';
import { DateRange, rangeForPreset } from '../../utils/dateRange';
import { HistoryNotice } from '../HistoryNotice';

// ─── View state ────────────────────────────────────────────────────────────────

type View =
  | { type: 'dashboard' }
  | { type: 'add' }
  | { type: 'edit'; tracker: Tracker };

// ─── Component ─────────────────────────────────────────────────────────────────

export const DashboardScreen: React.FC = () => {
  const { weightUnit } = useAppStore();
  const { logs, isLoading: logsLoading, historyFull, loadedSince, loadingHistory, loadFullHistory } = useLog();
  const {
    trackers,
    isLoading: trackersLoading,
    serverConfirmed: trackersConfirmed,
    seedDefaults,
    addTracker,
    updateTracker,
    deleteTracker,
  } = useTrackers();

  const [view, setView] = useState<View>({ type: 'dashboard' });
  const [range, setRange] = useState<DateRange>(() => rangeForPreset('today'));

  // ── Seed default trackers exactly once (first visit) ──────────────────────
  const seededRef = useRef(false);
  useEffect(() => {
    if (trackersConfirmed && trackers.length === 0 && !seededRef.current) {
      seededRef.current = true;
      seedDefaults();
    }
  }, [trackersConfirmed, trackers.length, seedDefaults]);

  // A range reaching back past the recent window pulls in the full history.
  useEffect(() => {
    if (loadedSince && range.start < loadedSince) loadFullHistory();
  }, [range, loadedSince, loadFullHistory]);

  // ── Logs within the selected date range ────────────────────────────────────
  const rangeLogs = useMemo(
    () =>
      logs.filter((l) => {
        const t = l.timestamp.seconds * 1000;
        return t >= range.start.getTime() && t <= range.end.getTime();
      }),
    [logs, range],
  );

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleDelete = async (tracker: Tracker) => {
    if (confirm(`Remove "${tracker.label}" tracker?`)) {
      await deleteTracker(tracker.id);
    }
  };

  // ── Loading ───────────────────────────────────────────────────────────────

  if (logsLoading || trackersLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading dashboard…</p>
      </div>
    );
  }

  // ── Forms ─────────────────────────────────────────────────────────────────

  if (view.type === 'add') {
    return (
      <TrackerForm
        nextSortOrder={trackers.length}
        onSave={async (data) => {
          await addTracker(data);
          setView({ type: 'dashboard' });
        }}
        onCancel={() => setView({ type: 'dashboard' })}
      />
    );
  }

  if (view.type === 'edit') {
    return (
      <TrackerForm
        tracker={view.tracker}
        nextSortOrder={trackers.length}
        onSave={async (data) => {
          await updateTracker(view.tracker.id, data);
          setView({ type: 'dashboard' });
        }}
        onCancel={() => setView({ type: 'dashboard' })}
      />
    );
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">{range.label}</p>
        </div>
        <button
          onClick={() => setView({ type: 'add' })}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Tracker
        </button>
      </div>

      {/* Date range selector */}
      <DateRangePicker onChange={setRange} />
      <div className="mb-6 -mt-2">
        <HistoryNotice historyFull={historyFull} loadingHistory={loadingHistory} onLoadFull={loadFullHistory} />
      </div>

      <div className="space-y-8">
        {/* Tracker grid */}
        {trackers.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-12 text-center">
            <p className="text-gray-400 mb-3">No trackers configured.</p>
            <button
              onClick={() => setView({ type: 'add' })}
              className="text-blue-600 hover:text-blue-700 font-medium text-sm"
            >
              Add your first tracker →
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {trackers.map((tracker) => (
              <TrackerCard
                key={tracker.id}
                tracker={tracker}
                value={computeTrackerValue(tracker, rangeLogs)}
                rangeLabel={range.label}
                onEdit={(t) => setView({ type: 'edit', tracker: t })}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {/* Weight trend chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Weight Trend</h2>
            <span className="text-sm text-gray-400">{range.label} · {weightUnit}</span>
          </div>
          <WeightChart logs={rangeLogs} unit={weightUnit} />
        </div>
      </div>
    </div>
  );
};
