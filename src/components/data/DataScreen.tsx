import React, { useState } from 'react';
import { Download, FileText, Rows3 } from 'lucide-react';
import { useLog, fetchAllLogs } from '../../hooks/useLog';
import { HistoryNotice } from '../HistoryNotice';
import {
  generateCSV,
  generateTSV,
  downloadFile,
  EXPORT_COLUMNS,
} from '../../utils/exportData';

export const DataScreen: React.FC = () => {
  const { logs, isLoading, historyFull, loadingHistory, loadFullHistory } = useLog();
  const [exporting, setExporting] = useState<'csv' | 'tsv' | null>(null);

  // ── Summary stats ──────────────────────────────────────────────────────────

  const mealCount     = logs.filter((l) => l.type === 'meal').length;
  const ingCount      = logs.filter((l) => l.type === 'ingredient').length;
  const weightCount   = logs.filter((l) => l.type === 'weight').length;

  function dateRange(): string {
    if (logs.length === 0) return '—';
    const sorted = [...logs].sort((a, b) => a.timestamp.seconds - b.timestamp.seconds);
    const fmt = (ts: { seconds: number }) =>
      new Date(ts.seconds * 1000).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    const first = fmt(sorted[0].timestamp);
    const last  = fmt(sorted[sorted.length - 1].timestamp);
    return first === last ? first : `${first} – ${last}`;
  }

  // ── Export handlers ────────────────────────────────────────────────────────

  const handleExport = async (format: 'csv' | 'tsv') => {
    setExporting(format);
    try {
      const date    = new Date().toISOString().split('T')[0];
      // Always the full history, regardless of what's loaded on screen.
      const all = await fetchAllLogs();
      const content = format === 'csv' ? generateCSV(all) : generateTSV(all);
      const mime    = format === 'csv' ? 'text/csv' : 'text/tab-separated-values';
      downloadFile(content, `nutrient-log-${date}.${format}`, mime);
    } finally {
      setExporting(null);
    }
  };

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading…</p>
      </div>
    );
  }

  const noLogs = logs.length === 0;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Data &amp; Export</h1>

      {/* Log summary card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Log Summary</h2>
        <div className="mb-4">
          <HistoryNotice historyFull={historyFull} loadingHistory={loadingHistory} onLoadFull={loadFullHistory} />
        </div>
        {noLogs ? (
          <p className="text-gray-400 text-sm">No entries yet. Start logging to see your data here.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3">
            <SummaryRow label="Date range"         value={dateRange()} />
            <SummaryRow label="Total entries"      value={String(logs.length)} />
            <SummaryRow label="Meal logs"           value={String(mealCount)} />
            <SummaryRow label="Ingredient logs"     value={String(ingCount)} />
            <SummaryRow label="Weight logs"         value={String(weightCount)} />
          </dl>
        )}
      </div>

      {/* Export card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">Export Your Data</h2>
        <p className="text-sm text-gray-500 mb-5">
          Download your complete log history as a spreadsheet. Works with Excel, Google Sheets, or
          any app your doctor uses.
        </p>

        <div className="space-y-3">
          <ExportButton
            icon={<FileText className="w-5 h-5" />}
            title="Download CSV"
            subtitle="Comma-separated · opens in Excel &amp; Google Sheets"
            colorClass="bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200"
            disabled={noLogs || exporting !== null}
            loading={exporting === 'csv'}
            onClick={() => handleExport('csv')}
          />
          <ExportButton
            icon={<Rows3 className="w-5 h-5" />}
            title="Download TSV"
            subtitle="Tab-separated · ideal for medical software &amp; R/Python"
            colorClass="bg-green-50 text-green-700 hover:bg-green-100 border-green-200"
            disabled={noLogs || exporting !== null}
            loading={exporting === 'tsv'}
            onClick={() => handleExport('tsv')}
          />
        </div>

        {noLogs && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-3 mt-4">
            Start logging meals, ingredients, or weight to enable export.
          </p>
        )}
      </div>

      {/* Column reference */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-3">Export Columns</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {EXPORT_COLUMNS.map((col) => (
            <div
              key={col}
              className="text-xs bg-gray-50 text-gray-600 rounded px-2.5 py-1.5 font-mono"
            >
              {col}
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">
          Each row is one log entry. Meal rows include ingredient details in the Details column.
        </p>
      </div>
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const SummaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className="font-semibold text-gray-900 mt-0.5">{value}</dd>
  </div>
);

const ExportButton: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  colorClass: string;
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
}> = ({ icon, title, subtitle, colorClass, disabled, loading, onClick }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-full flex items-center gap-4 p-4 rounded-xl border transition text-left
      ${colorClass} disabled:opacity-40 disabled:cursor-not-allowed`}
  >
    <span className="flex-shrink-0">
      {loading ? (
        <span className="block w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        icon
      )}
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-semibold text-sm">{title}</span>
      <span
        className="block text-xs opacity-70 mt-0.5"
        dangerouslySetInnerHTML={{ __html: subtitle }}
      />
    </span>
    {!loading && <Download className="w-4 h-4 flex-shrink-0 opacity-50" />}
  </button>
);
