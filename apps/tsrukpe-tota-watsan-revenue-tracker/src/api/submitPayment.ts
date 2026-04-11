import { z } from 'zod';
import { createEndpoint, Customers, Payments, WaterReadings } from 'zite-integrations-backend-sdk';

const RECONNECTION_FEE = 50;

async function sendHubtelSms(to: string, message: string): Promise<{ sent: boolean; error?: string }> {
  const clientId = process.env.ZITE_HUBTEL_CLIENT_ID ?? '';
  const clientSecret = process.env.ZITE_HUBTEL_CLIENT_SECRET ?? '';
  const senderId = process.env.ZITE_HUBTEL_SENDER_ID ?? 'WATSAN';

  if (!clientId || !clientSecret) {
    console.error('[SMS] Missing Hubtel credentials.');
    return { sent: false, error: 'Missing credentials' };
  }

  let phone = to.replace(/[\s\-()]/g, '');
  if (phone.startsWith('+233')) phone = phone.slice(1);
  else if (phone.startsWith('0')) phone = '233' + phone.slice(1);
  else if (!phone.startsWith('233')) phone = '233' + phone;

  const url = new URL('https://smsc.hubtel.com/v1/messages/send');
  url.searchParams.set('clientid', clientId);
  url.searchParams.set('clientsecret', clientSecret);
  url.searchParams.set('from', senderId);
  url.searchParams.set('to', phone);
  url.searchParams.set('content', message);

  let response: Response;
  try {
    response = await fetch(url.toString(), { method: 'GET' });
  } catch (err) {
    console.error('[SMS] Network error:', err);
    return { sent: false, error: 'Network error' };
  }

  const responseText = await response.text();
  if (!response.ok) {
    return { sent: false, error: `Hubtel error ${response.status}: ${responseText}` };
  }

  return { sent: true };
}

/** Check if a disconnected customer qualifies for auto-reactivation and do it */
async function tryReactivate(customerName: string): Promise<boolean> {
  const customer = await Customers.findOne({ filters: { fullName: customerName } });
  if (!customer || customer.status !== 'Disconnected') return false;

  // All water bills must be cleared
  const { records: bills } = await WaterReadings.findAll({
    filters: { customerName },
    limit: 100,
  });
  const hasOpenBills = bills.some(
    (r) => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
  );
  if (hasOpenBills) return false;

  // Check if the customer has real water usage bills (not just meter fee bills)
  const hasRealUsageBills = bills.some(
    (r) => !(r.notes && r.notes.toLowerCase().includes('meter fee'))
      && !((r.previousReading ?? 0) === 0 && (r.currentReading ?? 0) === 0 && (r.unitsConsumed ?? 0) === 0 && (r.amountDue ?? 0) <= 2)
  );

  if (hasRealUsageBills) {
    // Had actual water usage bills → system-disconnected, requires reconnection fee
    const { records: reconPayments } = await Payments.findAll({
      filters: { fullName: customerName, paymentType: 'Reconnection Fee' },
      limit: 10,
    });
    if (reconPayments.length === 0) return false;
  }
  // Only meter fee bills or no bills = no reconnection fee required

  await Customers.update({ id: customer.id, record: { status: 'Active' } });
  return true;
}

export default createEndpoint({
  description: 'Submit a new payment record, apply to oldest bills first, send SMS, and auto-reactivate if eligible',
  inputSchema: z.object({
    fullName: z.string(),
    housePlotNumber: z.string().optional(),
    phoneNumber: z.string().optional(),
    amountPaid: z.number(),
    paymentType: z.string(),
    paymentMethod: z.string(),
    paymentDate: z.string(),
    collectedBy: z.string().optional(),
    notes: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
    receiptNumber: z.string(),
    timestamp: z.string(),
    smsSent: z.boolean(),
    smsError: z.string().optional(),
    billUpdated: z.boolean(),
    billStatus: z.string().optional(),
    billBalance: z.number().optional(),
    customerReactivated: z.boolean().optional(),
    debtPaid: z.number().optional(),
    reconnectionFeePaid: z.number().optional(),
    reconnectionReceiptNumber: z.string().optional(),
  }),
  execute: async ({ input }) => {
    const year = new Date().getFullYear();
    const seq = String(Date.now()).slice(-4).padStart(4, '0');
    const receiptNum = `CWSA-${year}-${seq}`;
    const timestamp = new Date().toISOString();

    let billUpdated = false;
    let billStatus: string | undefined;
    let billBalance: number | undefined;
    let debtPaid: number | undefined;
    let reconnectionFeePaid: number | undefined;
    let reconnectionReceiptNumber: string | undefined;
    let primaryId = '';

    if (input.paymentType === 'Reconnection Payment') {
      // ── Combined reconnection: split into bill debt + GHC 50 fee ──────────
      const { records } = await WaterReadings.findAll({
        filters: { customerName: input.fullName },
        limit: 100,
      });

      const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

      const actualDebt = Math.max(0, Math.round((input.amountPaid - RECONNECTION_FEE) * 100) / 100);

      // Apply debt portion to bills (oldest first)
      if (actualDebt > 0) {
        let remaining = actualDebt;
        for (const bill of openBills) {
          if (remaining <= 0) break;
          const prevPaid = bill.amountPaid ?? 0;
          const amountDue = bill.amountDue ?? 0;
          const billOwed = Math.max(0, amountDue - prevPaid);
          if (billOwed <= 0) continue;
          const applying = Math.min(remaining, billOwed);
          const newPaid = prevPaid + applying;
          remaining -= applying;
          const newStatus: 'Paid' | 'Partial' = newPaid >= amountDue ? 'Paid' : 'Partial';
          await WaterReadings.update({ id: bill.id, record: { amountPaid: newPaid, billStatus: newStatus } });
          billUpdated = true;
        }

        // Record 1: bill debt payment
        const billRecord = await Payments.create({
          record: {
            fullName: input.fullName,
            housePlotNumber: input.housePlotNumber,
            phoneNumber: input.phoneNumber,
            amountPaid: actualDebt,
            paymentType: 'Monthly Water Bill',
            paymentMethod: input.paymentMethod,
            paymentDate: input.paymentDate,
            receiptNumber: receiptNum,
            collectedBy: input.collectedBy,
            status: 'Confirmed',
            notes: `Reconnection payment — bill debt portion${input.notes ? ` (${input.notes})` : ''}`,
            paymentTimestamp: timestamp,
          },
        });
        primaryId = billRecord.id;
      }

      // Record 2: reconnection fee (separate entry for clean accounting)
      const reconSeq = String(Date.now() + 1).slice(-4).padStart(4, '0');
      const reconReceiptNum = `CWSA-${year}-${reconSeq}-R`;
      const reconRecord = await Payments.create({
        record: {
          fullName: input.fullName,
          housePlotNumber: input.housePlotNumber,
          phoneNumber: input.phoneNumber,
          amountPaid: RECONNECTION_FEE,
          paymentType: 'Reconnection Fee',
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          receiptNumber: reconReceiptNum,
          collectedBy: input.collectedBy,
          status: 'Confirmed',
          notes: `Reconnection payment — fee portion${input.notes ? ` (${input.notes})` : ''}`,
          paymentTimestamp: timestamp,
        },
      });
      if (!primaryId) primaryId = reconRecord.id;

      debtPaid = actualDebt;
      reconnectionFeePaid = RECONNECTION_FEE;
      reconnectionReceiptNumber = reconReceiptNum;

      // Recalculate remaining balance
      const updated = await WaterReadings.findAll({ filters: { customerName: input.fullName }, limit: 100 });
      const stillOpen = updated.records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
      billBalance = stillOpen.reduce((sum, r) => sum + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)), 0);
      billStatus = billBalance === 0 ? 'Paid' : 'Partial';
      if (billBalance === 0) billUpdated = true;

    } else {
      // ── Standard single payment ───────────────────────────────────────────
      const record = await Payments.create({
        record: {
          fullName: input.fullName,
          housePlotNumber: input.housePlotNumber,
          phoneNumber: input.phoneNumber,
          amountPaid: input.amountPaid,
          paymentType: input.paymentType,
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          receiptNumber: receiptNum,
          collectedBy: input.collectedBy,
          status: 'Confirmed',
          notes: input.notes,
          paymentTimestamp: timestamp,
        },
      });
      primaryId = record.id;

      if (input.paymentType === 'Monthly Water Bill') {
        const { records } = await WaterReadings.findAll({
          filters: { customerName: input.fullName },
          limit: 100,
        });

        const openBills = records.filter(r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial');
        openBills.sort((a, b) => (a.readingMonth ?? '').localeCompare(b.readingMonth ?? ''));

        if (openBills.length > 0) {
          let remaining = input.amountPaid;

          for (const bill of openBills) {
            if (remaining <= 0) break;
            const prevPaid = bill.amountPaid ?? 0;
            const amountDue = bill.amountDue ?? 0;
            const billOwed = Math.max(0, amountDue - prevPaid);
            if (billOwed <= 0) continue;

            const applying = Math.min(remaining, billOwed);
            const newPaid = prevPaid + applying;
            remaining -= applying;

            const newStatus: 'Paid' | 'Partial' = newPaid >= amountDue ? 'Paid' : 'Partial';
            await WaterReadings.update({
              id: bill.id,
              record: { amountPaid: newPaid, billStatus: newStatus },
            });
            billUpdated = true;
            billStatus = newStatus;
          }

          const updatedRecords = await WaterReadings.findAll({
            filters: { customerName: input.fullName },
            limit: 100,
          });
          const stillOpen = updatedRecords.records.filter(
            r => r.billStatus === 'Unpaid' || r.billStatus === 'Partial'
          );
          billBalance = stillOpen.reduce(
            (sum, r) => sum + Math.max(0, (r.amountDue ?? 0) - (r.amountPaid ?? 0)),
            0
          );
          if (billBalance === 0 && billUpdated) billStatus = 'Paid';
          else if (billBalance > 0 && billUpdated) billStatus = 'Partial';
        }
      }
    }

    // ── Auto-reactivation check ──────────────────────────────────────────────
    const customerReactivated = await tryReactivate(input.fullName);

    // ── SMS ──────────────────────────────────────────────────────────────────
    let smsSent = false;
    let smsError: string | undefined;

    if (input.phoneNumber && input.phoneNumber.trim().length >= 9) {
      const formattedAmount = input.amountPaid.toFixed(2);
      const formattedDate = new Date(timestamp).toLocaleString('en-GH', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      });

      let smsMessage: string;

      if (input.paymentType === 'Reconnection Payment' && debtPaid !== undefined) {
        smsMessage =
          `Dear ${input.fullName}, reconnection payment of GHC ${formattedAmount} received. ` +
          `Bill debt cleared: GHC ${debtPaid.toFixed(2)}, Reconnection fee: GHC ${RECONNECTION_FEE.toFixed(2)}. ` +
          `Receipt: #${receiptNum}. Date: ${formattedDate}.`;
        if (customerReactivated) smsMessage += ` Your water connection has been REACTIVATED. Welcome back!`;
        smsMessage += ` Thank you - Tsrukpe-Tota WATSAN.`;
      } else {
        smsMessage =
          `Dear ${input.fullName}, your payment of GHC ${formattedAmount} for ${input.paymentType} has been received. ` +
          `Receipt: #${receiptNum}. Date: ${formattedDate}. Method: ${input.paymentMethod}.`;
        if (billUpdated && billBalance !== undefined) {
          if (billBalance > 0) smsMessage += ` Outstanding balance: GHC ${billBalance.toFixed(2)}.`;
          else smsMessage += ` Your bill is now fully PAID.`;
        }
        if (customerReactivated) smsMessage += ` Your water connection has been REACTIVATED. Welcome back!`;
        smsMessage += ` Thank you - Tsrukpe-Tota WATSAN.`;
      }

      const result = await sendHubtelSms(input.phoneNumber.trim(), smsMessage);
      smsSent = result.sent;
      smsError = result.error;
    }

    return {
      success: true,
      id: primaryId,
      receiptNumber: receiptNum,
      timestamp,
      smsSent,
      smsError,
      billUpdated,
      billStatus,
      billBalance,
      customerReactivated,
      debtPaid,
      reconnectionFeePaid,
      reconnectionReceiptNumber,
    };
  },
});
