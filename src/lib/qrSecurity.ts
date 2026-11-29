export type RiskLevel = 'safe' | 'caution' | 'dangerous';

export type PayloadKind =
  | 'url'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'sms'
  | 'geo'
  | 'event'
  | 'payment'
  | 'dangerous-uri'
  | 'text';

export interface SecurityFinding {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  description: string;
}

export interface ParsedUrlDetails {
  originalUrl: string;
  cleanedUrl: string;
  removedTrackers: string[];
  protocol: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  isHttps: boolean;
  isPunycode: boolean;
  hasUserinfo: boolean;
  isIpAddress: boolean;
  isShortener: boolean;
}

export interface ParsedWifiDetails {
  ssid: string;
  encryption: 'WPA' | 'WEP' | 'nopass' | string;
  password: string;
  hidden: boolean;
}

export interface ParsedVCardDetails {
  fullName?: string;
  organization?: string;
  title?: string;
  phones: string[];
  emails: string[];
  urls: string[];
  address?: string;
}

export interface ParsedEmailDetails {
  to: string;
  subject?: string;
  body?: string;
}

export interface ParsedSmsDetails {
  to: string;
  body?: string;
}

export interface ParsedGeoDetails {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface ParsedEventDetails {
  summary?: string;
  location?: string;
  start?: string;
  end?: string;
  description?: string;
}

export interface ParsedPaymentDetails {
  scheme: string;
  recipient: string;
  amount?: string;
  currency?: string;
  note?: string;
}

export interface SecurityAnalysis {
  raw: string;
  kind: PayloadKind;
  risk: RiskLevel;
  summary: string;
  findings: SecurityFinding[];
  url?: ParsedUrlDetails;
  wifi?: ParsedWifiDetails;
  vcard?: ParsedVCardDetails;
  email?: ParsedEmailDetails;
  sms?: ParsedSmsDetails;
  phone?: string;
  geo?: ParsedGeoDetails;
  event?: ParsedEventDetails;
  payment?: ParsedPaymentDetails;
  embeddedUrls: string[];
  canOpenSafely: boolean;
}

const DANGEROUS_SCHEMES = new Set([
  'javascript',
  'vbscript',
  'data',
  'file',
  'blob',
  'intent',
  'about',
  'ms-msdt',
  'search-ms',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'v.gd',
  'buff.ly',
  'rebrand.ly',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'tiny.cc',
  's.id',
  'lnkd.in',
  't.ly',
  'qr.ae',
  'me-qr.com',
  'qrco.de',
  'qrfy.com',
  'u.to',
  'x.co',
]);

const EXECUTABLE_EXTENSIONS = [
  '.apk',
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.scr',
  '.dmg',
  '.pkg',
  '.deb',
  '.rpm',
  '.sh',
  '.jar',
  '.iso',
];

const TRACKING_PARAM_EXACT = new Set([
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
  'oly_enc_id',
  'oly_anon_id',
  'vero_id',
  'yclid',
  'zanpid',
  '_openstat',
  'spm',
  'scm',
]);

const PROTECTED_BRANDS = [
  'paypal',
  'google',
  'apple',
  'microsoft',
  'amazon',
  'netflix',
  'binance',
  'coinbase',
  'metamask',
  'instagram',
  'facebook',
  'whatsapp',
  'chase',
  'wellsfargo',
  'bankofamerica',
  'citibank',
];

const CONFUSING_TLDS = new Set(['zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq']);

const BIDI_OR_INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/;
const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

function isIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function isPrivateOrLocalIp(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === 'localhost' || clean === '::1' || clean === '0.0.0.0') return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return true;
  }
  if (!isIpv4(clean)) return false;
  const [a, b] = clean.split('.').map(Number);
  return (
    a === 127 ||
    a === 10 ||
    a === 0 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

function unescapeWifiValue(value: string): string {
  return value.replace(/\\([\\;,:"'])/g, '$1');
}

function parseWifiPayload(raw: string): ParsedWifiDetails {
  const body = raw.slice(5); // strip WIFI:
  const fields: Record<string, string> = {};
  let current = '';
  let escaped = false;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (escaped) {
      current += '\\' + ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === ';') {
      const colonIdx = current.indexOf(':');
      if (colonIdx !== -1) {
        const key = current.slice(0, colonIdx).toUpperCase();
        const val = current.slice(colonIdx + 1);
        fields[key] = unescapeWifiValue(val);
      }
      current = '';
      continue;
    }
    current += ch;
  }

  return {
    ssid: fields['S'] ?? '',
    encryption: fields['T'] || 'nopass',
    password: fields['P'] ?? '',
    hidden: (fields['H'] ?? '').toLowerCase() === 'true',
  };
}

function parseVCardPayload(raw: string): ParsedVCardDetails {
  const unfolded = raw.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const result: ParsedVCardDetails = { phones: [], emails: [], urls: [] };

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const rawKey = line.slice(0, colonIdx).toUpperCase();
    const key = rawKey.split(';')[0];
    const value = line.slice(colonIdx + 1).trim();
    if (!value) continue;

    switch (key) {
      case 'FN':
        result.fullName = value;
        break;
      case 'N':
        if (!result.fullName) {
          const parts = value.split(';').filter(Boolean);
          result.fullName = parts.slice(0, 2).reverse().join(' ').trim();
        }
        break;
      case 'ORG':
        result.organization = value.replace(/;/g, ' ').trim();
        break;
      case 'TITLE':
        result.title = value;
        break;
      case 'TEL':
        result.phones.push(value);
        break;
      case 'EMAIL':
        result.emails.push(value);
        break;
      case 'URL':
        result.urls.push(value);
        break;
      case 'ADR':
        result.address = value
          .split(';')
          .map((p) => p.trim())
          .filter(Boolean)
          .join(', ');
        break;
    }
  }
  return result;
}

function parseMecardPayload(raw: string): ParsedVCardDetails {
  const body = raw.slice(7); // strip MECARD:
  const result: ParsedVCardDetails = { phones: [], emails: [], urls: [] };
  for (const part of body.split(';')) {
    const idx = part.indexOf(':');
    if (idx === -1) continue;
    const key = part.slice(0, idx).toUpperCase();
    const val = part.slice(idx + 1).trim();
    if (!val) continue;
    if (key === 'N') result.fullName = val.replace(/,/g, ' ').trim();
    else if (key === 'ORG') result.organization = val;
    else if (key === 'TEL') result.phones.push(val);
    else if (key === 'EMAIL') result.emails.push(val);
    else if (key === 'URL') result.urls.push(val);
    else if (key === 'ADR') result.address = val;
  }
  return result;
}

function parseEventPayload(raw: string): ParsedEventDetails {
  const unfolded = raw.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const event: ParsedEventDetails = {};
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).split(';')[0].toUpperCase();
    const val = line.slice(idx + 1).trim();
    if (key === 'SUMMARY') event.summary = val;
    else if (key === 'LOCATION') event.location = val;
    else if (key === 'DTSTART') event.start = val;
    else if (key === 'DTEND') event.end = val;
    else if (key === 'DESCRIPTION') event.description = val;
  }
  return event;
}

function extractEmbeddedUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

function analyzeUrl(rawUrl: string, findings: SecurityFinding[]): ParsedUrlDetails {
  const parsed = new URL(rawUrl);
  const hostname = parsed.hostname.toLowerCase();
  const isHttps = parsed.protocol === 'https:';
  const hasUserinfo = Boolean(parsed.username || parsed.password);
  const isIpAddress =
    isIpv4(hostname) || (hostname.startsWith('[') && hostname.endsWith(']'));
  const isPunycode =
    hostname.split('.').some((label) => label.startsWith('xn--')) ||
    /[^\x00-\x7F]/.test(rawUrl.split('://')[1]?.split(/[/?#]/)[0] ?? '');

  const labels = hostname.split('.').filter(Boolean);
  const tld = labels[labels.length - 1] ?? '';

  // Check if host matches or is subdomain of a known shortener
  const isShortener = Array.from(URL_SHORTENERS).some(
    (s) => hostname === s || hostname.endsWith(`.${s}`),
  );

  // Strip tracking parameters
  const cleanUrlObj = new URL(parsed.toString());
  const removedTrackers: string[] = [];
  for (const key of Array.from(cleanUrlObj.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_') || TRACKING_PARAM_EXACT.has(lower)) {
      removedTrackers.push(key);
      cleanUrlObj.searchParams.delete(key);
    }
  }

  if (hasUserinfo) {
    findings.push({
      id: 'url-userinfo',
      severity: 'danger',
      title: 'Embedded credentials / "@" phishing trick',
      description:
        'This URL contains a username/password prefix before "@". Attackers use this (e.g. https://trusted.com@evil.com) to disguise the real destination host.',
    });
  }

  if (isPunycode) {
    findings.push({
      id: 'url-punycode',
      severity: 'danger',
      title: 'Internationalized domain (IDN / Punycode) detected',
      description: `The domain resolves to "${hostname}". Lookalike Unicode characters can impersonate legitimate brands (homograph attack). Verify every character carefully.`,
    });
  }

  if (isIpAddress) {
    const isLocal = isPrivateOrLocalIp(hostname);
    findings.push({
      id: 'url-ip',
      severity: isLocal ? 'danger' : 'warning',
      title: isLocal ? 'Local / private IP address target' : 'Direct IP address instead of domain name',
      description: isLocal
        ? `Points to internal/local address (${hostname}), which could target your router, local network services, or localhost.`
        : `Uses a raw IP address (${hostname}) rather than a verifiable domain name.`,
    });
  }

  if (!isHttps) {
    findings.push({
      id: 'url-http',
      severity: 'warning',
      title: 'Unencrypted HTTP connection',
      description:
        'Traffic over plain HTTP is not encrypted and can be intercepted or modified on public Wi-Fi networks.',
    });
  }

  if (isShortener) {
    findings.push({
      id: 'url-shortener',
      severity: 'warning',
      title: 'Masked URL shortener',
      description: `Uses "${hostname}", which hides the final destination until followed. ShieldQR does not pre-fetch links to protect your IP and privacy.`,
    });
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    findings.push({
      id: 'url-port',
      severity: 'warning',
      title: `Non-standard network port (:${parsed.port})`,
      description:
        'Legitimate public websites rarely use custom port numbers in QR codes.',
    });
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const matchedExt = EXECUTABLE_EXTENSIONS.find((ext) => lowerPath.endsWith(ext));
  if (matchedExt) {
    findings.push({
      id: 'url-executable',
      severity: 'danger',
      title: `Direct download of executable/package (${matchedExt})`,
      description:
        'This link points directly to an installable or executable file. Never install apps or run scripts from untrusted QR codes.',
    });
  }

  // Brand impersonation heuristic: brand appears in subdomain, not in registrable domain
  if (labels.length >= 3) {
    const registrable = labels.slice(-2).join('.');
    const subdomainPart = labels.slice(0, -2).join('.');
    const spoofedBrand = PROTECTED_BRANDS.find(
      (brand) => subdomainPart.includes(brand) && !registrable.includes(brand),
    );
    if (spoofedBrand) {
      findings.push({
        id: 'url-brand-spoof',
        severity: 'danger',
        title: `Possible "${spoofedBrand}" brand impersonation`,
        description: `The subdomain mentions "${spoofedBrand}", while the actual domain owner is "${registrable}".`,
      });
    }
  }

  if (CONFUSING_TLDS.has(tld)) {
    findings.push({
      id: 'url-tld',
      severity: 'warning',
      title: `High-risk or confusing top-level domain (.${tld})`,
      description: `Domains ending in .${tld} are frequently abused in phishing campaigns or mistaken for file extensions.`,
    });
  }

  if (removedTrackers.length > 0) {
    findings.push({
      id: 'url-trackers',
      severity: 'info',
      title: `${removedTrackers.length} tracking parameter(s) detected`,
      description: `Found tracking parameters (${removedTrackers.join(', ')}). Use "Clean URL" to strip them before opening or sharing.`,
    });
  }

  return {
    originalUrl: rawUrl,
    cleanedUrl: cleanUrlObj.toString(),
    removedTrackers,
    protocol: parsed.protocol.replace(':', ''),
    hostname,
    port: parsed.port,
    pathname: parsed.pathname || '/',
    search: parsed.search,
    isHttps,
    isPunycode,
    hasUserinfo,
    isIpAddress,
    isShortener,
  };
}

function computeRisk(findings: SecurityFinding[], kind: PayloadKind): RiskLevel {
  if (kind === 'dangerous-uri') return 'dangerous';
  if (findings.some((f) => f.severity === 'danger')) return 'dangerous';
  if (findings.some((f) => f.severity === 'warning')) return 'caution';
  return 'safe';
}

export function analyzeQrPayload(rawInput: string): SecurityAnalysis {
  const raw = rawInput.trim();
  const findings: SecurityFinding[] = [];

  if (!raw) {
    return {
      raw: '',
      kind: 'text',
      risk: 'caution',
      summary: 'Empty QR code payload',
      findings: [
        {
          id: 'empty',
          severity: 'warning',
          title: 'Empty payload',
          description: 'The decoded QR code contains no visible characters.',
        },
      ],
      embeddedUrls: [],
      canOpenSafely: false,
    };
  }

  if (BIDI_OR_INVISIBLE_RE.test(rawInput)) {
    findings.push({
      id: 'bidi-invisible',
      severity: 'danger',
      title: 'Hidden Unicode / directional override characters detected',
      description:
        'This payload contains invisible zero-width or bidirectional override characters, which can visually disguise text or filenames.',
    });
  }

  if (CONTROL_CHARS_RE.test(rawInput)) {
    findings.push({
      id: 'control-chars',
      severity: 'warning',
      title: 'Non-printable control characters detected',
      description:
        'This payload contains unexpected ASCII control characters.',
    });
  }

  // Check scheme prefix
  const schemeMatch = raw.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  const scheme = schemeMatch ? schemeMatch[1].toLowerCase() : null;

  // 1. Dangerous URI schemes
  if (scheme && DANGEROUS_SCHEMES.has(scheme)) {
    findings.push({
      id: 'dangerous-scheme',
      severity: 'danger',
      title: `Blocked dangerous URI scheme (${scheme}:)`,
      description:
        'This QR code attempts to invoke an executable, inline script, local file, or Android intent URI. ShieldQR blocks automatic execution.',
    });
    return {
      raw,
      kind: 'dangerous-uri',
      risk: 'dangerous',
      summary: `Dangerous ${scheme}: payload blocked`,
      findings,
      embeddedUrls: [],
      canOpenSafely: false,
    };
  }

  // 2. HTTP / HTTPS URL
  if (scheme === 'http' || scheme === 'https') {
    try {
      const urlDetails = analyzeUrl(raw, findings);
      const risk = computeRisk(findings, 'url');
      if (risk === 'safe' && findings.length === 0) {
        findings.push({
          id: 'url-clean',
          severity: 'info',
          title: 'HTTPS link passed local security checks',
          description: `Points to "${urlDetails.hostname}" over encrypted HTTPS with no homograph, IP, shortener, or executable red flags.`,
        });
      }
      return {
        raw,
        kind: 'url',
        risk,
        summary: `Website link to ${urlDetails.hostname}`,
        findings,
        url: urlDetails,
        embeddedUrls: [],
        canOpenSafely: risk !== 'dangerous',
      };
    } catch {
      findings.push({
        id: 'url-malformed',
        severity: 'danger',
        title: 'Malformed URL structure',
        description: 'The URL could not be parsed cleanly and may exploit parser discrepancies.',
      });
      return {
        raw,
        kind: 'url',
        risk: 'dangerous',
        summary: 'Malformed URL',
        findings,
        embeddedUrls: [],
        canOpenSafely: false,
      };
    }
  }

  // 3. Wi-Fi
  if (raw.toUpperCase().startsWith('WIFI:')) {
    const wifi = parseWifiPayload(raw);
    const encUpper = wifi.encryption.toUpperCase();
    if (encUpper === 'NOPASS' || !wifi.encryption) {
      findings.push({
        id: 'wifi-open',
        severity: 'warning',
        title: 'Open / unencrypted Wi-Fi network',
        description:
          'This Wi-Fi network has no password encryption. Nearby attackers can monitor unencrypted traffic.',
      });
    } else if (encUpper === 'WEP') {
      findings.push({
        id: 'wifi-wep',
        severity: 'danger',
        title: 'Obsolete WEP encryption',
        description:
          'WEP encryption can be cracked in minutes. Avoid connecting to untrusted WEP networks.',
      });
    } else {
      findings.push({
        id: 'wifi-encrypted',
        severity: 'info',
        title: `Encrypted Wi-Fi (${wifi.encryption})`,
        description: `Configures Wi-Fi access for SSID "${wifi.ssid || '(empty)'}". Verify the network name matches your venue.`,
      });
    }
    const risk = computeRisk(findings, 'wifi');
    return {
      raw,
      kind: 'wifi',
      risk,
      summary: `Wi-Fi network: ${wifi.ssid || 'Unnamed'}`,
      findings,
      wifi,
      embeddedUrls: [],
      canOpenSafely: risk !== 'dangerous',
    };
  }

  // 4. vCard / MECARD
  if (raw.toUpperCase().startsWith('BEGIN:VCARD') || raw.toUpperCase().startsWith('MECARD:')) {
    const vcard = raw.toUpperCase().startsWith('BEGIN:VCARD')
      ? parseVCardPayload(raw)
      : parseMecardPayload(raw);
    for (const u of vcard.urls) {
      try {
        analyzeUrl(u, findings);
      } catch {
        findings.push({
          id: 'vcard-bad-url',
          severity: 'warning',
          title: 'Invalid URL inside contact card',
          description: `Contact contains malformed URL: ${u}`,
        });
      }
    }
    if (findings.length === 0) {
      findings.push({
        id: 'vcard-ok',
        severity: 'info',
        title: 'Contact card parsed locally',
        description: 'Review contact details before saving to your address book.',
      });
    }
    const risk = computeRisk(findings, 'vcard');
    return {
      raw,
      kind: 'vcard',
      risk,
      summary: `Contact: ${vcard.fullName || vcard.organization || 'vCard'}`,
      findings,
      vcard,
      embeddedUrls: vcard.urls,
      canOpenSafely: risk !== 'dangerous',
    };
  }

  // 5. Calendar Event
  if (raw.toUpperCase().includes('BEGIN:VEVENT')) {
    const event = parseEventPayload(raw);
    const embeddedUrls = extractEmbeddedUrls(raw);
    findings.push({
      id: 'event-info',
      severity: 'info',
      title: 'Calendar event invitation',
      description: 'Verify event title, time, and any embedded links before importing.',
    });
    const risk = computeRisk(findings, 'event');
    return {
      raw,
      kind: 'event',
      risk,
      summary: `Event: ${event.summary || 'Calendar Event'}`,
      findings,
      event,
      embeddedUrls,
      canOpenSafely: true,
    };
  }

  // 6. Email
  if (scheme === 'mailto' || raw.toUpperCase().startsWith('MATMSG:')) {
    let email: ParsedEmailDetails = { to: '' };
    if (scheme === 'mailto') {
      try {
        const u = new URL(raw);
        email = {
          to: decodeURIComponent(u.pathname),
          subject: u.searchParams.get('subject') ?? undefined,
          body: u.searchParams.get('body') ?? undefined,
        };
      } catch {
        email = { to: raw.slice(7) };
      }
    } else {
      const toMatch = raw.match(/TO:([^;]*)/i);
      const subMatch = raw.match(/SUB:([^;]*)/i);
      const bodyMatch = raw.match(/BODY:([^;]*)/i);
      email = {
        to: toMatch?.[1] ?? '',
        subject: subMatch?.[1],
        body: bodyMatch?.[1],
      };
    }
    const embeddedUrls = extractEmbeddedUrls(email.body ?? '');
    findings.push({
      id: 'email-info',
      severity: 'info',
      title: 'Pre-filled email draft',
      description: `Prepares an email to "${email.to}". Sending still requires your confirmation.`,
    });
    const risk = computeRisk(findings, 'email');
    return {
      raw,
      kind: 'email',
      risk,
      summary: `Email to ${email.to || '(recipient)'}`,
      findings,
      email,
      embeddedUrls,
      canOpenSafely: risk !== 'dangerous',
    };
  }

  // 7. Phone / Dialer (check for USSD/MMI codes!)
  if (scheme === 'tel') {
    const phone = decodeURIComponent(raw.slice(4)).trim();
    const isUssd = /[*#]/.test(phone);
    if (isUssd) {
      findings.push({
        id: 'phone-ussd',
        severity: 'danger',
        title: 'Dialer USSD / MMI service code detected',
        description: `The number "${phone}" contains "*" or "#" codes that can trigger carrier call-forwarding, SIM, or device service actions.`,
      });
    } else {
      findings.push({
        id: 'phone-info',
        severity: 'info',
        title: 'Phone number link',
        description: `Opens your phone dialer with "${phone}" without placing a call automatically.`,
      });
    }
    const risk = computeRisk(findings, 'phone');
    return {
      raw,
      kind: 'phone',
      risk,
      summary: `Phone: ${phone}`,
      findings,
      phone,
      embeddedUrls: [],
      canOpenSafely: risk !== 'dangerous',
    };
  }

  // 8. SMS
  if (scheme === 'smsto' || scheme === 'sms') {
    const rest = raw.slice(scheme.length + 1);
    const colonIdx = rest.indexOf(':');
    const to = colonIdx === -1 ? rest : rest.slice(0, colonIdx);
    const body = colonIdx === -1 ? undefined : rest.slice(colonIdx + 1);
    const embeddedUrls = extractEmbeddedUrls(body ?? '');
    findings.push({
      id: 'sms-warning',
      severity: 'warning',
      title: 'Pre-filled SMS message',
      description: `Prepares a text message to "${to}". Check the recipient number (especially shortcodes) and message text before sending, as SMS fees or subscriptions may apply.`,
    });
    const risk = computeRisk(findings, 'sms');
    return {
      raw,
      kind: 'sms',
      risk,
      summary: `SMS to ${to || '(recipient)'}`,
      findings,
      sms: { to, body },
      embeddedUrls,
      canOpenSafely: true,
    };
  }

  // 9. Geo location
  if (scheme === 'geo') {
    const withoutScheme = raw.slice(4);
    const [coordsPart, queryPart] = withoutScheme.split('?');
    const [latStr, lngStr] = coordsPart.split(',');
    const lat = Number(latStr);
    const lng = Number(lngStr);
    const labelMatch = queryPart?.match(/q=([^&]+)/i);
    const label = labelMatch ? decodeURIComponent(labelMatch[1]) : undefined;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      findings.push({
        id: 'geo-info',
        severity: 'info',
        title: 'Geographic coordinates',
        description: `Latitude ${lat.toFixed(5)}, Longitude ${lng.toFixed(5)}.`,
      });
      return {
        raw,
        kind: 'geo',
        risk: computeRisk(findings, 'geo'),
        summary: `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        findings,
        geo: { latitude: lat, longitude: lng, label },
        embeddedUrls: [],
        canOpenSafely: true,
      };
    }
  }

  // 10. Payment / Crypto URIs
  if (
    scheme === 'upi' ||
    scheme === 'bitcoin' ||
    scheme === 'ethereum' ||
    scheme === 'solana' ||
    scheme === 'litecoin'
  ) {
    let payment: ParsedPaymentDetails = { scheme, recipient: '' };
    if (scheme === 'upi') {
      try {
        const u = new URL(raw);
        payment = {
          scheme: 'UPI',
          recipient: u.searchParams.get('pa') ?? '',
          amount: u.searchParams.get('am') ?? undefined,
          currency: u.searchParams.get('cu') ?? 'INR',
          note: u.searchParams.get('tn') ?? u.searchParams.get('pn') ?? undefined,
        };
      } catch {
        payment = { scheme: 'UPI', recipient: raw };
      }
    } else {
      const rest = raw.slice(scheme.length + 1);
      const [addr, query] = rest.split('?');
      const params = new URLSearchParams(query ?? '');
      payment = {
        scheme: scheme.toUpperCase(),
        recipient: addr,
        amount: params.get('amount') ?? params.get('value') ?? undefined,
        note: params.get('label') ?? params.get('message') ?? undefined,
      };
    }
    findings.push({
      id: 'payment-verify',
      severity: 'warning',
      title: `${payment.scheme} payment request`,
      description:
        'Always verify the recipient address, merchant name, and amount before authorizing any payment or transfer.',
    });
    return {
      raw,
      kind: 'payment',
      risk: computeRisk(findings, 'payment'),
      summary: `${payment.scheme} payment to ${payment.recipient || 'recipient'}`,
      findings,
      payment,
      embeddedUrls: [],
      canOpenSafely: true,
    };
  }

  // 11. Bare domain without scheme? (e.g. "example.com/login")
  const bareDomainMatch = raw.match(
    /^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/[^\s]*)?$/,
  );
  if (bareDomainMatch) {
    try {
      const urlDetails = analyzeUrl(`https://${raw}`, findings);
      findings.push({
        id: 'url-no-scheme',
        severity: 'info',
        title: 'Domain without explicit protocol',
        description: 'No http:// or https:// prefix was encoded; ShieldQR previews it assuming HTTPS.',
      });
      const risk = computeRisk(findings, 'url');
      return {
        raw,
        kind: 'url',
        risk,
        summary: `Website link to ${urlDetails.hostname}`,
        findings,
        url: urlDetails,
        embeddedUrls: [],
        canOpenSafely: risk !== 'dangerous',
      };
    } catch {
      // fall through to text
    }
  }

  // 12. Plain Text
  const embeddedUrls = extractEmbeddedUrls(raw);
  for (const u of embeddedUrls) {
    try {
      analyzeUrl(u, findings);
    } catch {
      // ignore invalid embedded URL
    }
  }
  if (findings.length === 0) {
    findings.push({
      id: 'text-safe',
      severity: 'info',
      title: 'Plain text payload',
      description: 'Contains plain text with no executable URI schemes or hidden control characters.',
    });
  }

  const risk = computeRisk(findings, 'text');
  return {
    raw,
    kind: 'text',
    risk,
    summary: raw.length > 48 ? `Text (${raw.length} chars)` : `Text: ${raw}`,
    findings,
    embeddedUrls,
    canOpenSafely: false,
  };
}
