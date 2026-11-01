import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { APP_GUIDE } from '../utils/appGuide';

async function liveSummary(): Promise<string> {
  try {
    const { rows } = await zite.sql({
      query: `SELECT
        (SELECT COUNT(*) FROM customers) AS total_customers,
        (SELECT COUNT(*) FROM customers WHERE status = 'Active') AS active_customers,
        (SELECT COUNT(*) FROM customers WHERE status = 'Disconnected') AS disconnected_customers,
        (SELECT COALESCE(SUM("amountPaid"),0) FROM payments WHERE "paymentType" NOT IN ('OTP','Credit Applied')
           AND date_trunc('month', "paymentDate"::date) = date_trunc('month', (now() AT TIME ZONE 'Africa/Accra')::date)) AS collected_this_month,
        (SELECT COALESCE(SUM("amountPaid"),0) FROM payments WHERE "paymentType" NOT IN ('OTP','Credit Applied')
           AND date_trunc('year', "paymentDate"::date) = date_trunc('year', (now() AT TIME ZONE 'Africa/Accra')::date)) AS collected_this_year`,
    } as any);
    const r: any = rows[0] ?? {};
    return `Total customers: ${r.total_customers}; Active: ${r.active_customers}; Disconnected: ${r.disconnected_customers}; Cash collected this month: GH₵${Number(r.collected_this_month).toFixed(2)}; Collected this year: GH₵${Number(r.collected_this_year).toFixed(2)}.`;
  } catch (e) {
    console.error('live summary failed', e);
    return '(live figures unavailable right now)';
  }
}

export default createEndpoint({
  description: 'Sends a question to Tsru AI',
  inputSchema: z.object({
    question: z.string().min(1).max(1000),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).max(10),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const now = new Date().toLocaleString('en-GB', {
      timeZone: 'Africa/Accra', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
    const conversation = input.history
      .map((m) => `${m.role === 'user' ? 'Staff' : 'Tsru AI'}: ${m.content.slice(0, 800)}`)
      .join('\n') || '(none)';
    const guide = `CURRENT DATE & TIME (Ghana, GMT): ${now}\n\nLIVE FIGURES: ${await liveSummary()}\n\n${APP_GUIDE}`;
    const { id } = await zite.assistantQuestions.create({
      record: { question: input.question, appGuide: guide, conversation },
    });
    return { id };
  },
});
