import { User } from 'lucide-react';

interface CustomerInfo {
  id: string;
  fullName?: string;
  meterNumber?: string;
  location?: string;
  phoneNumber?: string;
  connectionType?: string;
  status?: string;
}

export default function AccountInfoCard({ customer }: { customer: CustomerInfo }) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
          <User className="w-5 h-5 text-muted-foreground" />
        </div>
        <div>
          <p className="font-semibold text-card-foreground">{customer.fullName || 'Customer'}</p>
          <p className="text-sm text-muted-foreground">Meter: {customer.meterNumber || '—'}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
        <InfoItem label="Location" value={customer.location} truncate />
        <InfoItem label="Phone" value={customer.phoneNumber} />
        <InfoItem label="Type" value={customer.connectionType} />
      </div>
    </div>
  );
}

function InfoItem({ label, value, truncate }: { label: string; value?: string; truncate?: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
      <p className={`text-sm font-medium text-foreground ${truncate ? 'truncate' : ''}`}>
        {value || '—'}
      </p>
    </div>
  );
}
