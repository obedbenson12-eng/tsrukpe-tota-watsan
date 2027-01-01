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
  description: 'Generates a professional PDF accounting summary report for a date range with cash/credit split',
  inputSchema: z.object({
    fromMonth: z.string(),
    toMonth: z.string(),
  }),
  outputSchema: z.object({ url: z.string() }),
  execute: async ({ input }) => {
    // Billing totals from Water Readings
    const { rows: monthlyRows } = await zite.sql({
      query: `
        SELECT
          to_char("readingMonth", 'YYYY-MM') AS month,
          COUNT(*) AS "billCount",
          COALESCE(SUM("amountDue"), 0) AS "totalBilled",
          COALESCE(SUM("amountPaid"), 0) AS "totalCollected",
          COUNT(CASE WHEN "billStatus" = 'Paid' THEN 1 END) AS "paidCount",
          COUNT(CASE WHEN "billStatus" = 'Unpaid' THEN 1 END) AS "unpaidCount",
          COUNT(CASE WHEN "billStatus" = 'Partial' THEN 1 END) AS "partialCount",
          COUNT(DISTINCT "customerName") AS "customerCount"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
          AND to_char("readingMonth", 'YYYY-MM') >= $1
          AND to_char("readingMonth", 'YYYY-MM') <= $2
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      params: [input.fromMonth, input.toMonth],
    });

    // Credit applied from Payments table
    const { rows: creditRows } = await zite.sql({
      query: `
        SELECT
          to_char("paymentDate", 'YYYY-MM') AS month,
          COALESCE(SUM("amountPaid"), 0) AS "creditTotal"
        FROM "Payments"
        WHERE "paymentType" = 'Credit Applied'
          AND "paymentDate" IS NOT NULL
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1
      `,
      params: [input.fromMonth, input.toMonth],
    });


    // Actual money received per payment month (matches the Monthly Water Bill row)
    const { rows: cashRows } = await zite.sql({
      query: `
        SELECT to_char("paymentDate", 'YYYY-MM') AS month, COALESCE(SUM("amountPaid"), 0) AS total
        FROM "Payments"
        WHERE "paymentDate" IS NOT NULL
          AND "paymentType" = 'Monthly Water Bill'
          AND COALESCE("status", 'Confirmed') = 'Confirmed'
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1
      `,
      params: [input.fromMonth, input.toMonth],
    });
    const cashByMonth: Record<string, number> = {};
    for (const r of cashRows) cashByMonth[String(r.month ?? '')] = Number(r.total ?? 0);

    const creditByMonth: Record<string, number> = {};
    for (const r of creditRows) {
      creditByMonth[String(r.month ?? '')] = safeNum(r.creditTotal);
    }

    const months = monthlyRows.map(r => {
      const month = String(r.month ?? '');
      const billed = safeNum(r.totalBilled);
      const totalCollected = safeNum(r.totalCollected);
      const creditApplied = creditByMonth[month] ?? 0;
      const cashCollected = cashByMonth[month] ?? 0;
      return {
        month,
        billCount: safeNum(r.billCount),
        billed,
        cashCollected,
        creditApplied,
        totalCollected,
        outstanding: Math.max(0, billed - totalCollected),
        rate: billed > 0 ? Math.round((totalCollected / billed) * 1000) / 10 : 0,
        paidCount: safeNum(r.paidCount),
        unpaidCount: safeNum(r.unpaidCount),
        partialCount: safeNum(r.partialCount),
        customerCount: safeNum(r.customerCount),
      };
    });

    const grand = months.reduce(
      (a, m) => ({
        billCount: a.billCount + m.billCount,
        billed: a.billed + m.billed,
        cashCollected: a.cashCollected + m.cashCollected,
        creditApplied: a.creditApplied + m.creditApplied,
        totalCollected: a.totalCollected + m.totalCollected,
        outstanding: a.outstanding + m.outstanding,
        paidCount: a.paidCount + m.paidCount,
        unpaidCount: a.unpaidCount + m.unpaidCount,
        partialCount: a.partialCount + m.partialCount,
      }),
      { billCount: 0, billed: 0, cashCollected: 0, creditApplied: 0, totalCollected: 0, outstanding: 0, paidCount: 0, unpaidCount: 0, partialCount: 0 }
    );
    const grandRate = grand.billed > 0 ? Math.round((grand.totalCollected / grand.billed) * 1000) / 10 : 0;

    // Total unique customers in period
    const { rows: uniqueCustRows } = await zite.sql({
      query: `
        SELECT COUNT(DISTINCT "customerName") AS "total"
        FROM "WaterReadings"
        WHERE "readingMonth" IS NOT NULL
          AND to_char("readingMonth", 'YYYY-MM') >= $1
          AND to_char("readingMonth", 'YYYY-MM') <= $2
      `,
      params: [input.fromMonth, input.toMonth],
    });
    const totalCustomers = safeNum(uniqueCustRows[0]?.total);

    const { rows: incomeRows } = await zite.sql({
      query: `
        SELECT COALESCE(NULLIF("paymentType", ''), 'Other') AS type,
               COUNT(*) AS count, COALESCE(SUM("amountPaid"), 0) AS total
        FROM "Payments"
        WHERE "paymentDate" IS NOT NULL
          AND COALESCE("paymentType", '') NOT IN ('OTP', 'Credit Applied')
          AND COALESCE("status", 'Confirmed') = 'Confirmed'
          AND to_char("paymentDate", 'YYYY-MM') >= $1
          AND to_char("paymentDate", 'YYYY-MM') <= $2
        GROUP BY 1 ORDER BY 3 DESC
      `,
      params: [input.fromMonth, input.toMonth],
    });
    const income = incomeRows.map(r => ({ type: String(r.type), count: safeNum(r.count), total: safeNum(r.total) }));
    const incomeTotal = income.reduce((a, b) => a + b.total, 0);
    grand.cashCollected = income.find(i => i.type === 'Monthly Water Bill')?.total ?? 0;
    const incomeCount = income.reduce((a, b) => a + b.count, 0);
    const incomeTableRows = income.map((b, i) => `
      <tr class="${i % 2 === 0 ? 'even' : 'odd'}">
        <td class="name">${escapeHtml(b.type)}</td>
        <td class="num">${b.count}</td>
        <td class="num" style="font-weight:700;">${b.total.toFixed(2)}</td>
      </tr>`).join('');

    const avgBill = grand.billCount > 0 ? grand.billed / grand.billCount : 0;
    const avgCollectedPerBill = grand.billCount > 0 ? grand.totalCollected / grand.billCount : 0;

    const bestMonth = months.length > 0 ? months.reduce((a, b) => b.rate > a.rate ? b : a) : null;
    const worstMonth = months.length > 0 ? months.reduce((a, b) => b.rate < a.rate ? b : a) : null;
    const highestBilledMonth = months.length > 0 ? months.reduce((a, b) => b.billed > a.billed ? b : a) : null;
    const highestCollectedMonth = months.length > 0 ? months.reduce((a, b) => b.totalCollected > a.totalCollected ? b : a) : null;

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
        <td class="num">${m.customerCount}</td>
        <td class="num">${m.billCount}</td>
        <td class="num">${m.billed.toFixed(2)}</td>
        <td class="num">${m.cashCollected.toFixed(2)}</td>
        <td class="num" style="color:#0d9488;">${m.creditApplied.toFixed(2)}</td>
        <td class="num" style="font-weight:700;">${m.totalCollected.toFixed(2)}</td>
        <td class="num outstanding">${m.outstanding.toFixed(2)}</td>
        <td class="num"><span style="background:${rateBg(m.rate)};color:${rateColor(m.rate)};padding:2px 8px;border-radius:10px;font-weight:700;font-size:14pt;">${m.rate}%</span></td>
      </tr>
    `).join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4 landscape; margin: 0.5in 0.45in; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #1a1a2e; font-size: 17pt; line-height: 1.5; }

    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e3a5f; padding-bottom: 12px; margin-bottom: 18px; }
    .header-left h1 { font-size: 27pt; color: #1e3a5f; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 2px; }
    .header-left .subtitle { font-size: 17pt; color: #334155; font-weight: 600; }
    .header-left .period { font-size: 14.5pt; color: #64748b; margin-top: 2px; }
    .header-right { text-align: right; font-size: 15pt; color: #475569; }
    .header-right .date { font-weight: 700; font-size: 17pt; color: #1e3a5f; }

    .summary { display: flex; gap: 8px; margin-bottom: 18px; }
    .summary-card { flex: 1; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; text-align: center; }
    .summary-card.highlight { border-color: #1e3a5f; background: #f0f4f8; }
    .summary-card.credit { border-color: #0d9488; background: #f0fdfa; }
    .summary-card.danger { border-color: #dc2626; background: #fef2f2; }
    .summary-card.rate-card { border-color: #16a34a; background: #f0fdf4; }
    .summary-card .value { font-size: 24pt; font-weight: 800; color: #1a1a2e; }
    .summary-card.danger .value { color: #dc2626; }
    .summary-card.highlight .value { color: #1e3a5f; }
    .summary-card.credit .value { color: #0d9488; }
    .summary-card.rate-card .value { color: #16a34a; }
    .summary-card .label { font-size: 12pt; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px; }
    .summary-card .sub { font-size: 11pt; color: #94a3b8; margin-top: 1px; }

    .section-title { font-size: 19pt; font-weight: 700; color: #1e3a5f; margin: 16px 0 8px; border-left: 4px solid #1e3a5f; padding-left: 10px; }

    .detail-grid { display: flex; gap: 10px; margin-bottom: 18px; }
    .detail-box { flex: 1; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; }
    .detail-box h4 { font-size: 15pt; font-weight: 700; color: #1e3a5f; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.04em; }
    .detail-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #f1f5f9; font-size: 15pt; }
    .detail-row:last-child { border-bottom: none; }
    .detail-row .label { color: #64748b; }
    .detail-row .val { font-weight: 700; color: #1a1a2e; }
    .detail-row .val.green { color: #16a34a; }
    .detail-row .val.red { color: #dc2626; }
    .detail-row .val.blue { color: #1e3a5f; }
    .detail-row .val.teal { color: #0d9488; }

    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; margin-bottom: 16px; }
    thead th { text-align: left; font-size: 12.5pt; font-weight: 700; color: #fff; background: #1e3a5f; padding: 7px 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    thead th.num { text-align: right; }
    thead th:first-child { border-radius: 5px 0 0 0; }
    thead th:last-child { border-radius: 0 5px 0 0; }
    tbody td { padding: 6px 6px; border-bottom: 1px solid #e8ecf0; font-size: 14.5pt; }
    tbody td.num { text-align: right; }
    tbody td.name { font-weight: 600; }
    tbody td.outstanding { color: #dc2626; font-weight: 600; }
    tr.even { background: #f8fafc; }
    tr.odd { background: #fff; }

    tfoot td { padding: 8px 6px; font-weight: 800; font-size: 15pt; background: #f0f4f8; border-top: 2px solid #1e3a5f; }
    tfoot td.num { text-align: right; }
    tfoot td.outstanding { color: #dc2626; }

    .footer { border-top: 1.5px solid #e2e8f0; padding-top: 10px; margin-top: 12px; }
    .footer p { font-size: 12.5pt; color: #94a3b8; }
    .footer .org { font-weight: 700; color: #1e3a5f; font-size: 14.5pt; }

    .note-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 12px; margin-bottom: 16px; font-size: 14.5pt; color: #92400e; }
    .note-box strong { color: #78350f; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>TSRUKPE-TOTA WATER &amp; SANITATION</h1>
      <p class="subtitle">Accounting &amp; Revenue Summary Report</p>
      <p class="period">Period: ${escapeHtml(periodLabel)}</p>
    </div>
    <div class="header-right">
      <p class="date">${escapeHtml(reportDate)}</p>
      <p>Generated by WATSAN System</p>
    </div>
  </div>

  <!-- Financial Summary Cards -->
  <div class="summary">
    <div class="summary-card">
      <div class="value">GHC ${grand.billed.toFixed(2)}</div>
      <div class="label">Total Billed</div>
      <div class="sub">${grand.billCount} bills issued</div>
    </div>
    <div class="summary-card highlight">
      <div class="value">GHC ${grand.cashCollected.toFixed(2)}</div>
      <div class="label">Cash Collected</div>
    </div>
    <div class="summary-card credit">
      <div class="value">GHC ${grand.creditApplied.toFixed(2)}</div>
      <div class="label">Credit Applied</div>
    </div>
    <div class="summary-card danger">
      <div class="value">GHC ${grand.outstanding.toFixed(2)}</div>
      <div class="label">Outstanding Balance</div>
    </div>
    <div class="summary-card rate-card">
      <div class="value">${grandRate}%</div>
      <div class="label">Collection Rate</div>
    </div>
  </div>

  <!-- All money received by type -->
  <p class="section-title">All Money Received by Type</p>
  <table>
    <thead><tr><th>Type</th><th class="num">Payments</th><th class="num">Amount (GHC)</th></tr></thead>
    <tbody>${incomeTableRows || '<tr><td colspan="3">No payments received in this period</td></tr>'}</tbody>
    <tfoot><tr><td>TOTAL RECEIVED</td><td class="num">${incomeCount}</td><td class="num">${incomeTotal.toFixed(2)}</td></tr></tfoot>
  </table>

  <!-- Detailed Summary -->
  <p class="section-title">Report Summary</p>
  <div class="detail-grid">
    <div class="detail-box">
      <h4>Billing Overview</h4>
      <div class="detail-row"><span class="label">Report Period</span><span class="val blue">${escapeHtml(periodLabel)}</span></div>
      <div class="detail-row"><span class="label">Months Covered</span><span class="val">${months.length}</span></div>
      <div class="detail-row"><span class="label">Total Customers Billed</span><span class="val">${totalCustomers}</span></div>
      <div class="detail-row"><span class="label">Total Bills Issued</span><span class="val">${grand.billCount}</span></div>
      <div class="detail-row"><span class="label">Average Bill Amount</span><span class="val">GHC ${avgBill.toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Average Collection Per Bill</span><span class="val">GHC ${avgCollectedPerBill.toFixed(2)}</span></div>
    </div>
    <div class="detail-box">
      <h4>Payment Status</h4>
      <div class="detail-row"><span class="label">Fully Paid Bills</span><span class="val green">${grand.paidCount}</span></div>
      <div class="detail-row"><span class="label">Partially Paid Bills</span><span class="val" style="color:#d97706;">${grand.partialCount}</span></div>
      <div class="detail-row"><span class="label">Unpaid Bills</span><span class="val red">${grand.unpaidCount}</span></div>
      <div class="detail-row"><span class="label">Cash Collected</span><span class="val green">GHC ${grand.cashCollected.toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Credit Applied</span><span class="val teal">GHC ${grand.creditApplied.toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Total Collected</span><span class="val green">GHC ${grand.totalCollected.toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Total Outstanding</span><span class="val red">GHC ${grand.outstanding.toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Overall Collection Rate</span><span class="val" style="color:${rateColor(grandRate)};">${grandRate}%</span></div>
    </div>
  </div>

  ${months.length > 1 ? `
  <!-- Performance Highlights -->
  <p class="section-title">Performance Highlights</p>
  <div class="detail-grid">
    <div class="detail-box">
      <h4>Best &amp; Worst Months</h4>
      ${bestMonth ? `<div class="detail-row"><span class="label">Highest Collection Rate</span><span class="val green">${escapeHtml(fmtMonth(bestMonth.month))} (${bestMonth.rate}%)</span></div>` : ''}
      ${worstMonth ? `<div class="detail-row"><span class="label">Lowest Collection Rate</span><span class="val red">${escapeHtml(fmtMonth(worstMonth.month))} (${worstMonth.rate}%)</span></div>` : ''}
      ${highestBilledMonth ? `<div class="detail-row"><span class="label">Highest Billed Month</span><span class="val blue">${escapeHtml(fmtMonth(highestBilledMonth.month))} (GHC ${highestBilledMonth.billed.toFixed(2)})</span></div>` : ''}
      ${highestCollectedMonth ? `<div class="detail-row"><span class="label">Highest Revenue Month</span><span class="val green">${escapeHtml(fmtMonth(highestCollectedMonth.month))} (GHC ${highestCollectedMonth.totalCollected.toFixed(2)})</span></div>` : ''}
    </div>
    <div class="detail-box">
      <h4>Averages Per Month</h4>
      <div class="detail-row"><span class="label">Avg. Monthly Billing</span><span class="val">GHC ${(grand.billed / months.length).toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Avg. Monthly Cash</span><span class="val green">GHC ${(grand.cashCollected / months.length).toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Avg. Monthly Credit</span><span class="val teal">GHC ${(grand.creditApplied / months.length).toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Avg. Monthly Outstanding</span><span class="val red">GHC ${(grand.outstanding / months.length).toFixed(2)}</span></div>
      <div class="detail-row"><span class="label">Avg. Bills Per Month</span><span class="val">${Math.round(grand.billCount / months.length)}</span></div>
    </div>
  </div>
  ` : ''}

  <!-- Monthly Breakdown Table -->
  <p class="section-title">Monthly Breakdown</p>
  <table>
    <thead>
      <tr>
        <th>Month</th>
        <th class="num">Customers</th>
        <th class="num">Bills</th>
        <th class="num">Billed (GHC)</th>
        <th class="num">Cash (GHC)</th>
        <th class="num">Credit (GHC)</th>
        <th class="num">Total (GHC)</th>
        <th class="num">Owing (GHC)</th>
        <th class="num">Rate</th>
      </tr>
    </thead>
    <tbody>${monthTableRows}</tbody>
    <tfoot>
      <tr>
        <td>GRAND TOTAL</td>
        <td class="num">${totalCustomers}</td>
        <td class="num">${grand.billCount}</td>
        <td class="num">${grand.billed.toFixed(2)}</td>
        <td class="num">${grand.cashCollected.toFixed(2)}</td>
        <td class="num" style="color:#0d9488;">${grand.creditApplied.toFixed(2)}</td>
        <td class="num" style="font-weight:900;">${grand.totalCollected.toFixed(2)}</td>
        <td class="num outstanding">${grand.outstanding.toFixed(2)}</td>
        <td class="num">${grandRate}%</td>
      </tr>
    </tfoot>
  </table>

  <div class="note-box">
    <strong>Note:</strong> This report covers <strong>${escapeHtml(periodLabel)}</strong> with <strong>${grand.billCount} bills</strong> issued to <strong>${totalCustomers} customer${totalCustomers !== 1 ? 's' : ''}</strong> across <strong>${months.length} month${months.length !== 1 ? 's' : ''}</strong>.
    Cash collected: <strong>GHC ${grand.cashCollected.toFixed(2)}</strong>. Credit applied from prior overpayments: <strong>GHC ${grand.creditApplied.toFixed(2)}</strong>.
    ${grand.outstanding > 0 ? `A total of <strong>GHC ${grand.outstanding.toFixed(2)}</strong> (${(100 - grandRate).toFixed(1)}% of billing) remains uncollected.` : 'All billed amounts have been fully collected.'}
    ${grand.paidCount > 0 ? ` <strong>${grand.paidCount}</strong> bill${grand.paidCount !== 1 ? 's' : ''} fully paid.` : ''}
    ${grand.unpaidCount > 0 ? ` <strong>${grand.unpaidCount}</strong> bill${grand.unpaidCount !== 1 ? 's' : ''} still unpaid.` : ''}
  </div>

  <div class="footer">
    <p class="org">Tsrukpe-Tota Water &amp; Sanitation Committee (WATSAN)</p>
    <p>This is a system-generated accounting summary report. All amounts in Ghana Cedis (GHC).</p>
    <p>For enquiries call +233591189163 · Report generated on ${escapeHtml(reportDate)} · Period: ${escapeHtml(periodLabel)}</p>
  </div>
</body>
</html>`;

    const { url } = await ZitePdf.renderHtml({
      html,
      filename: `WATSAN_Accounting_Report_${input.fromMonth}_to_${input.toMonth}.pdf`,
    });

    return { url };
  },
});
