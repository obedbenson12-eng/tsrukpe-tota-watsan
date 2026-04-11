import { useEffect, useRef } from 'react';
import { trackVisitor } from 'zite-endpoints-sdk';

const SESSION_VISIT_KEY = 'watsan_visit_tracked';

/**
 * Extract the raw device model string from an Android User-Agent.
 * Android UA pattern: (Linux; Android X.X; DEVICE_MODEL Build/...) or (Linux; Android X.X; DEVICE_MODEL)
 * Example: "TECNO KG7h", "SM-A325F", "Infinix X6817", "Redmi Note 11"
 */
function extractAndroidModel(ua: string): string | null {
  const m = ua.match(/\(Linux;\s*Android\s*[\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
  return m ? m[1].trim() : null;
}

function detectDevice(ua: string): {
  brand: string; model: string; type: string; os: string; browser: string;
} {
  // --- Device Type ---
  const isTablet =
    /iPad/i.test(ua) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua)) ||
    /Tablet|PlayBook|Kindle|Silk/i.test(ua);
  const isMobile =
    !isTablet &&
    /Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Windows Phone/i.test(ua);
  const type = isTablet ? 'Tablet' : isMobile ? 'Mobile Phone' : 'Desktop / Laptop';

  // --- Extract Android device identifier ---
  const androidModel = extractAndroidModel(ua); // e.g. "TECNO KG7h", "SM-A325F"

  let brand = 'Unknown';
  let model = 'Unknown';

  // Helper: test a string against a pattern
  const has = (pattern: RegExp, src?: string) => pattern.test(src ?? ua);

  // iPhone / iPad (must check before Android brands)
  if (has(/iPhone/i)) {
    brand = 'Apple'; model = 'iPhone';
  } else if (has(/iPad/i)) {
    brand = 'Apple'; model = 'iPad';

  // ---- Android brand detection (check androidModel first, fallback to full UA) ----
  } else if (has(/^SM-|^GT-|Samsung/i, androidModel ?? ua)) {
    brand = 'Samsung';
    model = androidModel ? `Samsung ${androidModel}` : 'Samsung Galaxy';

  } else if (has(/^TECNO|Tecno/i, androidModel ?? ua)) {
    brand = 'Tecno (TECNO)';
    model = androidModel ?? 'Tecno';

  } else if (has(/^Infinix/i, androidModel ?? ua)) {
    brand = 'Infinix';
    model = androidModel ?? 'Infinix';

  } else if (has(/^itel|^Itel/i, androidModel ?? ua)) {
    brand = 'Itel';
    model = androidModel ?? 'Itel';

  } else if (has(/^Redmi|Redmi/i, androidModel ?? ua)) {
    brand = 'Xiaomi (Redmi)';
    model = androidModel ?? 'Redmi';

  } else if (has(/^POCO|POCO/i, androidModel ?? ua)) {
    brand = 'Xiaomi (POCO)';
    model = androidModel ?? 'POCO';

  } else if (has(/^Xiaomi|Xiaomi/i, androidModel ?? ua)) {
    brand = 'Xiaomi';
    model = androidModel ?? 'Xiaomi';

  } else if (has(/^HUAWEI|^Huawei|Huawei/i, androidModel ?? ua)) {
    brand = 'Huawei';
    model = androidModel ?? 'Huawei';

  } else if (has(/^CPH|^OPPO|OPPO/i, androidModel ?? ua)) {
    brand = 'OPPO';
    model = androidModel ?? 'OPPO';

  } else if (has(/^RMX|^Realme|Realme/i, androidModel ?? ua)) {
    brand = 'Realme';
    model = androidModel ?? 'Realme';

  } else if (has(/^vivo|^V[0-9]|Vivo/i, androidModel ?? ua)) {
    brand = 'Vivo';
    model = androidModel ?? 'Vivo';

  } else if (has(/OnePlus|^EB2|^IN2|^LE2/i, androidModel ?? ua)) {
    brand = 'OnePlus';
    model = androidModel ?? 'OnePlus';

  } else if (has(/^Moto|Motorola/i, androidModel ?? ua)) {
    brand = 'Motorola';
    model = androidModel ?? 'Motorola';

  } else if (has(/^Nokia|Nokia/i, androidModel ?? ua)) {
    brand = 'Nokia';
    model = androidModel ?? 'Nokia';

  } else if (has(/^LG|LGE/i, androidModel ?? ua)) {
    brand = 'LG';
    model = androidModel ?? 'LG';

  } else if (has(/^Sony|Xperia/i, androidModel ?? ua)) {
    brand = 'Sony';
    model = androidModel ?? 'Sony Xperia';

  } else if (has(/^HMD/i, androidModel ?? ua)) {
    brand = 'HMD (Nokia)';
    model = androidModel ?? 'HMD';

  } else if (has(/^Spark|^Hot|^Pop|Transsion/i, androidModel ?? ua)) {
    // Transsion sub-brands
    brand = 'Transsion (Tecno/Infinix/Itel)';
    model = androidModel ?? 'Transsion';

  // Generic Android (no brand detected but it's an Android device)
  } else if (androidModel) {
    brand = 'Android Device';
    model = androidModel;

  // ---- Desktop / non-Android ----
  } else if (/Windows NT/i.test(ua)) {
    brand = 'Windows PC'; model = 'Windows Computer';
  } else if (/Macintosh/i.test(ua)) {
    brand = 'Apple Mac'; model = 'Mac Computer';
  } else if (/CrOS/i.test(ua)) {
    brand = 'Chromebook'; model = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    brand = 'Linux PC'; model = 'Linux Computer';
  }

  // --- OS ---
  let os = 'Unknown OS';
  const androidVer = ua.match(/Android\s*([\d.]+)/i);
  const iosVer = ua.match(/(?:iPhone|CPU)\s+OS\s+([\d_]+)/i);
  const ipadVer = ua.match(/CPU\s+OS\s+([\d_]+)/i);
  const winVer = ua.match(/Windows NT\s*([\d.]+)/i);
  const macVer = ua.match(/Mac OS X\s*([\d_.]+)/i);

  if (iosVer && /iPhone/i.test(ua)) {
    os = `iOS ${iosVer[1].replace(/_/g, '.')}`;
  } else if (ipadVer && /iPad/i.test(ua)) {
    os = `iPadOS ${ipadVer[1].replace(/_/g, '.')}`;
  } else if (androidVer) {
    os = `Android ${androidVer[1]}`;
  } else if (winVer) {
    const winMap: Record<string, string> = { '10.0': 'Windows 10/11', '6.3': 'Windows 8.1', '6.1': 'Windows 7', '6.0': 'Windows Vista' };
    os = winMap[winVer[1]] ?? `Windows (NT ${winVer[1]})`;
  } else if (macVer) {
    os = `macOS ${macVer[1].replace(/_/g, '.')}`;
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  // --- Browser ---
  let browser = 'Unknown Browser';
  const bMatch = (p: RegExp) => ua.match(p)?.[1] ?? '';

  if (/Edg\//i.test(ua)) {
    browser = `Microsoft Edge ${bMatch(/Edg\/([\d.]+)/i)}`;
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = `Samsung Internet ${bMatch(/SamsungBrowser\/([\d.]+)/i)}`;
  } else if (/OPR\//i.test(ua)) {
    browser = `Opera ${bMatch(/OPR\/([\d.]+)/i)}`;
  } else if (/Opera/i.test(ua)) {
    browser = `Opera ${bMatch(/Opera\/([\d.]+)/i)}`;
  } else if (/YaBrowser/i.test(ua)) {
    browser = `Yandex Browser ${bMatch(/YaBrowser\/([\d.]+)/i)}`;
  } else if (/UCBrowser/i.test(ua)) {
    browser = `UC Browser ${bMatch(/UCBrowser\/([\d.]+)/i)}`;
  } else if (/Firefox\//i.test(ua)) {
    browser = `Mozilla Firefox ${bMatch(/Firefox\/([\d.]+)/i)}`;
  } else if (/Chromium\//i.test(ua)) {
    browser = `Chromium ${bMatch(/Chromium\/([\d.]+)/i)}`;
  } else if (/Chrome\//i.test(ua)) {
    browser = `Google Chrome ${bMatch(/Chrome\/([\d.]+)/i)}`;
  } else if (/Version\//i.test(ua) && /Safari/i.test(ua)) {
    browser = `Apple Safari ${bMatch(/Version\/([\d.]+)/i)}`;
  } else if (/MSIE|Trident/i.test(ua)) {
    browser = 'Internet Explorer';
  }

  return { brand, model, type, os, browser };
}

async function getLocation() {
  try {
    // Use AbortController with manual timeout for broader browser compatibility
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    clearTimeout(timer);
    const data = await res.json();
    return {
      ipAddress: (data.ip as string) || '',
      city: (data.city as string) || '',
      region: (data.region as string) || '',
      country: (data.country_name as string) || '',
      isp: (data.org as string) || '',
    };
  } catch {
    return { ipAddress: '', city: '', region: '', country: '', isp: '' };
  }
}

export function useVisitorTracking(username?: string) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (sessionStorage.getItem(SESSION_VISIT_KEY)) return;
    if (trackedRef.current) return;
    trackedRef.current = true;

    const ua = navigator.userAgent;
    const device = detectDevice(ua);
    const screenSize = `${screen.width}x${screen.height}`;

    getLocation().then((loc) => {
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
        ...loc,
      }).catch(() => {});
      sessionStorage.setItem(SESSION_VISIT_KEY, 'true');
    });
  }, [username]);
}

export async function trackLoginEvent(username: string) {
  const ua = navigator.userAgent;
  const device = detectDevice(ua);
  const screenSize = `${screen.width}x${screen.height}`;
  const loc = await getLocation();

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
    ...loc,
  });
}
