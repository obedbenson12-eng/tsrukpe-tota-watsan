import { GetCustomersOutputType } from 'zitejs/api';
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

function inlineField(label: string, value: string, width = '160px'): string {
  return `<span class="f-label">${label}</span><span class="f-line" style="min-width:${width};">${value ? `<b>${value}</b>` : ''}</span>`;
}

function cb(ticked: boolean): string {
  return ticked
    ? `<span class="cb cb-yes">&#10003;</span>`
    : `<span class="cb cb-no"></span>`;
}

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

  const postalAddress = customer.postalAddress ?? '';
  const houseNo = customer.houseNumber ?? '';
  const areaCode = customer.areaCode ?? '';

  const isDomestic   = connType === 'Domestic';
  const isCommercial = connType === 'Commercial' || connType === 'Institutional';

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Registration Form — ${customer.fullName}</title>
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  @page { size: A4 portrait; margin: 12mm; }
  html { width: 100%; background: #eef2f7; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 12px;
    color: #111;
    background: #fff;
    width: 794px;
    min-height: 1123px;
    padding: 42px 48px;
    max-width: none;
    margin: 20px auto;
    box-shadow: 0 4px 24px rgba(15, 35, 65, .12);
  }

  /* ── Header ── */
  .doc-header { text-align:center; margin-bottom:12px; }
  .doc-header img { width:72px; height:72px; object-fit:contain; display:block; margin:0 auto 6px; }
  .doc-title   { font-size:16px; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; color:#1a2e6e; }
  .doc-sub     { font-size:12px; font-weight:700; text-decoration:underline; text-transform:uppercase; margin-top:3px; }
  .doc-sub2    { font-size:11.5px; font-weight:700; text-decoration:underline; text-transform:uppercase; margin-top:2px; }

  hr.divider { border:none; border-top:1.5px solid #222; margin:10px 0; }
  hr.divider-light { border:none; border-top:1px solid #ccc; margin:8px 0; }

  /* ── Section headers ── */
  .sec-hdr {
    background:#1a2e6e; color:#fff;
    font-size:11.5px; font-weight:700;
    padding:4px 10px; margin:12px 0 10px;
  }
  .sec-hdr-tc {
    background:#1a2e6e; color:#fff;
    font-size:11.5px; font-weight:700;
    padding:5px 10px; margin:10px 0 7px;
  }
  .tc-page-title {
    text-align:center;
    font-size:15px; font-weight:900;
    text-transform:uppercase;
    color:#1a2e6e;
    letter-spacing:0.5px;
    margin-bottom:4px;
  }
  .tc-page-sub {
    text-align:center;
    font-size:11px; font-weight:600;
    color:#444;
    margin-bottom:14px;
  }

  /* ── Inline field layout ── */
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

  /* ── Checkboxes ── */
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

  /* ── Purpose list ── */
  .purpose-item { margin-bottom:7px; font-size:11.5px; }
  .bullet { margin-right:6px; }

  /* ── T&C body ── */
  .tc-section { margin-bottom:10px; }
  .tc-section p { font-size:11px; line-height:1.65; margin-bottom:5px; color:#222; }
  .tc-section p b { color:#111; }
  .tc-bullet-list { padding-left:20px; margin:4px 0 6px; }
  .tc-bullet-list li { font-size:11px; line-height:1.6; margin-bottom:3px; color:#222; }
  .tc-note { font-size:10.5px; font-style:italic; color:#555; margin-top:4px; }

  /* ── Fee summary table ── */
  .fee-table { width:100%; border-collapse:collapse; margin:10px 0 14px; }
  .fee-table th {
    background:#1a2e6e; color:#fff;
    font-size:11px; font-weight:700;
    padding:6px 10px; text-align:left;
    border:1px solid #1a2e6e;
  }
  .fee-table td {
    font-size:11px; padding:6px 10px;
    border:1px solid #bbb; color:#111;
  }
  .fee-table tr:nth-child(even) td { background:#eef1f9; }

  /* ── Signature area ── */
  .sig-area { margin-top:18px; }
  .sig-block { margin-bottom:14px; }
  .sig-line {
    display:inline-block;
    border-bottom:1px solid #333;
    min-width:150px;
    vertical-align:bottom;
    margin-left:4px;
  }

  /* ── Office use ── */
  .office-bar {
    background:#d0ddf5; color:#1a2e6e;
    border:1px solid #1a2e6e;
    text-align:center; font-size:10px; font-weight:700;
    padding:3px 8px; margin:16px 0 10px;
    letter-spacing:0.3px;
  }

  /* ── Footer ── */
  .footer { text-align:center; font-size:9.5px; color:#777; font-style:italic; border-top:1px solid #ccc; margin-top:18px; padding-top:7px; }

  /* ── Page break ── */
  .page-break { page-break-before: always; padding-top: 28px; }

  @media print {
    html { width: auto; background: #fff; }
    body {
      width: auto;
      min-height: 0;
      max-width: none;
      margin: 0;
      padding: 0;
      box-shadow: none;
      font-size: 12px;
    }
    .page-break { break-before: page; page-break-before: always; padding-top: 0; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
  }
  @media screen and (max-width: 820px) {
    body {
      width: 100%;
      min-height: 0;
      margin: 0;
      padding: 22px 18px;
      box-shadow: none;
    }
  }
</style>
</head>
<body>

<!-- ════════════════════════════════════════════════════
     PAGE 1 — REGISTRATION FORM
     ════════════════════════════════════════════════════ -->

<!-- ── HEADER ── -->
<div class="doc-header">
  <img src="${logoSrc}" alt="WATSAN Logo"/>
  <div class="doc-title">Tsrukpe Tota WATSAN Committee</div>
  <div class="doc-sub">New Service Connection Application</div>
  <div class="doc-sub2">Registration Form</div>
</div>

<hr class="divider"/>

<!-- ── SECTION 1.0 – Applicant Details ── -->
<div class="sec-hdr">1.0 &nbsp; Applicant Details</div>

<div class="two-col row">
  <div>${inlineField('Applicant Surname', surname, '140px')}</div>
  <div>${inlineField('Applicant First Name', firstName, '150px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('ID No / Ghana Card No&nbsp;:', ghanaId, '130px')}</div>
  <div>${inlineField('Postal Address', postalAddress, '150px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('Area Code:', areaCode, '120px')}</div>
  <div>${inlineField('Meter No / Serial No:', meter, '140px')}</div>
</div>

<div class="two-col row">
  <div>${inlineField('Date of Registration:', regDate, '140px')}</div>
  <div>${inlineField('GPS Address:', houseNo, '150px')}</div>
</div>

<div class="three-col row">
  <div>${inlineField('Contact 1:', phone1, '110px')}</div>
  <div>${inlineField('Contact 2:', '', '110px')}</div>
  <div>${inlineField('Town', location, '90px')}</div>
</div>

<!-- ── SECTION 2.0 – Purpose / Type of Water Use ── -->
<div class="sec-hdr">2.0 &nbsp; Purpose / Type of Water Use</div>

<div style="padding:2px 8px 4px;">
  <div class="purpose-item"><span class="bullet">•</span> <b>Domestic:</b> &nbsp; ${yesNo(isDomestic)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Irrigation:</b> &nbsp; ${yesNo(false)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Livestock Watering:</b> &nbsp; ${yesNo(false)}</div>
  <div class="purpose-item"><span class="bullet">•</span> <b>Commercial:</b> &nbsp; ${yesNo(isCommercial)}</div>
</div>

<!-- ── APPLICANT DECLARATION ── -->
<div class="sec-hdr" style="margin-top:14px;">3.0 &nbsp; Applicant Declaration</div>
<div style="padding:4px 8px 6px; font-size:11px; line-height:1.7; color:#222;">
  By signing below, I confirm that I have read, understood, and agree to comply with the full
  <b>Official Water Connection Terms and Conditions</b> of the Tsrukpe-Tota WATSAN Committee
  as set out on page 2 of this document.
</div>

<!-- ── SIGNATURE AREA ── -->
<div class="sig-area">
  <div class="row sig-block">
    <span class="f-label">Applicant Signature:</span>
    <span class="sig-line" style="min-width:200px;">&nbsp;</span>
  </div>
  <div class="row sig-block">
    <span class="f-label">Date Signed:</span>
    <span class="sig-line" style="min-width:160px;">&nbsp;</span>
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
<div class="footer">&#x27A4; Tsrukpe-Tota WATSAN Committee &nbsp;|&nbsp; North Dayi District, Volta Region, Ghana &nbsp;|&nbsp; Official Registration Form</div>


<!-- ════════════════════════════════════════════════════
     PAGE 2 — OFFICIAL TERMS AND CONDITIONS
     ════════════════════════════════════════════════════ -->
<div class="page-break">

  <div class="doc-header" style="margin-bottom:10px;">
    <img src="${logoSrc}" alt="WATSAN Logo"/>
    <div class="tc-page-title">Tsrukpe–Tota Water and Sanitation (WATSAN) Committee</div>
    <div class="tc-page-sub">North Dayi District – Volta Region, Ghana<br/>
      <b>OFFICIAL WATER CONNECTION TERMS AND CONDITIONS</b><br/>
      <span style="font-size:10.5px; font-weight:400; color:#555;">Effective Date: ___________________</span>
    </div>
  </div>

  <hr class="divider"/>

  <!-- 1. Authority -->
  <div class="sec-hdr-tc">1. Authority</div>
  <div class="tc-section">
    <p>1.1 The Tsrukpe-Tota Water and Sanitation (WATSAN) Committee is responsible for the management, operation, and maintenance of the community water supply system.</p>
    <p>1.2 These Terms and Conditions regulate water connections, water usage, payment of tariffs, and protection of the community water infrastructure.</p>
    <p>1.3 All residents applying for or using water from the system must comply with these regulations.</p>
  </div>

  <!-- 2. Application for Water Connection -->
  <div class="sec-hdr-tc">2. Application for Water Connection</div>
  <div class="tc-section">
    <p>2.1 Any household or individual requesting water supply must complete the official WATSAN Water Connection Application Form.</p>
    <p>2.2 The applicant must provide accurate information including:</p>
    <ul class="tc-bullet-list">
      <li>Full name</li>
      <li>House location</li>
      <li>Contact information</li>
      <li>Intended use of water</li>
    </ul>
    <p>2.3 The WATSAN Committee reserves the right to approve or reject any application where necessary.</p>
  </div>

  <!-- 3. Registration and Connection Fee -->
  <div class="sec-hdr-tc">3. Registration and Connection Fee</div>
  <div class="tc-section">
    <p>3.1 Every applicant requesting a water connection shall pay a <b>registration fee of One Hundred Ghana Cedis (GH₵100.00)</b> to the WATSAN Committee.</p>
    <p>3.2 This registration fee covers:</p>
    <ul class="tc-bullet-list">
      <li>Processing of the application</li>
      <li>Administrative costs</li>
      <li>Supervision of the connection process</li>
    </ul>
    <p>3.3 The registration fee must be paid <b>before the connection process begins</b>.</p>
  </div>

  <!-- 4. Cost of Materials for Connection -->
  <div class="sec-hdr-tc">4. Cost of Materials for Connection</div>
  <div class="tc-section">
    <p>4.1 The applicant is responsible for purchasing all materials required for the connection work.</p>
    <p>4.2 Required materials may include:</p>
    <ul class="tc-bullet-list">
      <li>Pipes</li>
      <li>Pipe fittings</li>
      <li>Stop valves</li>
      <li>Connectors</li>
      <li>Water meter where required</li>
      <li>Other plumbing materials</li>
    </ul>
    <p>4.3 All materials must be approved by the WATSAN Committee before installation to ensure compliance with community water system standards.</p>
    <p>4.4 Installation of the connection shall be carried out only under the knowledge and supervision of the WATSAN Committee.</p>
  </div>

  <!-- 5. Water Tariff -->
  <div class="sec-hdr-tc">5. Water Tariff</div>
  <div class="tc-section">
    <p>5.1 The approved water tariff for the Tsrukpe-Tota community water system is <b>Five Ghana Cedis (GH₵5.00) per unit of water consumed + Meter fee 2 Ghana Cedis (GH₵2.00)</b>.</p>
    <p>5.2 Water consumption shall be measured using the approved water meter installed for each connection.</p>
  </div>

  <!-- 6. Water Billing and Payment -->
  <div class="sec-hdr-tc">6. Water Billing and Payment</div>
  <div class="tc-section">
    <p>6.1 Water bills shall be issued based on meter readings conducted by the WATSAN Committee or its authorized representatives.</p>
    <p>6.2 All water users must pay their water bills within <b>thirty (30) days</b> from the date the bill is issued.</p>
    <p>6.3 Failure to pay within the <b>30-day period</b> may result in:</p>
    <ul class="tc-bullet-list">
      <li>Temporary disconnection of water supply</li>
      <li>Payment of outstanding bills before restoration of service</li>
    </ul>
  </div>

  <!-- 7. Ownership of Water Infrastructure -->
  <div class="sec-hdr-tc">7. Ownership of Water Infrastructure</div>
  <div class="tc-section">
    <p>7.1 All main pipelines, valves, and meters remain the property of the WATSAN Committee.</p>
    <p>7.2 The household is responsible for all plumbing installations within their premises after the connection point.</p>
    <p>7.3 Any damage caused to WATSAN infrastructure by a user shall be repaired at the user's expense.</p>
  </div>

  <!-- 8. Prohibited Activities -->
  <div class="sec-hdr-tc">8. Prohibited Activities</div>
  <div class="tc-section">
    <p>The following activities are strictly prohibited:</p>
    <ul class="tc-bullet-list">
      <li>Illegal connection to the water pipeline</li>
      <li>Tampering with water meters, pipes, or valves</li>
      <li>Extending water supply to another house without approval</li>
      <li>Using water for commercial purposes without permission</li>
      <li>Deliberate wastage of water</li>
    </ul>
    <p>Any person found violating these rules may face disconnection or penalties determined by the WATSAN Committee.</p>
  </div>

  <!-- 9. Inspection Rights -->
  <div class="sec-hdr-tc">9. Inspection Rights</div>
  <div class="tc-section">
    <p>The WATSAN Committee reserves the right to inspect any water connection to ensure compliance with these Terms and Conditions.</p>
    <p>Users must allow authorized representatives access to inspect installations when necessary.</p>
  </div>

  <!-- 10. Disconnection -->
  <div class="sec-hdr-tc">10. Disconnection</div>
  <div class="tc-section">
    <p>Water supply may be disconnected if a user:</p>
    <ul class="tc-bullet-list">
      <li>Fails to pay water bills within the required period</li>
      <li>Makes illegal connections</li>
      <li>Damages water infrastructure</li>
      <li>Violates any WATSAN regulations</li>
    </ul>
    <p>Reconnection will only occur after settlement of all outstanding bills.</p>
  </div>

  <!-- 11. Amendments -->
  <div class="sec-hdr-tc">11. Amendments</div>
  <div class="tc-section">
    <p>The WATSAN Committee reserves the right to review and amend these Terms and Conditions when necessary for effective management of the water system.</p>
  </div>

  <!-- 12. Acceptance -->
  <div class="sec-hdr-tc">12. Acceptance</div>
  <div class="tc-section">
    <p>By applying for and receiving a water connection from the Tsrukpe-Tota community water system, the applicant confirms that they have <b>read, understood, and agreed to comply</b> with these Terms and Conditions.</p>
  </div>

  <hr class="divider" style="margin-top:14px;"/>

  <!-- ── FEE AND MATERIAL SUMMARY TABLE ── -->
  <div style="font-size:12px; font-weight:700; color:#1a2e6e; text-align:center; margin:14px 0 6px; text-transform:uppercase; letter-spacing:0.3px;">
    Fee and Material Summary Table
  </div>
  <table class="fee-table">
    <thead>
      <tr>
        <th style="width:40%;">Item</th>
        <th>Details</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Registration Fee</b></td>
        <td><b>GH₵ 100.00</b></td>
      </tr>
      <tr>
        <td><b>Water Tariff + Meter fee</b></td>
        <td><b>GH₵ 5.00</b> per unit + <b>GH₵ 2.00</b></td>
      </tr>
      <tr>
        <td><b>Materials</b></td>
        <td>Applicant purchases all (pipes, fittings, valves, meter, etc.)</td>
      </tr>
    </tbody>
  </table>

  <!-- ── SIGNATURES ── -->
  <div style="font-size:11.5px; font-weight:700; color:#1a2e6e; margin:14px 0 10px; text-decoration:underline;">Signatures</div>

  <div class="two-col" style="gap:40px;">
    <div>
      <div class="row sig-block">
        <span class="f-label">Applicant Name:</span>
        <span class="sig-line" style="min-width:160px;">&nbsp;</span>
      </div>
      <div class="row sig-block">
        <span class="f-label">Applicant Signature:</span>
        <span class="sig-line" style="min-width:150px;">&nbsp;</span>
      </div>
      <div class="row sig-block">
        <span class="f-label">Date:</span>
        <span class="sig-line" style="min-width:140px;">&nbsp;</span>
      </div>
    </div>
    <div>
      <div class="row sig-block">
        <span class="f-label">WATSAN Committee Chairman:</span>
        <span class="sig-line" style="min-width:120px;">&nbsp;</span>
      </div>
      <div class="row sig-block">
        <span class="f-label">Chairman Signature:</span>
        <span class="sig-line" style="min-width:150px;">&nbsp;</span>
      </div>
      <div class="row sig-block">
        <span class="f-label">Date:</span>
        <span class="sig-line" style="min-width:140px;">&nbsp;</span>
      </div>
    </div>
  </div>

  <!-- ── FOOTER ── -->
  <div class="footer">&#x27A4; Tsrukpe-Tota WATSAN Committee &nbsp;|&nbsp; North Dayi District, Volta Region, Ghana &nbsp;|&nbsp; Official Water Connection Terms and Conditions</div>

</div><!-- end page-break -->

</body>
</html>`;

  openPrintWindow(html, 780, 1080);
}
