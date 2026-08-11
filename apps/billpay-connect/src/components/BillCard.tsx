import { BillStatusBadge } from './BillStatusBadge';
import { Button } from '@project/components/ui/button';
import { Receipt, Calendar, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

interface BillInfo {
  id: string;
  readingId?: any;
  readingMonth?: string | null;
  amountDue?: number | null;
  amountPaid?: number | null;
  billStatus?: string;
  unitsConsumed?: number | null;
}

interface Props {
  bill: BillInfo;
  onPay: () => void;
}

export default function BillCard({ bill, onPay }: Props) {
  const isPaid = bill.billStatus === 'Paid';
  const balance = Math.max(0, (bill.amountDue || 0) - (bill.amountPaid || 0));

  const readingMonth = bill.readingMonth
    ? (() => { try { return format(new Date(bill.readingMonth!), 'MMM yyyy'); } catch { return bill.readingMonth; } })()
    : null;

  return (
    <div className={`bg-card border rounded-lg p-5 flex flex-col gap-4 transition-shadow hover:shadow-md border-border`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Receipt className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="font-medium text-card-foreground text-sm">
            {readingMonth || `Reading #${bill.readingId || ''}`}
          </span>
        </div>
        <BillStatusBadge status={bill.billStatus} />
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold text-foreground">
            GHC {balance.toFixed(2)}
          </p>
          {bill.unitsConsumed != null && (
            <p className="text-xs text-muted-foreground mt-1">
              {bill.unitsConsumed.toFixed(2)} m³ consumed
            </p>
          )}
        </div>
        {isPaid ? (
          <span className="text-sm text-primary font-medium">✓ Paid</span>
        ) : (
          <Button size="sm" onClick={onPay} className="gap-1">
            Pay Now <ChevronRight className="w-3 h-3" />
          </Button>
        )}
      </div>
    </div>
  );
}
