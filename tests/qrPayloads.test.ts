import { describe, expect, it } from 'vitest';
import {
  buildEmailPayload,
  buildEventPayload,
  buildGeoPayload,
  buildPaymentPayload,
  buildPhonePayload,
  buildSmsPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWhatsAppPayload,
  buildWifiPayload,
} from '../src/lib/qrPayloads';
import { computeContrastRatio, generateQrSvg } from '../src/lib/qrGenerate';

describe('qrPayloads builders', () => {
  it('builds clean URL payload and strips trackers', () => {
    const res = buildUrlPayload({
      url: 'example.org/path?a=1&utm_source=test&fbclid=xyz',
      stripTrackers: true,
    });
    expect(res.error).toBeUndefined();
    expect(res.payload).toBe('https://example.org/path?a=1');
  });

  it('escapes special characters in Wi-Fi SSID and password', () => {
    const res = buildWifiPayload({
      ssid: 'My;Home:Net',
      password: 'p@ss;word\\1',
      encryption: 'WPA',
      hidden: true,
    });
    expect(res.payload).toBe('WIFI:T:WPA;S:My\\;Home\\:Net;P:p@ss\\;word\\\\1;H:true;;');
  });

  it('builds vCard 3.0 payload', () => {
    const res = buildVCardPayload({
      firstName: 'Ada',
      lastName: 'Lovelace',
      organization: 'Engine',
      title: 'Mathematician',
      phone: '+1555000',
      email: 'ada@example.org',
      website: 'example.org',
      street: '',
      city: 'London',
      country: 'UK',
    });
    expect(res.payload).toContain('BEGIN:VCARD');
    expect(res.payload).toContain('FN:Ada Lovelace');
    expect(res.payload).toContain('URL:https://example.org');
  });

  it('blocks USSD codes in phone QR generator', () => {
    const res = buildPhonePayload({ phone: '*#06#' });
    expect(res.error).toBeTruthy();
    expect(res.payload).toBe('');
  });

  it('builds email, sms, whatsapp, geo, event, and payment payloads', () => {
    expect(buildEmailPayload({ to: 'a@b.com', subject: 'Hi', body: 'Test' }).payload).toBe(
      'mailto:a@b.com?subject=Hi&body=Test',
    );
    expect(buildSmsPayload({ phone: '+1555', message: 'Yo' }).payload).toBe('smsto:+1555:Yo');
    expect(buildWhatsAppPayload({ phone: '+55 11 99999-0000', message: 'Olá' }).payload).toBe(
      'https://wa.me/5511999990000?text=Ol%C3%A1',
    );
    expect(buildGeoPayload({ latitude: '10', longitude: '20', label: 'Spot' }).payload).toBe(
      'geo:10,20?q=Spot',
    );
    expect(
      buildEventPayload({
        summary: 'Sync',
        location: 'Room 1',
        start: '2026-12-01T10:00',
        end: '2026-12-01T11:00',
        description: '',
      }).payload,
    ).toContain('DTSTART:20261201T100000');
    expect(
      buildPaymentPayload({
        currency: 'upi',
        recipient: 'user@upi',
        amount: '50',
        note: 'Coffee',
      }).payload,
    ).toBe('upi://pay?pa=user%40upi&am=50&tn=Coffee&cu=INR');
  });
});

describe('qrGenerate helpers', () => {
  it('computes contrast ratio and generates valid SVG', async () => {
    expect(computeContrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    const svg = await generateQrSvg('https://example.org', {
      errorCorrectionLevel: 'M',
      width: 256,
      margin: 2,
      foreground: '#0f172a',
      background: '#ffffff',
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });
});
