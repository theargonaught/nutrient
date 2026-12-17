import React, { useState } from 'react';
import { ArrowLeft, Scale } from 'lucide-react';
import { nowTimeString, combineDateTime } from '../../hooks/useLog';

interface Props {
  defaultUnit: 'lbs' | 'kg';
  logDate: Date;
  onConfirm: (weight: number, unit: 'lbs' | 'kg', timestamp: Date) => Promise<void>;
  onCancel: () => void;
}

export const LogWeightForm: React.FC<Props> = ({
  defaultUnit,
  logDate,
  onConfirm,
  onCancel,
}) => {
  const [unit, setUnit] = useState<'lbs' | 'kg'>(defaultUnit);
  const [weight, setWeight] = useState('');
  const [timeStr, setTimeStr] = useState(nowTimeString());
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    const w = parseFloat(weight);
    if (isNaN(w) || w <= 0) return;
    setIsSaving(true);
    try {
      await onConfirm(w, unit, combineDateTime(logDate, timeStr));
    } finally {
      setIsSaving(false);
    }
  };

  // Live conversion preview
  const numericWeight = parseFloat(weight);
  const converted =
    !isNaN(numericWeight) && numericWeight > 0
      ? unit === 'lbs'
        ? `${(numericWeight / 2.20462).toFixed(1)} kg`
        : `${(numericWeight * 2.20462).toFixed(1)} lbs`
      : null;

  return (
    <div className="max-w-md mx-auto px-4 py-6">
      <button
        onClick={onCancel}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
            <Scale className="w-5 h-5 text-purple-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Log Weight</h2>
        </div>

        {/* Unit toggle */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Unit
          </label>
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
            {(['lbs', 'kg'] as const).map((u) => (
              <button
                key={u}
                onClick={() => setUnit(u)}
                className={`px-6 py-2 text-sm font-medium transition ${
                  unit === u
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Weight input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Weight ({unit})
          </label>
          <input
            autoFocus
            type="number"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
            placeholder={unit === 'lbs' ? '180.5' : '82.0'}
            step="any"
            min="0"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg"
          />
          {converted && (
            <p className="text-xs text-gray-400 mt-1">≈ {converted}</p>
          )}
        </div>

        {/* Time */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Time
          </label>
          <input
            type="time"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleConfirm}
            disabled={isSaving || !weight || parseFloat(weight) <= 0}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Logging…' : 'Log Weight'}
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
