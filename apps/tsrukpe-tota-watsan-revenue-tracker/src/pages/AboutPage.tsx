import { Phone, MapPin, Mail, X, Menu, LogIn, ArrowRight, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState, ReactNode } from 'react';
import { Link } from 'react-router-dom';

const LOGO = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';
const WATER = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/i9r381kBFbBCGguxs8Pkwx/pasted-image-1793491604993-disdjghq.png';
const WALL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/8sHiTsp9hn8uQDxkiT1sVV/pasted-image-1791158709650-565b88nl.jpg';

const committeeGroups = [
  { role: 'Chairman', names: ['AMEWOTSE EDWIN'] },
  { role: 'Secretary', names: ['SETORDZI GODSWAY'] },
  { role: 'Treasurer', names: ['AGBELE FAUSTINE'] },
  { role: 'Operations Officers', names: ['AGBELE ERIC', 'BETE LAWRENCE'] },
  { role: 'Meter Readers', names: ['ANKU LAUD ERNEST', 'ATUBRA BARNABAS'] },
  { role: 'Revenue Collectors', names: ['AMETONU RHEA', 'KPOH MARY'] },
];

const services = [
  { name: 'Monthly Water Bill Collection', detail: 'We collect monthly water bills from all registered households and businesses.' },
  { name: 'New Water Connection', detail: 'We connect new households and businesses to the community water network.' },
  { name: 'Reconnection Services', detail: 'Disconnected connections are restored after outstanding bills are settled.' },
  { name: 'Sanitation Levy Collection', detail: 'A monthly levy funds community sanitation and waste management.' },
  { name: 'Water Quality Monitoring', detail: 'Regular testing keeps our water safe to drink.' },
  { name: 'Community Sanitation Programs', detail: 'Clean-up drives and hygiene awareness campaigns.' },
  { name: 'Pipe Repair & Maintenance', detail: 'Fast response to bursts, leaks and faults.' },
  { name: 'Revenue Transparency & Accountability', detail: 'Every cedi collected is recorded in our digital system.' },
];

const SECTIONS = [
  { id: 's1', label: 'About' },
  { id: 's2', label: 'Mission' },
  { id: 's3', label: 'Committee' },
  { id: 's4', label: 'Services' },
];

function Popup({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <motion.div
            initial={{ scale: 0.9, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative bg-card rounded-2xl shadow-2xl p-7 w-full max-w-lg max-h-[85vh] overflow-y-auto"
          >
            <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"><X size={18} /></button>
            <h3 className="text-2xl font-extrabold text-primary mb-1">{title}</h3>
            <div className="h-1 w-14 bg-rose-600 rounded mb-5" />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ReadMore({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-3 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-7 py-3.5 rounded-sm shadow-lg transition group">
      Read More <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
    </button>
  );
}

function SectionText({ num, title, body, light, onMore }: { num: string; title: string; body: string; light?: boolean; onMore: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.6 }}>
      <p className="text-rose-500 font-bold text-xl mb-2">{num}</p>
      <h2 className={`text-4xl md:text-5xl font-extrabold leading-tight mb-4 ${light ? 'text-white' : 'text-primary'}`}>{title}</h2>
      <div className="h-1 w-20 bg-rose-600 rounded mb-6" />
      <p className={`text-base md:text-lg leading-relaxed mb-8 max-w-xl ${light ? 'text-white/85' : 'text-muted-foreground'}`}>{body}</p>
      <ReadMore onClick={onMore} />
    </motion.div>
  );
}

function RightNav({ active }: { active: string }) {
  return (
    <nav className="fixed right-0 top-1/2 -translate-y-1/2 z-40 hidden sm:flex flex-col pr-4 md:pr-6">
      {SECTIONS.map((s, i) => {
        const on = active === s.id;
        return (
          <a key={s.id} href={`#${s.id}`} className="group relative flex items-center justify-end gap-3 py-4 pl-6 border-r-2 transition-colors"
            style={{ borderColor: on ? 'rgb(225 29 72)' : 'rgba(148,163,184,0.35)' }}>
            <span className={`text-xs font-semibold uppercase tracking-widest transition-opacity bg-black/60 text-white px-2 py-1 rounded ${on ? 'opacity-0' : 'opacity-0 group-hover:opacity-100'}`}>{s.label}</span>
            <span className={`pr-4 font-bold transition-all ${on ? 'text-rose-500 text-xl' : 'text-slate-400 text-base group-hover:text-rose-400'}`}>0{i + 1}</span>
          </a>
        );
      })}
    </nav>
  );
}

export default function AboutPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [active, setActive] = useState('s1');

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { threshold: 0.5 },
    );
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, []);

  const close = () => setOpen(null);

  return (
    <div className="bg-background">
      {/* Top bar */}
      <header className="fixed top-0 inset-x-0 z-50 bg-primary/90 backdrop-blur px-4 md:px-8 py-3 flex items-center justify-between">
        <a href="#s1" className="flex items-center gap-2">
          <img src={LOGO} alt="Logo" className="h-9 w-9 rounded-full bg-white object-contain" />
          <span className="text-primary-foreground font-bold tracking-wide">TSRUKPE-TOTA WATSAN</span>
        </a>
        <div className="flex items-center gap-2">
          <Link to="/login" className="hidden sm:inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2 rounded-sm">
            <LogIn size={16} /> Staff Login
          </Link>
          <button onClick={() => setMenuOpen(!menuOpen)} className="p-2 text-primary-foreground sm:hidden">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      <AnimatePresence>
        {menuOpen && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed top-[60px] inset-x-0 z-50 bg-card border-b border-border shadow-lg sm:hidden">
            {SECTIONS.map((s, i) => (
              <a key={s.id} href={`#${s.id}`} onClick={() => setMenuOpen(false)} className="flex gap-3 px-5 py-3 text-foreground hover:bg-muted">
                <span className="text-rose-600 font-bold">0{i + 1}</span>{s.label}
              </a>
            ))}
            <Link to="/login" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-5 py-4 border-t border-border font-semibold text-primary">
              <LogIn size={18} /> Staff Login
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <RightNav active={active} />

      {/* 01 Hero / About */}
      <section id="s1" className="relative min-h-screen flex items-center bg-cover bg-center" style={{ backgroundImage: `url(${WALL})` }}>
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(216_80%_12%/0.92)] via-[hsl(216_78%_20%/0.75)] to-[hsl(216_78%_20%/0.35)]" />
        <img src={LOGO} alt="" className="hidden lg:block absolute right-32 top-1/2 -translate-y-1/2 w-[380px] opacity-25 rounded-full" />
        <div className="relative px-6 md:px-16 pt-24 pb-16 max-w-3xl">
          <p className="text-white/70 text-sm mb-4">Home / About Us</p>
          <p className="text-white/90 tracking-[0.3em] text-sm md:text-base mb-3">CLEAN WATER · HEALTHY COMMUNITY</p>
          <SectionText light num="01" title="About Tsrukpe-Tota WATSAN" onMore={() => setOpen('about')}
            body="Tsrukpe-Tota Water and Sanitation (WATSAN) is a community-based organisation established to manage and deliver clean water supply and proper sanitation services to residents of the Tsrukpe-Tota community." />
        </div>
      </section>

      {/* 02 Mission & Vision */}
      <section id="s2" className="relative min-h-screen flex items-center bg-cover bg-top" style={{ backgroundImage: `url(${WATER})` }}>
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(216_85%_14%/0.92)] via-[hsl(216_80%_20%/0.7)] to-transparent" />
        <div className="relative px-6 md:px-16 py-24 max-w-3xl">
          <SectionText light num="02" title="Our Mission & Vision" onMore={() => setOpen('mission')}
            body="To provide clean and safe water, and improve sanitation for a healthier and prosperous Tsrukpe-Tota community." />
        </div>
      </section>

      {/* 03 Committee */}
      <section id="s3" className="min-h-screen flex items-center bg-muted/40">
        <div className="w-full px-6 md:px-16 py-24 pr-6 sm:pr-32 grid lg:grid-cols-2 gap-12 items-center">
          <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="grid grid-cols-3 gap-3">
            {committeeGroups.flatMap((g) => g.names.map((n) => ({ n, r: g.role }))).slice(0, 9).map(({ n, r }) => (
              <div key={n} className="bg-card rounded-xl border border-border p-3 text-center shadow-sm">
                <div className="mx-auto mb-2 h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                  {n.split(' ').slice(0, 2).map((x) => x[0]).join('')}
                </div>
                <p className="text-[11px] font-semibold text-foreground leading-tight">{n}</p>
                <p className="text-[10px] text-muted-foreground">{r}</p>
              </div>
            ))}
          </motion.div>
          <SectionText num="03" title="Our Committee & Responsibilities" onMore={() => setOpen('committee')}
            body="Our committee manages the water supply system, ensures proper sanitation, promotes hygiene, and works with the community and stakeholders for sustainable water and sanitation services." />
        </div>
      </section>

      {/* 04 Services */}
      <section id="s4" className="min-h-screen flex items-center bg-background">
        <div className="w-full px-6 md:px-16 py-24 pr-6 sm:pr-32 grid lg:grid-cols-2 gap-12 items-center">
          <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            className="h-72 md:h-96 rounded-2xl bg-cover bg-center shadow-2xl relative overflow-hidden" style={{ backgroundImage: `url(${WALL})` }}>
            <div className="absolute inset-0 bg-primary/40" />
            <img src={LOGO} alt="" className="absolute inset-0 m-auto h-40 w-40 rounded-full bg-white p-2 shadow-xl" />
          </motion.div>
          <SectionText num="04" title="Our Services" onMore={() => setOpen('services')}
            body="We provide clean water supply, sanitation facilities, and related services to ensure a healthier and safer community for all." />
        </div>
      </section>

      {/* Contact footer */}
      <footer className="bg-[hsl(216_80%_12%)] text-white px-6 md:px-16 py-14">
        <div className="grid md:grid-cols-3 gap-8 max-w-5xl">
          <div className="flex items-center gap-3">
            <img src={LOGO} alt="" className="h-14 w-14 rounded-full bg-white" />
            <div><p className="font-bold">Tsrukpe-Tota WATSAN</p><p className="text-white/60 text-sm">Water & Sanitation Committee</p></div>
          </div>
          <div className="space-y-2 text-sm">
            <p className="flex gap-2"><MapPin size={16} className="text-rose-400" /> Tsrukpe Tota, North-Dayi, Volta Region</p>
            <a href="tel:+233591189163" className="flex gap-2 hover:text-rose-300"><Phone size={16} className="text-rose-400" /> +233 591 189 163</a>
          </div>
          <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="flex gap-2 text-sm break-all hover:text-rose-300"><Mail size={16} className="text-rose-400 shrink-0" /> watsancommitteetsrukpetota@gmail.com</a>
        </div>
      </footer>

      {/* Read More popups */}
      <Popup open={open === 'about'} onClose={close} title="About Tsrukpe-Tota WATSAN">
        <p className="text-muted-foreground leading-relaxed">Tsrukpe-Tota Water and Sanitation (WATSAN) is a community-based organisation established to manage and deliver clean water supply and proper sanitation services to residents of the Tsrukpe-Tota community, North-Dayi District, Volta Region, Ghana. We are committed to ensuring every household has access to clean, safe water and a healthy environment.</p>
      </Popup>
      <Popup open={open === 'mission'} onClose={close} title="Our Mission & Vision">
        <h4 className="font-bold text-foreground mb-1">Mission</h4>
        <p className="text-muted-foreground leading-relaxed mb-4">To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.</p>
        <h4 className="font-bold text-foreground mb-1">Vision</h4>
        <p className="text-muted-foreground leading-relaxed">A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.</p>
      </Popup>
      <Popup open={open === 'committee'} onClose={close} title="Committee Members">
        <div className="space-y-4">
          {committeeGroups.map((g) => (
            <div key={g.role}>
              <p className="text-xs font-bold uppercase tracking-widest text-rose-600 mb-1">{g.role}</p>
              {g.names.map((n) => <p key={n} className="text-foreground font-medium">{n}</p>)}
            </div>
          ))}
        </div>
      </Popup>
      <Popup open={open === 'services'} onClose={close} title="Our Services">
        <div className="space-y-3">
          {services.map((s) => (
            <div key={s.name} className="flex gap-3">
              <CheckCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div><p className="font-semibold text-foreground text-sm">{s.name}</p><p className="text-muted-foreground text-sm">{s.detail}</p></div>
            </div>
          ))}
        </div>
      </Popup>
    </div>
  );
}
