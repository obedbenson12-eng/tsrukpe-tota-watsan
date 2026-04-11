import { Droplets } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#003580] text-white mt-auto print:hidden">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Droplets size={20} className="text-blue-300" />
            <span className="font-semibold">Tsrukpe-Tota WATSAN</span>
          </div>
          <p className="text-blue-200 text-sm text-center">
            Providing clean water and sanitation services to the Tsrukpe-Tota community
          </p>
          <p className="text-blue-300 text-xs">
            © {new Date().getFullYear()} All rights reserved
          </p>
        </div>
      </div>
    </footer>
  );
}
