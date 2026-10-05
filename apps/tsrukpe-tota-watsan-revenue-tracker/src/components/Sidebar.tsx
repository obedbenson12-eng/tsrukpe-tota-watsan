import { Link, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Home, Users, Droplets, Wallet, Receipt,
  History, AlertCircle, FileText, LogOut, Sun, Moon, Menu, X, Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import VersionBadge from './VersionBadge';

const LOGO = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

const WALLPAPER = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/8sHiTsp9hn8uQDxkiT1sVV/pasted-image-1791158709650-565b88nl.jpg';

const navLinks = [
  { href: '/portal', label: 'Home', icon: Home },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/billing', label: 'Water Billing', icon: Droplets },
  { href: '/pay', label: 'Collect Revenue', icon: Wallet },
  { href: '/records', label: 'Payment Records', icon: Receipt },
  { href: '/history', label: 'Customer History', icon: History },
  { href: '/owing', label: 'Owing Customers', icon: AlertCircle },
  { href: '/bill-sheets', label: 'Bill Sheets', icon: FileText },
  { href: '/versions', label: 'Versions', icon: Sparkles },
];

function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('watsan_theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('watsan_theme', dark ? 'dark' : 'light');
  }, [dark]);
  return { dark, toggle: () => setDark((d) => !d) };
}

function NavItem({ href, label, icon: Icon, collapsed, active, onClick }: {
  href: string; label: string; icon: typeof Home; collapsed: boolean; active: boolean; onClick?: () => void;
}) {
  return (
    <Link
      to={href}
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`flex items-center h-12 rounded-xl whitespace-nowrap overflow-hidden transition-all duration-300 ${
        collapsed ? 'justify-center px-0' : 'gap-4 px-4'
      } ${active ? 'bg-white text-[hsl(216_78%_28%)] shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
    >
      <Icon size={21} className="shrink-0" />
      {!collapsed && <span className="text-[15px] font-medium">{label}</span>}
    </Link>
  );
}

function Panel({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const { dark, toggle } = useTheme();
  const btn = `flex items-center h-11 rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-colors ${collapsed ? 'justify-center' : 'gap-4 px-4'}`;

  return (
    <div
      className="relative overflow-hidden h-full bg-[hsl(216_78%_28%)] bg-cover bg-center text-white rounded-3xl shadow-2xl"
      style={{ backgroundImage: `url(${WALLPAPER})` }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[hsl(216_78%_18%/0.85)] via-[hsl(216_78%_22%/0.7)] to-[hsl(216_78%_15%/0.9)] pointer-events-none" />
      <div className="relative flex flex-col h-full py-6 px-3">
      <Link to="/portal" onClick={onNavigate} className={`flex items-center mb-6 ${collapsed ? 'justify-center' : 'gap-3 px-2'}`}>
        <img src={LOGO} alt="WATSAN" className="h-11 w-11 rounded-full bg-white object-contain shrink-0" />
        {!collapsed && (
          <div className="leading-tight">
            <p className="font-bold text-lg">WATSAN</p>
            <p className="text-[11px] text-white/60 uppercase tracking-wider">Tsrukpe-Tota</p>
          </div>
        )}
      </Link>
      <nav className="flex-1 flex flex-col gap-1.5 overflow-y-auto">
        {navLinks.map((l) => (
          <NavItem key={l.href} {...l} collapsed={collapsed} active={pathname === l.href} onClick={onNavigate} />
        ))}
      </nav>
      <div className="flex flex-col gap-1 pt-3 mt-3 border-t border-white/10">
        <button onClick={toggle} className={btn} title={dark ? 'Light mode' : 'Dark mode'}>
          {dark ? <Sun size={19} /> : <Moon size={19} />}
          {!collapsed && <span className="text-sm">{dark ? 'Light Mode' : 'Dark Mode'}</span>}
        </button>
        <button onClick={logout} className={`${btn} hover:!bg-red-500/20 hover:!text-red-300`} title="Sign out">
          <LogOut size={19} />
          {!collapsed && <span className="text-sm">Sign Out</span>}
        </button>
        <VersionBadge collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('watsan_sidebar') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('watsan_sidebar', collapsed ? 'collapsed' : 'open');
  }, [collapsed]);

  return (
    <>
      {/* Desktop */}
      <aside
        className={`hidden md:block sticky top-0 h-screen p-3 shrink-0 transition-all duration-300 print:hidden ${
          collapsed ? 'w-[104px]' : 'w-[280px]'
        }`}
      >
        <div className="relative h-full">
          <Panel collapsed={collapsed} />
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="absolute top-8 -right-5 h-11 w-11 rounded-full bg-[hsl(216_78%_28%)] text-white border-4 border-slate-300/70 shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-40 flex items-center justify-between bg-[hsl(216_78%_28%)] text-white px-4 py-3 print:hidden">
        <div className="flex items-center gap-3">
          <img src={LOGO} alt="WATSAN" className="h-10 w-10 rounded-full bg-white object-contain" />
          <span className="font-bold">WATSAN</span>
        </div>
        <button onClick={() => setMobileOpen(true)} className="p-2"><Menu size={24} /></button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex print:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[280px] h-full p-3 animate-in slide-in-from-left duration-300">
            <Panel collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-8 -right-5 h-11 w-11 rounded-full bg-[hsl(216_78%_28%)] text-white border-4 border-slate-300/70 shadow-lg flex items-center justify-center"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
