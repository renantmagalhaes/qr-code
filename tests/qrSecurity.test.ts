import { describe, expect, it } from 'vitest';
import { analyzeQrPayload } from '../src/lib/qrSecurity';

describe('analyzeQrPayload security checks', () => {
  it('marks clean HTTPS URL as safe', () => {
    const res = analyzeQrPayload('https://github.com/renantmagalhaes/qr-code');
    expect(res.kind).toBe('url');
    expect(res.risk).toBe('safe');
    expect(res.canOpenSafely).toBe(true);
    expect(res.url?.hostname).toBe('github.com');
  });

  it('strips tracking parameters and keeps cleanedUrl', () => {
    const res = analyzeQrPayload(
      'https://example.org/article?id=42&utm_source=qr&fbclid=abc123&gclid=xyz',
    );
    expect(res.kind).toBe('url');
    expect(res.url?.removedTrackers).toEqual(['utm_source', 'fbclid', 'gclid']);
    expect(res.url?.cleanedUrl).toBe('https://example.org/article?id=42');
  });

  it('blocks javascript:, intent:, and file: dangerous URI schemes', () => {
    for (const payload of [
      'javascript:alert(1)',
      'intent://scan/#Intent;scheme=zxing;end',
      'file:///etc/passwd',
      'data:text/html,<script>alert(1)</script>',
    ]) {
      const res = analyzeQrPayload(payload);
      expect(res.kind).toBe('dangerous-uri');
      expect(res.risk).toBe('dangerous');
      expect(res.canOpenSafely).toBe(false);
    }
  });

  it('detects @ userinfo phishing URLs', () => {
    const res = analyzeQrPayload('https://paypal.com@evil-login.example.com/verify');
    expect(res.risk).toBe('dangerous');
    expect(res.findings.some((f) => f.id === 'url-userinfo')).toBe(true);
  });

  it('detects punycode / homograph domains', () => {
    const res = analyzeQrPayload('https://xn--pple-43d.com/login');
    expect(res.risk).toBe('dangerous');
    expect(res.findings.some((f) => f.id === 'url-punycode')).toBe(true);
  });

  it('detects brand impersonation in subdomains', () => {
    const res = analyzeQrPayload('https://login.paypal.com.verify-account.example.org/');
    expect(res.risk).toBe('dangerous');
    expect(res.findings.some((f) => f.id === 'url-brand-spoof')).toBe(true);
  });

  it('flags private IP targets and executable downloads as dangerous', () => {
    const localIp = analyzeQrPayload('http://192.168.1.1/admin');
    expect(localIp.risk).toBe('dangerous');
    expect(localIp.findings.some((f) => f.id === 'url-ip')).toBe(true);

    const apk = analyzeQrPayload('https://cdn.example.org/app/update.apk');
    expect(apk.risk).toBe('dangerous');
    expect(apk.findings.some((f) => f.id === 'url-executable')).toBe(true);
  });

  it('flags URL shorteners and plain HTTP as caution', () => {
    const shortener = analyzeQrPayload('https://bit.ly/3xYzAbC');
    expect(shortener.risk).toBe('caution');
    expect(shortener.findings.some((f) => f.id === 'url-shortener')).toBe(true);

    const http = analyzeQrPayload('http://example.org');
    expect(http.risk).toBe('caution');
    expect(http.findings.some((f) => f.id === 'url-http')).toBe(true);
  });

  it('parses Wi-Fi payloads and warns on open or WEP networks', () => {
    const wpa = analyzeQrPayload('WIFI:T:WPA;S:Coffee\\;Shop;P:sec\\:ret;;');
    expect(wpa.kind).toBe('wifi');
    expect(wpa.risk).toBe('safe');
    expect(wpa.wifi?.ssid).toBe('Coffee;Shop');
    expect(wpa.wifi?.password).toBe('sec:ret');

    const wep = analyzeQrPayload('WIFI:T:WEP;S:LegacyNet;P:12345;;');
    expect(wep.risk).toBe('dangerous');

    const open = analyzeQrPayload('WIFI:T:nopass;S:FreeAirport;;');
    expect(open.risk).toBe('caution');
  });

  it('flags USSD/MMI codes in tel: URIs as dangerous', () => {
    const ussd = analyzeQrPayload('tel:*21*+15550001111#');
    expect(ussd.kind).toBe('phone');
    expect(ussd.risk).toBe('dangerous');
    expect(ussd.canOpenSafely).toBe(false);

    const normal = analyzeQrPayload('tel:+15550109999');
    expect(normal.risk).toBe('safe');
    expect(normal.canOpenSafely).toBe(true);
  });

  it('detects hidden Unicode bidi override characters', () => {
    const res = analyzeQrPayload('Invoice\u202Ecod.exe');
    expect(res.risk).toBe('dangerous');
    expect(res.findings.some((f) => f.id === 'bidi-invisible')).toBe(true);
  });

  it('parses vCard, geo, sms, email, event, and payment payloads', () => {
    const vcard = analyzeQrPayload('BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nTEL:+15551234\nEMAIL:ada@example.org\nEND:VCARD');
    expect(vcard.kind).toBe('vcard');
    expect(vcard.vcard?.fullName).toBe('Ada Lovelace');

    const geo = analyzeQrPayload('geo:-23.55,-46.63?q=Meetup');
    expect(geo.kind).toBe('geo');
    expect(geo.geo?.label).toBe('Meetup');

    const sms = analyzeQrPayload('smsto:+15551234:Hello');
    expect(sms.kind).toBe('sms');
    expect(sms.sms?.body).toBe('Hello');

    const pay = analyzeQrPayload('upi://pay?pa=shop@upi&am=100&tn=Tea');
    expect(pay.kind).toBe('payment');
    expect(pay.risk).toBe('caution');
    expect(pay.payment?.amount).toBe('100');
  });
});
