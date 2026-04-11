import { useEffect, useRef } from 'react';
import { trackVisitor } from 'zite-endpoints-sdk';

const SESSION_VISIT_KEY = 'watsan_visit_tracked';

// ─── UA Client Hints (modern Chrome/Edge on Android) ──────────────────────────
// Chrome 107+ reduces the UA string to hide device model (shows "; K)" placeholder).
// navigator.userAgentData.getHighEntropyValues() returns the real model.
interface UADataHints {
  model?: string;
  platform?: string;
  platformVersion?: string;
  mobile?: boolean;
  brands?: { brand: string; version: string }[];
}

async function getClientHints(): Promise<UADataHints | null> {
  try {
    const uad = (navigator as any).userAgentData;
    if (!uad?.getHighEntropyValues) return null;
    const hints = await uad.getHighEntropyValues([
      'model', 'platform', 'platformVersion', 'mobile', 'brands',
    ]);
    return hints as UADataHints;
  } catch {
    return null;
  }
}

// ─── Brand from model string (UA Client Hints or extracted Android model) ─────
function brandFromModel(model: string): string {
  const m = model.toUpperCase();
  if (/^SM-|^GT-|SAMSUNG/.test(m)) return 'Samsung';
  if (/^TECNO|^TRANSSION/.test(m)) return 'Tecno (TECNO)';
  if (/^INFINIX/.test(m)) return 'Infinix';
  if (/^ITEL/.test(m)) return 'Itel';
  if (/^REDMI/.test(m)) return 'Xiaomi (Redmi)';
  if (/^POCO/.test(m)) return 'Xiaomi (POCO)';
  if (/^XIAOMI|^MI-/.test(m)) return 'Xiaomi';
  if (/^HUAWEI|^VOG|^CLT|^ELE|^STK|^MAR/.test(m)) return 'Huawei';
  if (/^CPH|^OPPO/.test(m)) return 'OPPO';
  if (/^RMX|^REALME/.test(m)) return 'Realme';
  if (/^VIVO|^V[0-9]/.test(m)) return 'Vivo';
  if (/^ONEPLUS|^EB2|^IN2|^LE2|^AC2/.test(m)) return 'OnePlus';
  if (/^MOTO|^XT[0-9]/.test(m)) return 'Motorola';
  if (/^NOKIA|^TA-/.test(m)) return 'Nokia';
  if (/^LG-|^LGE/.test(m)) return 'LG';
  if (/^XPERIA|^SOG|^SO-|^SOV/.test(m)) return 'Sony';
  if (/^PIXEL/.test(m)) return 'Google (Pixel)';
  if (/^HMD/.test(m)) return 'HMD (Nokia)';
  if (/^IPHONE/.test(m)) return 'Apple';
  if (/^IPAD/.test(m)) return 'Apple';
  return '';
}

// ─── Fallback: extract Android model from UA string ───────────────────────────
function extractAndroidModel(ua: string): string | null {
  // Matches: (Linux; Android X.X; MODEL Build/...) or (Linux; Android X.X; MODEL)
  const m = ua.match(/\(Linux;\s*Android\s*[\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
  return m ? m[1].trim() : null;
}

// ─── Full device detection ────────────────────────────────────────────────────
async function detectDevice(ua: string) {
  const hints = await getClientHints();

  // --- Device Type ---
  const isTablet =
    /iPad/i.test(ua) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua)) ||
    /Tablet|PlayBook|Kindle/i.test(ua);
  const isMobileHint = hints?.mobile ?? false;
  const isMobileUA = /Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const type = isTablet ? 'Tablet' : (isMobileHint || isMobileUA) ? 'Mobile Phone' : 'Desktop / Laptop';

  // --- Brand & Model ---
  let brand = 'Unknown';
  let model = 'Unknown';

  // 1. Try UA Client Hints model (most accurate for modern Android Chrome)
  if (hints?.model && hints.model.trim() && hints.model !== 'K') {
    model = hints.model.trim();
    brand = brandFromModel(model) || 'Android Device';
  } else {
    // 2. Fallback: extract from UA string
    const uaModel = extractAndroidModel(ua);
    if (uaModel) {
      model = uaModel;
      brand = brandFromModel(uaModel) || 'Android Device';
    }
    // 3. iPhone/iPad from UA (Client Hints has empty model for Apple)
    if (/iPhone/i.test(ua)) { brand = 'Apple'; model = 'iPhone'; }
    else if (/iPad/i.test(ua)) { brand = 'Apple'; model = 'iPad'; }
    // 4. Desktop
    else if (brand === 'Unknown' || brand === 'Android Device') {
      if (/Windows NT/i.test(ua)) { brand = 'Windows PC'; model = 'Windows Computer'; }
      else if (/Macintosh/i.test(ua)) { brand = 'Apple Mac'; model = 'Mac Computer'; }
      else if (/CrOS/i.test(ua)) { brand = 'Chromebook'; model = 'ChromeOS'; }
      else if (/Linux/i.test(ua)) { brand = 'Linux PC'; model = 'Linux Computer'; }
    }
  }

  // --- OS ---
  let os = 'Unknown OS';
  const platform = hints?.platform;
  const platformVersion = hints?.platformVersion;

  if (platform && platformVersion) {
    if (platform === 'Android') os = `Android ${platformVersion}`;
    else if (platform === 'Windows') os = `Windows (build ${platformVersion})`;
    else if (platform === 'macOS') os = `macOS ${platformVersion}`;
    else if (platform === 'iOS') os = `iOS ${platformVersion}`;
    else os = `${platform} ${platformVersion}`;
  } else {
    const androidVer = ua.match(/Android\s*([\d.]+)/i);
    const iosVer = ua.match(/(?:iPhone|CPU)\s+OS\s+([\d_]+)/i);
    const winVer = ua.match(/Windows NT\s*([\d.]+)/i);
    const macVer = ua.match(/Mac OS X\s*([\d_.]+)/i);
    if (iosVer && /iPhone/i.test(ua)) os = `iOS ${iosVer[1].replace(/_/g, '.')}`;
    else if (iosVer && /iPad/i.test(ua)) os = `iPadOS ${iosVer[1].replace(/_/g, '.')}`;
    else if (androidVer) os = `Android ${androidVer[1]}`;
    else if (winVer) {
      const winMap: Record<string, string> = { '10.0': 'Windows 10/11', '6.3': 'Windows 8.1', '6.1': 'Windows 7' };
      os = winMap[winVer[1]] ?? `Windows (NT ${winVer[1]})`;
    } else if (macVer) os = `macOS ${macVer[1].replace(/_/g, '.')}`;
    else if (/CrOS/i.test(ua)) os = 'ChromeOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
  }

  // --- Browser ---
  let browser = 'Unknown Browser';
  const bv = (p: RegExp) => ua.match(p)?.[1] ?? '';
  if (/Edg\//i.test(ua)) browser = `Microsoft Edge ${bv(/Edg\/([\d.]+)/i)}`;
  else if (/SamsungBrowser/i.test(ua)) browser = `Samsung Internet ${bv(/SamsungBrowser\/([\d.]+)/i)}`;
  else if (/OPR\//i.test(ua)) browser = `Opera ${bv(/OPR\/([\d.]+)/i)}`;
  else if (/YaBrowser/i.test(ua)) browser = `Yandex ${bv(/YaBrowser\/([\d.]+)/i)}`;
  else if (/UCBrowser/i.test(ua)) browser = `UC Browser ${bv(/UCBrowser\/([\d.]+)/i)}`;
  else if (/Firefox\//i.test(ua)) browser = `Firefox ${bv(/Firefox\/([\d.]+)/i)}`;
  else if (/Chromium\//i.test(ua)) browser = `Chromium ${bv(/Chromium\/([\d.]+)/i)}`;
  else if (/Chrome\//i.test(ua)) browser = `Google Chrome ${bv(/Chrome\/([\d.]+)/i)}`;
  else if (/Version\//i.test(ua) && /Safari/i.test(ua)) browser = `Safari ${bv(/Version\/([\d.]+)/i)}`;
  else if (/MSIE|Trident/i.test(ua)) browser = 'Internet Explorer';

  return { brand, model, type, os, browser };
}

// ─── GPS Location (with IP fallback) ─────────────────────────────────────────
type LocationInfo = {
  latitude: string; longitude: string;
  city: string; region: string; country: string;
  ipAddress: string; isp: string;
  locationMethod: string;
};

async function getIPLocation(): Promise<LocationInfo> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    clearTimeout(timer);
    const d = await res.json();
    return {
      latitude: d.latitude ? String(d.latitude) : '',
      longitude: d.longitude ? String(d.longitude) : '',
      city: d.city || '', region: d.region || '',
      country: d.country_name || '', ipAddress: d.ip || '',
      isp: d.org || '', locationMethod: 'IP Address (approximate)',
    };
  } catch {
    return { latitude: '', longitude: '', city: '', region: '', country: '', ipAddress: '', isp: '', locationMethod: 'Unknown' };
  }
}

async function reverseGeocode(lat: number, lon: number): Promise<{ city: string; region: string; country: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
      { signal: controller.signal, headers: { 'Accept-Language': 'en' } }
    );
    clearTimeout(timer);
    const d = await res.json();
    const addr = d.address || {};
    return {
      city: addr.city || addr.town || addr.village || addr.county || '',
      region: addr.state || addr.region || '',
      country: addr.country || '',
    };
  } catch {
    return { city: '', region: '', country: '' };
  }
}

function getGPSLocation(): Promise<LocationInfo> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      getIPLocation().then(resolve);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const geo = await reverseGeocode(lat, lon);
        // Also get IP for ISP/IP info
        const ip = await getIPLocation();
        resolve({
          latitude: lat.toFixed(6),
          longitude: lon.toFixed(6),
          city: geo.city || ip.city,
          region: geo.region || ip.region,
          country: geo.country || ip.country,
          ipAddress: ip.ipAddress,
          isp: ip.isp,
          locationMethod: 'GPS (exact)',
        });
      },
      async () => {
        // GPS denied — fall back to IP
        const ip = await getIPLocation();
        resolve(ip);
      },
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 0 }
    );
  });
}

// ─── Hook & export functions ──────────────────────────────────────────────────
export function useVisitorTracking(username?: string) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (sessionStorage.getItem(SESSION_VISIT_KEY)) return;
    if (trackedRef.current) return;
    trackedRef.current = true;

    // Defer 3 seconds so the initial page render is not blocked
    const timer = setTimeout(() => {
    const ua = navigator.userAgent;
    const screenSize = `${screen.width}x${screen.height}`;

    Promise.all([detectDevice(ua), getGPSLocation()]).then(([device, loc]) => {
      trackVisitor({
        eventType: 'page_visit',
        deviceBrand: device.brand,
        deviceModel: device.model,
        deviceType: device.type,
        os: device.os,
        browser: device.browser,
        screenSize,
        username: username || undefined,
        userAgent: ua,
        timestamp: new Date().toISOString(),
        latitude: loc.latitude,
        longitude: loc.longitude,
        city: loc.city,
        region: loc.region,
        country: loc.country,
        ipAddress: loc.ipAddress,
        isp: loc.isp,
        locationMethod: loc.locationMethod,
      }).catch(() => {});
      sessionStorage.setItem(SESSION_VISIT_KEY, 'true');
    });
    }, 3000);

    return () => clearTimeout(timer);
  }, [username]);
}

export async function trackLoginEvent(username: string) {
  const ua = navigator.userAgent;
  const screenSize = `${screen.width}x${screen.height}`;
  const [device, loc] = await Promise.all([detectDevice(ua), getGPSLocation()]);

  await trackVisitor({
    eventType: 'login',
    deviceBrand: device.brand,
    deviceModel: device.model,
    deviceType: device.type,
    os: device.os,
    browser: device.browser,
    screenSize,
    username,
    userAgent: ua,
    timestamp: new Date().toISOString(),
    latitude: loc.latitude,
    longitude: loc.longitude,
    city: loc.city,
    region: loc.region,
    country: loc.country,
    ipAddress: loc.ipAddress,
    isp: loc.isp,
    locationMethod: loc.locationMethod,
  });
}
