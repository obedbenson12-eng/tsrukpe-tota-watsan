import { Droplets } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground mt-auto print:hidden">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Droplets size={20} className="opacity-70" />
            <span className="font-semibold">Tsrukpe-Tota WATSAN</span>
          </div>
          <p className="opacity-70 text-sm text-center">
            Providing clean water and sanitation services to the Tsrukpe-Tota community
          </p>
          <p className="opacity-60 text-xs">
            © {new Date().getFullYear()} All rights reserved
          </p>
        </div>
      </div>
    </footer>
  );
}
