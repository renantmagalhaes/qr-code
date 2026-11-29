import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Coins,
  Contact,
  Copy,
  Download,
  FileText,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  buildEmailPayload,
  buildEventPayload,
  buildGeoPayload,
  buildPaymentPayload,
  buildPhonePayload,
  buildSmsPayload,
  buildTextPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWhatsAppPayload,
  buildWifiPayload,
  type EmailForm,
  type EventForm,
  type GeoForm,
  type PaymentForm,
  type PhoneForm,
  type QrGeneratorType,
  type SmsForm,
  type TextForm,
  type UrlForm,
  type VCardForm,
  type WhatsAppForm,
  type WifiForm,
} from '../lib/qrPayloads';
import {
  computeContrastRatio,
  generateQrDataUrl,
  generateQrSvg,
  isInvertedColors,
  type ErrorCorrectionLevel,
} from '../lib/qrGenerate';
import {
  copyPngToClipboard,
  copyText,
  exportPngDataUrl,
  exportSvgString,
  isNativeApp,
} from '../lib/platform';

interface GeneratorViewProps {
  onGenerated?: (payload: string) => void;
  onInspectPayload: (payload: string) => void;
}

const QR_TYPES: Array<{
  id: QrGeneratorType;
  label: string;
  Icon: typeof Globe;
}> = [
  { id: 'url', label: 'URL', Icon: Globe },
  { id: 'wifi', label: 'Wi-Fi', Icon: Wifi },
  { id: 'text', label: 'Text', Icon: FileText },
  { id: 'vcard', label: 'Contact', Icon: Contact },
  { id: 'email', label: 'Email', Icon: Mail },
  { id: 'phone', label: 'Phone', Icon: Phone },
  { id: 'sms', label: 'SMS', Icon: MessageSquare },
  { id: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
  { id: 'geo', label: 'Location', Icon: MapPin },
  { id: 'event', label: 'Event', Icon: Calendar },
  { id: 'payment', label: 'Payment', Icon: Coins },
];

const COLOR_PRESETS = [
  { name: 'Classic', fg: '#0f172a', bg: '#ffffff' },
  { name: 'Emerald', fg: '#064e3b', bg: '#ecfdf5' },
  { name: 'Ocean', fg: '#0c4a6e', bg: '#f0f9ff' },
  { name: 'High Contrast', fg: '#000000', bg: '#ffffff' },
];

const inputClass =
  'w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500';
const labelClass = 'block text-xs font-medium text-slate-300 mb-1';

export function GeneratorView({ onGenerated, onInspectPayload }: GeneratorViewProps) {
  const [activeType, setActiveType] = useState<QrGeneratorType>('url');

  const [urlForm, setUrlForm] = useState<UrlForm>({
    url: 'https://github.com/renantmagalhaes/ShieldQR',
    stripTrackers: true,
  });
  const [textForm, setTextForm] = useState<TextForm>({ text: '' });
  const [wifiForm, setWifiForm] = useState<WifiForm>({
    ssid: '',
    password: '',
    encryption: 'WPA',
    hidden: false,
  });
  const [vcardForm, setVcardForm] = useState<VCardForm>({
    firstName: '',
    lastName: '',
    organization: '',
    title: '',
    phone: '',
    email: '',
    website: '',
    street: '',
    city: '',
    country: '',
  });
  const [emailForm, setEmailForm] = useState<EmailForm>({ to: '', subject: '', body: '' });
  const [phoneForm, setPhoneForm] = useState<PhoneForm>({ phone: '' });
  const [smsForm, setSmsForm] = useState<SmsForm>({ phone: '', message: '' });
  const [whatsappForm, setWhatsappForm] = useState<WhatsAppForm>({ phone: '', message: '' });
  const [geoForm, setGeoForm] = useState<GeoForm>({ latitude: '', longitude: '', label: '' });
  const [eventForm, setEventForm] = useState<EventForm>({
    summary: '',
    location: '',
    start: '',
    end: '',
    description: '',
  });
  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    currency: 'bitcoin',
    recipient: '',
    amount: '',
    note: '',
  });

  const [ecLevel, setEcLevel] = useState<ErrorCorrectionLevel>('M');
  const [size, setSize] = useState<number>(512);
  const [margin, setMargin] = useState<number>(2);
  const [fgColor, setFgColor] = useState<string>('#0f172a');
  const [bgColor, setBgColor] = useState<string>('#ffffff');

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const built = useMemo(() => {
    switch (activeType) {
      case 'url':
        return buildUrlPayload(urlForm);
      case 'text':
        return buildTextPayload(textForm);
      case 'wifi':
        return buildWifiPayload(wifiForm);
      case 'vcard':
        return buildVCardPayload(vcardForm);
      case 'email':
        return buildEmailPayload(emailForm);
      case 'phone':
        return buildPhonePayload(phoneForm);
      case 'sms':
        return buildSmsPayload(smsForm);
      case 'whatsapp':
        return buildWhatsAppPayload(whatsappForm);
      case 'geo':
        return buildGeoPayload(geoForm);
      case 'event':
        return buildEventPayload(eventForm);
      case 'payment':
        return buildPaymentPayload(paymentForm);
    }
  }, [
    activeType,
    urlForm,
    textForm,
    wifiForm,
    vcardForm,
    emailForm,
    phoneForm,
    smsForm,
    whatsappForm,
    geoForm,
    eventForm,
    paymentForm,
  ]);

  const contrastRatio = useMemo(() => computeContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const inverted = useMemo(() => isInvertedColors(fgColor, bgColor), [fgColor, bgColor]);

  useEffect(() => {
    let cancelled = false;
    if (!built.payload || built.error) {
      setQrDataUrl('');
      setRenderError(null);
      return;
    }

    generateQrDataUrl(built.payload, {
      errorCorrectionLevel: ecLevel,
      width: size,
      margin,
      foreground: fgColor,
      background: bgColor,
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setRenderError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setQrDataUrl('');
          setRenderError(
            err instanceof Error
              ? err.message
              : 'Payload too large for selected QR settings.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [built.payload, built.error, ecLevel, size, margin, fgColor, bgColor]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2000);
  };

  const handleDownloadPng = async (preferShare = false) => {
    if (!qrDataUrl || !built.payload) return;
    await exportPngDataUrl(qrDataUrl, `shieldqr-${activeType}.png`, preferShare);
    onGenerated?.(built.payload);
    flashStatus(isNativeApp() || preferShare ? 'Opened share sheet' : 'PNG downloaded');
  };

  const handleDownloadSvg = async () => {
    if (!built.payload) return;
    const svg = await generateQrSvg(built.payload, {
      errorCorrectionLevel: ecLevel,
      width: size,
      margin,
      foreground: fgColor,
      background: bgColor,
    });
    await exportSvgString(svg, `shieldqr-${activeType}.svg`);
    onGenerated?.(built.payload);
    flashStatus(isNativeApp() ? 'Opened SVG share sheet' : 'SVG downloaded');
  };

  const handleCopyImage = async () => {
    if (!qrDataUrl) return;
    const ok = await copyPngToClipboard(qrDataUrl);
    if (ok) {
      onGenerated?.(built.payload);
      flashStatus('Image copied to clipboard');
    } else {
      flashStatus('Image copy unsupported here — use Download PNG');
    }
  };

  const handleCopyPayload = async () => {
    if (!built.payload) return;
    const ok = await copyText(built.payload);
    if (ok) flashStatus('Payload copied');
  };

  return (
    <div className="space-y-5">
      {/* QR Type Selector */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-1.5">
          {QR_TYPES.map(({ id, label, Icon }) => {
            const selected = activeType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveType(id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  selected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800/80 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Form + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Card */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4">
          {activeType === 'url' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="qr-url" className={labelClass}>
                  Website URL
                </label>
                <input
                  id="qr-url"
                  type="url"
                  value={urlForm.url}
                  onChange={(e) => setUrlForm({ ...urlForm, url: e.target.value })}
                  placeholder="https://example.org"
                  className={inputClass}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={urlForm.stripTrackers}
                  onChange={(e) =>
                    setUrlForm({ ...urlForm, stripTrackers: e.target.checked })
                  }
                  className="rounded border-slate-700 accent-emerald-500"
                />
                Automatically strip tracking parameters (utm_*, fbclid, gclid, etc.)
              </label>
            </div>
          )}

          {activeType === 'text' && (
            <div>
              <label htmlFor="qr-text" className={labelClass}>
                Plain Text Content
              </label>
              <textarea
                id="qr-text"
                rows={5}
                value={textForm.text}
                onChange={(e) => setTextForm({ text: e.target.value })}
                placeholder="Enter any plain text, note, or key..."
                className={inputClass}
              />
            </div>
          )}

          {activeType === 'wifi' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="wifi-ssid" className={labelClass}>
                  Network Name (SSID)
                </label>
                <input
                  id="wifi-ssid"
                  type="text"
                  value={wifiForm.ssid}
                  onChange={(e) => setWifiForm({ ...wifiForm, ssid: e.target.value })}
                  placeholder="Home_WiFi"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wifi-enc" className={labelClass}>
                    Encryption
                  </label>
                  <select
                    id="wifi-enc"
                    value={wifiForm.encryption}
                    onChange={(e) =>
                      setWifiForm({
                        ...wifiForm,
                        encryption: e.target.value as WifiForm['encryption'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP (Legacy)</option>
                    <option value="nopass">None (Open Network)</option>
                  </select>
                </div>
                {wifiForm.encryption !== 'nopass' && (
                  <div>
                    <label htmlFor="wifi-pass" className={labelClass}>
                      Password
                    </label>
                    <input
                      id="wifi-pass"
                      type="text"
                      value={wifiForm.password}
                      onChange={(e) => setWifiForm({ ...wifiForm, password: e.target.value })}
                      placeholder="Wi-Fi password"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wifiForm.hidden}
                  onChange={(e) => setWifiForm({ ...wifiForm, hidden: e.target.checked })}
                  className="accent-emerald-500"
                />
                Hidden SSID network
              </label>
            </div>
          )}

          {activeType === 'vcard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>First Name</label>
                <input
                  type="text"
                  value={vcardForm.firstName}
                  onChange={(e) => setVcardForm({ ...vcardForm, firstName: e.target.value })}
                  placeholder="Ada"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Last Name</label>
                <input
                  type="text"
                  value={vcardForm.lastName}
                  onChange={(e) => setVcardForm({ ...vcardForm, lastName: e.target.value })}
                  placeholder="Lovelace"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Organization</label>
                <input
                  type="text"
                  value={vcardForm.organization}
                  onChange={(e) =>
                    setVcardForm({ ...vcardForm, organization: e.target.value })
                  }
                  placeholder="Analytical Engine Lab"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Job Title</label>
                <input
                  type="text"
                  value={vcardForm.title}
                  onChange={(e) => setVcardForm({ ...vcardForm, title: e.target.value })}
                  placeholder="Engineer"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  type="tel"
                  value={vcardForm.phone}
                  onChange={(e) => setVcardForm({ ...vcardForm, phone: e.target.value })}
                  placeholder="+1 555 010 9999"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  value={vcardForm.email}
                  onChange={(e) => setVcardForm({ ...vcardForm, email: e.target.value })}
                  placeholder="ada@example.org"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Website</label>
                <input
                  type="url"
                  value={vcardForm.website}
                  onChange={(e) => setVcardForm({ ...vcardForm, website: e.target.value })}
                  placeholder="https://example.org"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={vcardForm.street}
                  onChange={(e) => setVcardForm({ ...vcardForm, street: e.target.value })}
                  placeholder="Street"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={vcardForm.city}
                  onChange={(e) => setVcardForm({ ...vcardForm, city: e.target.value })}
                  placeholder="City"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={vcardForm.country}
                  onChange={(e) => setVcardForm({ ...vcardForm, country: e.target.value })}
                  placeholder="Country"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'email' && (
            <div className="space-y-3">
              <div>
                <label className={labelClass}>Recipient Email</label>
                <input
                  type="email"
                  value={emailForm.to}
                  onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })}
                  placeholder="hello@example.org"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Subject (optional)</label>
                <input
                  type="text"
                  value={emailForm.subject}
                  onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                  placeholder="Quick question"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Message Body (optional)</label>
                <textarea
                  rows={3}
                  value={emailForm.body}
                  onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })}
                  placeholder="Hi..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'phone' && (
            <div>
              <label className={labelClass}>Phone Number</label>
              <input
                type="tel"
                value={phoneForm.phone}
                onChange={(e) => setPhoneForm({ phone: e.target.value })}
                placeholder="+1 555 010 9999"
                className={inputClass}
              />
            </div>
          )}

          {activeType === 'sms' && (
            <div className="space-y-3">
              <div>
                <label className={labelClass}>Phone Number</label>
                <input
                  type="tel"
                  value={smsForm.phone}
                  onChange={(e) => setSmsForm({ ...smsForm, phone: e.target.value })}
                  placeholder="+1 555 010 9999"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Pre-filled SMS Message (optional)</label>
                <textarea
                  rows={3}
                  value={smsForm.message}
                  onChange={(e) => setSmsForm({ ...smsForm, message: e.target.value })}
                  placeholder="Message text..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'whatsapp' && (
            <div className="space-y-3">
              <div>
                <label className={labelClass}>WhatsApp Number (with country code)</label>
                <input
                  type="tel"
                  value={whatsappForm.phone}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, phone: e.target.value })}
                  placeholder="+55 11 99999 9999"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Pre-filled Message (optional)</label>
                <textarea
                  rows={3}
                  value={whatsappForm.message}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, message: e.target.value })}
                  placeholder="Hello!"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'geo' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={geoForm.latitude}
                    onChange={(e) => setGeoForm({ ...geoForm, latitude: e.target.value })}
                    placeholder="-23.55052"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={geoForm.longitude}
                    onChange={(e) => setGeoForm({ ...geoForm, longitude: e.target.value })}
                    placeholder="-46.63331"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Place Label (optional)</label>
                <input
                  type="text"
                  value={geoForm.label}
                  onChange={(e) => setGeoForm({ ...geoForm, label: e.target.value })}
                  placeholder="Meeting Point"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'event' && (
            <div className="space-y-3">
              <div>
                <label className={labelClass}>Event Title</label>
                <input
                  type="text"
                  value={eventForm.summary}
                  onChange={(e) => setEventForm({ ...eventForm, summary: e.target.value })}
                  placeholder="Open-Source Meetup"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Start</label>
                  <input
                    type="datetime-local"
                    value={eventForm.start}
                    onChange={(e) => setEventForm({ ...eventForm, start: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>End (optional)</label>
                  <input
                    type="datetime-local"
                    value={eventForm.end}
                    onChange={(e) => setEventForm({ ...eventForm, end: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Location (optional)</label>
                <input
                  type="text"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  placeholder="Room 101 or URL"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Description (optional)</label>
                <textarea
                  rows={2}
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {activeType === 'payment' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Payment Network</label>
                  <select
                    value={paymentForm.currency}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        currency: e.target.value as PaymentForm['currency'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="bitcoin">Bitcoin (bitcoin:)</option>
                    <option value="ethereum">Ethereum (ethereum:)</option>
                    <option value="upi">UPI (upi://pay)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Amount (optional)</label>
                  <input
                    type="text"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    placeholder="0.005"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>
                  {paymentForm.currency === 'upi' ? 'UPI VPA ID' : 'Wallet Address'}
                </label>
                <input
                  type="text"
                  value={paymentForm.recipient}
                  onChange={(e) => setPaymentForm({ ...paymentForm, recipient: e.target.value })}
                  placeholder={
                    paymentForm.currency === 'upi' ? 'name@bank' : 'bc1q...'
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Label / Note (optional)</label>
                <input
                  type="text"
                  value={paymentForm.note}
                  onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  placeholder="Invoice #42"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {/* Style & Error Correction Options */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                QR Appearance & Resilience
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setFgColor(preset.fg);
                      setBgColor(preset.bg);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Error Correction</label>
                <select
                  value={ecLevel}
                  onChange={(e) => setEcLevel(e.target.value as ErrorCorrectionLevel)}
                  className={inputClass}
                >
                  <option value="L">L (7%)</option>
                  <option value="M">M (15%)</option>
                  <option value="Q">Q (25%)</option>
                  <option value="H">H (30%)</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>PNG Size</label>
                <select
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className={inputClass}
                >
                  <option value={256}>256 px</option>
                  <option value={512}>512 px</option>
                  <option value={1024}>1024 px</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Foreground</label>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="h-9 w-full rounded-xl bg-slate-950 border border-slate-800 p-1 cursor-pointer"
                />
              </div>
              <div>
                <label className={labelClass}>Background</label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-9 w-full rounded-xl bg-slate-950 border border-slate-800 p-1 cursor-pointer"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={margin > 0}
                onChange={(e) => setMargin(e.target.checked ? 2 : 0)}
                className="accent-emerald-500"
              />
              Include quiet-zone border (recommended for reliable scanning)
            </label>

            {((contrastRatio !== null && contrastRatio < 4.5) || inverted) && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-950/50 border border-amber-500/40 p-2.5 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  {inverted
                    ? 'Light foreground on dark background may fail on some older scanners.'
                    : `Low color contrast (${contrastRatio?.toFixed(1)}:1). Aim for at least 4.5:1 for reliable scanning.`}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live QR Preview & Export */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-100">Live Preview</span>
            {built.payload && (
              <span className="text-xs font-mono text-slate-400">
                {new TextEncoder().encode(built.payload).length} bytes
              </span>
            )}
          </div>

          <div className="rounded-2xl bg-slate-950 border border-slate-800 p-5 flex items-center justify-center min-h-[260px]">
            {built.error ? (
              <p className="text-xs text-slate-400 text-center max-w-xs">{built.error}</p>
            ) : renderError ? (
              <p className="text-xs text-rose-300 text-center max-w-xs">{renderError}</p>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Generated QR code"
                className="w-56 h-56 sm:w-64 sm:h-64 rounded-xl shadow-lg object-contain"
              />
            ) : (
              <p className="text-xs text-slate-500">Fill in the fields to generate a QR code.</p>
            )}
          </div>

          {built.payload && !built.error && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadPng(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isNativeApp() ? 'Save / Share PNG' : 'Download PNG'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isNativeApp() ? 'Share SVG' : 'Download SVG'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyImage}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Image
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPng(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Raw Payload
                </button>
                <button
                  type="button"
                  onClick={() => onInspectPayload(built.payload)}
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Check in Security Reader
                </button>
              </div>

              {statusMsg && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-xl px-3 py-2">
                  <Check className="w-3.5 h-3.5" />
                  {statusMsg}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
