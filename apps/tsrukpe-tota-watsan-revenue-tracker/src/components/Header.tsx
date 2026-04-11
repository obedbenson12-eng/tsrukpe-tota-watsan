import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LogOut, Sun, Moon } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/customers', label: 'Customers' },
  { href: '/billing', label: 'Water Billing' },
  { href: '/pay', label: 'Collect Revenue' },
  { href: '/records', label: 'Payment Records' },
  { href: '/history', label: 'Customer History' },
  { href: '/owing', label: 'Owing Customers' },
  { href: '/bill-sheets', label: 'Bill Sheets' },
  { href: '/about', label: 'About Us' },
];

function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('watsan_theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('watsan_theme', dark ? 'dark' : 'light');
  }, [dark]);

  return { dark, toggle: () => setDark(d => !d) };
}

export default function Header() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { logout } = useAuth();
  const { dark, toggle } = useTheme();

  return (
    <header className="bg-primary text-primary-foreground shadow-lg print:hidden">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-3">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
              alt="Tsrukpe-Tota WATSAN Logo"
              className="h-14 w-14 rounded-full object-contain border-2 border-primary-foreground bg-white"
            />
            <div>
              <p className="text-xs font-medium opacity-70 uppercase tracking-widest">Tsrukpe-Tota</p>
              <h1 className="text-lg font-bold leading-tight">WATER & SANITATION</h1>
              <p className="text-xs opacity-70 tracking-wide">(WATSAN)</p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  location.pathname === link.href
                    ? 'bg-primary-foreground text-primary'
                    : 'hover:bg-primary-foreground/15 text-primary-foreground'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Theme toggle + Logout + Mobile hamburger */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="p-2 rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground transition-colors"
              title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={logout}
              className="hidden md:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground transition-colors font-medium"
              title="Sign out"
            >
              <LogOut size={13} /> Sign Out
            </button>
            <button
              className="md:hidden p-2"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {menuOpen && (
          <nav className="md:hidden pb-3 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setMenuOpen(false)}
                className={`px-4 py-2 rounded-md text-sm font-medium ${
                  location.pathname === link.href
                    ? 'bg-primary-foreground text-primary'
                    : 'hover:bg-primary-foreground/15'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium text-destructive-foreground hover:bg-destructive/30 transition-colors mt-1"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
