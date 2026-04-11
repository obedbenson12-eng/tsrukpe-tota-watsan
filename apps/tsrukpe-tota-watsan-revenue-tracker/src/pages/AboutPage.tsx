import { Droplets, Users, Target, Phone, MapPin, CheckCircle, Mail } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#003580] to-blue-700 text-white py-14 px-4">
        <div className="container mx-auto max-w-3xl text-center">
          <img
            src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/vAXf79GgDuqpekfk7Ff429/pasted-image-1776900280712.png"
            alt="Tsrukpe-Tota WATSAN Logo"
            className="h-28 w-28 rounded-full object-contain border-4 border-white mx-auto mb-5 shadow-lg bg-white"
          />
          <h2 className="text-3xl font-bold mb-3">About Tsrukpe-Tota WATSAN</h2>
          <p className="text-blue-100 text-lg leading-relaxed">
            Serving the Tsrukpe-Tota community with safe, reliable water and sanitation services
          </p>
        </div>
      </section>

      <div className="container mx-auto max-w-4xl px-4 py-12 space-y-10">
        {/* Who We Are */}
        <section className="bg-white rounded-2xl shadow p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-[#003580] p-2 rounded-lg">
              <Users size={22} className="text-white" />
            </div>
            <h3 className="text-xl font-bold text-[#003580]">Who We Are</h3>
          </div>
          <p className="text-gray-700 leading-relaxed mb-4">
            The <strong>Tsrukpe-Tota Water and Sanitation (WATSAN)</strong> is a community-based organization established to manage and deliver clean water supply and proper sanitation services to the residents of the Tsrukpe-Tota community.
          </p>
          <p className="text-gray-700 leading-relaxed">
            Operating under the Community Water and Sanitation Agency (CWSA) framework, we are committed to ensuring that every household in our community has access to safe drinking water and adequate sanitation facilities at affordable prices.
          </p>
        </section>

        {/* Mission & Vision */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow p-7 border-t-4 border-[#003580]">
            <div className="flex items-center gap-3 mb-3">
              <Target size={22} className="text-[#003580]" />
              <h3 className="text-lg font-bold text-[#003580]">Our Mission</h3>
            </div>
            <p className="text-gray-700 leading-relaxed text-sm">
              To provide affordable, reliable, and sustainable water and sanitation services to every member of the Tsrukpe-Tota community, ensuring improved health and quality of life for all residents.
            </p>
          </div>
          <div className="bg-white rounded-2xl shadow p-7 border-t-4 border-blue-400">
            <div className="flex items-center gap-3 mb-3">
              <Droplets size={22} className="text-blue-500" />
              <h3 className="text-lg font-bold text-[#003580]">Our Vision</h3>
            </div>
            <p className="text-gray-700 leading-relaxed text-sm">
              A Tsrukpe-Tota community where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases and with a clean, healthy environment.
            </p>
          </div>
        </div>

        {/* Services */}
        <section className="bg-white rounded-2xl shadow p-8">
          <h3 className="text-xl font-bold text-[#003580] mb-5">Our Services</h3>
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
              <div key={service} className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                <CheckCircle size={18} className="text-[#003580] flex-shrink-0" />
                <span className="text-gray-700 text-sm">{service}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Payment Info */}
        <section className="bg-white rounded-2xl shadow p-8">
          <h3 className="text-xl font-bold text-[#003580] mb-5">Payment Information</h3>
          <div className="space-y-3">
            {[
              { label: 'Monthly Water Bill', note: 'Due on the 1st of every month' },
              { label: 'New Connection Fee', note: 'One-time fee for new households' },
              { label: 'Reconnection Fee', note: 'For disconnected connections' },
              { label: 'Sanitation Levy', note: 'Monthly contribution for sanitation services' },
            ].map((item) => (
              <div key={item.label} className="flex items-start gap-3 border-b border-gray-100 pb-3">
                <div className="w-2 h-2 rounded-full bg-[#003580] mt-2 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-gray-800">{item.label}</p>
                  <p className="text-sm text-gray-500">{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section className="bg-[#003580] rounded-2xl p-8 text-white">
          <h3 className="text-xl font-bold mb-5">Contact Us</h3>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <MapPin size={20} className="text-blue-300 flex-shrink-0" />
              <span>Tsrukpe Tota, North-Dayi District, Volta Region, Ghana</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone size={20} className="text-blue-300 flex-shrink-0" />
              <span>Contact the WATSAN Committee at the community center</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail size={20} className="text-blue-300 flex-shrink-0" />
              <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="text-blue-200 hover:text-white underline break-all transition-colors">
                watsancommitteetsrukpetota@gmail.com
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
