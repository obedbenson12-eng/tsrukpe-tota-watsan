import { BillStatusBadge } from './BillStatusBadge';
import { format } from 'date-fns';

interface BillInfo {
  billReference?: string;
  billingPeriod?: string;
  consumptionM?: number | null;
  serviceChargeGhs?: number | null;
  arrearsGhs?: number | null;
  totalDueGhs?: number | null;
  dueDate?: string | null;
  status?: string;
}

const ghs = (n?: number | null) => (n != null ? `GHS ${n.toFixed(2)}` : null);

export default function BillBreakdownCard({ bill }: { bill: BillInfo }) {
  const dueDate = bill.dueDate
    ? (() => { try { return format(new Date(bill.dueDate!), 'dd MMM yyyy'); } catch { return bill.dueDate; } })()
    : null;

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="font-semibold text-card-foreground">Bill Breakdown</h3>
          {bill.billingPeriod && (
            <p className="text-xs text-muted-foreground mt-0.5">{bill.billingPeriod}</p>
          )}
        </div>
        <BillStatusBadge status={bill.status} />
      </div>

      <div className="flex flex-col gap-2.5 text-sm">
        {bill.consumptionM != null && (
          <LineItem label={`Water consumption (${bill.consumptionM} m³)`} value={null} />
        )}
        {ghs(bill.serviceChargeGhs) && (
          <LineItem label="Service charge" value={ghs(bill.serviceChargeGhs)!} />
        )}
        {bill.arrearsGhs != null && bill.arrearsGhs > 0 && (
          <LineItem label="Arrears" value={ghs(bill.arrearsGhs)!} />
        )}
        <div className="border-t border-border pt-2.5 mt-1 flex justify-between font-semibold">
          <span className="text-foreground">Total Due</span>
          <span className="text-foreground">{ghs(bill.totalDueGhs) ?? '—'}</span>
        </div>
        {dueDate && (
          <div className="flex justify-between text-xs text-muted-foreground pt-1">
            <span>Due Date</span>
            <span>{dueDate}</span>
          </div>
        )}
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
