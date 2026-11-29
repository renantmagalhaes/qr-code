export type QrGeneratorType =
  | 'url'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'sms'
  | 'whatsapp'
  | 'geo'
  | 'event'
  | 'payment';

export interface UrlForm {
  url: string;
  stripTrackers: boolean;
}

export interface TextForm {
  text: string;
}

export interface WifiForm {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface VCardForm {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  street: string;
  city: string;
  country: string;
}

export interface EmailForm {
  to: string;
  subject: string;
  body: string;
}

export interface PhoneForm {
  phone: string;
}

export interface SmsForm {
  phone: string;
  message: string;
}

export interface WhatsAppForm {
  phone: string;
  message: string;
}

export interface GeoForm {
  latitude: string;
  longitude: string;
  label: string;
}

export interface EventForm {
  summary: string;
  location: string;
  start: string;
  end: string;
  description: string;
}

export interface PaymentForm {
  currency: 'bitcoin' | 'ethereum' | 'upi';
  recipient: string;
  amount: string;
  note: string;
}

const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'igsh',
  'si',
  'ref_src',
  'ref_url',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
]);

function escapeWifi(val: string): string {
  return val.replace(/([\\;,:"'])/g, '\\$1');
}

function formatIcsDateTime(localDateTime: string): string {
  if (!localDateTime) return '';
  // Input format from <input type="datetime-local">: YYYY-MM-DDTHH:mm
  const cleaned = localDateTime.replace(/[-:]/g, '');
  return cleaned.length === 13 ? `${cleaned}00` : cleaned;
}

export function buildUrlPayload(form: UrlForm): { payload: string; error?: string } {
  const trimmed = form.url.trim();
  if (!trimmed) return { payload: '', error: 'Enter a website URL.' };

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (form.stripTrackers) {
      for (const key of Array.from(parsed.searchParams.keys())) {
        const lower = key.toLowerCase();
        if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) {
          parsed.searchParams.delete(key);
        }
      }
    }
    return { payload: parsed.toString() };
  } catch {
    return { payload: '', error: 'Enter a valid URL (e.g., https://example.org).' };
  }
}

export function buildTextPayload(form: TextForm): { payload: string; error?: string } {
  if (!form.text.trim()) return { payload: '', error: 'Enter text to encode.' };
  return { payload: form.text };
}

export function buildWifiPayload(form: WifiForm): { payload: string; error?: string } {
  if (!form.ssid.trim()) return { payload: '', error: 'Enter a Wi-Fi network name (SSID).' };
  if (form.encryption !== 'nopass' && !form.password) {
    return { payload: '', error: 'Enter a Wi-Fi password or select "None (Open)".' };
  }
  const parts = [
    `T:${form.encryption}`,
    `S:${escapeWifi(form.ssid.trim())}`,
  ];
  if (form.encryption !== 'nopass') {
    parts.push(`P:${escapeWifi(form.password)}`);
  }
  if (form.hidden) {
    parts.push('H:true');
  }
  return { payload: `WIFI:${parts.join(';')};;` };
}

export function buildVCardPayload(form: VCardForm): { payload: string; error?: string } {
  const first = form.firstName.trim();
  const last = form.lastName.trim();
  const org = form.organization.trim();
  if (!first && !last && !org) {
    return { payload: '', error: 'Enter at least a name or organization.' };
  }
  const fullName = [first, last].filter(Boolean).join(' ') || org;
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${last};${first};;;`,
    `FN:${fullName}`,
  ];
  if (org) lines.push(`ORG:${org}`);
  if (form.title.trim()) lines.push(`TITLE:${form.title.trim()}`);
  if (form.phone.trim()) lines.push(`TEL;TYPE=CELL:${form.phone.trim()}`);
  if (form.email.trim()) lines.push(`EMAIL:${form.email.trim()}`);
  if (form.website.trim()) {
    const web = /^https?:\/\//i.test(form.website.trim())
      ? form.website.trim()
      : `https://${form.website.trim()}`;
    lines.push(`URL:${web}`);
  }
  if (form.street.trim() || form.city.trim() || form.country.trim()) {
    lines.push(
      `ADR;TYPE=HOME:;;${form.street.trim()};${form.city.trim()};;;${form.country.trim()}`,
    );
  }
  lines.push('END:VCARD');
  return { payload: lines.join('\n') };
}

export function buildEmailPayload(form: EmailForm): { payload: string; error?: string } {
  const to = form.to.trim();
  if (!to || !to.includes('@')) return { payload: '', error: 'Enter a valid email address.' };
  const params = new URLSearchParams();
  if (form.subject.trim()) params.set('subject', form.subject.trim());
  if (form.body.trim()) params.set('body', form.body.trim());
  const qs = params.toString();
  return { payload: qs ? `mailto:${to}?${qs}` : `mailto:${to}` };
}

export function buildPhonePayload(form: PhoneForm): { payload: string; error?: string } {
  const cleaned = form.phone.trim().replace(/\s+/g, '');
  if (!cleaned) return { payload: '', error: 'Enter a phone number.' };
  if (/[*#]/.test(cleaned)) {
    return {
      payload: '',
      error: 'Dialer service codes (* or #) are blocked for safety.',
    };
  }
  return { payload: `tel:${cleaned}` };
}

export function buildSmsPayload(form: SmsForm): { payload: string; error?: string } {
  const phone = form.phone.trim().replace(/\s+/g, '');
  if (!phone) return { payload: '', error: 'Enter a recipient phone number.' };
  const msg = form.message.trim();
  return { payload: msg ? `smsto:${phone}:${msg}` : `smsto:${phone}` };
}

export function buildWhatsAppPayload(form: WhatsAppForm): { payload: string; error?: string } {
  const digits = form.phone.replace(/[^\d]/g, '');
  if (!digits) {
    return {
      payload: '',
      error: 'Enter an international phone number with country code (digits only).',
    };
  }
  const msg = form.message.trim();
  const qs = msg ? `?text=${encodeURIComponent(msg)}` : '';
  return { payload: `https://wa.me/${digits}${qs}` };
}

export function buildGeoPayload(form: GeoForm): { payload: string; error?: string } {
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  if (
    !form.latitude.trim() ||
    !form.longitude.trim() ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      payload: '',
      error: 'Enter valid latitude (-90..90) and longitude (-180..180).',
    };
  }
  const label = form.label.trim();
  const base = `geo:${lat},${lng}`;
  return { payload: label ? `${base}?q=${encodeURIComponent(label)}` : base };
}

export function buildEventPayload(form: EventForm): { payload: string; error?: string } {
  if (!form.summary.trim()) return { payload: '', error: 'Enter an event title.' };
  if (!form.start) return { payload: '', error: 'Select a start date & time.' };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT'];
  lines.push(`SUMMARY:${form.summary.trim()}`);
  lines.push(`DTSTART:${formatIcsDateTime(form.start)}`);
  if (form.end) lines.push(`DTEND:${formatIcsDateTime(form.end)}`);
  if (form.location.trim()) lines.push(`LOCATION:${form.location.trim()}`);
  if (form.description.trim()) lines.push(`DESCRIPTION:${form.description.trim()}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return { payload: lines.join('\n') };
}

export function buildPaymentPayload(form: PaymentForm): { payload: string; error?: string } {
  const recipient = form.recipient.trim();
  if (!recipient) return { payload: '', error: 'Enter a recipient address or UPI ID.' };

  if (form.currency === 'upi') {
    const params = new URLSearchParams({ pa: recipient });
    if (form.amount.trim()) params.set('am', form.amount.trim());
    if (form.note.trim()) params.set('tn', form.note.trim());
    params.set('cu', 'INR');
    return { payload: `upi://pay?${params.toString()}` };
  }

  const params = new URLSearchParams();
  if (form.amount.trim()) params.set('amount', form.amount.trim());
  if (form.note.trim()) params.set('label', form.note.trim());
  const qs = params.toString();
  return {
    payload: qs ? `${form.currency}:${recipient}?${qs}` : `${form.currency}:${recipient}`,
  };
}
