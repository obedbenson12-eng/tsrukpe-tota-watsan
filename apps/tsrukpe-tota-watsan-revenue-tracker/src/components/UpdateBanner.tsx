import { RefreshCw } from 'lucide-react';
import { useUpdateChecker } from '../hooks/useUpdateChecker';

export default function UpdateBanner() {
  const { updateAvailable, doUpdate } = useUpdateChecker();

  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 animate-in slide-in-from-bottom duration-300">
      <div className="bg-primary px-4 py-3 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-2.5">
          <RefreshCw size={16} className="text-primary-foreground animate-spin" style={{ animationDuration: '3s' }} />
          <span className="text-primary-foreground text-sm font-medium">A new update is available</span>
        </div>
        <button
          onClick={doUpdate}
          className="bg-background text-foreground text-xs font-bold px-4 py-1.5 rounded-md hover:opacity-90 active:scale-95 transition-all"
        >
          Update now
        </button>
      </div>
    </div>
  );
}
