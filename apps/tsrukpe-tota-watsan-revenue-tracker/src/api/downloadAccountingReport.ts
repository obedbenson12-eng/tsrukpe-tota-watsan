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

export default createEndpoint({
  description: 'Generates a PDF accounting report for all billing months',
  inputSchema: z.object({}),
  outputSchema: z.object({ url: z.string() }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `
        SELECT
          to_char("readingMonth", 'YYYY-MM') AS month,
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
        GROUP BY 1
        ORDER BY 1 DESC
      `,
    });

    const months = rows.map(r => {
      const totalBilled = safeNum(r.totalBilled);
      const totalCollected = safeNum(r.totalCollected);
      return {
        month: String(r.month ?? ''),
        billCount: safeNum(r.billCount),
        totalBilled,
        totalCollected,
        outstanding: Math.max(0, totalBilled - totalCollected),
        rate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0,
      };
    });

    const grand = months.reduce(
      (a, m) => ({
        billCount: a.billCount + m.billCount,
        totalBilled: a.totalBilled + m.totalBilled,
        totalCollected: a.totalCollected + m.totalCollected,
        outstanding: a.outstanding + m.outstanding,
      }),
      { billCount: 0, totalBilled: 0, totalCollected: 0, outstanding: 0 }
    );
    const grandRate = grand.totalBilled > 0 ? Math.round((grand.totalCollected / grand.totalBilled) * 1000) / 10 : 0;

    const now = new Date();
    const reportDate = now.toLocaleDateString('en-GH', { day: 'numeric', month: 'long', year: 'numeric' });

    const formatMonth = (ym: string) => {
      if (!ym || ym.length < 7) return ym;
      const [y, m] = ym.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      return d.toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
    };

    const rowsHtml = months.map((m, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        <td class="month">${escapeHtml(formatMonth(m.month))}</td>
        <td class="num">${m.billCount}</td>
        <td class="num">${m.totalBilled.toFixed(2)}</td>
        <td class="num">${m.totalCollected.toFixed(2)}</td>
        <td class="num outstanding">${m.outstanding.toFixed(2)}</td>
        <td class="num rate">${m.rate}%</td>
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
    tbody td.month { font-weight: 600; }
    tbody td.outstanding { color: #dc2626; font-weight: 600; }
    tbody td.rate { font-weight: 600; }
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
      <p>Monthly Accounting &amp; Revenue Report</p>
    </div>
    <div class="header-right">
      <p class="date">${escapeHtml(reportDate)}</p>
      <p>Generated by WATSAN System</p>
    </div>
  </div>

  <div class="summary">
    <div class="summary-card">
      <div class="value">GHC ${grand.totalBilled.toFixed(2)}</div>
      <div class="label">Total Billed (All Months)</div>
    </div>
    <div class="summary-card highlight">
      <div class="value">GHC ${grand.totalCollected.toFixed(2)}</div>
      <div class="label">Total Revenue Collected</div>
    </div>
    <div class="summary-card danger">
      <div class="value">GHC ${grand.outstanding.toFixed(2)}</div>
      <div class="label">Outstanding Balance</div>
    </div>
  </div>

  <div class="note-box">
    <strong>Report Summary:</strong> This report covers <strong>${months.length} billing month${months.length !== 1 ? 's' : ''}</strong> with a total of <strong>${grand.billCount} bills</strong> issued.
    The overall collection rate is <strong>${grandRate}%</strong>.
    ${grand.outstanding > 0 ? `A total of <strong>GHC ${grand.outstanding.toFixed(2)}</strong> remains uncollected across all months.` : 'All billed amounts have been fully collected.'}
  </div>

  <p class="section-title">Monthly Breakdown</p>

  <table>
    <thead>
      <tr>
        <th>Billing Month</th>
        <th class="num">No. of Bills</th>
        <th class="num">Total Billed (GHC)</th>
        <th class="num">Collected (GHC)</th>
        <th class="num">Outstanding (GHC)</th>
        <th class="num">Collection Rate</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td>GRAND TOTAL</td>
        <td class="num">${grand.billCount}</td>
        <td class="num">${grand.totalBilled.toFixed(2)}</td>
        <td class="num">${grand.totalCollected.toFixed(2)}</td>
        <td class="num outstanding">${grand.outstanding.toFixed(2)}</td>
        <td class="num">${grandRate}%</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <p class="org">Tsrukpe-Tota Water &amp; Sanitation Committee (WATSAN)</p>
    <p>This is a system-generated report. All amounts are in Ghana Cedis (GHC). For enquiries call +233591189163.</p>
    <p>Report generated on ${escapeHtml(reportDate)} · Covers ${months.length > 0 ? escapeHtml(formatMonth(months[months.length - 1].month)) + ' to ' + escapeHtml(formatMonth(months[0].month)) : 'N/A'}</p>
  </div>
</body>
</html>`;

    const { url } = await ZitePdf.renderHtml({
      html,
      filename: `WATSAN_Accounting_Report_${now.toISOString().slice(0, 10)}.pdf`,
    });

    return { url };
  },
});
