import React, { useRef, useState } from 'react';
import { AlertTriangle, Download, FileText, Rows3, Upload, Apple } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLog, fetchAllLogs, fetchAllLogsWithSource } from '../../hooks/useLog';
import { useIngredients } from '../../hooks/useIngredients';
import { useNutrientDefs } from '../../hooks/useNutrientDefs';
import { HistoryNotice } from '../HistoryNotice';
import {
  generateCSV,
  generateTSV,
  generateIngredientsCSV,
  downloadFile,
  EXPORT_COLUMNS,
  INGREDIENT_COLUMNS,
} from '../../utils/exportData';
import { ImportPlan, planImport } from '../../utils/importData';
import { commitImport } from '../../utils/importCommit';

type ExportKind = 'csv' | 'tsv' | 'ingredients';

interface Preview {
  fileName: string;
  plan: ImportPlan;
  /** Duplicate check used only the on-device cache (offline). */
  fromCache: boolean;
}

export const DataScreen: React.FC = () => {
  const { logs, isLoading, historyFull, loadingHistory, loadFullHistory } = useLog();
  const { ingredients, isLoading: ingredientsLoading } = useIngredients();
  const { nutrientDefs } = useNutrientDefs();
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  // ── Export ─────────────────────────────────────────────────────────────────

  const handleExport = async (kind: ExportKind) => {
    setExporting(kind);
    try {
      const date = new Date().toISOString().split('T')[0];
      if (kind === 'ingredients') {
        downloadFile(generateIngredientsCSV(ingredients, nutrientDefs), `nutrient-ingredients-${date}.csv`, 'text/csv');
        return;
      }
      // Always the full history, regardless of what's loaded on screen.
      const all = await fetchAllLogs();
      const content = kind === 'csv' ? generateCSV(all, nutrientDefs) : generateTSV(all, nutrientDefs);
      const mime    = kind === 'csv' ? 'text/csv' : 'text/tab-separated-values';
      downloadFile(content, `nutrient-log-${date}.${kind}`, mime);
    } finally {
      setExporting(null);
    }
  };

  // ── Import ─────────────────────────────────────────────────────────────────

  const handleFile = async (file: File) => {
    setReading(true);
    setPreview(null);
    try {
      const text = await file.text();
      // Check duplicates against the whole history, not just the recent window.
      const { logs: allLogs, fromCache } = await fetchAllLogsWithSource();
      const plan = planImport(text, { existingLogs: allLogs, ingredients, nutrientDefs });
      setPreview({ fileName: file.name, plan, fromCache: fromCache && plan.kind === 'logs' });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not read that file');
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleImport = () => {
    if (!preview) return;
    const n = commitImport(preview.plan);
    const what = preview.plan.kind === 'logs' ? 'log entr' + (n === 1 ? 'y' : 'ies') : 'ingredient' + (n === 1 ? '' : 's');
    toast.success(`Imported ${n} ${what}`);
    setPreview(null);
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
      <h1 className="text-3xl font-bold text-gray-900">Data</h1>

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
            <SummaryRow label="Ingredients"         value={String(ingredients.length)} />
          </dl>
        )}
      </div>

      {/* Export card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">Export</h2>
        <p className="text-sm text-gray-500 mb-5">
          Download your complete log history or your ingredients as a spreadsheet. Opens in Excel or
          Google Sheets, and can be imported back here.
        </p>

        <div className="space-y-3">
          <ExportButton
            icon={<FileText className="w-5 h-5" />}
            title="Log history (CSV)"
            subtitle="Comma-separated · opens in Excel and Google Sheets"
            colorClass="bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200"
            disabled={noLogs || exporting !== null}
            loading={exporting === 'csv'}
            onClick={() => handleExport('csv')}
          />
          <ExportButton
            icon={<Rows3 className="w-5 h-5" />}
            title="Log history (TSV)"
            subtitle="Tab-separated · handy for R, Python and other tools"
            colorClass="bg-green-50 text-green-700 hover:bg-green-100 border-green-200"
            disabled={noLogs || exporting !== null}
            loading={exporting === 'tsv'}
            onClick={() => handleExport('tsv')}
          />
          <ExportButton
            icon={<Apple className="w-5 h-5" />}
            title="Ingredients (CSV)"
            subtitle="Every ingredient with its nutrition per base unit"
            colorClass="bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200"
            disabled={ingredients.length === 0 || exporting !== null}
            loading={exporting === 'ingredients'}
            onClick={() => handleExport('ingredients')}
          />
        </div>
      </div>

      {/* Import card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">Import</h2>
        <p className="text-sm text-gray-500 mb-4">
          Import a log or ingredients file in the same format as the exports (CSV or TSV). You'll see a
          preview before anything is saved. Rows already in the app are skipped.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        {!preview && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={reading || ingredientsLoading}
            className="w-full flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-gray-300 text-gray-600 hover:border-blue-400 hover:text-blue-700 transition font-medium disabled:opacity-50"
          >
            {reading ? (
              <span className="block w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
            {reading ? 'Reading…' : 'Choose a file'}
          </button>
        )}
        {preview && <ImportPreview preview={preview} onImport={handleImport} onCancel={() => setPreview(null)} />}
      </div>

      {/* Column reference */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900">Columns</h2>
        <ColumnList title="Log history" columns={EXPORT_COLUMNS} />
        <ColumnList title="Ingredients" columns={INGREDIENT_COLUMNS} />
        <p className="text-xs text-gray-400">
          Each log row is one entry; meal rows list their ingredients in Details. Ingredient nutrition is
          per one base unit (e.g. per 1 g). Other nutrients look like <span className="font-mono">Sodium (mg)=230; Caffeine (mg)=95</span>.
          Dates can be MM/DD/YYYY or YYYY-MM-DD. Imported meals keep their totals but not the
          per-ingredient breakdown.
        </p>
      </div>
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const ImportPreview: React.FC<{ preview: Preview; onImport: () => void; onCancel: () => void }> = ({
  preview,
  onImport,
  onCancel,
}) => {
  const { plan, fileName, fromCache } = preview;
  const n = plan.docs.length;
  const noun = plan.kind === 'logs' ? 'log entries' : 'ingredients';
  const breakdown = Object.entries(plan.breakdown)
    .map(([k, v]) => `${v} ${k.toLowerCase()}${v === 1 ? '' : 's'}`)
    .join(', ');
  const shownErrors = plan.errors.slice(0, 20);

  return (
    <div className="space-y-4">
      <div className="text-sm">
        <p className="font-medium text-gray-900 break-all">{fileName}</p>
        <p className="text-gray-500">
          {plan.kind === 'logs' ? 'Log history' : 'Ingredients'} file · {plan.dataRows} row{plan.dataRows === 1 ? '' : 's'}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg bg-green-50 p-3">
          <dt className="text-xs text-green-700">New</dt>
          <dd className="text-xl font-bold text-green-800">{n}</dd>
        </div>
        <div className="rounded-lg bg-gray-50 p-3">
          <dt className="text-xs text-gray-600">Duplicates skipped</dt>
          <dd className="text-xl font-bold text-gray-800">{plan.duplicates}</dd>
        </div>
        <div className={`rounded-lg p-3 ${plan.errors.length ? 'bg-red-50' : 'bg-gray-50'}`}>
          <dt className={`text-xs ${plan.errors.length ? 'text-red-700' : 'text-gray-600'}`}>Errors (skipped)</dt>
          <dd className={`text-xl font-bold ${plan.errors.length ? 'text-red-800' : 'text-gray-800'}`}>{plan.errors.length}</dd>
        </div>
      </dl>

      {breakdown && <p className="text-sm text-gray-600">New: {breakdown}.</p>}
      {plan.newNutrients.length > 0 && (
        <p className="text-sm text-gray-600">
          Also adds new nutrient{plan.newNutrients.length === 1 ? '' : 's'}:{' '}
          {plan.newNutrients.map((d) => `${d.data.label}${d.data.unit ? ` (${d.data.unit})` : ''}`).join(', ')}.
        </p>
      )}

      {fromCache && (
        <p className="flex gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          You're offline, so duplicates were only checked against entries saved on this device. Older entries
          may get imported twice. Import when you're back online to be safe.
        </p>
      )}

      {shownErrors.length > 0 && (
        <div className="rounded-lg border border-red-100 bg-red-50/50 p-3 max-h-48 overflow-y-auto">
          <ul className="text-xs text-red-800 space-y-1">
            {shownErrors.map((e) => (
              <li key={e.line}>
                <span className="font-semibold">Line {e.line}:</span> {e.message}
              </li>
            ))}
          </ul>
          {plan.errors.length > shownErrors.length && (
            <p className="text-xs text-red-700 mt-2">…and {plan.errors.length - shownErrors.length} more.</p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onImport}
          disabled={n === 0}
          className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-40"
        >
          {n === 0 ? `Nothing to import` : `Import ${n} ${n === 1 ? noun.replace(/ies$/, 'y').replace(/s$/, '') : noun}`}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition font-medium"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

const ColumnList: React.FC<{ title: string; columns: readonly string[] }> = ({ title, columns }) => (
  <div>
    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{title}</h3>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {columns.map((col) => (
        <div key={col} className="text-xs bg-gray-50 text-gray-600 rounded px-2.5 py-1.5 font-mono">
          {col}
        </div>
      ))}
    </div>
  </div>
);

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
      <span className="block text-xs opacity-70 mt-0.5">{subtitle}</span>
    </span>
    {!loading && <Download className="w-4 h-4 flex-shrink-0 opacity-50" />}
  </button>
);
