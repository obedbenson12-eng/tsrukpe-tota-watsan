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

function fmtMonth(ym: string) {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
}

export default createEndpoint({
  description: 'Generates a professional PDF accounting report for a date range',
  inputSchema: z.object({
    fromMonth: z.string(),
    toMonth: z.string(),
  }),
  outputSchema: z.object({ url: z.string() }),
  execute: async ({ input }) => {
    // Monthly summary
    const { rows: monthlyRows } = await zite.sql({
      query: `
        SELECT
          to_char("readingMonth", 'YYYY-MM') AS month,
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
          AND to_char("readingMonth", 'YYYY-MM') >= $1
          AND to_char("readingMonth", 'YYYY-MM') <= $2
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      params: [input.fromMonth, input.toMonth],
    });

    const months = monthlyRows.map(r => {
      const billed = safeNum(r.totalBilled);
      const collected = safeNum(r.totalCollected);
      return {
        month: String(r.month ?? ''),
        billCount: safeNum(r.billCount),
        billed,
        collected,
        outstanding: Math.max(0, billed - collected),
        rate: billed > 0 ? Math.round((collected / billed) * 1000) / 10 : 0,
      };
    });

    const grand = months.reduce(
      (a, m) => ({
        billCount: a.billCount + m.billCount,
        billed: a.billed + m.billed,
        collected: a.collected + m.collected,
        outstanding: a.outstanding + m.outstanding,
      }),
      { billCount: 0, billed: 0, collected: 0, outstanding: 0 }
    );
    const grandRate = grand.billed > 0 ? Math.round((grand.collected / grand.billed) * 1000) / 10 : 0;

    // Per-customer detail for the range
    const { rows: custRows } = await zite.sql({
      query: `
        SELECT
          c."name" AS "customerName",
          c."meterNumber" AS "meterNumber",
          SUM(wr."amountDue") AS "amountDue",
          SUM(wr."amountPaid") AS "amountPaid",
          COUNT(*) AS "bills"
        FROM "WaterReadings" wr
        LEFT JOIN "Customers" c ON wr."customer" = c."id"
        WHERE wr."readingMonth" IS NOT NULL
          AND to_char(wr."readingMonth", 'YYYY-MM') >= $1
          AND to_char(wr."readingMonth", 'YYYY-MM') <= $2
        GROUP BY c."name", c."meterNumber"
        ORDER BY c."name" ASC
      `,
      params: [input.fromMonth, input.toMonth],
    });

    const customers = custRows.map(r => {
      const due = safeNum(r.amountDue);
      const paid = safeNum(r.amountPaid);
      return {
        name: String(r.customerName ?? 'Unknown'),
        meter: String(r.meterNumber ?? '-'),
        bills: safeNum(r.bills),
        due, paid,
        owing: Math.max(0, due - paid),
      };
    });

    const now = new Date();
    const reportDate = now.toLocaleDateString('en-GH', { day: 'numeric', month: 'long', year: 'numeric' });
    const fromLabel = fmtMonth(input.fromMonth);
    const toLabel = fmtMonth(input.toMonth);
    const periodLabel = input.fromMonth === input.toMonth ? fromLabel : `${fromLabel} to ${toLabel}`;

    const rateColor = (r: number) => r >= 80 ? '#16a34a' : r >= 50 ? '#d97706' : '#dc2626';
    const rateBg = (r: number) => r >= 80 ? '#f0fdf4' : r >= 50 ? '#fffbeb' : '#fef2f2';

    const monthTableRows = months.map((m, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        <td class="name">${escapeHtml(fmtMonth(m.month))}</td>
        <td class="num">${m.billCount}</td>
        <td class="num">${m.billed.toFixed(2)}</td>
        <td class="num">${m.collected.toFixed(2)}</td>
        <td class="num outstanding">${m.outstanding.toFixed(2)}</td>
        <td class="num"><span style="background:${rateBg(m.rate)};color:${rateColor(m.rate)};padding:2px 8px;border-radius:10px;font-weight:700;font-size:8pt;">${m.rate}%</span></td>
      </tr>
    `).join('');

    const custTableRows = customers.map((c, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        <td class="name">${escapeHtml(c.name)}</td>
        <td class="num">${escapeHtml(c.meter)}</td>
        <td class="num">${c.bills}</td>
        <td class="num">${c.due.toFixed(2)}</td>
        <td class="num">${c.paid.toFixed(2)}</td>
        <td class="num outstanding">${c.owing.toFixed(2)}</td>
      </tr>
    `).join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 0.55in 0.5in; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #1a1a2e; font-size: 10pt; line-height: 1.5; }

    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e3a5f; padding-bottom: 12px; margin-bottom: 18px; }
    .header-left h1 { font-size: 16pt; color: #1e3a5f; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 2px; }
    .header-left .subtitle { font-size: 10pt; color: #334155; font-weight: 600; }
    .header-left .period { font-size: 8.5pt; color: #64748b; margin-top: 2px; }
    .header-right { text-align: right; font-size: 9pt; color: #475569; }
    .header-right .date { font-weight: 700; font-size: 10pt; color: #1e3a5f; }

    .summary { display: flex; gap: 10px; margin-bottom: 20px; }
    .summary-card { flex: 1; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; text-align: center; }
    .summary-card.highlight { border-color: #1e3a5f; background: #f0f4f8; }
    .summary-card.danger { border-color: #dc2626; background: #fef2f2; }
    .summary-card.rate-card { border-color: #16a34a; background: #f0fdf4; }
    .summary-card .value { font-size: 15pt; font-weight: 800; color: #1a1a2e; }
    .summary-card.danger .value { color: #dc2626; }
    .summary-card.highlight .value { color: #1e3a5f; }
    .summary-card.rate-card .value { color: #16a34a; }
    .summary-card .label { font-size: 7.5pt; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px; }
    .summary-card .sub { font-size: 7pt; color: #94a3b8; margin-top: 1px; }

    .section-title { font-size: 11pt; font-weight: 700; color: #1e3a5f; margin: 18px 0 8px; border-left: 4px solid #1e3a5f; padding-left: 10px; }

    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; margin-bottom: 16px; }
    thead th { text-align: left; font-size: 8pt; font-weight: 700; color: #fff; background: #1e3a5f; padding: 8px 8px; text-transform: uppercase; letter-spacing: 0.04em; }
    thead th.num { text-align: right; }
    thead th:first-child { border-radius: 5px 0 0 0; }
    thead th:last-child { border-radius: 0 5px 0 0; }
    tbody td { padding: 7px 8px; border-bottom: 1px solid #e8ecf0; font-size: 9pt; }
    tbody td.num { text-align: right; }
    tbody td.name { font-weight: 600; }
    tbody td.outstanding { color: #dc2626; font-weight: 600; }
    tr.even { background: #f8fafc; }
    tr.odd { background: #fff; }

    tfoot td { padding: 9px 8px; font-weight: 800; font-size: 9.5pt; background: #f0f4f8; border-top: 2px solid #1e3a5f; }
    tfoot td.num { text-align: right; }
    tfoot td.outstanding { color: #dc2626; }

    .footer { border-top: 1.5px solid #e2e8f0; padding-top: 10px; margin-top: 8px; }
    .footer p { font-size: 7.5pt; color: #94a3b8; }
    .footer .org { font-weight: 700; color: #1e3a5f; font-size: 8.5pt; }

    .note-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 12px; margin-bottom: 16px; font-size: 8.5pt; color: #92400e; }
    .note-box strong { color: #78350f; }

    .page-break { page-break-before: always; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>TSRUKPE-TOTA WATER &amp; SANITATION</h1>
      <p class="subtitle">Accounting &amp; Revenue Report</p>
      <p class="period">Period: ${escapeHtml(periodLabel)}</p>
    </div>
    <div class="header-right">
      <p class="date">${escapeHtml(reportDate)}</p>
      <p>Generated by WATSAN System</p>
    </div>
  </div>

  <div class="summary">
    <div class="summary-card">
      <div class="value">GHC ${grand.billed.toFixed(2)}</div>
      <div class="label">Total Billed</div>
      <div class="sub">${grand.billCount} bills issued</div>
    </div>
    <div class="summary-card highlight">
      <div class="value">GHC ${grand.collected.toFixed(2)}</div>
      <div class="label">Total Collected</div>
    </div>
    <div class="summary-card danger">
      <div class="value">GHC ${grand.outstanding.toFixed(2)}</div>
      <div class="label">Outstanding</div>
    </div>
    <div class="summary-card rate-card">
      <div class="value">${grandRate}%</div>
      <div class="label">Collection Rate</div>
    </div>
  </div>

  <div class="note-box">
    <strong>Report Summary:</strong> This report covers <strong>${escapeHtml(periodLabel)}</strong> with <strong>${grand.billCount} bills</strong> issued across <strong>${months.length} month${months.length !== 1 ? 's' : ''}</strong>.
    The overall collection rate is <strong>${grandRate}%</strong>.
    ${grand.outstanding > 0 ? `A total of <strong>GHC ${grand.outstanding.toFixed(2)}</strong> remains uncollected.` : 'All billed amounts have been fully collected.'}
  </div>

  <p class="section-title">Monthly Breakdown</p>
  <table>
    <thead>
      <tr>
        <th>Month</th>
        <th class="num">Bills</th>
        <th class="num">Billed (GHC)</th>
        <th class="num">Collected (GHC)</th>
        <th class="num">Outstanding (GHC)</th>
        <th class="num">Rate</th>
      </tr>
    </thead>
    <tbody>${monthTableRows}</tbody>
    <tfoot>
      <tr>
        <td>GRAND TOTAL</td>
        <td class="num">${grand.billCount}</td>
        <td class="num">${grand.billed.toFixed(2)}</td>
        <td class="num">${grand.collected.toFixed(2)}</td>
        <td class="num outstanding">${grand.outstanding.toFixed(2)}</td>
        <td class="num">${grandRate}%</td>
      </tr>
    </tfoot>
  </table>

  ${customers.length > 0 ? `
  <p class="section-title">Customer Breakdown</p>
  <table>
    <thead>
      <tr>
        <th>Customer</th>
        <th class="num">Meter No.</th>
        <th class="num">Bills</th>
        <th class="num">Billed (GHC)</th>
        <th class="num">Paid (GHC)</th>
        <th class="num">Owing (GHC)</th>
      </tr>
    </thead>
    <tbody>${custTableRows}</tbody>
    <tfoot>
      <tr>
        <td colspan="2">TOTAL (${customers.length} customers)</td>
        <td class="num">${grand.billCount}</td>
        <td class="num">${grand.billed.toFixed(2)}</td>
        <td class="num">${grand.collected.toFixed(2)}</td>
        <td class="num outstanding">${grand.outstanding.toFixed(2)}</td>
      </tr>
    </tfoot>
  </table>
  ` : ''}

  <div class="footer">
    <p class="org">Tsrukpe-Tota Water &amp; Sanitation Committee (WATSAN)</p>
    <p>This is a system-generated report. All amounts in Ghana Cedis (GHC). For enquiries call +233591189163.</p>
    <p>Report generated on ${escapeHtml(reportDate)} · Period: ${escapeHtml(periodLabel)}</p>
  </div>
</body>
</html>`;

    const { url } = await ZitePdf.renderHtml({
      html,
      filename: `WATSAN_Report_${input.fromMonth}_to_${input.toMonth}.pdf`,
    });

    return { url };
  },
});
