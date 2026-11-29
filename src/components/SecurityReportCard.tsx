import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { SecurityAnalysis } from '../lib/qrSecurity';
import { copyText } from '../lib/platform';

interface SecurityReportCardProps {
  analysis: SecurityAnalysis;
  onScanAgain?: () => void;
}

const RISK_STYLES = {
  safe: {
    border: 'border-emerald-500/40',
    bg: 'bg-emerald-950/35',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    label: 'Passed Local Checks',
    Icon: ShieldCheck,
    iconColor: 'text-emerald-400',
  },
  caution: {
    border: 'border-amber-500/40',
    bg: 'bg-amber-950/30',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    label: 'Caution Recommended',
    Icon: AlertTriangle,
    iconColor: 'text-amber-400',
  },
  dangerous: {
    border: 'border-rose-500/50',
    bg: 'bg-rose-950/40',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    label: 'High Risk Detected',
    Icon: ShieldAlert,
    iconColor: 'text-rose-400',
  },
} as const;

export function SecurityReportCard({ analysis, onScanAgain }: SecurityReportCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [useCleanedUrl, setUseCleanedUrl] = useState(true);
  const [confirmRiskyOpen, setConfirmRiskyOpen] = useState(false);

  const style = RISK_STYLES[analysis.risk];
  const RiskIcon = style.Icon;

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const activeUrl = analysis.url
    ? useCleanedUrl
      ? analysis.url.cleanedUrl
      : analysis.url.originalUrl
    : null;

  const downloadTextFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={`rounded-2xl border ${style.border} ${style.bg} p-4 sm:p-5 space-y-4`}>
      {/* Header Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="rounded-xl bg-slate-900/80 p-2.5 border border-slate-800 shrink-0">
            <RiskIcon className={`w-6 h-6 ${style.iconColor}`} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.badge}`}
              >
                {style.label}
              </span>
              <span className="text-xs uppercase tracking-wider text-slate-400 font-medium">
                {analysis.kind.replace('-', ' ')}
              </span>
            </div>
            <h3 className="mt-1.5 text-base font-semibold text-slate-100 break-words">
              {analysis.summary}
            </h3>
          </div>
        </div>

        {onScanAgain && (
          <button
            type="button"
            onClick={onScanAgain}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
          >
            Scan Another
          </button>
        )}
      </div>

      {/* URL Breakdown */}
      {analysis.url && activeUrl && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              {analysis.url.isHttps ? (
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Unlock className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>Destination Host</span>
            </div>
            {analysis.url.removedTrackers.length > 0 && (
              <button
                type="button"
                onClick={() => setUseCleanedUrl((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  useCleanedUrl
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {useCleanedUrl
                  ? `Clean URL (${analysis.url.removedTrackers.length} trackers stripped)`
                  : 'Using Original URL'}
              </button>
            )}
          </div>

          <div className="font-mono text-sm break-all bg-slate-900/90 rounded-lg p-2.5 border border-slate-800/80">
            <span className={analysis.url.isHttps ? 'text-emerald-400' : 'text-amber-400'}>
              {analysis.url.protocol}://
            </span>
            <span className="font-bold text-white underline decoration-emerald-500/40 underline-offset-4">
              {analysis.url.hostname}
            </span>
            {analysis.url.port && (
              <span className="text-amber-300">:{analysis.url.port}</span>
            )}
            <span className="text-slate-400">{analysis.url.pathname}</span>
            {useCleanedUrl ? (
              <span className="text-slate-400">
                {(() => {
                  try {
                    return new URL(activeUrl).search;
                  } catch {
                    return '';
                  }
                })()}
              </span>
            ) : (
              <span className="text-slate-500">{analysis.url.search}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('url', activeUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer"
            >
              {copiedKey === 'url' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy {useCleanedUrl && analysis.url.removedTrackers.length > 0 ? 'Clean ' : ''}
                  URL
                </>
              )}
            </button>

            {analysis.risk === 'safe' ? (
              <a
                href={activeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Website
              </a>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {!confirmRiskyOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRiskyOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 transition cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Unlock Open Link...
                  </button>
                ) : (
                  <a
                    href={activeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Risky URL Anyway
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Wi-Fi Details */}
      {analysis.wifi && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2.5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <div className="text-xs text-slate-400">Network Name (SSID)</div>
              <div className="font-mono font-semibold text-slate-100 break-all">
                {analysis.wifi.ssid || '(empty)'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Security Type</div>
              <div className="font-mono text-slate-200">
                {analysis.wifi.encryption}
                {analysis.wifi.hidden ? ' (Hidden)' : ''}
              </div>
            </div>
          </div>

          {analysis.wifi.password && (
            <div className="pt-1">
              <div className="text-xs text-slate-400 mb-1">Password</div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-slate-100">
                  {showWifiPassword
                    ? analysis.wifi.password
                    : '•'.repeat(Math.min(16, analysis.wifi.password.length))}
                </code>
                <button
                  type="button"
                  onClick={() => setShowWifiPassword((s) => !s)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                >
                  {showWifiPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showWifiPassword ? 'Hide' : 'Reveal'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('wifi-pass', analysis.wifi!.password)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                >
                  {copiedKey === 'wifi-pass' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy Password
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* vCard Details */}
      {analysis.vcard && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-sm">
          {analysis.vcard.fullName && (
            <div>
              <span className="text-xs text-slate-400">Name: </span>
              <span className="font-semibold text-slate-100">{analysis.vcard.fullName}</span>
            </div>
          )}
          {analysis.vcard.organization && (
            <div>
              <span className="text-xs text-slate-400">Org: </span>
              <span className="text-slate-200">{analysis.vcard.organization}</span>
            </div>
          )}
          {analysis.vcard.phones.length > 0 && (
            <div>
              <span className="text-xs text-slate-400">Phone: </span>
              <span className="font-mono text-slate-200">{analysis.vcard.phones.join(', ')}</span>
            </div>
          )}
          {analysis.vcard.emails.length > 0 && (
            <div>
              <span className="text-xs text-slate-400">Email: </span>
              <span className="font-mono text-slate-200">{analysis.vcard.emails.join(', ')}</span>
            </div>
          )}
          {analysis.vcard.address && (
            <div>
              <span className="text-xs text-slate-400">Address: </span>
              <span className="text-slate-200">{analysis.vcard.address}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `${(analysis.vcard?.fullName || 'contact').replace(/[^\w.-]+/g, '_')}.vcf`,
                analysis.raw,
                'text/vcard;charset=utf-8',
              )
            }
            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Save Contact (.vcf)
          </button>
        </div>
      )}

      {/* Event Details */}
      {analysis.event && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-sm">
          {analysis.event.summary && (
            <div className="font-semibold text-slate-100">{analysis.event.summary}</div>
          )}
          {analysis.event.start && (
            <div className="text-xs text-slate-300 font-mono">
              Start: {analysis.event.start} {analysis.event.end ? `→ End: ${analysis.event.end}` : ''}
            </div>
          )}
          {analysis.event.location && (
            <div className="text-xs text-slate-300">Location: {analysis.event.location}</div>
          )}
          <button
            type="button"
            onClick={() =>
              downloadTextFile('event.ics', analysis.raw, 'text/calendar;charset=utf-8')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Save Calendar Event (.ics)
          </button>
        </div>
      )}

      {/* Phone / SMS / Email / Geo / Payment quick actions */}
      {analysis.phone && analysis.canOpenSafely && (
        <div>
          <a
            href={`tel:${analysis.phone}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open in Dialer ({analysis.phone})
          </a>
        </div>
      )}

      {analysis.email && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-sm">
          <div>
            <span className="text-xs text-slate-400">To: </span>
            <span className="font-mono text-slate-100">{analysis.email.to}</span>
          </div>
          {analysis.email.subject && (
            <div>
              <span className="text-xs text-slate-400">Subject: </span>
              <span className="text-slate-200">{analysis.email.subject}</span>
            </div>
          )}
          {analysis.email.body && (
            <div className="text-xs text-slate-300 whitespace-pre-wrap bg-slate-900 p-2 rounded-lg">
              {analysis.email.body}
            </div>
          )}
          <a
            href={analysis.raw}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Compose Email
          </a>
        </div>
      )}

      {analysis.sms && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-sm">
          <div>
            <span className="text-xs text-slate-400">To: </span>
            <span className="font-mono text-slate-100">{analysis.sms.to}</span>
          </div>
          {analysis.sms.body && (
            <div className="text-xs text-slate-300 bg-slate-900 p-2 rounded-lg">
              {analysis.sms.body}
            </div>
          )}
          <a
            href={`sms:${analysis.sms.to}${analysis.sms.body ? `?body=${encodeURIComponent(analysis.sms.body)}` : ''}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open SMS App
          </a>
        </div>
      )}

      {analysis.geo && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-sm">
          <div className="font-mono text-xs text-slate-200">
            {analysis.geo.latitude}, {analysis.geo.longitude}
            {analysis.geo.label ? ` — ${analysis.geo.label}` : ''}
          </div>
          <a
            href={`https://www.openstreetmap.org/?mlat=${analysis.geo.latitude}&mlon=${analysis.geo.longitude}#map=16/${analysis.geo.latitude}/${analysis.geo.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View on OpenStreetMap
          </a>
        </div>
      )}

      {analysis.payment && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1.5 text-sm">
          <div>
            <span className="text-xs text-slate-400">Network / Method: </span>
            <span className="font-semibold text-slate-100">{analysis.payment.scheme}</span>
          </div>
          <div>
            <span className="text-xs text-slate-400">Recipient: </span>
            <span className="font-mono text-xs text-slate-100 break-all">
              {analysis.payment.recipient}
            </span>
          </div>
          {analysis.payment.amount && (
            <div>
              <span className="text-xs text-slate-400">Amount: </span>
              <span className="font-semibold text-amber-300">
                {analysis.payment.amount} {analysis.payment.currency ?? ''}
              </span>
            </div>
          )}
          {analysis.payment.note && (
            <div>
              <span className="text-xs text-slate-400">Note: </span>
              <span className="text-slate-200">{analysis.payment.note}</span>
            </div>
          )}
        </div>
      )}

      {/* Security Findings */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Security Inspection ({analysis.findings.length})
        </div>
        <div className="space-y-2">
          {analysis.findings.map((finding) => {
            const boxStyle =
              finding.severity === 'danger'
                ? 'bg-rose-950/60 border-rose-500/35 text-rose-200'
                : finding.severity === 'warning'
                  ? 'bg-amber-950/50 border-amber-500/35 text-amber-200'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300';
            const Icon =
              finding.severity === 'danger'
                ? ShieldAlert
                : finding.severity === 'warning'
                  ? AlertTriangle
                  : Info;
            return (
              <div
                key={finding.id}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${boxStyle}`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">{finding.title}</div>
                  <div className="mt-0.5 opacity-90 leading-relaxed">{finding.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Raw Payload */}
      <div className="pt-1">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-slate-400">Raw Decoded Payload</span>
          <button
            type="button"
            onClick={() => handleCopy('raw', analysis.raw)}
            className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            {copiedKey === 'raw' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Raw
              </>
            )}
          </button>
        </div>
        <pre className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 text-xs font-mono text-slate-300 whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
          {analysis.raw}
        </pre>
      </div>
    </div>
  );
}
