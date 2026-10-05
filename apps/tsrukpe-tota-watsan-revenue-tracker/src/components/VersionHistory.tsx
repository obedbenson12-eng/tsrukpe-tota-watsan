import { History } from 'lucide-react';
import { useVersions, formatVersionDate } from '../hooks/useVersions';

export default function VersionHistory() {
  const { versions } = useVersions();
  if (versions.length === 0) return null;

  return (
    <div className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm">
      <div className="flex items-center gap-3 mb-5">
        <div className="bg-primary p-2 rounded-lg"><History size={18} className="text-primary-foreground" /></div>
        <div>
          <h3 className="text-xl font-bold text-primary">Version History</h3>
          <p className="text-xs text-muted-foreground">Current version: v{versions[0].versionNumber}</p>
        </div>
      </div>
      <div className="space-y-5">
        {versions.map((v, i) => (
          <div key={v.id} className="border-l-2 border-primary/30 pl-4">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${i === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>v{v.versionNumber}</span>
              <span className="font-semibold text-foreground text-sm">{v.title}</span>
              <span className="text-xs text-muted-foreground">{formatVersionDate(v.releaseDate)}</span>
            </div>
            {v.changes.length > 0 && (
              <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-0.5">
                {v.changes.map((c, idx) => <li key={idx}>{c}</li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
