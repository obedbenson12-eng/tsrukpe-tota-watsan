import { BillStatusBadge } from './BillStatusBadge';
import { Button } from '@/components/ui/button';
import { Receipt, Calendar, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

interface BillInfo {
  id: string;
  billReference?: string;
  billingPeriod?: string;
  totalDueGhs?: number | null;
  dueDate?: string | null;
  status?: string;
}

interface Props {
  bill: BillInfo;
  onPay: () => void;
}

export default function BillCard({ bill, onPay }: Props) {
  const isPaid = bill.status === 'Paid';
  const isOverdue = bill.status === 'Overdue';

  const dueDate = bill.dueDate
    ? (() => { try { return format(new Date(bill.dueDate!), 'dd MMM yyyy'); } catch { return bill.dueDate; } })()
    : null;

  return (
    <div className={`bg-card border rounded-lg p-5 flex flex-col gap-4 transition-shadow hover:shadow-md ${isOverdue ? 'border-destructive/40' : 'border-border'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Receipt className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="font-medium text-card-foreground text-sm">
            {bill.billReference || bill.billingPeriod || 'Bill'}
          </span>
        </div>
        <BillStatusBadge status={bill.status} />
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold text-foreground">
            GHS {(bill.totalDueGhs || 0).toFixed(2)}
          </p>
          {dueDate && (
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
              <Calendar className="w-3 h-3" />
              Due {dueDate}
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
