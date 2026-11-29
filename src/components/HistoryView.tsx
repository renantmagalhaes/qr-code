import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { HistoryEntry } from '../lib/history';

interface HistoryViewProps {
  entries: HistoryEntry[];
  onInspect: (raw: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  entries,
  onInspect,
  onRemove,
  onClearAll,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<'all' | 'scan' | 'generate'>('all');

  const filtered = entries.filter((item) =>
    filter === 'all' ? true : item.mode === filter,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Local Device History</h2>
            <p className="text-xs text-slate-400">
              Stored strictly in your browser/app storage — never synced or uploaded.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1 text-xs">
            {(['all', 'scan', 'generate'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer transition ${
                  filter === tab
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No local history items yet.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => {
            const RiskIcon =
              item.risk === 'dangerous'
                ? ShieldAlert
                : item.risk === 'caution'
                  ? AlertTriangle
                  : ShieldCheck;
            const riskColor =
              item.risk === 'dangerous'
                ? 'text-rose-400'
                : item.risk === 'caution'
                  ? 'text-amber-400'
                  : 'text-emerald-400';

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 hover:border-slate-700 p-3.5 transition"
              >
                <button
                  type="button"
                  onClick={() => onInspect(item.raw)}
                  className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2 shrink-0">
                    {item.mode === 'scan' ? (
                      <ScanLine className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <QrCode className="w-4 h-4 text-sky-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <RiskIcon className={`w-3.5 h-3.5 shrink-0 ${riskColor}`} />
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {item.summary}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 truncate mt-0.5">
                      {item.raw}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {item.mode === 'scan' ? 'Scanned' : 'Generated'} •{' '}
                      {new Date(item.timestamp).toLocaleString()}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label="Remove history entry"
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
