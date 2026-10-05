import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';

export const STAFF_GROUPS = [
  { role: 'Chairman', names: ['AMEWOTSE EDWIN'] },
  { role: 'Secretary', names: ['SETORDZI GODSWAY'] },
  { role: 'Treasurer', names: ['AGBELE FAUSTINE'] },
  { role: 'Operations Officers', names: ['AGBELE ERIC', 'BETE LAWRENCE'] },
  { role: 'Meter Readers', names: ['ANKU LAUD ERNEST', 'ATUBRA BARNABAS'] },
  { role: 'Revenue Collectors', names: ['AMETONU RHEA', 'KPOH MARY'] },
];

export default function StaffSelect({ value, onChange, className }: {
  value: string; onChange: (v: string) => void; className?: string;
}) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger className={cn('mt-1', className)}>
        <SelectValue placeholder="Select staff name" />
      </SelectTrigger>
      <SelectContent>
        {STAFF_GROUPS.map((g) => (
          <SelectGroup key={g.role}>
            <SelectLabel>{g.role}</SelectLabel>
            {g.names.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
