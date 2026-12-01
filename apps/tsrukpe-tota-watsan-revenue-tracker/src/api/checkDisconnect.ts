import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { sendSms } from '../utils/sms';

const DAYS_BEFORE_DISCONNECT = 30;

export default createEndpoint({
  description: 'Auto-disconnect Active customers whose oldest unpaid bill is 33 or more days overdue',
  inputSchema: z.object({
    customerName: z.string().optional(),
  }),
  outputSchema: z.object({
    checked: z.number(),
    disconnected: z.number(),
    disconnectedNames: z.array(z.string()),
  }),
  execute: async ({ input }) => {
    // Use SQL to find all candidates in one query instead of N+1 calls
    const candidateQuery = input.customerName
      ? `
        SELECT
          c.id AS "customerId",
          c."fullName",
          c."phoneNumber",
          MIN(wr."readingMonth") AS "oldestBillDate",
          SUM(GREATEST(0, COALESCE(wr."amountDue", 0) - COALESCE(wr."amountPaid", 0))) AS "totalOwed"
        FROM "Customers" c
        JOIN "WaterReadings" wr ON wr."customerName" = c."fullName"
        WHERE c."status" = 'Active' AND COALESCE(c."connectionType", '') <> 'Standpipe'
          AND c."fullName" = $1
          AND (wr."billStatus" = 'Unpaid' OR wr."billStatus" = 'Partial')
          AND (wr."notes" IS NULL OR (
            wr."notes" NOT LIKE '%Old debt from manual records%'
            AND LOWER(wr."notes") NOT LIKE '%meter fee%'
          ))
          AND NOT (
            COALESCE(wr."previousReading", 0) = 0
            AND COALESCE(wr."currentReading", 0) = 0
            AND COALESCE(wr."unitsConsumed", 0) = 0
            AND COALESCE(wr."ratePerUnit", 0) = 0
          )
        GROUP BY c.id, c."fullName", c."phoneNumber"
      `
      : `
        SELECT
          c.id AS "customerId",
          c."fullName",
          c."phoneNumber",
          MIN(wr."readingMonth") AS "oldestBillDate",
          SUM(GREATEST(0, COALESCE(wr."amountDue", 0) - COALESCE(wr."amountPaid", 0))) AS "totalOwed"
        FROM "Customers" c
        JOIN "WaterReadings" wr ON wr."customerName" = c."fullName"
        WHERE c."status" = 'Active' AND COALESCE(c."connectionType", '') <> 'Standpipe'
          AND (wr."billStatus" = 'Unpaid' OR wr."billStatus" = 'Partial')
          AND (wr."notes" IS NULL OR (
            wr."notes" NOT LIKE '%Old debt from manual records%'
            AND LOWER(wr."notes") NOT LIKE '%meter fee%'
          ))
          AND NOT (
            COALESCE(wr."previousReading", 0) = 0
            AND COALESCE(wr."currentReading", 0) = 0
            AND COALESCE(wr."unitsConsumed", 0) = 0
            AND COALESCE(wr."ratePerUnit", 0) = 0
          )
        GROUP BY c.id, c."fullName", c."phoneNumber"
      `;

    const params = input.customerName ? [input.customerName] : [];
    const { rows } = await zite.sql({ query: candidateQuery, params });

    const now = new Date();
    const disconnectedNames: string[] = [];

    for (const row of rows) {
      const billDateStr = String(row.oldestBillDate ?? '');
      if (!billDateStr) continue;

      const billDate = new Date(
        billDateStr.includes('T') ? billDateStr : billDateStr + 'T00:00:00'
      );
      if (isNaN(billDate.getTime())) continue;

      // Disconnection countdown starts from the 1st of the month after billing
      const disconnectStart = new Date(billDate.getFullYear(), billDate.getMonth() + 1, 1);

      const daysDiff = (now.getTime() - disconnectStart.getTime()) / (1000 * 60 * 60 * 24);

      // +1 so Aug 1 = day 1, Aug 30 = day 30 (the WATSAN disconnect day)
      if (daysDiff + 1 >= DAYS_BEFORE_DISCONNECT) {
        const customerId = String(row.customerId);
        const fullName = String(row.fullName ?? '');
        const phoneNumber = String(row.phoneNumber ?? '');
        const totalOwed = Number(row.totalOwed ?? 0);

        await zite.customers.update({ id: customerId, record: { status: 'Disconnected' } });
        disconnectedNames.push(fullName);

        if (phoneNumber.trim().length >= 9) {
          await sendSms(
            phoneNumber.trim(),
            `${fullName}, your water connection has been DISCONNECTED due to unpaid bills of GHC ${totalOwed.toFixed(2)}. ` +
            `Please pay your outstanding balance to restore service. ` +
            `For enquiries call +233591189163. Thank you, WATSAN.`
          );
        }
      }
    }

    return {
      checked: rows.length,
      disconnected: disconnectedNames.length,
      disconnectedNames,
    };
  },
});
