import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Droplets, Phone, Mail, MapPin, Shield, Wrench, Users, BarChart3, Waves, Target, Eye } from 'lucide-react';

const HERO_BG = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/3cVifi79a6x5HVBqHjmRo6/pasted-image-1776854611684.jpg';
const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

const COMMITTEE_MEMBERS = [
  { name: 'Chairman', role: 'Committee Chairman', initials: 'CH' },
  { name: 'Secretary', role: 'Committee Secretary', initials: 'SE' },
  { name: 'Treasurer', role: 'Committee Treasurer', initials: 'TR' },
  { name: 'Technical Officer', role: 'Technical Officer', initials: 'TO' },
  { name: 'Member 1', role: 'Committee Member', initials: 'M1' },
  { name: 'Member 2', role: 'Committee Member', initials: 'M2' },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <HeroSection />
      <AboutSection />
      <MissionVisionSection />
      <ServicesSection />
      <CommitteeSection />
      <ContactSection />
      <Footer />
    </div>
  );
}

function HeroSection() {
  return (
    <section className="relative h-[420px] sm:h-[500px] flex items-center justify-center overflow-hidden">
      <img src={HERO_BG} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-primary/70" />
      <div className="relative z-10 text-center px-6 max-w-2xl">
        <img src={LOGO_URL} alt="WATSAN Logo" className="w-24 h-24 rounded-full border-4 border-primary-foreground/30 bg-white object-contain mx-auto mb-5 shadow-xl" />
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary-foreground tracking-tight mb-3">
          Tsrukpe-Tota WATSAN
        </h1>
        <p className="text-primary-foreground/85 text-base sm:text-lg leading-relaxed">
          Water & Sanitation Committee — Providing clean, safe water and proper sanitation to every resident.
        </p>
        <p className="text-primary-foreground/60 text-sm mt-3">
          Tap the <span className="font-semibold text-primary-foreground/90">☰ menu</span> to check your bill and pay online
        </p>
      </div>
    </section>
  );
}

function AboutSection() {
  return (
    <section className="py-16 px-4">
      <div className="container mx-auto max-w-3xl text-center">
        <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center justify-center gap-2">
          <Droplets className="w-6 h-6 text-primary" />
          About Us
        </h2>
        <p className="text-muted-foreground leading-relaxed text-base mb-4">
          The Tsrukpe-Tota Water and Sanitation (WATSAN) is a community-based organization established to manage and
          deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community.
        </p>
        <p className="text-muted-foreground leading-relaxed text-base">
          We are committed to ensuring every household has access to clean, safe water and a healthy environment. 
          Our committee works tirelessly to maintain infrastructure, collect revenues transparently, and advocate 
          for the health and well-being of all community members in Tsrukpe Tota, North-Dayi District, Volta Region, Ghana.
        </p>
      </div>
    </section>
  );
}

function MissionVisionSection() {
  return (
    <section className="py-16 px-4 bg-muted">
      <div className="container mx-auto max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-primary rounded-xl p-8 text-primary-foreground">
          <div className="flex items-center gap-3 mb-4">
            <Target className="w-7 h-7" />
            <h3 className="text-lg font-bold">Our Mission</h3>
          </div>
          <p className="text-primary-foreground/85 text-sm leading-relaxed">
            To provide affordable, reliable, and sustainable water and sanitation services to every member of the
            Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
          </p>
        </div>
        <div className="bg-card border border-border rounded-xl p-8">
          <div className="flex items-center gap-3 mb-4">
            <Eye className="w-7 h-7 text-primary" />
            <h3 className="text-lg font-bold text-foreground">Our Vision</h3>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed">
            A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper
            sanitation — free from waterborne diseases and with a clean, healthy environment.
          </p>
        </div>
      </div>
    </section>
  );
}

function ServicesSection() {
  const services = [
    { icon: Waves, title: 'Monthly Water Bill Collection', desc: 'Timely billing and collection for continued service' },
    { icon: Wrench, title: 'New Water Connection', desc: 'Get connected to the community water supply' },
    { icon: Shield, title: 'Reconnection Services', desc: 'Fast reconnection for disconnected households' },
    { icon: BarChart3, title: 'Sanitation Levy Collection', desc: 'Supporting community sanitation programs' },
    { icon: Droplets, title: 'Water Quality Monitoring', desc: 'Regular testing to ensure safe, clean water' },
    { icon: Users, title: 'Community Sanitation Programs', desc: 'Education and outreach for healthy living' },
    { icon: Wrench, title: 'Pipe Repair & Maintenance', desc: 'Quick response to infrastructure issues' },
    { icon: BarChart3, title: 'Revenue Transparency & Accountability', desc: 'Accountable management of community funds' },
  ];

  return (
    <section className="py-16 px-4">
      <div className="container mx-auto max-w-5xl">
        <h2 className="text-2xl font-bold text-foreground mb-10 text-center">Our Services</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {services.map(s => (
            <div key={s.title} className="bg-card rounded-lg p-5 border border-border hover:shadow-md transition-shadow">
              <s.icon className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-semibold text-sm text-card-foreground mb-1">{s.title}</h3>
              <p className="text-xs text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CommitteeSection() {
  return (
    <section className="py-16 px-4 bg-muted">
      <div className="container mx-auto max-w-4xl">
        <h2 className="text-2xl font-bold text-foreground mb-3 text-center">WATSAN Committee Members</h2>
        <p className="text-muted-foreground text-sm text-center mb-10 max-w-lg mx-auto">
          The dedicated team overseeing water and sanitation services for the Tsrukpe-Tota community.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
          {COMMITTEE_MEMBERS.map(m => (
            <div key={m.role + m.name} className="bg-card rounded-xl p-5 border border-border text-center hover:shadow-md transition-shadow">
              <div className="w-14 h-14 rounded-full bg-primary/10 text-primary font-bold text-lg flex items-center justify-center mx-auto mb-3">
                {m.initials}
              </div>
              <h4 className="font-semibold text-sm text-card-foreground">{m.name}</h4>
              <p className="text-xs text-muted-foreground mt-1">{m.role}</p>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-muted-foreground mt-8 italic">
          Contact the committee at watsancommitteetsrukpetota@gmail.com for inquiries.
        </p>
      </div>
    </section>
  );
}

function ContactSection() {
  return (
    <section className="py-16 px-4">
      <div className="container mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-bold text-foreground mb-8">Contact Us</h2>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 text-sm">
          <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
            <Mail className="w-4 h-4 text-primary" />
            watsancommitteetsrukpetota@gmail.com
          </a>
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 text-primary" />
            Tsrukpe Tota, North-Dayi District, Volta Region, Ghana
          </div>
        </div>
      </div>
    </section>
  );
}
