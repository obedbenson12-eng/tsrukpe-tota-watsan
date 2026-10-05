import { useEffect, useState } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { saveVersion } from 'zitejs/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@project/components/ui/dialog';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Button } from '@project/components/ui/button';
import { DatePicker } from '@project/components/ui/date-picker';
import type { AppVersion } from '../hooks/useVersions';

const schema = z.object({
  versionNumber: z.string().trim().min(1, 'Version number is required'),
  title: z.string().trim().min(1, 'Title is required'),
  releaseDate: z.date({ required_error: 'Date is required' }),
});

const PLACEHOLDER = 'New sidebar wallpaper\nAdmin OTP number updated';
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function VersionDialog({ open, onOpenChange, version, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; version: AppVersion | null; onSaved: () => void;
}) {
  const [versionNumber, setVersionNumber] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [changes, setChanges] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setVersionNumber(version?.versionNumber ?? '');
    setTitle(version?.title ?? '');
    setDate(version?.releaseDate ? new Date(version.releaseDate + 'T00:00:00') : new Date());
    setChanges(version?.changes.join('\n') ?? '');
  }, [open, version]);

  const parsed = schema.safeParse({ versionNumber, title, releaseDate: date });
  const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors;

  const submit = async () => {
    if (!parsed.success || !date) return;
    setSaving(true);
    try {
      await saveVersion({ id: version?.id, versionNumber, title, releaseDate: toIso(date), changes });
      toast.success('Version saved');
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save version');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{version ? 'Edit Version' : 'New Version'}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Version number</Label>
              <Input placeholder="e.g. 1.4" value={versionNumber} onChange={(e) => setVersionNumber(e.target.value)} />
              {errors.versionNumber && <p className="text-xs text-destructive">{errors.versionNumber[0]}</p>}
            </div>
            <div className="grid gap-1.5">
              <Label>Release date</Label>
              <DatePicker value={date} onChange={setDate} />
              {errors.releaseDate && <p className="text-xs text-destructive">{errors.releaseDate[0]}</p>}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Title</Label>
            <Input placeholder="Short summary of this update" value={title} onChange={(e) => setTitle(e.target.value)} />
            {errors.title && <p className="text-xs text-destructive">{errors.title[0]}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label>What's new (one change per line)</Label>
            <Textarea rows={6} value={changes} onChange={(e) => setChanges(e.target.value)} placeholder={PLACEHOLDER} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!parsed.success || saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
