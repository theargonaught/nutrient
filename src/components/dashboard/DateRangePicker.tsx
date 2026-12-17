import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { DateRange, DateRangePreset, rangeForPreset } from '../../utils/dateRange';

/** yyyy-mm-dd in local time, for <input type="date"> values (avoids UTC shift). */
function toInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function endOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}

const PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
];

interface Props {
  onChange: (range: DateRange) => void;
  initialPreset?: DateRangePreset;
}

export const DateRangePicker: React.FC<Props> = ({ onChange, initialPreset = 'today' }) => {
  const [preset, setPreset] = useState<DateRangePreset | 'custom'>(initialPreset);
  const [customStart, setCustomStart] = useState(() => toInputValue(rangeForPreset(initialPreset).start));
  const [customEnd, setCustomEnd] = useState(() => toInputValue(rangeForPreset(initialPreset).end));

  const selectPreset = (p: DateRangePreset) => {
    const r = rangeForPreset(p);
    setPreset(p);
    setCustomStart(toInputValue(r.start));
    setCustomEnd(toInputValue(r.end));
    onChange(r);
  };

  const applyCustom = (startStr: string, endStr: string) => {
    if (!startStr || !endStr) return;
    const start = startOfDay(new Date(`${startStr}T00:00:00`));
    const end = endOfDay(new Date(`${endStr}T00:00:00`));
    if (start > end) return;
    setPreset('custom');
    const label =
      startStr === endStr
        ? start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    onChange({ start, end, label });
  };

  const todayStr = toInputValue(new Date());

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
        {PRESETS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => selectPreset(key)}
            className={`px-3 py-1.5 text-sm font-medium transition ${
              preset === key
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2 py-1.5">
        <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
        <input
          type="date"
          value={customStart}
          max={customEnd}
          onChange={(e) => {
            setCustomStart(e.target.value);
            applyCustom(e.target.value, customEnd);
          }}
          className="text-sm text-gray-700 focus:outline-none bg-transparent"
          aria-label="Start date"
        />
        <span className="text-gray-300">–</span>
        <input
          type="date"
          value={customEnd}
          min={customStart}
          max={todayStr}
          onChange={(e) => {
            setCustomEnd(e.target.value);
            applyCustom(customStart, e.target.value);
          }}
          className="text-sm text-gray-700 focus:outline-none bg-transparent"
          aria-label="End date"
        />
      </div>
    </div>
  );
};
