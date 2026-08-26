import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { ZitePdf } from 'zitejs/pdf';

const escapeHtml = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeNum = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};

function formatMonth(ym: string) {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

export default createEndpoint({
  description: 'Generates a PDF accounting report for a selected month',
  inputSchema: z.object({
    month: z.string(),
  }),
  outputSchema: z.object({ url: z.string() }),
  execute: async ({ input }) => {
    // Get per-customer breakdown for the selected month
    const { rows } = await zite.sql({
      query: `
        SELECT
          c."name" AS "customerName",
          c."meterNumber" AS "meterNumber",
          wr."amountDue" AS "amountDue",
          wr."amountPaid" AS "amountPaid",
          wr."notes" AS "notes"
        FROM "WaterReadings" wr
        LEFT JOIN "Customers" c ON wr."customer" = c."id"
        WHERE wr."readingMonth" IS NOT NULL
          AND to_char(wr."readingMonth", 'YYYY-MM') = $1
        ORDER BY c."name" ASC
      `,
      params: [input.month],
    });

    const items = rows.map(r => ({
      customerName: String(r.customerName ?? 'Unknown'),
      meterNumber: String(r.meterNumber ?? '-'),
      amountDue: safeNum(r.amountDue),
      amountPaid: safeNum(r.amountPaid),
      outstanding: Math.max(0, safeNum(r.amountDue) - safeNum(r.amountPaid)),
      notes: String(r.notes ?? ''),
    }));

    const totalBilled = items.reduce((s, i) => s + i.amountDue, 0);
    const totalCollected = items.reduce((s, i) => s + i.amountPaid, 0);
    const totalOutstanding = Math.max(0, totalBilled - totalCollected);
    const rate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0;

    const now = new Date();
    const reportDate = now.toLocaleDateString('en-GH', { day: 'numeric', month: 'long', year: 'numeric' });
    const monthLabel = formatMonth(input.month);

    const rowsHtml = items.map((item, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        <td class="name">${escapeHtml(item.customerName)}</td>
        <td class="num">${escapeHtml(item.meterNumber)}</td>
        <td class="num">${item.amountDue.toFixed(2)}</td>
        <td class="num">${item.amountPaid.toFixed(2)}</td>
        <td class="num outstanding">${item.outstanding.toFixed(2)}</td>
      </tr>
    `).join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 0.6in 0.5in; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #1a1a2e; font-size: 10pt; line-height: 1.5; }

    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e3a5f; padding-bottom: 14px; margin-bottom: 20px; }
    .header-left h1 { font-size: 18pt; color: #1e3a5f; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 2px; }
    .header-left p { font-size: 9pt; color: #64748b; }
    .header-right { text-align: right; font-size: 9pt; color: #475569; }
    .header-right .date { font-weight: 700; font-size: 10pt; color: #1e3a5f; }

    .summary { display: flex; gap: 12px; margin-bottom: 22px; }
    .summary-card { flex: 1; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; text-align: center; }
    .summary-card.highlight { border-color: #1e3a5f; background: #f0f4f8; }
    .summary-card.danger { border-color: #dc2626; background: #fef2f2; }
    .summary-card .value { font-size: 16pt; font-weight: 800; color: #1a1a2e; }
    .summary-card.danger .value { color: #dc2626; }
    .summary-card.highlight .value { color: #1e3a5f; }
    .summary-card .label { font-size: 8pt; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 3px; }

    .section-title { font-size: 12pt; font-weight: 700; color: #1e3a5f; margin-bottom: 10px; border-left: 4px solid #1e3a5f; padding-left: 10px; }

    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; margin-bottom: 20px; }
    thead th { text-align: left; font-size: 8.5pt; font-weight: 700; color: #fff; background: #1e3a5f; padding: 10px 10px; text-transform: uppercase; letter-spacing: 0.04em; }
    thead th.num { text-align: right; }
    thead th:first-child { border-radius: 6px 0 0 0; }
    thead th:last-child { border-radius: 0 6px 0 0; }
    tbody td { padding: 9px 10px; border-bottom: 1px solid #e8ecf0; font-size: 9.5pt; }
    tbody td.num { text-align: right; }
    tbody td.name { font-weight: 600; }
    tbody td.outstanding { color: #dc2626; font-weight: 600; }
    tr.even { background: #f8fafc; }
    tr.odd { background: #fff; }

    tfoot td { padding: 11px 10px; font-weight: 800; font-size: 10pt; background: #f0f4f8; border-top: 2px solid #1e3a5f; }
    tfoot td.num { text-align: right; }
    tfoot td.outstanding { color: #dc2626; }

    .footer { border-top: 1.5px solid #e2e8f0; padding-top: 12px; margin-top: 10px; }
    .footer p { font-size: 8pt; color: #94a3b8; }
    .footer .org { font-weight: 700; color: #1e3a5f; font-size: 9pt; }

    .note-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 12px 14px; margin-bottom: 20px; font-size: 9pt; color: #92400e; }
    .note-box strong { color: #78350f; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>TSRUKPE-TOTA WATER &amp; SANITATION</h1>
      <p>Accounting Report — ${escapeHtml(monthLabel)}</p>
    </div>
    <div class="header-right">
      <p class="date">${escapeHtml(reportDate)}</p>
      <p>Generated by WATSAN System</p>
    </div>
  </div>

  <div class="summary">
    <div class="summary-card">
      <div class="value">GHC ${totalBilled.toFixed(2)}</div>
      <div class="label">Total Billed</div>
    </div>
    <div class="summary-card highlight">
      <div class="value">GHC ${totalCollected.toFixed(2)}</div>
      <div class="label">Total Collected</div>
    </div>
    <div class="summary-card danger">
      <div class="value">GHC ${totalOutstanding.toFixed(2)}</div>
      <div class="label">Outstanding</div>
    </div>
  </div>

  <div class="note-box">
    <strong>Report Summary:</strong> For <strong>${escapeHtml(monthLabel)}</strong>, a total of <strong>${items.length} bills</strong> were issued.
    The collection rate is <strong>${rate}%</strong>.
    ${totalOutstanding > 0 ? `A total of <strong>GHC ${totalOutstanding.toFixed(2)}</strong> remains uncollected.` : 'All billed amounts have been fully collected.'}
  </div>

  <p class="section-title">Customer Billing Details</p>

  <table>
    <thead>
      <tr>
        <th>Customer</th>
        <th class="num">Meter No.</th>
        <th class="num">Billed (GHC)</th>
        <th class="num">Paid (GHC)</th>
        <th class="num">Owing (GHC)</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="2">TOTAL (${items.length} bills)</td>
        <td class="num">${totalBilled.toFixed(2)}</td>
        <td class="num">${totalCollected.toFixed(2)}</td>
        <td class="num outstanding">${totalOutstanding.toFixed(2)}</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <p class="org">Tsrukpe-Tota Water &amp; Sanitation Committee (WATSAN)</p>
    <p>This is a system-generated report. All amounts are in Ghana Cedis (GHC). For enquiries call +233591189163.</p>
    <p>Report generated on ${escapeHtml(reportDate)}</p>
  </div>
</body>
</html>`;

    const { url } = await ZitePdf.renderHtml({
      html,
      filename: `WATSAN_Report_${input.month}.pdf`,
    });

    return { url };
  },
});
