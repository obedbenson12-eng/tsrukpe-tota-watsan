import { Badge } from '@project/components/ui/badge';

export function BillStatusBadge({ status }: { status?: string }) {
  if (!status) return null;

  const variants: Record<string, string> = {
    Paid: 'bg-primary/10 text-primary border-primary/20',
    Unpaid: 'bg-destructive/10 text-destructive border-destructive/20',
    Partial: 'bg-accent text-accent-foreground border-border',
  };

  return (
    <Badge variant="outline" className={`text-xs font-medium ${variants[status] || 'border-border text-muted-foreground'}`}>
      {status}
    </Badge>
  );
}
