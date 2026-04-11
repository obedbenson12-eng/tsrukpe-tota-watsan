import { Droplets, Users, Target, Phone, MapPin, CheckCircle, Mail } from 'lucide-react';

const committeeGroups = [
  {
    role: 'Chairman',
    roleDesc: 'Committee Chairman',
    names: ['AMEWOTSE EDWIN'],
  },
  {
    role: 'Secretary',
    roleDesc: 'Committee Secretary',
    names: ['SETORDZI GODSWAY'],
  },
  {
    role: 'Treasurer',
    roleDesc: 'Treasurer',
    names: ['AGBELE FAUSTINE'],
  },
  {
    role: 'Operations Officers',
    roleDesc: 'Operations Officer',
    names: ['AGBELE ERIC', 'BETE LAWRENCE'],
  },
  {
    role: 'Meter Readers',
    roleDesc: 'Meter Reader',
    names: ['ANKU LAUD ERNEST', 'ATUBRA BARNABAS'],
  },
  {
    role: 'Revenue Collectors',
    roleDesc: 'Revenue Collector',
    names: ['AMETONU RHEA', 'KPOH MARY'],
  },
];

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('');
  return (
    <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center mx-auto mb-2 shadow">
      <span className="text-primary-foreground font-bold text-sm">{initials}</span>
    </div>
  );
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-muted">
      {/* Hero */}
      <section className="bg-primary text-primary-foreground py-14 px-4">
        <div className="container mx-auto max-w-3xl text-center">
          <img
            src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
            alt="Tsrukpe-Tota WATSAN Logo"
            className="h-28 w-28 rounded-full object-contain border-4 border-primary-foreground mx-auto mb-5 shadow-lg bg-white"
          />
          <h2 className="text-3xl font-bold mb-3">About Tsrukpe-Tota WATSAN</h2>
          <p className="text-primary-foreground/80 text-lg leading-relaxed">
            Serving the Tsrukpe-Tota community with safe, reliable water and sanitation services
          </p>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl px-4 py-12 space-y-10">

        {/* Who We Are */}
        <section className="bg-card rounded-2xl shadow border border-border p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary p-2 rounded-lg">
              <Users size={22} className="text-primary-foreground" />
            </div>
            <h3 className="text-xl font-bold text-primary">Who We Are</h3>
          </div>
          <p className="text-foreground leading-relaxed">
            The <strong>Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based organization established to manage and deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community.
          </p>
        </section>

        {/* Committee Members */}
        <section className="bg-card rounded-2xl shadow border border-border p-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-primary p-2 rounded-lg">
              <Users size={22} className="text-primary-foreground" />
            </div>
            <h3 className="text-xl font-bold text-primary">Committee Members</h3>
          </div>

          <div className="space-y-8">
            {committeeGroups.map((group) => (
              <div key={group.role}>
                {/* Role header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground px-2">
                    {group.role}
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                {/* Member cards in a row */}
                <div className="flex flex-wrap gap-4 justify-center">
                  {group.names.map((name) => (
                    <div
                      key={name}
                      className="bg-muted rounded-xl border border-border px-3 py-4 flex flex-col items-center text-center w-28 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <Avatar name={name} />
                      <p className="font-bold text-foreground text-xs leading-tight">{name}</p>
                      <p className="text-muted-foreground text-[10px] mt-0.5">{group.roleDesc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Mission & Vision */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-card rounded-2xl shadow border border-border p-7 border-t-4 border-t-primary">
            <div className="flex items-center gap-3 mb-3">
              <Target size={22} className="text-primary" />
              <h3 className="text-lg font-bold text-primary">Our Mission</h3>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm">
              To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
            </p>
          </div>
          <div className="bg-card rounded-2xl shadow border border-border p-7 border-t-4 border-t-primary/50">
            <div className="flex items-center gap-3 mb-3">
              <Droplets size={22} className="text-primary" />
              <h3 className="text-lg font-bold text-primary">Our Vision</h3>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm">
              A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.
            </p>
          </div>
        </div>

        {/* Services */}
        <section className="bg-card rounded-2xl shadow border border-border p-8">
          <h3 className="text-xl font-bold text-primary mb-5">Our Services</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              'Monthly Water Bill Collection',
              'New Water Connection',
              'Reconnection Services',
              'Sanitation Levy Collection',
              'Water Quality Monitoring',
              'Community Sanitation Programs',
              'Pipe Repair & Maintenance',
              'Revenue Transparency & Accountability',
            ].map((service) => (
              <div key={service} className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg">
                <CheckCircle size={18} className="text-primary flex-shrink-0" />
                <span className="text-foreground text-sm">{service}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section className="bg-primary rounded-2xl p-8 text-primary-foreground">
          <h3 className="text-xl font-bold mb-5">Contact Us</h3>
          <div className="space-y-4">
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
        </section>
      </div>
    </div>
  );
}
