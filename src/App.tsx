import { useEffect, useState } from 'react';
import {
  Clock,
  Code2,
  Download,
  QrCode,
  ScanLine,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import { ReaderView } from './components/ReaderView';
import { GeneratorView } from './components/GeneratorView';
import { HistoryView } from './components/HistoryView';
import { AboutPrivacyView } from './components/AboutPrivacyView';
import { analyzeQrPayload, type SecurityAnalysis } from './lib/qrSecurity';
import {
  addHistoryEntry,
  clearHistory,
  loadHistory,
  removeHistoryEntry,
  type HistoryEntry,
} from './lib/history';
import { initPlatform, isNativeApp } from './lib/platform';

type Tab = 'reader' | 'generator' | 'history' | 'privacy';

export function App() {
  const [tab, setTab] = useState<Tab>('reader');
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [inspectedAnalysis, setInspectedAnalysis] = useState<SecurityAnalysis | null>(null);

  useEffect(() => {
    void initPlatform();
  }, []);

  const handleDecoded = (analysis: SecurityAnalysis) => {
    setInspectedAnalysis(analysis);
    setHistory(
      addHistoryEntry({
        mode: 'scan',
        raw: analysis.raw,
        summary: analysis.summary,
        kind: analysis.kind,
        risk: analysis.risk,
      }),
    );
  };

  const handleGenerated = (payload: string) => {
    const analysis = analyzeQrPayload(payload);
    setHistory(
      addHistoryEntry({
        mode: 'generate',
        raw: analysis.raw,
        summary: analysis.summary,
        kind: analysis.kind,
        risk: analysis.risk,
      }),
    );
  };

  const handleInspectFromElsewhere = (raw: string) => {
    const analysis = analyzeQrPayload(raw);
    setInspectedAnalysis(analysis);
    setTab('reader');
  };

  const navItems: Array<{ id: Tab; label: string; Icon: typeof ScanLine }> = [
    { id: 'reader', label: 'Reader', Icon: ScanLine },
    { id: 'generator', label: 'Generator', Icon: QrCode },
    { id: 'history', label: 'History', Icon: Clock },
    { id: 'privacy', label: 'Security & FOSS', Icon: ShieldQuestion },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-slate-50">ShieldQR</span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  AD-FREE • MIT
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-none mt-0.5">
                Secure QR Reader & Generator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://github.com/renantmagalhaes/ShieldQR"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition"
            >
              <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
            {!isNativeApp() && (
              <a
                href="https://github.com/renantmagalhaes/ShieldQR/releases/latest"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Android APK</span>
                <span className="sm:hidden">APK</span>
              </a>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-5xl mx-auto px-4 pb-2.5">
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-900/90 border border-slate-800 p-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">
        {tab === 'reader' && (
          <ReaderView
            initialAnalysis={inspectedAnalysis}
            onDecoded={handleDecoded}
          />
        )}
        {tab === 'generator' && (
          <GeneratorView
            onGenerated={handleGenerated}
            onInspectPayload={handleInspectFromElsewhere}
          />
        )}
        {tab === 'history' && (
          <HistoryView
            entries={history}
            onInspect={handleInspectFromElsewhere}
            onRemove={(id) => setHistory(removeHistoryEntry(id))}
            onClearAll={() => setHistory(clearHistory())}
          />
        )}
        {tab === 'privacy' && <AboutPrivacyView />}
      </main>

      <footer className="border-t border-slate-800/70 py-4 px-4 text-center text-xs text-slate-500 space-y-1">
        <div>
          ShieldQR • 100% Local Processing • Zero Ads • Open Source (MIT)
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>
            Provided by{' '}
            <a
              href="https://rtm.cc"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2"
            >
              RTM (rtm.cc)
            </a>
          </span>
          <span aria-hidden="true">•</span>
          <a
            href="https://github.com/renantmagalhaes/ShieldQR"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-300 hover:text-white underline underline-offset-2"
          >
            GitHub Repository
          </a>
        </div>
      </footer>
    </div>
  );
}

export default App;
