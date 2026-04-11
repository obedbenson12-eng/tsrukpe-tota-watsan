import { Droplets, Users, Target, Phone, MapPin, CheckCircle, Mail, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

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

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map((n) => n[0]).join('');
}

function MemberCard({ name, roleDesc }: { name: string; roleDesc: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        whileHover={{ scale: 1.07, y: -5 }}
        whileTap={{ scale: 0.97 }}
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

      {/* Pop-up modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

            {/* Card popup */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0, y: 40 }}
              animate={{ scale: 1, opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 22 } }}
              exit={{ scale: 0.7, opacity: 0, y: 30, transition: { duration: 0.2 } }}
              onClick={(e) => e.stopPropagation()}
              className="relative bg-card border border-border rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-4 w-64 z-10"
            >
              <button
                onClick={() => setOpen(false)}
                className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={16} />
              </button>

              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center shadow-xl">
                  <span className="text-primary-foreground font-bold text-3xl">{getInitials(name)}</span>
                </div>
                <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-card rounded-full" />
              </div>

              <div className="text-center">
                <p className="font-bold text-foreground text-lg leading-snug">{name}</p>
                <span className="inline-block mt-2 px-3 py-1 bg-primary/10 text-primary text-xs font-semibold rounded-full">
                  {roleDesc}
                </span>
              </div>

              <p className="text-muted-foreground text-xs text-center">
                Tsrukpe-Tota WATSAN Committee Member
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-muted">

      {/* Hero */}
      <section className="bg-primary text-primary-foreground py-16 px-4 relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-primary-foreground/5 rounded-full -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary-foreground/5 rounded-full translate-y-1/2 -translate-x-1/4 pointer-events-none" />

        <div className="container mx-auto max-w-3xl text-center relative z-10">
          <motion.img
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
            alt="Tsrukpe-Tota WATSAN Logo"
            className="h-28 w-28 rounded-full object-contain border-4 border-primary-foreground mx-auto mb-5 shadow-xl bg-white"
          />
          <motion.h2
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }}
            className="text-3xl font-bold mb-3"
          >
            About Tsrukpe-Tota WATSAN
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5 }}
            className="text-primary-foreground/80 text-lg leading-relaxed"
          >
            Serving the Tsrukpe-Tota community with safe, reliable water and sanitation services
          </motion.p>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl px-4 py-12 space-y-10">

        {/* Who We Are */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-card rounded-2xl shadow border border-border p-8"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg">
              <Users size={22} className="text-primary-foreground" />
            </div>
            <h3 className="text-xl font-bold text-primary">Who We Are</h3>
          </div>
          <p className="text-foreground leading-relaxed">
            The <strong>Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based organization established to manage and deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community.
          </p>
        </motion.section>

        {/* Committee Members */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-card rounded-2xl shadow border border-border p-8"
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-primary p-2 rounded-lg">
              <Users size={22} className="text-primary-foreground" />
            </div>
            <h3 className="text-xl font-bold text-primary">Committee Members</h3>
          </div>

          <div className="space-y-6">
            {committeeGroups.map((group, gi) => (
              <motion.div
                key={group.role}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="bg-muted/50 rounded-xl p-5 border border-border"
              >
                <p className="text-xs font-bold uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                  <span className="w-6 h-0.5 bg-primary inline-block rounded" />
                  {group.role}
                  <span className="flex-1 h-0.5 bg-border inline-block rounded" />
                </p>
                <div className="flex flex-wrap gap-3">
                  {group.names.map((name) => (
                    <MemberCard key={name} name={name} roleDesc={group.roleDesc} />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Mission & Vision */}
        <div className="grid md:grid-cols-2 gap-6">
          {[
            { icon: Target, title: 'Our Mission', accent: 'border-t-primary', text: 'To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.' },
            { icon: Droplets, title: 'Our Vision', accent: 'border-t-primary/50', text: 'A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.' },
          ].map(({ icon: Icon, title, accent, text }, i) => (
            <motion.div
              key={title}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className={`bg-card rounded-2xl shadow border border-border p-7 border-t-4 ${accent}`}
            >
              <div className="flex items-center gap-3 mb-3">
                <Icon size={22} className="text-primary" />
                <h3 className="text-lg font-bold text-primary">{title}</h3>
              </div>
              <p className="text-muted-foreground leading-relaxed text-sm">{text}</p>
            </motion.div>
          ))}
        </div>

        {/* Services */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-card rounded-2xl shadow border border-border p-8"
        >
          <h3 className="text-xl font-bold text-primary mb-5">Our Services</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              'Monthly Water Bill Collection', 'New Water Connection',
              'Reconnection Services', 'Sanitation Levy Collection',
              'Water Quality Monitoring', 'Community Sanitation Programs',
              'Pipe Repair & Maintenance', 'Revenue Transparency & Accountability',
            ].map((service, i) => (
              <motion.div
                key={service}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg hover:bg-primary/10 transition-colors"
              >
                <CheckCircle size={16} className="text-primary flex-shrink-0" />
                <span className="text-foreground text-sm">{service}</span>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Contact */}
        <motion.section
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
          className="bg-primary rounded-2xl p-8 text-primary-foreground relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-40 h-40 bg-primary-foreground/5 rounded-full -translate-y-1/2 translate-x-1/4 pointer-events-none" />
          <h3 className="text-xl font-bold mb-5 relative z-10">Contact Us</h3>
          <div className="space-y-4 relative z-10">
            <div className="flex items-center gap-3">
              <MapPin size={20} className="text-primary-foreground/70 flex-shrink-0" />
              <span>Tsrukpe Tota, North-Dayi District, Volta Region, Ghana</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone size={20} className="text-primary-foreground/70 flex-shrink-0" />
              <span>Contact the WATSAN Committee at the community center</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail size={20} className="text-primary-foreground/70 flex-shrink-0" />
              <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="text-primary-foreground/80 hover:text-primary-foreground underline break-all transition-colors">
                watsancommitteetsrukpetota@gmail.com
              </a>
            </div>
          </div>
        </motion.section>

      </div>
    </div>
  );
}
