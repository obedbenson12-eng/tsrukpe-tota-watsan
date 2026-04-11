import { useEffect, useRef } from 'react';
import { trackVisitor } from 'zite-endpoints-sdk';

const SESSION_VISIT_KEY = 'watsan_visit_tracked';

function detectDevice(ua: string): {
  brand: string; model: string; type: string; os: string; browser: string;
} {
  const u = ua;

  // --- Device Type ---
  const isMobile = /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(u);
  const isTablet = /iPad|Tablet|PlayBook/i.test(u) || (isMobile && !/phone/i.test(u) && /Android/i.test(u) && !/Mobile/i.test(u));
  const type = isTablet ? 'Tablet' : isMobile ? 'Mobile Phone' : 'Desktop / Laptop';

  // --- Brand ---
  let brand = 'Unknown';
  let model = 'Unknown';

  if (/iPhone/i.test(u)) { brand = 'Apple'; model = 'iPhone'; }
  else if (/iPad/i.test(u)) { brand = 'Apple'; model = 'iPad'; }
  else if (/Samsung|SM-|GT-/i.test(u)) {
    brand = 'Samsung';
    const m = u.match(/(?:Samsung|SM-|GT-)([A-Z0-9]+)/i);
    model = m ? `Samsung ${m[1]}` : 'Samsung Galaxy';
  }
  else if (/Tecno/i.test(u)) {
    brand = 'Tecno';
    const m = u.match(/Tecno[- ]?([A-Z0-9]+)/i);
    model = m ? `Tecno ${m[1]}` : 'Tecno';
  }
  else if (/Infinix/i.test(u)) {
    brand = 'Infinix';
    const m = u.match(/Infinix[- ]?([A-Z0-9]+)/i);
    model = m ? `Infinix ${m[1]}` : 'Infinix';
  }
  else if (/Huawei|HUAWEI/i.test(u)) {
    brand = 'Huawei';
    const m = u.match(/(?:Huawei|HUAWEI)[- ]?([A-Z0-9-]+)/i);
    model = m ? `Huawei ${m[1]}` : 'Huawei';
  }
  else if (/OPPO/i.test(u)) {
    brand = 'OPPO';
    const m = u.match(/OPPO[- ]?([A-Z0-9]+)/i);
    model = m ? `OPPO ${m[1]}` : 'OPPO';
  }
  else if (/Realme/i.test(u)) {
    brand = 'Realme';
    const m = u.match(/Realme[- ]?([A-Z0-9]+)/i);
    model = m ? `Realme ${m[1]}` : 'Realme';
  }
  else if (/Xiaomi|Redmi|POCO/i.test(u)) {
    brand = 'Xiaomi';
    const m = u.match(/(?:Xiaomi|Redmi|POCO)[- ]?([A-Z0-9]+)/i);
    model = m ? `Xiaomi / ${m[0]}` : 'Xiaomi / Redmi';
  }
  else if (/Nokia/i.test(u)) {
    brand = 'Nokia';
    model = 'Nokia';
  }
  else if (/Motorola|Moto[- ]/i.test(u)) {
    brand = 'Motorola';
    const m = u.match(/Moto[- ]?([A-Z0-9]+)/i);
    model = m ? `Moto ${m[1]}` : 'Motorola';
  }
  else if (/LG[- /;]/i.test(u)) { brand = 'LG'; model = 'LG'; }
  else if (/Sony/i.test(u)) { brand = 'Sony'; model = 'Sony Xperia'; }
  else if (/OnePlus/i.test(u)) { brand = 'OnePlus'; model = 'OnePlus'; }
  else if (/vivo/i.test(u)) { brand = 'Vivo'; model = 'Vivo'; }
  else if (/Itel/i.test(u)) { brand = 'Itel'; model = 'Itel'; }
  else if (/Windows NT/i.test(u)) { brand = 'Windows PC'; model = 'Windows Computer'; }
  else if (/Macintosh/i.test(u)) { brand = 'Apple Mac'; model = 'Mac Computer'; }
  else if (/Linux/i.test(u)) { brand = 'Linux PC'; model = 'Linux Computer'; }

  // --- OS ---
  let os = 'Unknown OS';
  if (/Windows NT 10/i.test(u)) os = 'Windows 11/10';
  else if (/Windows NT 6.3/i.test(u)) os = 'Windows 8.1';
  else if (/Windows NT 6.1/i.test(u)) os = 'Windows 7';
  else if (/iPhone OS ([0-9_]+)/i.test(u)) os = `iOS ${u.match(/iPhone OS ([0-9_]+)/i)![1].replace(/_/g, '.')}`;
  else if (/iPad.*OS ([0-9_]+)/i.test(u)) os = `iPadOS ${u.match(/CPU OS ([0-9_]+)/i)![1].replace(/_/g, '.')}`;
  else if (/Android ([0-9.]+)/i.test(u)) os = `Android ${u.match(/Android ([0-9.]+)/i)![1]}`;
  else if (/Mac OS X ([0-9_.]+)/i.test(u)) os = `macOS ${u.match(/Mac OS X ([0-9_.]+)/i)![1].replace(/_/g, '.')}`;
  else if (/Linux/i.test(u)) os = 'Linux';

  // --- Browser ---
  let browser = 'Unknown Browser';
  if (/Edg\//i.test(u)) browser = `Microsoft Edge ${u.match(/Edg\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/OPR\/|Opera/i.test(u)) browser = `Opera ${u.match(/(?:OPR|Opera)\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/SamsungBrowser/i.test(u)) browser = `Samsung Internet ${u.match(/SamsungBrowser\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/Chrome\/([0-9.]+)/i.test(u) && !/Chromium/i.test(u)) browser = `Google Chrome ${u.match(/Chrome\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/Firefox\/([0-9.]+)/i.test(u)) browser = `Mozilla Firefox ${u.match(/Firefox\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/Safari\/([0-9.]+)/i.test(u) && !/Chrome/i.test(u)) browser = `Apple Safari ${u.match(/Version\/([0-9.]+)/i)?.[1] ?? ''}`;
  else if (/Chromium/i.test(u)) browser = 'Chromium';
  else if (/MSIE|Trident/i.test(u)) browser = 'Internet Explorer';

  return { brand, model, type, os, browser };
}

async function getLocation() {
  try {
    const res = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    return {
      ipAddress: data.ip as string,
      city: data.city as string,
      region: data.region as string,
      country: data.country_name as string,
      isp: data.org as string,
    };
  } catch {
    return { ipAddress: '', city: '', region: '', country: '', isp: '' };
  }
}

export function useVisitorTracking(username?: string) {
  const trackedRef = useRef(false);

  useEffect(() => {
    // Only fire once per session for page visits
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
