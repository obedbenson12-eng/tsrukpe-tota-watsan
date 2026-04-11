import { Badge } from '@/components/ui/badge';

const STATUS_STYLES: Record<string, string> = {
  Paid: 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/10',
  Unpaid: 'bg-muted text-muted-foreground border-border hover:bg-muted',
  Partial: 'bg-secondary text-secondary-foreground border-border hover:bg-secondary',
  Overdue: 'bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/10',
};

export function BillStatusBadge({ status }: { status?: string }) {
  const className = STATUS_STYLES[status || ''] || STATUS_STYLES.Unpaid;
  return (
    <Badge variant="outline" className={`text-xs font-medium ${className}`}>
      {status || 'Unknown'}
    </Badge>
  );
}
