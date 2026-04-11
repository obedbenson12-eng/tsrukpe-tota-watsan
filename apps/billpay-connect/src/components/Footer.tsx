import { Droplets, MapPin, Mail, ExternalLink } from 'lucide-react';

const MAIN_SITE = 'https://tsrukpetotawatsan.com';

export default function Footer() {
  return (
    <footer className="w-full border-t border-border bg-card mt-auto">
      <div className="container mx-auto px-6 py-8">
        <div className="flex flex-col md:flex-row gap-8 justify-between">
          <div className="flex flex-col gap-3 max-w-xs">
            <div className="flex items-center gap-2">
              <Droplets className="w-5 h-5 text-primary" />
              <span className="font-bold text-foreground">Tsrukpe-Tota WATSAN</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Community-based Water & Sanitation committee committed to providing clean, safe water and sanitation services.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-foreground">Contact</p>
            <a
              href="mailto:watsancommitteetsrukpetota@gmail.com"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <Mail className="w-4 h-4 shrink-0" />
              watsancommitteetsrukpetota@gmail.com
            </a>
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Tsrukpe Tota, North-Dayi District,<br />Volta Region, Ghana</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-foreground">Quick Links</p>
            <a
              href={MAIN_SITE}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Staff Admin Portal
            </a>
            <a
              href={`${MAIN_SITE}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Main Website
            </a>
          </div>
        </div>

        <div className="border-t border-border mt-8 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Tsrukpe-Tota WATSAN. All rights reserved.</span>
          <span>Bill Payment Portal — Secure Mobile Money Payments</span>
        </div>
      </div>
    </footer>
  );
}
