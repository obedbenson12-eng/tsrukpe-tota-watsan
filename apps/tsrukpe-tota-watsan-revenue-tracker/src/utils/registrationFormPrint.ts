import { GetCustomersOutputType } from 'zite-endpoints-sdk';
import { getLogoBase64, openPrintWindow } from './printUtils';

type Customer = GetCustomersOutputType['customers'][0];

function splitName(fullName: string): { surname: string; firstName: string } {
  const parts = (fullName ?? '').trim().split(/\s+/);
  if (parts.length === 1) return { surname: parts[0], firstName: '' };
  const surname = parts[parts.length - 1];
  const firstName = parts.slice(0, -1).join(' ');
  return { surname, firstName };
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00');
    return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  } catch { return dateStr; }
}

// Inline underline field — label followed by a value on an underline
function inlineField(label: string, value: string, width = '160px'): string {
  return `<span class="f-label">${label}</span><span class="f-line" style="min-width:${width};">${value ? `<b>${value}</b>` : ''}</span>`;
}

// Checkbox: filled = ticked blue square, empty = open square
function cb(ticked: boolean): string {
  return ticked
    ? `<span class="cb cb-yes">&#10003;</span>`
    : `<span class="cb cb-no"></span>`;
}

// Yes/No checkbox pair — only one side ticked
function yesNo(yes: boolean): string {
  return `Yes&nbsp;${cb(yes)}&nbsp;/&nbsp;No&nbsp;${cb(!yes)}`;
}

export async function printRegistrationForm(customer: Customer) {
  const logoSrc = await getLogoBase64();
  const { surname, firstName } = splitName(customer.fullName ?? '');
  const ghanaId = customer.email ?? '';
  const location = customer.location ?? '';
  const meter = customer.meterNumber ?? '';
  const phone1 = customer.phoneNumber ?? '';
  const regDate = formatDate(customer.dateRegistered);
  const connType = customer.connectionType ?? 'Domestic';

  const isDomestic   = connType === 'Domestic';
  const isCommercial = connType === 'Commercial' || connType === 'Institutional';

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Registration Form — ${customer.fullName}</title>
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11.5px;
    color: #111;
    background: #fff;
    padding: 30px 36px;
    max-width: 740px;
    margin: 0 auto;
  }

  /* Header */
  .doc-header { text-align:center; margin-bottom:12px; }
  .doc-header img { width:72px; height:72px; object-fit:contain; display:block; margin:0 auto 6px; }
  .doc-title   { font-size:16px; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; color:#1a2e6e; }
  .doc-sub     { font-size:12px; font-weight:700; text-decoration:underline; text-transform:uppercase; margin-top:3px; }
  .doc-sub2    { font-size:11.5px; font-weight:700; text-decoration:underline; text-transform:uppercase; margin-top:2px; }

  hr.divider { border:none; border-top:1.5px solid #222; margin:10px 0; }

  /* Section headers */
  .sec-hdr {
    background:#1a2e6e; color:#fff;
    font-size:11.5px; font-weight:700;
    padding:4px 10px; margin:12px 0 10px;
  }
  .terms-hdr {
    background:#4a6bbd; color:#fff;
    font-size:11.5px; font-weight:700; font-style:italic;
    padding:4px 10px; margin:12px 0 8px;
  }

  /* Inline field layout */
  .row { margin-bottom:9px; line-height:1.6; }
  .f-label { font-size:11px; font-weight:600; margin-right:3px; }
  .f-line {
    display:inline-block;
    border-bottom:1px solid #333;
    vertical-align:bottom;
    padding:0 3px 1px;
    font-size:11.5px;
    min-height:15px;
  }
  .two-col { display:flex; gap:24px; }
  .two-col > div { flex:1; }
  .three-col { display:flex; gap:16px; }
  .three-col > div { flex:1; }

  /* Checkboxes */
  .cb {
    display:inline-block;
    width:13px; height:13px;
    border:1.5px solid #222;
    vertical-align:middle;
    text-align:center;
    line-height:11px;
    font-size:10px;
    margin:0 1px;
  }
  .cb-yes { background:#1a2e6e; color:#fff; border-color:#1a2e6e; font-weight:900; }
  .cb-no  { background:#fff; }

  /* Purpose list */
  .purpose-item { margin-bottom:7px; font-size:11.5px; }
  .bullet { margin-right:6px; }

  /* Terms */
  .terms-list { padding-left:18px; }
  .terms-list li { margin-bottom:7px; font-style:italic; font-weight:600; line-height:1.55; font-size:11px; }

  /* Signature area */
  .sig-area { margin-top:18px; }
  .sig-line { display:inline-block; border-bottom:1px solid #333; min-width:150px; vertical-align:bottom; margin-left:4px; }

  /* Office use */
  .office-bar {
    background:#d0ddf5; color:#1a2e6e;
    border:1px solid #1a2e6e;
    text-align:center; font-size:10px; font-weight:700;
    padding:3px 8px; margin:16px 0 10px;
    letter-spacing:0.3px;
  }

  /* Footer */
  .footer { text-align:center; font-size:9.5px; color:#777; font-style:italic; border-top:1px solid #ccc; margin-top:18px; padding-top:7px; }

  @media print {
    body { padding:16px 22px; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
  }
</style>
</head>
<body>

<!-- ── HEADER ── -->
<div class="doc-header">
  <img src="${logoSrc}" alt="WATSAN Logo"/>
  <div class="doc-title">Tsrukpe Tota WATSAN Committee</div>
  <div class="doc-sub">New Service Connection Application</div>
  <div class="doc-sub2">Registration Form</div>
</div>

<hr class="divider"/>

<!-- ── SECTION 1.0 ── -->
<div class="sec-hdr">1.0 &nbsp; Applicant Details</div>

<div class="two-col row">
  <div>${inlineField('Applicant Surname', surname, '140px')}</div>
  <div>${inlineField('Applicant First Name', firstName, '150px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('ID No / Ghana Card No&nbsp;:', ghanaId, '130px')}</div>
  <div>${inlineField('Postal Address', location, '150px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('Area Code:', '', '120px')}</div>
  <div>${inlineField('Meter No / Serial No:', meter, '140px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('Date of Registration:', regDate, '140px')}</div>
  <div>${inlineField('House No:', location, '150px')}</div>
</div>

<div class="three-col row">
  <div>${inlineField('Contact 1:', phone1, '110px')}</div>
  <div>${inlineField('Contact 2:', '', '110px')}</div>
  <div>${inlineField('Town', 'Tsrukpe-Tota', '90px')}</div>
</div>

<!-- ── SECTION 2.0 ── -->
<div class="sec-hdr">2.0 &nbsp; Purpose / Type of Water Use</div>

<div style="padding:2px 8px 4px;">
  <div class="purpose-item"><span class="bullet">•</span> <b>Domestic:</b> &nbsp; ${yesNo(isDomestic)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Irrigation:</b> &nbsp; ${yesNo(false)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Livestock Watering:</b> &nbsp; ${yesNo(false)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Commercial:</b> &nbsp; ${yesNo(isCommercial)}</div>
</div>

<!-- ── TERMS ── -->
<div class="terms-hdr">Terms of Service</div>
<hr class="divider" style="margin-bottom:8px;"/>
<ol class="terms-list">
  <li>I Agree to Pay All the Charges Incurred in the Provision of The New Connection.</li>
  <li>I Will Provide and Maintain All Pipework Beyond the Connection in Accordance with The COMMITTEE Stated Byelaws.</li>
</ol>
<hr class="divider" style="margin:10px 0;"/>
<ol class="terms-list" start="3">
  <li>I Will Ensure That No Extension or Further Connections to The Approve Pipework Are Made Without The COMMITTEE Approval.</li>
  <li>I Will Abide by The COMMITTEE Terms and Conditions Relating to The Supply of Water.</li>
</ol>

<!-- ── SIGNATURE ── -->
<div class="sig-area">
  <div class="two-col">
    <div class="row">
      <span class="f-label">Applicant Signature:</span>
      <span class="sig-line" style="min-width:170px;">&nbsp;</span>
    </div>
    <div class="row">
      <span class="f-label">Date Signed:</span>
      <span class="sig-line" style="min-width:130px;">&nbsp;</span>
    </div>
  </div>
</div>

<!-- ── OFFICE USE ── -->
<div class="office-bar">&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt; Office Use Only &lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
<div class="three-col">
  <div class="row">${inlineField('Name:', '', '110px')}</div>
  <div class="row">${inlineField('Date Recorded:', regDate, '100px')}</div>
  <div class="row">${inlineField('Sign &amp; Stamp', '', '100px')}</div>
</div>

<!-- ── FOOTER ── -->
<div class="footer">&#x27A4; @Tsrukpe-Tota Watsan committee registration form</div>

</body>
</html>`;

  openPrintWindow(html, 780, 1000);
}
