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

function checkbox(checked: boolean): string {
  return checked
    ? `<span style="display:inline-block;width:14px;height:14px;border:1.5px solid #1e3a8a;background:#1e3a8a;vertical-align:middle;position:relative;">
        <span style="position:absolute;top:0px;left:2px;color:#fff;font-size:11px;font-weight:bold;">✓</span>
       </span>`
    : `<span style="display:inline-block;width:14px;height:14px;border:1.5px solid #333;vertical-align:middle;"></span>`;
}

function field(value?: string): string {
  const v = value ?? '';
  return `<span style="display:inline-block;min-width:120px;border-bottom:1px solid #333;padding:0 4px;font-weight:${v ? '600' : '400'};color:${v ? '#111' : '#999'};font-size:12px;">${v || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</span>`;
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

  const isDomestic = connType === 'Domestic';
  const isCommercial = connType === 'Commercial' || connType === 'Institutional';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Registration Form — ${customer.fullName}</title>
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:Arial,Helvetica,sans-serif; background:#fff; color:#111; padding:28px 32px; max-width:720px; margin:0 auto; font-size:12px; }
    h1 { font-size:17px; font-weight:900; color:#1e3a8a; text-align:center; text-transform:uppercase; letter-spacing:0.5px; }
    h2 { font-size:13px; font-weight:700; text-align:center; text-decoration:underline; margin-top:4px; text-transform:uppercase; }
    h3 { font-size:12px; font-weight:700; text-align:center; text-decoration:underline; margin-top:4px; text-transform:uppercase; }
    .logo-wrap { text-align:center; margin-bottom:10px; }
    .logo-wrap img { width:80px; height:80px; object-fit:contain; }
    .section-header {
      background:#1e3a8a; color:#fff; font-size:12px; font-weight:700;
      padding:5px 10px; margin:14px 0 8px 0;
    }
    .terms-header {
      background:#5b7fc4; color:#fff; font-size:12px; font-weight:700;
      font-style:italic; padding:4px 10px; margin:14px 0 8px 0;
    }
    .office-header {
      background:#c8d8f0; color:#1e3a8a; font-size:11px; font-weight:700;
      padding:4px 10px; margin:14px 0 8px 0; text-align:center; border:1px solid #1e3a8a;
    }
    .field-row { margin-bottom:10px; line-height:1.8; }
    .field-row .lbl { font-size:11.5px; font-weight:600; }
    .inline-field { display:inline-block; min-width:140px; border-bottom:1px solid #333; margin-left:4px; vertical-align:bottom; padding:0 4px; font-size:12px; }
    .hr { border:none; border-top:1.5px solid #333; margin:10px 0; }
    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:6px 20px; margin-bottom:6px; }
    .sig-line { border-bottom:1px solid #333; min-width:180px; display:inline-block; margin-left:6px; }
    .term { margin-bottom:6px; padding-left:18px; }
    .footer-note { text-align:center; font-size:10px; color:#666; font-style:italic; margin-top:18px; border-top:1px solid #ccc; padding-top:8px; }
    @media print {
      body { padding:14px 18px; }
      * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
    }
  </style>
</head>
<body>
  <!-- Header -->
  <div class="logo-wrap">
    <img src="${logoSrc}" alt="WATSAN Logo"/>
  </div>
  <h1>Tsrukpe Tota WATSAN Committee</h1>
  <h2>New Service Connection Application</h2>
  <h3>Registration Form</h3>

  <hr class="hr" style="margin-top:10px;"/>

  <!-- Section 1.0 -->
  <div class="section-header">1.0 &nbsp;Applicant Details</div>

  <div class="grid2">
    <div class="field-row">
      <span class="lbl">Applicant Surname</span><br/>
      ${field(surname)}
    </div>
    <div class="field-row">
      <span class="lbl">Applicant First Name</span><br/>
      ${field(firstName)}
    </div>
  </div>

  <div class="grid2">
    <div class="field-row">
      <span class="lbl">ID No / Ghana Card No</span><br/>
      ${field(ghanaId)}
    </div>
    <div class="field-row">
      <span class="lbl">Postal Address</span><br/>
      ${field(location)}
    </div>
  </div>

  <div class="grid2">
    <div class="field-row">
      <span class="lbl">Area Code</span><br/>
      ${field('')}
    </div>
    <div class="field-row">
      <span class="lbl">Meter No / Serial No</span><br/>
      ${field(meter)}
    </div>
  </div>

  <div class="grid2">
    <div class="field-row">
      <span class="lbl">Date of Registration</span><br/>
      ${field(regDate)}
    </div>
    <div class="field-row">
      <span class="lbl">House No</span><br/>
      ${field(location)}
    </div>
  </div>

  <div class="grid2">
    <div class="field-row">
      <span class="lbl">Contact 1</span><br/>
      ${field(phone1)}
    </div>
    <div class="field-row">
      <span class="lbl">Contact 2</span><br/>
      ${field('')}
    </div>
  </div>

  <div class="field-row">
    <span class="lbl">Town</span>
    <span class="inline-field" style="font-weight:600;">Tsrukpe-Tota</span>
  </div>

  <!-- Section 2.0 -->
  <div class="section-header">2.0 &nbsp;Purpose / Type of Water Use</div>
  <div style="padding:4px 0 8px 10px; line-height:2.2;">
    <div>${checkbox(isDomestic)} &nbsp;<strong>Domestic:</strong> &nbsp;Yes ${checkbox(isDomestic)} &nbsp;/&nbsp; No ${checkbox(!isDomestic)}</div>
    <div>${checkbox(false)} &nbsp;<strong>Irrigation:</strong> &nbsp;Yes ${checkbox(false)} &nbsp;/&nbsp; No ${checkbox(true)}</div>
    <div>${checkbox(false)} &nbsp;<strong>Livestock Watering:</strong> &nbsp;Yes ${checkbox(false)} &nbsp;/&nbsp; No ${checkbox(true)}</div>
    <div>${checkbox(isCommercial)} &nbsp;<strong>Commercial:</strong> &nbsp;Yes ${checkbox(isCommercial)} &nbsp;/&nbsp; No ${checkbox(!isCommercial)}</div>
  </div>

  <!-- Terms -->
  <div class="terms-header">Terms of Service</div>
  <ol style="padding-left:20px; line-height:1.9; font-style:italic; font-weight:600;">
    <li class="term">I Agree to Pay All the Charges Incurred in the Provision of The New Connection.</li>
    <li class="term">I Will Provide and Maintain All Pipework Beyond the Connection in Accordance with The COMMITTEE Stated Byelaws.</li>
    <li class="term">I Will Ensure That No Extension or Further Connections to The Approve Pipework Are Made Without The COMMITTEE Approval.</li>
    <li class="term">I Will Abide by The COMMITTEE Terms and Conditions Relating to The Supply of Water.</li>
  </ol>

  <!-- Signature -->
  <div style="margin-top:20px; display:grid; grid-template-columns:1fr 1fr; gap:12px;">
    <div class="field-row">
      <span class="lbl">Applicant Signature:</span>
      <span class="sig-line" style="min-width:130px;">&nbsp;</span>
    </div>
    <div class="field-row">
      <span class="lbl">Date Signed:</span>
      <span class="sig-line" style="min-width:110px;">&nbsp;</span>
    </div>
  </div>

  <!-- Office Use -->
  <div class="office-header">&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt; Office Use Only &lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
  <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:8px;">
    <div class="field-row">
      <span class="lbl">Name:</span><br/>
      ${field('')}
    </div>
    <div class="field-row">
      <span class="lbl">Date Recorded:</span><br/>
      ${field(regDate)}
    </div>
    <div class="field-row">
      <span class="lbl">Sign &amp; Stamp:</span><br/>
      ${field('')}
    </div>
  </div>

  <div class="footer-note">&#x27A4; @Tsrukpe-Tota Watsan committee registration form</div>
</body>
</html>`;

  openPrintWindow(html, 760, 980);
}
