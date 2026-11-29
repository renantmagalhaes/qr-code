import { Code2, ExternalLink, EyeOff, Lock, ShieldCheck, Smartphone, WifiOff } from 'lucide-react';

export function AboutPrivacyView() {
  const guarantees = [
    {
      Icon: EyeOff,
      title: 'Zero Ads & Zero Telemetry',
      description:
        'No ad SDKs, no analytics beacons, no hidden trackers, and no third-party network requests.',
    },
    {
      Icon: WifiOff,
      title: '100% Offline Decoding & Generation',
      description:
        'QR scanning, image decoding, security inspection, and PNG/SVG generation run entirely on your device.',
    },
    {
      Icon: Lock,
      title: 'No Silent Link Pre-Fetching',
      description:
        'Scanning a QR code never makes a background HTTP request, protecting your IP address from tracking pixels.',
    },
    {
      Icon: ShieldCheck,
      title: 'Phishing & Dangerous URI Protection',
      description:
        'Flags Punycode homographs, @ credential tricks, raw IPs, URL shorteners, USSD dialer codes, executable downloads, and blocks javascript:/intent:/file: schemes.',
    },
    {
      Icon: Smartphone,
      title: 'Identical Web & Android App',
      description:
        'Built from one auditable open-source TypeScript codebase powering both the GitHub Pages site and the Android APK.',
    },
    {
      Icon: Code2,
      title: 'MIT Open Source',
      description:
        'Inspect, fork, audit, and build from source on GitHub (renantmagalhaes/ShieldQR).',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Why ShieldQR Exists
          </h2>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
            Most free QR apps wrap a simple camera view in full-screen ads, behavioral trackers, and dangerous auto-open redirects. ShieldQR gives you a fast, clean, security-hardened reader and generator with full transparency.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-400">
            This project is provided by{' '}
            <a
              href="https://rtm.cc"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
            >
              RTM (rtm.cc)
            </a>
          </span>
          <a
            href="https://github.com/renantmagalhaes/ShieldQR"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
            View on GitHub
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {guarantees.map(({ Icon, title, description }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 flex items-start gap-3"
          >
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 shrink-0">
              <Icon className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
