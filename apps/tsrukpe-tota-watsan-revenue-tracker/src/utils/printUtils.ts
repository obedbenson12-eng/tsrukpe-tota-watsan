const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

export async function getLogoBase64(): Promise<string> {
  try {
    const res = await fetch(LOGO_URL);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return LOGO_URL;
  }
}

export function printBanner(logoSrc: string): string {
  return `
  <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:3px solid #1e3a8a;margin-bottom:14px;">
    <tr>
      <td align="center" style="padding-bottom:12px;">
        <img src="${logoSrc}" width="100" height="100" style="display:block;margin:0 auto;object-fit:contain;" alt="WATSAN Logo"/>
        <div style="font-size:18px;font-weight:900;color:#1e3a8a;margin-top:7px;letter-spacing:0.5px;">Tsrukpe-Tota WATSAN</div>
        <div style="font-size:11px;color:#555;margin-top:3px;">Water &amp; Sanitation — Revenue Collection</div>
        <div style="font-size:10px;color:#888;margin-top:2px;">Community Water &amp; Sanitation Agency</div>
      </td>
    </tr>
  </table>`;
}

export function printBaseStyle(): string {
  return `
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:Arial,Helvetica,sans-serif; background:#fff; color:#111; padding:28px 32px; }
    .watermark { color:#1e3a8a; opacity:0.04; font-size:90px; font-weight:900; position:fixed; top:45%; left:50%; transform:translate(-50%,-50%) rotate(-30deg); pointer-events:none; white-space:nowrap; }
    @media print { .th-bg, .total-td { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; } }
  `;
}

export function openPrintWindow(html: string, width = 700, height = 900) {
  const win = window.open('', '_blank', `width=${width},height=${height}`);
  if (!win) return;
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 800);
}
