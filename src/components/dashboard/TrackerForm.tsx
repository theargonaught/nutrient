import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Tracker } from '../../types';
import { getAvailableMetrics, TRACKER_COLORS } from '../../hooks/useTrackers';
import { useNutrientDefs } from '../../hooks/useNutrientDefs';

interface Props {
  tracker?: Tracker;
  nextSortOrder: number;
  onSave: (data: Omit<Tracker, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCancel: () => void;
}

export const TrackerForm: React.FC<Props> = ({
  tracker,
  nextSortOrder,
  onSave,
  onCancel,
}) => {
  const { nutrientDefs } = useNutrientDefs();
  const AVAILABLE_METRICS = useMemo(() => getAvailableMetrics(nutrientDefs), [nutrientDefs]);

  const initMetric =
    AVAILABLE_METRICS.find((m) => m.key === tracker?.metric) ?? AVAILABLE_METRICS[0];

  const [metricKey, setMetricKey] = useState(initMetric.key);
  const [label,     setLabel]     = useState(tracker?.label    ?? initMetric.label);
  const [goalStr,   setGoalStr]   = useState(tracker?.goal     ? String(tracker.goal) : '');
  const [color,     setColor]     = useState(tracker?.color    ?? TRACKER_COLORS[0]);
  const [isSaving,  setIsSaving]  = useState(false);

  const selectedMetric = AVAILABLE_METRICS.find((m) => m.key === metricKey)!;

  const handleMetricChange = (key: string) => {
    const m = AVAILABLE_METRICS.find((x) => x.key === key)!;
    setMetricKey(key);
    if (!tracker) setLabel(m.label); // auto-fill label only in create mode
  };

  const handleSave = async () => {
    if (!label.trim()) return;
    const goal = goalStr.trim() ? parseFloat(goalStr) : null;
    setIsSaving(true);
    try {
      await onSave({
        label:       label.trim(),
        metric:      metricKey,
        unit:        selectedMetric.unit,
        aggregation: selectedMetric.aggregation,
        logType:     selectedMetric.logType,
        goal:        goal && goal > 0 ? goal : null,
        color,
        sortOrder:   tracker?.sortOrder ?? nextSortOrder,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <button
        onClick={onCancel}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </button>

      <div className="bg-white rounded-xl shadow p-6 space-y-6">
        <h2 className="text-xl font-bold text-gray-900">
          {tracker ? 'Edit Tracker' : 'Add Tracker'}
        </h2>

        {/* Metric */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Metric
          </label>
          <select
            value={metricKey}
            onChange={(e) => handleMetricChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            {AVAILABLE_METRICS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">
            {selectedMetric.aggregation === 'sum'
              ? "Today's cumulative total from meal + ingredient logs"
              : 'Most recent logged value (from all time)'}
          </p>
        </div>

        {/* Label */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Display Label
          </label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g., Daily Calories"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Goal */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Daily Goal ({selectedMetric.unit}){' '}
            <span className="text-gray-400 font-normal">— optional</span>
          </label>
          <input
            type="number"
            value={goalStr}
            onChange={(e) => setGoalStr(e.target.value)}
            placeholder="e.g., 2000"
            min="0"
            step="any"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <p className="text-xs text-gray-400 mt-1">
            Leave blank to track without a target
          </p>
        </div>

        {/* Colour picker */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Colour
          </label>
          <div className="flex gap-2 flex-wrap">
            {TRACKER_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className="w-8 h-8 rounded-full transition-transform hover:scale-110 focus:outline-none"
                style={{
                  backgroundColor: c,
                  boxShadow:
                    color === c
                      ? `0 0 0 2px white, 0 0 0 4px ${c}`
                      : 'none',
                }}
                title={c}
              />
            ))}
          </div>
        </div>

        {/* Live preview */}
        <div
          className="rounded-lg p-3 border-l-4"
          style={{ borderColor: color, backgroundColor: `${color}18` }}
        >
          <p className="text-xs text-gray-400 mb-0.5">Preview</p>
          <p className="font-semibold text-gray-800">{label || 'Tracker Name'}</p>
          <p className="text-sm font-bold mt-0.5" style={{ color }}>
            — {selectedMetric.unit}
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={isSaving || !label.trim()}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving
              ? 'Saving…'
              : tracker
                ? 'Save Changes'
                : 'Add Tracker'}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 bg-gray-200 text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-300 transition font-medium"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
