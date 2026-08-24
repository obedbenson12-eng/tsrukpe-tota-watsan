import { RefreshCw, Download } from 'lucide-react';
import { useUpdateChecker } from '../hooks/useUpdateChecker';

export default function UpdateBanner() {
  const { updateAvailable, doUpdate } = useUpdateChecker();

  if (!updateAvailable) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card rounded-2xl shadow-2xl border border-border mx-4 max-w-sm w-full p-6 text-center animate-in zoom-in-95 duration-300">
        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <Download size={28} className="text-primary" />
        </div>
        <h3 className="text-lg font-bold text-foreground mb-1">Update Available</h3>
        <p className="text-sm text-muted-foreground mb-6">
          A new version of the app is ready. Tap below to refresh and get the latest features.
        </p>
        <button
          onClick={doUpdate}
          className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-xl hover:bg-primary/90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <RefreshCw size={16} /> Update Now
        </button>
      </div>
    </div>
  );
}
