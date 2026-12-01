import { useState } from 'react';
import { toast } from 'sonner';
import type {
  GetCustomersOutputType, GetStandpipeReadingsOutputType,
  SaveStandpipeReadingInputType, SaveStandpipeReadingOutputType,
} from 'zitejs/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import StaffSelect from './StaffSelect';

type Customer = GetCustomersOutputType['customers'][0];
type Reading = GetStandpipeReadingsOutputType['readings'][0];
const RATE = 5;

export default function StandpipeReadingDialog({ open, onClose, pipes, readings, onSaved, save }: {
  open: boolean; onClose: () => void; pipes: Customer[]; readings: Reading[]; onSaved: () => void;
  save: (i: SaveStandpipeReadingInputType) => Promise<SaveStandpipeReadingOutputType>;
}) {
  const [pipeId, setPipeId] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [prev, setPrev] = useState('');
  const [curr, setCurr] = useState('');
  const [recordedBy, setRecordedBy] = useState('');
  const [saving, setSaving] = useState(false);

  const pipe = pipes.find(p => p.id === pipeId);
  const p = parseFloat(prev) || 0, c = parseFloat(curr) || 0;
  const units = Math.max(0, c - p);
  const gross = units * RATE, comm = gross * 0.2, due = gross - comm;

  const choose = (id: string) => {
    setPipeId(id);
    const name = pipes.find(x => x.id === id)?.fullName;
    const last = readings.find(r => r.customerName === name);
    setPrev(last ? String(Math.round(last.currentReading)) : '');
    setCurr('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pipe?.fullName) { toast.error('Choose a standpipe'); return; }
    if (!curr) { toast.error('Enter the current reading'); return; }
    if (c < p) { toast.error('Current reading cannot be less than previous'); return; }
    setSaving(true);
    try {
      const res = await save({
        customerName: pipe.fullName, meterNumber: pipe.meterNumber, readingMonth: month + '-01',
        previousReading: p, currentReading: c, recordedBy,
      });
      toast.success(`Saved — seller keeps GHC ${res.sellerCommission.toFixed(2)}, WATSAN due GHC ${res.amountDue.toFixed(2)}`);
      setPipeId(''); setPrev(''); setCurr('');
      onSaved(); onClose();
    } catch { toast.error('Could not save reading'); } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Standpipe Meter Reading</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label className="text-sm">Standpipe</Label>
            <Select value={pipeId || undefined} onValueChange={choose}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Choose standpipe" /></SelectTrigger>
              <SelectContent>
                {pipes.map(x => <SelectItem key={x.id} value={x.id}>{x.fullName}{x.meterNumber ? ` (${x.meterNumber})` : ''}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-sm">Billing Month</Label><Input type="month" value={month} onChange={e => setMonth(e.target.value)} className="mt-1" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-sm">Previous Reading</Label><Input inputMode="numeric" value={prev} onChange={e => setPrev(e.target.value.replace(/\D/g, ''))} className="mt-1 font-mono text-center" placeholder="0000" /></div>
            <div><Label className="text-sm">Current Reading</Label><Input inputMode="numeric" value={curr} onChange={e => setCurr(e.target.value.replace(/\D/g, ''))} className="mt-1 font-mono text-center" placeholder="0000" /></div>
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-1.5 text-sm">
            <Row label={`Units consumed × GHC ${RATE}`} value={`${units} → GHC ${gross.toFixed(2)}`} />
            <Row label="Seller's 20% commission" value={`− GHC ${comm.toFixed(2)}`} tone="text-amber-600" />
            <div className="border-t border-primary/20 pt-1.5"><Row label="Amount due to WATSAN" value={`GHC ${due.toFixed(2)}`} tone="text-primary font-bold" /></div>
          </div>
          <div><Label className="text-sm">Recorded By</Label><StaffSelect value={recordedBy} onChange={setRecordedBy} /></div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Saving...' : 'Save Bill'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, tone = 'text-foreground' }: { label: string; value: string; tone?: string }) {
  return <div className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className={tone}>{value}</span></div>;
}
