import { useEffect, useState } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';
import type { GetCustomersOutputType, SaveStandpipeInputType, SaveStandpipeOutputType } from 'zitejs/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

type Customer = GetCustomersOutputType['customers'][0];
const schema = z.object({ fullName: z.string().trim().min(2, 'Enter the standpipe / seller name') });
const blank = { fullName: '', phoneNumber: '', location: '', meterNumber: '', areaCode: '', status: 'Active', notes: '' };

export default function StandpipeDialog({ standpipe, onClose, onSaved, save }: {
  standpipe: Customer | null | undefined; onClose: () => void; onSaved: () => void;
  save: (i: SaveStandpipeInputType) => Promise<SaveStandpipeOutputType>;
}) {
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (standpipe === undefined) return;
    setError('');
    setForm(standpipe ? {
      fullName: standpipe.fullName ?? '', phoneNumber: standpipe.phoneNumber ?? '', location: standpipe.location ?? '',
      meterNumber: standpipe.meterNumber ?? '', areaCode: standpipe.areaCode ?? '', status: standpipe.status ?? 'Active', notes: standpipe.notes ?? '',
    } : blank);
  }, [standpipe]);

  const set = (k: keyof typeof blank, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse(form);
    if (!p.success) { setError(p.error.issues[0].message); return; }
    setSaving(true);
    try {
      await save({ ...form, id: standpipe?.id });
      toast.success(standpipe ? 'Standpipe updated' : 'Standpipe added — no registration fee');
      onSaved(); onClose();
    } catch { toast.error('Could not save standpipe'); } finally { setSaving(false); }
  };

  const field = (k: keyof typeof blank, label: string, ph = '') => (
    <div><Label className="text-sm">{label}</Label><Input value={form[k]} onChange={e => set(k, e.target.value)} placeholder={ph} className="mt-1" /></div>
  );

  return (
    <Dialog open={standpipe !== undefined} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{standpipe ? 'Edit Standpipe' : 'Add Standpipe'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label className="text-sm">Standpipe / Seller Name <span className="text-destructive">*</span></Label>
            <Input value={form.fullName} onChange={e => set('fullName', e.target.value)} placeholder="e.g. Market Square Standpipe – Ama" className="mt-1" />
            {error && <p className="text-xs text-destructive mt-1">{error}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('meterNumber', 'Meter Number', 'MT-SP-01')}
            {field('phoneNumber', 'Seller Phone', '024 000 0000')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('location', 'Location')}
            {field('areaCode', 'Area Code')}
          </div>
          <div>
            <Label className="text-sm">Status</Label>
            <Select value={form.status} onValueChange={v => set('status', v)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {field('notes', 'Notes')}
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Saving...' : 'Save Standpipe'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
