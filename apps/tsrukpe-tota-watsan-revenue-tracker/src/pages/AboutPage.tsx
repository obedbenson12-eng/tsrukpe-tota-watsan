import VersionHistory from '../components/VersionHistory';
import { Droplets, Users, Target, Phone, MapPin, CheckCircle, Mail, X, Square as LucideIcon, Menu, LogIn } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, ReactNode } from 'react';
import { Link } from 'react-router-dom';

const committeeGroups = [
  { role: 'Chairman', roleDesc: 'Committee Chairman', names: ['AMEWOTSE EDWIN'] },
  { role: 'Secretary', roleDesc: 'Committee Secretary', names: ['SETORDZI GODSWAY'] },
  { role: 'Treasurer', roleDesc: 'Treasurer', names: ['AGBELE FAUSTINE'] },
  { role: 'Operations Officers', roleDesc: 'Operations Officer', names: ['AGBELE ERIC', 'BETE LAWRENCE'] },
  { role: 'Meter Readers', roleDesc: 'Meter Reader', names: ['ANKU LAUD ERNEST', 'ATUBRA BARNABAS'] },
  { role: 'Revenue Collectors', roleDesc: 'Revenue Collector', names: ['AMETONU RHEA', 'KPOH MARY'] },
];

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

const popupSpring = {
  initial: { scale: 0.6, opacity: 0, y: 40 },
  animate: { scale: 1, opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 22 } },
  exit: { scale: 0.7, opacity: 0, y: 30, transition: { duration: 0.18 } },
};

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map((n) => n[0]).join('');
}

/* ── Generic reusable popup ── */
function Popup({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <motion.div
            {...popupSpring}
            onClick={(e) => e.stopPropagation()}
            className="relative bg-card border border-border rounded-2xl shadow-2xl p-7 w-full max-w-sm z-10"
          >
            <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors">
              <X size={16} />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Clickable section card ── */
function ClickCard({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick: () => void }) {
  return (
    <motion.div
      variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
      whileHover={{ scale: 1.01, y: -2 }} whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`cursor-pointer hover:shadow-md hover:border-primary/30 transition-all ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* ── Member card ── */
function MemberCard({ name, roleDesc }: { name: string; roleDesc: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <motion.div
        variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
        whileHover={{ scale: 1.07, y: -5 }} whileTap={{ scale: 0.97 }}
        onClick={() => setOpen(true)}
        className="flex flex-col items-center gap-2 bg-card border border-border rounded-xl px-3 py-3 shadow-sm hover:shadow-lg hover:border-primary/40 transition-all text-center cursor-pointer"
      >
        <div className="relative">
          <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-md">
            <span className="text-primary-foreground font-bold text-base">{getInitials(name)}</span>
          </div>
          <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-card rounded-full" />
        </div>
        <div>
          <p className="font-semibold text-foreground text-sm leading-snug">{name}</p>
          <p className="text-muted-foreground text-xs mt-0.5">{roleDesc}</p>
        </div>
      </motion.div>

      <Popup open={open} onClose={() => setOpen(false)}>
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center shadow-xl">
              <span className="text-primary-foreground font-bold text-3xl">{getInitials(name)}</span>
            </div>
            <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-card rounded-full" />
          </div>
          <div>
            <p className="font-bold text-foreground text-lg">{name}</p>
            <span className="inline-block mt-2 px-3 py-1 bg-primary/10 text-primary text-xs font-semibold rounded-full">{roleDesc}</span>
          </div>
          <p className="text-muted-foreground text-xs">Tsrukpe-Tota WATSAN Committee Member</p>
        </div>
      </Popup>
    </>
  );
}

export default function AboutPage() {
  const [whoOpen, setWhoOpen] = useState(false);
  const [missionOpen, setMissionOpen] = useState(false);
  const [visionOpen, setVisionOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-muted">

      {/* Hamburger menu bar */}
      <div className="bg-primary sticky top-0 z-50 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
            alt="Logo" className="h-8 w-8 rounded-full bg-white object-contain"
          />
          <span className="text-primary-foreground font-bold text-sm">WATSAN</span>
        </div>
        <button onClick={() => setMenuOpen(!menuOpen)} className="p-2 rounded-lg hover:bg-primary-foreground/10 transition-colors">
          {menuOpen ? <X size={22} className="text-primary-foreground" /> : <Menu size={22} className="text-primary-foreground" />}
        </button>
      </div>
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="sticky top-[56px] z-40 bg-card border-b border-border shadow-lg"
          >
            <Link to="/login" onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 px-5 py-4 text-foreground hover:bg-primary/5 transition-colors">
              <LogIn size={18} className="text-primary" />
              <div>
                <p className="font-semibold text-sm">Staff Login</p>
                <p className="text-xs text-muted-foreground">Access the staff portal</p>
              </div>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero */}
      <section className="bg-primary text-primary-foreground py-16 px-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-primary-foreground/5 rounded-full -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary-foreground/5 rounded-full translate-y-1/2 -translate-x-1/4 pointer-events-none" />
        <div className="container mx-auto max-w-3xl text-center relative z-10">
          <motion.img
            initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}
            src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
            alt="Logo" className="h-28 w-28 rounded-full object-contain border-4 border-primary-foreground mx-auto mb-5 shadow-xl bg-white"
          />
          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }} className="text-3xl font-bold mb-3">
            About Tsrukpe-Tota WATSAN
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5 }} className="text-primary-foreground/80 text-lg leading-relaxed">
            Serving the Tsrukpe-Tota community with safe, reliable water and sanitation services
          </motion.p>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl px-4 py-12 space-y-10">

        {/* Who We Are */}
        <ClickCard className="bg-card rounded-2xl shadow border border-border p-8" onClick={() => setWhoOpen(true)}>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg"><Users size={22} className="text-primary-foreground" /></div>
            <h3 className="text-xl font-bold text-primary">Who We Are</h3>

          </div>
          <p className="text-foreground leading-relaxed">
            The <strong>Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based organization established to manage and deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community.
          </p>
        </ClickCard>

        <Popup open={whoOpen} onClose={() => setWhoOpen(false)}>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg"><Users size={20} className="text-primary-foreground" /></div>
            <h3 className="text-lg font-bold text-primary">Who We Are</h3>
          </div>
          <p className="text-foreground leading-relaxed text-sm">
            The <strong>Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based organization established to manage and deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community. We are committed to ensuring every household has access to clean, safe water and a healthy environment.
          </p>
        </Popup>

        {/* Committee Members */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-card rounded-2xl shadow border border-border p-8"
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-primary p-2 rounded-lg"><Users size={22} className="text-primary-foreground" /></div>
            <h3 className="text-xl font-bold text-primary">Committee Members</h3>
          </div>
          <div className="space-y-6">
            {committeeGroups.map((group) => (
              <motion.div key={group.role} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} className="bg-muted/50 rounded-xl p-5 border border-border">
                <p className="text-xs font-bold uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                  <span className="w-6 h-0.5 bg-primary inline-block rounded" />
                  {group.role}
                  <span className="flex-1 h-0.5 bg-border inline-block rounded" />
                </p>
                <div className="flex flex-wrap gap-3">
                  {group.names.map((name) => <MemberCard key={name} name={name} roleDesc={group.roleDesc} />)}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Mission & Vision */}
        <div className="grid md:grid-cols-2 gap-6">
          <ClickCard className="bg-card rounded-2xl shadow border border-border p-7 border-t-4 border-t-primary" onClick={() => setMissionOpen(true)}>
            <div className="flex items-center gap-3 mb-3">
              <Target size={22} className="text-primary" />
              <h3 className="text-lg font-bold text-primary">Our Mission</h3>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm">
              To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
            </p>
          </ClickCard>

          <ClickCard className="bg-card rounded-2xl shadow border border-border p-7 border-t-4 border-t-primary/50" onClick={() => setVisionOpen(true)}>
            <div className="flex items-center gap-3 mb-3">
              <Droplets size={22} className="text-primary" />
              <h3 className="text-lg font-bold text-primary">Our Vision</h3>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm">
              A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.
            </p>
          </ClickCard>
        </div>

        <Popup open={missionOpen} onClose={() => setMissionOpen(false)}>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg"><Target size={20} className="text-primary-foreground" /></div>
            <h3 className="text-lg font-bold text-primary">Our Mission</h3>
          </div>
          <p className="text-muted-foreground leading-relaxed text-sm">
            To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
          </p>
        </Popup>

        <Popup open={visionOpen} onClose={() => setVisionOpen(false)}>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg"><Droplets size={20} className="text-primary-foreground" /></div>
            <h3 className="text-lg font-bold text-primary">Our Vision</h3>
          </div>
          <p className="text-muted-foreground leading-relaxed text-sm">
            A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.
          </p>
        </Popup>

        {/* Services */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-card rounded-2xl shadow border border-border p-8"
        >
          <h3 className="text-xl font-bold text-primary mb-5">Our Services</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { name: 'Monthly Water Bill Collection', detail: 'We collect monthly water bills from all registered households and businesses in the Tsrukpe-Tota community.' },
              { name: 'New Water Connection', detail: 'We facilitate new water connections for households and businesses that want to join the community water network.' },
              { name: 'Reconnection Services', detail: 'Disconnected connections can be restored after settling outstanding bills.' },
              { name: 'Sanitation Levy Collection', detail: 'A monthly sanitation levy is collected to fund community-wide sanitation programs and waste management.' },
              { name: 'Water Quality Monitoring', detail: 'We regularly test and monitor water quality to ensure it meets safe drinking water standards for the community.' },
              { name: 'Community Sanitation Programs', detail: 'We run community clean-up drives and sanitation awareness campaigns to maintain a healthy environment.' },
              { name: 'Pipe Repair & Maintenance', detail: 'Our operations team responds to pipe bursts, leaks, and faults to maintain uninterrupted water supply.' },
              { name: 'Revenue Transparency & Accountability', detail: 'All collected revenue is properly recorded and accounted for through our digital management system.' },
            ].map((service) => (
              <motion.div
                key={service.name}
                variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                onClick={() => setServiceOpen(service.name)}
                className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <CheckCircle size={16} className="text-primary flex-shrink-0" />
                <span className="text-foreground text-sm">{service.name}</span>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Service popup */}
        {[
          { name: 'Monthly Water Bill Collection', detail: 'We collect monthly water bills from all registered households and businesses in the Tsrukpe-Tota community.' },
          { name: 'New Water Connection', detail: 'We facilitate new water connections for households and businesses that want to join the community water network.' },
          { name: 'Reconnection Services', detail: 'Disconnected connections can be restored after settling outstanding bills.' },
          { name: 'Sanitation Levy Collection', detail: 'A monthly sanitation levy is collected to fund community-wide sanitation programs and waste management.' },
          { name: 'Water Quality Monitoring', detail: 'We regularly test and monitor water quality to ensure it meets safe drinking water standards for the community.' },
          { name: 'Community Sanitation Programs', detail: 'We run community clean-up drives and sanitation awareness campaigns to maintain a healthy environment.' },
          { name: 'Pipe Repair & Maintenance', detail: 'Our operations team responds to pipe bursts, leaks, and faults to maintain uninterrupted water supply.' },
          { name: 'Revenue Transparency & Accountability', detail: 'All collected revenue is properly recorded and accounted for through our digital management system.' },
        ].map((service) => (
          <Popup key={service.name} open={serviceOpen === service.name} onClose={() => setServiceOpen(null)}>
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-primary p-2 rounded-lg"><CheckCircle size={18} className="text-primary-foreground" /></div>
              <h3 className="text-base font-bold text-primary">{service.name}</h3>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed">{service.detail}</p>
          </Popup>
        ))}

        {/* Contact */}
        <ClickCard className="bg-primary rounded-2xl p-8 text-primary-foreground relative overflow-hidden" onClick={() => setContactOpen(true)}>
          <div className="absolute top-0 right-0 w-40 h-40 bg-primary-foreground/5 rounded-full -translate-y-1/2 translate-x-1/4 pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">Contact Us</h3>

            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3"><MapPin size={18} className="text-primary-foreground/70 flex-shrink-0" /><span className="text-sm">Tsrukpe Tota, North-Dayi District, Volta Region</span></div>
              <div className="flex items-center gap-3"><Phone size={18} className="text-primary-foreground/70 flex-shrink-0" /><a href="tel:+233591189163" className="text-sm text-primary-foreground/90 hover:text-primary-foreground">+233 591 189 163</a></div>
              <div className="flex items-center gap-3"><Mail size={18} className="text-primary-foreground/70 flex-shrink-0" /><span className="text-sm text-primary-foreground/80">watsancommitteetsrukpetota@gmail.com</span></div>
            </div>
          </div>
        </ClickCard>

        <Popup open={contactOpen} onClose={() => setContactOpen(false)}>
          <div className="flex items-center gap-3 mb-5">
            <div className="bg-primary p-2 rounded-lg"><Phone size={18} className="text-primary-foreground" /></div>
            <h3 className="text-lg font-bold text-primary">Contact Us</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 bg-muted rounded-xl">
              <MapPin size={18} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Location</p>
                <p className="text-foreground text-sm">Tsrukpe Tota, North-Dayi District, Volta Region, Ghana</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-muted rounded-xl">
              <Phone size={18} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Phone</p>
                <a href="tel:+233591189163" className="text-primary hover:underline text-sm font-medium">+233 591 189 163</a>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 bg-muted rounded-xl">
              <Mail size={18} className="text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Email</p>
                <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="text-primary hover:underline text-sm break-all">
                  watsancommitteetsrukpetota@gmail.com
                </a>
              </div>
            </div>
          </div>
        </Popup>

        <VersionHistory />

      </div>
    </div>
  );
}
