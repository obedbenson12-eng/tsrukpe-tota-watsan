import { BillStatusBadge } from './BillStatusBadge';
import { format } from 'date-fns';

interface BillInfo {
  readingId?: any;
  readingMonth?: string | null;
  previousReading?: number | null;
  currentReading?: number | null;
  unitsConsumed?: number | null;
  ratePerUnit?: number | null;
  amountDue?: number | null;
  billStatus?: string;
  amountPaid?: number | null;
}

const ghc = (n?: number | null) => (n != null ? `GHC ${n.toFixed(2)}` : null);

export default function BillBreakdownCard({ bill }: { bill: BillInfo }) {
  const readingMonth = bill.readingMonth
    ? (() => { try { return format(new Date(bill.readingMonth!), 'MMM yyyy'); } catch { return bill.readingMonth; } })()
    : null;

  const balance = (bill.amountDue || 0) - (bill.amountPaid || 0);

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="font-semibold text-card-foreground">Bill Breakdown</h3>
          {readingMonth && (
            <p className="text-xs text-muted-foreground mt-0.5">Reading: {readingMonth}</p>
          )}
        </div>
        <BillStatusBadge status={bill.billStatus} />
      </div>

      <div className="flex flex-col gap-2.5 text-sm">
        {bill.previousReading != null && (
          <LineItem label="Previous Reading" value={`${bill.previousReading.toFixed(2)} m³`} />
        )}
        {bill.currentReading != null && (
          <LineItem label="Current Reading" value={`${bill.currentReading.toFixed(2)} m³`} />
        )}
        {bill.unitsConsumed != null && (
          <LineItem label="Units Consumed" value={`${bill.unitsConsumed.toFixed(2)} m³`} />
        )}
        {ghc(bill.ratePerUnit) && (
          <LineItem label="Rate Per Unit" value={ghc(bill.ratePerUnit)!} />
        )}
        <div className="border-t border-border pt-2.5 mt-1 flex flex-col gap-2">
          <div className="flex justify-between font-semibold">
            <span className="text-foreground">Amount Due</span>
            <span className="text-foreground">{ghc(bill.amountDue) ?? '—'}</span>
          </div>
          {(bill.amountPaid || 0) > 0 && (
            <LineItem label="Amount Paid" value={ghc(bill.amountPaid)!} />
          )}
          <div className="flex justify-between font-semibold text-primary">
            <span>Balance</span>
            <span>GHC {Math.max(0, balance).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LineItem({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value ?? '—'}</span>
    </div>
  );
}
