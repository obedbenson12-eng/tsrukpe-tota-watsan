import { Droplets } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-primary py-6 px-4 mt-auto">
      <div className="container mx-auto text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Droplets className="w-4 h-4 text-primary-foreground/70" />
          <span className="text-primary-foreground/70 text-sm font-medium">Tsrukpe-Tota WATSAN</span>
        </div>
        <p className="text-primary-foreground/50 text-xs">
          © {new Date().getFullYear()} Tsrukpe-Tota Water & Sanitation Committee. All rights reserved.
        </p>
        <p className="text-primary-foreground/40 text-xs mt-1">
          Tsrukpe Tota, North-Dayi District, Volta Region, Ghana
        </p>
      </div>
    </footer>
  );
}
