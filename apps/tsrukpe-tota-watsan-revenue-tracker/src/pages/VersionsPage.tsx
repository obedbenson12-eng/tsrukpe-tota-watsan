import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Sparkles } from 'lucide-react';
import { deleteVersion } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { useVersions, formatVersionDate, AppVersion } from '../hooks/useVersions';
import VersionDialog from '../components/VersionDialog';

export default function VersionsPage() {
  const { versions, loading, reload } = useVersions();
  const [editing, setEditing] = useState<AppVersion | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<AppVersion | null>(null);

  const openNew = () => { setEditing(null); setDialogOpen(true); };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteVersion({ id: toDelete.id });
      toast.success(`Version ${toDelete.versionNumber} deleted`);
      reload();
    } catch {
      toast.error('Could not delete version');
    } finally {
      setToDelete(null);
    }
  };

  return (
    <div className="min-h-screen bg-muted">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="flex items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">App Versions</h1>
            <p className="text-sm text-muted-foreground">Record each update and what changed</p>
          </div>
          <Button onClick={openNew}><Plus className="mr-1 h-4 w-4" />New Version</Button>
        </div>

        {loading ? (
          <div className="space-y-4"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>
        ) : versions.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-10 text-center">
            <Sparkles className="mx-auto mb-3 text-primary" />
            <p className="font-semibold text-foreground">No versions yet</p>
            <p className="text-sm text-muted-foreground mb-4">Add your first version to show it in the sidebar and About page.</p>
            <Button onClick={openNew}><Plus className="mr-1 h-4 w-4" />New Version</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {versions.map((v, i) => (
              <div key={v.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-bold px-2 py-1 rounded-md ${i === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>v{v.versionNumber}</span>
                    <span className="font-semibold text-foreground">{v.title}</span>
                    {i === 0 && <span className="bg-secondary text-secondary-foreground text-xs px-2 py-0.5 rounded-full">Current</span>}
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <span className="text-sm mr-2">{formatVersionDate(v.releaseDate)}</span>
                    <Button size="icon" variant="ghost" onClick={() => { setEditing(v); setDialogOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => setToDelete(v)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
                {v.changes.length > 0 && (
                  <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                    {v.changes.map((c, idx) => <li key={idx}>{c}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <VersionDialog open={dialogOpen} onOpenChange={setDialogOpen} version={editing} onSaved={reload} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete version {toDelete?.versionNumber}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the version and its notes. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
