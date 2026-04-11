import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AnimatedBackground from '@/components/AnimatedBackground';
import { Droplets, Users, Target, Eye, Wrench, Shield, BarChart3, Waves, Mail, MapPin, Phone, CheckCircle, X } from 'lucide-react';

const HERO_BG = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/3cVifi79a6x5HVBqHjmRo6/pasted-image-1776854611684.jpg';
const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

export default function Home() {
  return (
    <div className="min-h-screen bg-muted/40 flex flex-col relative">
      <AnimatedBackground />
      <Header />
      <HeroSection />
      <div className="flex flex-col gap-6 px-4 py-8 container mx-auto max-w-2xl">
        <WelcomeBanner />
        <WhoWeAreCard />
        <MissionCard />
        <VisionCard />
        <ServicesCard />
        <CommitteeSection />
        <ContactCard />
      </div>
      <Footer />
    </div>
  );
}

/* ─── Popup Overlay ─── */
function Popup({ open, onClose, icon, title, children }: {
  open: boolean; onClose: () => void; icon: React.ReactNode; title: string; children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className="relative bg-card rounded-2xl shadow-2xl border border-border w-full max-w-md max-h-[80vh] overflow-y-auto p-6"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, transition: { type: 'spring', damping: 20, stiffness: 300 } }}
            exit={{ scale: 0.85, opacity: 0, transition: { duration: 0.15 } }}
          >
            <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0">
                {icon}
              </div>
              <h3 className="text-xl font-bold text-card-foreground">{title}</h3>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─── Tappable Section Card ─── */
function SectionCard({ icon, title, preview, onClick }: {
  icon: React.ReactNode; title: string; preview: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-card rounded-xl border border-border p-5 text-left w-full hover:shadow-lg transition-shadow active:scale-[0.98] transition-transform"
    >
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0">
          {icon}
        </div>
        <h3 className="font-bold text-card-foreground">{title}</h3>
      </div>
      <p className="text-sm text-muted-foreground line-clamp-2">{preview}</p>
    </button>
  );
}

/* ─── Welcome Banner ─── */
function WelcomeBanner() {
  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/15 text-primary font-bold text-sm flex items-center justify-center shrink-0 mt-1">
          AE
        </div>
        <div className="flex-1">
          <p className="text-xs text-muted-foreground mb-0.5">Message from the Chairman</p>
          <h3 className="font-bold text-card-foreground text-sm">Amewotse Edwin</h3>
        </div>
      </div>
      <div className="mt-4 bg-muted rounded-lg p-4">
        <p className="text-sm text-foreground leading-relaxed">
          "Dear valued customers, welcome to the <strong>WATSAN Billpay Portal</strong>. This platform has been set up to make it easy and convenient for you to check and pay your water bills from anywhere.
        </p>
        <p className="text-sm text-foreground leading-relaxed mt-2">
          To get started, simply tap the <span className="font-semibold text-primary">☰ menu</span> button at the top right corner of your screen, enter your <strong>meter number</strong>, and you will be able to view your bills and make payment securely via Mobile Money."
        </p>
      </div>
      <p className="text-xs text-muted-foreground mt-3 italic text-right">— Chairman, WATSAN Committee</p>
    </div>
  );
}

/* ─── Hero ─── */
function HeroSection() {
  return (
    <section className="relative h-[400px] sm:h-[460px] flex items-center justify-center overflow-hidden">
      <img src={HERO_BG} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-primary/70" />
      <div className="relative z-10 text-center px-6 max-w-xl">
        <img src={LOGO_URL} alt="WATSAN Logo" className="w-28 h-28 rounded-full border-4 border-primary-foreground/30 bg-white object-contain mx-auto mb-5 shadow-xl" />
        <h1 className="text-2xl sm:text-3xl font-extrabold text-primary-foreground tracking-tight mb-2">
          About Tsrukpe-Tota WATSAN
        </h1>
        <p className="text-primary-foreground/80 text-sm sm:text-base leading-relaxed">
          Serving the Tsrukpe-Tota community with safe, reliable water and sanitation services
        </p>
      </div>
    </section>
  );
}

/* ─── Who We Are ─── */
function WhoWeAreCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionCard
        icon={<Users className="w-5 h-5" />}
        title="Who We Are"
        preview="The Tsrukpe-Tota Water and Sanitation (WATSAN) is a community-based organization established to manage and deliver clean water supply..."
        onClick={() => setOpen(true)}
      />
      <Popup open={open} onClose={() => setOpen(false)} icon={<Users className="w-5 h-5" />} title="Who We Are">
        <p className="text-muted-foreground leading-relaxed text-[15px]">
          The <strong className="text-foreground">Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based
          organization established to manage and deliver clean water supply and proper sanitation services to the residents
          of the Tsrukpe-Tota community. We are committed to ensuring every household has access to clean, safe water and a
          healthy environment.
        </p>
      </Popup>
    </>
  );
}

/* ─── Mission ─── */
function MissionCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionCard
        icon={<Target className="w-5 h-5" />}
        title="Our Mission"
        preview="To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community..."
        onClick={() => setOpen(true)}
      />
      <Popup open={open} onClose={() => setOpen(false)} icon={<Target className="w-5 h-5" />} title="Our Mission">
        <p className="text-muted-foreground leading-relaxed text-[15px]">
          To provide affordable, reliable, and sustainable water and sanitation services to every member of the
          Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
        </p>
      </Popup>
    </>
  );
}

/* ─── Vision ─── */
function VisionCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionCard
        icon={<Eye className="w-5 h-5" />}
        title="Our Vision"
        preview="A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation..."
        onClick={() => setOpen(true)}
      />
      <Popup open={open} onClose={() => setOpen(false)} icon={<Eye className="w-5 h-5" />} title="Our Vision">
        <p className="text-muted-foreground leading-relaxed text-[15px]">
          A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper
          sanitation — free from waterborne diseases and with a clean, healthy environment.
        </p>
      </Popup>
    </>
  );
}

/* ─── Services ─── */
const SERVICES = [
  { icon: Waves, title: 'Monthly Water Bill Collection' },
  { icon: Wrench, title: 'New Water Connection' },
  { icon: Shield, title: 'Reconnection Services' },
  { icon: BarChart3, title: 'Sanitation Levy Collection' },
  { icon: Droplets, title: 'Water Quality Monitoring' },
  { icon: Users, title: 'Community Sanitation Programs' },
  { icon: Wrench, title: 'Pipe Repair & Maintenance' },
  { icon: BarChart3, title: 'Revenue Transparency & Accountability' },
];

function ServicesCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionCard
        icon={<CheckCircle className="w-5 h-5" />}
        title="Our Services"
        preview="Monthly Water Bill Collection, New Water Connection, Reconnection Services, and more..."
        onClick={() => setOpen(true)}
      />
      <Popup open={open} onClose={() => setOpen(false)} icon={<CheckCircle className="w-5 h-5" />} title="Our Services">
        <div className="flex flex-col gap-3">
          {SERVICES.map(s => (
            <div key={s.title} className="flex items-center gap-3 bg-muted rounded-lg px-4 py-3">
              <s.icon className="w-5 h-5 text-primary shrink-0" />
              <span className="text-sm font-medium text-foreground">{s.title}</span>
            </div>
          ))}
        </div>
      </Popup>
    </>
  );
}

/* ─── Committee Members ─── */
const COMMITTEE = [
  { name: 'Amewotse Edwin', role: 'Chairman', initials: 'AE' },
  { name: 'Setordzi Godsway', role: 'Secretary', initials: 'SG' },
  { name: 'Agbele Faustine', role: 'Treasurer', initials: 'AF' },
  { name: 'Agbele Eric', role: 'Operations Officer', initials: 'AE' },
  { name: 'Bete Lawrence', role: 'Operations Officer', initials: 'BL' },
  { name: 'Anku Laud Ernest', role: 'Meter Reader', initials: 'AL' },
  { name: 'Atubra Barnabas', role: 'Meter Reader', initials: 'AB' },
  { name: 'Ametonu Rhea', role: 'Revenue Collector', initials: 'AR' },
  { name: 'Kpoh Mary', role: 'Revenue Collector', initials: 'KM' },
];

function CommitteeSection() {
  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0">
          <Users className="w-5 h-5" />
        </div>
        <h3 className="font-bold text-card-foreground">Committee Members</h3>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {COMMITTEE.map(m => (
          <div key={m.name} className="flex flex-col items-center text-center bg-muted rounded-xl p-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-full bg-primary/15 text-primary font-bold text-sm flex items-center justify-center mb-2">
              {m.initials}
            </div>
            <p className="font-semibold text-xs text-card-foreground leading-tight">{m.name}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{m.role}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Contact ─── */
function ContactCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionCard
        icon={<Phone className="w-5 h-5" />}
        title="Contact Us"
        preview="Tsrukpe Tota, North-Dayi District, Volta Region, Ghana"
        onClick={() => setOpen(true)}
      />
      <Popup open={open} onClose={() => setOpen(false)} icon={<Phone className="w-5 h-5" />} title="Contact Us">
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-muted-foreground">Tsrukpe Tota, North-Dayi District, Volta Region, Ghana</p>
          </div>
          <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="flex items-start gap-3 hover:text-primary transition-colors">
            <Mail className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-muted-foreground">watsancommitteetsrukpetota@gmail.com</p>
          </a>
        </div>
      </Popup>
    </>
  );
}
