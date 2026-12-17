import React, { useEffect, useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useLog } from '../../hooks/useLog';
import { useNutrientDefs } from '../../hooks/useNutrientDefs';
import { useTrackers } from '../../hooks/useTrackers';
import { useAppStore } from '../../stores/appStore';
import { DateRangePicker } from '../dashboard/DateRangePicker';
import { WeightChart } from '../dashboard/WeightChart';
import { DateRange, rangeForPreset } from '../../utils/dateRange';
import { MEAL_SLOTS, dayRuns, summarizeRange } from '../../utils/summary';

const fmt = (v: number): string => {
  const abs = Math.abs(v);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return Number(v.toFixed(digits)).toLocaleString();
};

const shortDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const weekday = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const Section: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({
  title,
  note,
  children,
}) => (
  <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 print:shadow-none print:border-gray-300 print:rounded-none print:p-0 print:border-0 break-inside-avoid-page">
    <div className="flex items-baseline justify-between gap-2 mb-3 print:border-b print:border-gray-300 print:pb-1">
      <h2 className="text-lg font-semibold text-gray-900 whitespace-nowrap">{title}</h2>
      {note && <span className="text-xs text-gray-500 text-right">{note}</span>}
    </div>
    {children}
  </section>
);

export const SummaryScreen: React.FC = () => {
  const { weightUnit } = useAppStore();
  const { logs, isLoading, historyFull, loadedSince, loadingHistory, loadFullHistory } = useLog();
  const { nutrientDefs } = useNutrientDefs();
  const { trackers } = useTrackers();
  const [range, setRange] = useState<DateRange>(() => rangeForPreset('30d'));

  // Ranges older than the recent window need the full history.
  useEffect(() => {
    if (loadedSince && range.start < loadedSince) loadFullHistory();
  }, [range, loadedSince, loadFullHistory]);

  const summary = useMemo(
    () => summarizeRange(logs, range.start, range.end, nutrientDefs, weightUnit),
    [logs, range, nutrientDefs, weightUnit],
  );

  const goals = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of trackers) if (t.aggregation === 'sum' && t.goal != null) m.set(t.metric, t.goal);
    return m;
  }, [trackers]);

  const rangeLogs = useMemo(
    () =>
      logs.filter((l) => {
        const t = l.timestamp.seconds * 1000;
        return t >= summary.start.getTime() && t <= summary.end.getTime();
      }),
    [logs, summary],
  );

  const waitingForHistory = !historyFull && loadedSince !== null && range.start < loadedSince;
  const totalDays = summary.days.length;
  const macros = summary.nutrients.filter((n) =>
    ['calories', 'protein_g', 'carbohydrates_g', 'fat_g'].includes(n.key),
  );
  const runs = dayRuns(summary.emptyDays);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading summary…</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6 print:p-0 print:space-y-5 print:max-w-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Nutrition Summary</h1>
          <p className="text-gray-600 mt-1">
            {longDate(summary.start)} – {longDate(summary.end)} · {totalDays} day{totalDays === 1 ? '' : 's'}
          </p>
          <p className="hidden print:block text-xs text-gray-500 mt-1">
            Generated {longDate(new Date())} from Nutrient
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium self-start"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>

      <div className="print:hidden space-y-2">
        <DateRangePicker onChange={setRange} initialPreset="30d" />
        {waitingForHistory && (
          <p className="text-sm text-gray-500">{loadingHistory ? 'Loading full history…' : 'Full history needed for this range.'}</p>
        )}
      </div>

      {/* Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Days with food logged', value: `${summary.daysLogged} / ${totalDays}` },
          { label: 'Food entries', value: summary.foodEntries.toLocaleString() },
          ...macros.slice(0, 2).map((n) => ({
            label: `Avg ${n.label.toLowerCase()} / day`,
            value: `${fmt(n.avg)} ${n.unit}`,
          })),
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 print:shadow-none print:border-gray-300 print:rounded-md print:p-2"
          >
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="text-xl font-bold text-gray-900 mt-0.5">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Daily averages */}
      <Section title="Daily averages" note={`Averaged over the ${summary.daysLogged} day${summary.daysLogged === 1 ? '' : 's'} with food logged`}>
        {summary.daysLogged === 0 ? (
          <p className="text-sm text-gray-500">No food logged in this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-1.5 pr-3 font-medium">Nutrient</th>
                  <th className="py-1.5 px-3 font-medium text-right">Average</th>
                  <th className="py-1.5 px-3 font-medium text-right">Low</th>
                  <th className="py-1.5 px-3 font-medium text-right">High</th>
                  <th className="py-1.5 pl-3 font-medium text-right">Goal</th>
                </tr>
              </thead>
              <tbody>
                {summary.nutrients.map((n) => {
                  const goal = goals.get(n.key);
                  return (
                    <tr key={n.key} className="border-b border-gray-100 last:border-0">
                      <td className="py-1.5 pr-3 text-gray-900">{n.label}</td>
                      <td className="py-1.5 px-3 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                        {fmt(n.avg)} <span className="font-normal text-gray-500">{n.unit}</span>
                      </td>
                      <td className="py-1.5 px-3 text-right text-gray-600 tabular-nums">{fmt(n.min)}</td>
                      <td className="py-1.5 px-3 text-right text-gray-600 tabular-nums">{fmt(n.max)}</td>
                      <td className="py-1.5 pl-3 text-right text-gray-600 tabular-nums whitespace-nowrap">
                        {goal != null ? (
                          <>
                            {fmt(goal)}{' '}
                            <span className="text-xs text-gray-400">({Math.round((n.avg / goal) * 100)}%)</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Weight */}
      <Section title="Weight trend" note={weightUnit}>
        {summary.weight ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm mb-4">
              <div>
                <p className="text-gray-500 text-xs">Start ({shortDate(summary.weight.first.date)})</p>
                <p className="font-semibold text-gray-900">{fmt(summary.weight.first.value)} {weightUnit}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs">Latest ({shortDate(summary.weight.last.date)})</p>
                <p className="font-semibold text-gray-900">{fmt(summary.weight.last.value)} {weightUnit}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs">Change</p>
                <p className="font-semibold text-gray-900">
                  {summary.weight.change > 0 ? '+' : ''}
                  {fmt(summary.weight.change)} {weightUnit}
                  {summary.weight.perWeek !== null && (
                    <span className="font-normal text-gray-500 text-xs">
                      {' '}({summary.weight.perWeek > 0 ? '+' : ''}{fmt(summary.weight.perWeek)}/wk)
                    </span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-gray-500 text-xs">Range · readings</p>
                <p className="font-semibold text-gray-900">
                  {fmt(summary.weight.low)}–{fmt(summary.weight.high)} · {summary.weight.readings}
                </p>
              </div>
            </div>
            <WeightChart logs={rangeLogs} unit={weightUnit} />
          </>
        ) : (
          <p className="text-sm text-gray-500">No weight logged in this range.</p>
        )}
      </Section>

      {/* Gaps */}
      <Section title="Gaps in logging">
        <div className="space-y-4 text-sm">
          <div>
            <p className="font-medium text-gray-900 mb-1">
              Days with nothing logged: {summary.emptyDays.length} of {totalDays}
            </p>
            {runs.length === 0 ? (
              <p className="text-gray-500">None. Food was logged every day.</p>
            ) : (
              <p className="text-gray-600 leading-relaxed">
                {runs
                  .map(([a, b]) =>
                    a.getTime() === b.getTime() ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`,
                  )
                  .join(', ')}
              </p>
            )}
          </div>
          {summary.daysLogged > 0 && (
            <div>
              <p className="font-medium text-gray-900 mb-1">
                Meals with nothing logged, on days with some food logged
              </p>
              <ul className="text-gray-600 space-y-0.5">
                {MEAL_SLOTS.map((s) => (
                  <li key={s.key}>
                    {s.label} <span className="text-gray-400">({s.hint})</span>: missing on{' '}
                    {summary.slotMisses[s.key]} of {summary.daysLogged} days
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Section>

      {/* Day by day */}
      <Section title="Day by day">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-1.5 pr-3 font-medium">Date</th>
                {macros.map((n) => (
                  <th key={n.key} className="py-1.5 px-2 font-medium text-right">
                    {n.label}
                    {n.unit !== 'cal' && <span className="text-gray-400 font-normal"> ({n.unit})</span>}
                  </th>
                ))}
                {MEAL_SLOTS.map((s) => (
                  <th key={s.key} className="py-1.5 px-2 font-medium text-center" title={s.hint}>
                    {s.label.slice(0, 1)}
                  </th>
                ))}
                <th className="py-1.5 pl-2 font-medium text-right">Weight</th>
              </tr>
            </thead>
            <tbody>
              {[...summary.days].reverse().map((d) => {
                const empty = d.foodEntries === 0;
                const w = d.weight ? (weightUnit === 'lbs' ? d.weight.lbs : d.weight.kg) : null;
                return (
                  <tr
                    key={d.date.getTime()}
                    className={`border-b border-gray-100 last:border-0 break-inside-avoid ${empty ? 'text-gray-400' : 'text-gray-900'}`}
                  >
                    <td className="py-1 pr-3 whitespace-nowrap">{weekday(d.date)}</td>
                    {empty ? (
                      <td colSpan={macros.length + MEAL_SLOTS.length} className="py-1 px-2 italic">
                        Nothing logged
                      </td>
                    ) : (
                      <>
                        {macros.map((n) => (
                          <td key={n.key} className="py-1 px-2 text-right tabular-nums">
                            {fmt(d.totals[n.key] ?? 0)}
                          </td>
                        ))}
                        {MEAL_SLOTS.map((s) => (
                          <td key={s.key} className="py-1 px-2 text-center">
                            {d.slots[s.key] ? '✓' : <span className="text-gray-300">–</span>}
                          </td>
                        ))}
                      </>
                    )}
                    <td className="py-1 pl-2 text-right tabular-nums">{w != null ? fmt(w) : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          {MEAL_SLOTS.map((s) => `${s.label.slice(0, 1)} = ${s.label.toLowerCase()} (${s.hint})`).join(' · ')}
        </p>
      </Section>
    </div>
  );
};
