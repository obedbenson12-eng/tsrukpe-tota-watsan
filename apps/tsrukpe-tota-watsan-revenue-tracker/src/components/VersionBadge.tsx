import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { useVersions, formatVersionDate } from '../hooks/useVersions';

export default function VersionBadge({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { current } = useVersions();
  const [open, setOpen] = useState(false);
  if (!current) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="What's new"
        className={`mt-2 pt-3 border-t border-white/10 flex items-center text-xs text-white/70 hover:text-white transition-colors ${collapsed ? 'justify-center' : 'gap-2 px-4'}`}
      >
        <Sparkles size={14} className="shrink-0" />
        {collapsed ? <span>v{current.versionNumber}</span> : (
          <span>v{current.versionNumber} · {formatVersionDate(current.releaseDate, { month: 'short', year: 'numeric' })}</span>
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>What's New in v{current.versionNumber}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground -mt-2">{current.title} · Released {formatVersionDate(current.releaseDate)}</p>
          {current.changes.length > 0 ? (
            <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
              {current.changes.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No notes for this version.</p>}
          <Link
            to="/versions"
            onClick={() => { setOpen(false); onNavigate?.(); }}
            className="text-sm font-semibold text-primary hover:underline mt-2"
          >
            See all versions →
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}
