import { Link, useLocation } from 'react-router-dom';
import { Droplets, Menu, X, LogOut } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/customers', label: 'Customers' },
  { href: '/billing', label: 'Water Billing' },
  { href: '/pay', label: 'Collect Revenue' },
  { href: '/records', label: 'Payment Records' },
  { href: '/history', label: 'Customer History' },
  { href: '/about', label: 'About Us' },
];

export default function Header() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { logout } = useAuth();

  return (
    <header className="bg-[#003580] text-white shadow-lg print:hidden">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-3">
          <Link to="/" className="flex items-center gap-3">
            <img
              src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/vAXf79GgDuqpekfk7Ff429/pasted-image-1776900280712.png"
              alt="Tsrukpe-Tota WATSAN Logo"
              className="h-14 w-14 rounded-full object-contain border-2 border-white bg-white"
            />
            <div>
              <p className="text-xs font-medium text-blue-200 uppercase tracking-widest">Tsrukpe-Tota</p>
              <h1 className="text-lg font-bold leading-tight">WATER & SANITATION</h1>
              <p className="text-xs text-blue-200 tracking-wide">(WATSAN)</p>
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
                    ? 'bg-white text-[#003580]'
                    : 'hover:bg-blue-700 text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Logout + Mobile hamburger */}
          <div className="flex items-center gap-2">
            <button
              onClick={logout}
              className="hidden md:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors font-medium"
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
                    ? 'bg-white text-[#003580]'
                    : 'hover:bg-blue-700'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium text-red-300 hover:bg-red-900/30 transition-colors mt-1"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
