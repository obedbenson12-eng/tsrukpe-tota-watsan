import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@project/components/ui/sheet';
import { Menu, Search, Loader2, Droplets, X } from 'lucide-react';
import { lookupBill } from 'zitejs/api';
import type { LookupBillOutputType } from 'zitejs/api';
import { toast } from 'sonner';
import BillCard from './BillCard';

const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

type CustomerInfo = LookupBillOutputType['customer'];
type BillInfo = LookupBillOutputType['bills'][0];

export default function Header() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [meterNumber, setMeterNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [customer, setCustomer] = useState<CustomerInfo>(null);
  const [bills, setBills] = useState<BillInfo[]>([]);
  const [searched, setSearched] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meterNumber.trim()) return;
    setSearching(true);
    setSearched(false);
    try {
      const result = await lookupBill({ meterNumber: meterNumber.trim() });
      if (result.found) {
        setCustomer(result.customer);
        setBills(result.bills);
      } else {
        setCustomer(null);
        setBills([]);
        toast.error('Meter number not found. Please check and try again.');
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setSearching(false);
      setSearched(true);
    }
  };

  const handlePayBill = (bill: BillInfo) => {
    setOpen(false);
    navigate(`/bill/${bill.id}`, { state: { bill, customer } });
  };

  const handleReset = () => {
    setMeterNumber('');
    setCustomer(null);
    setBills([]);
    setSearched(false);
  };

  return (
    <header className="w-full bg-primary shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <img
            src={LOGO_URL}
            alt="WATSAN Logo"
            className="h-10 w-10 rounded-full object-contain border-2 border-primary-foreground/30 bg-white"
          />
          <div className="flex flex-col leading-tight">
            <span className="font-bold text-primary-foreground tracking-tight text-sm sm:text-base">
              Tsrukpe-Tota WATSAN
            </span>
            <span className="text-primary-foreground/70 text-[11px] hidden sm:block">
              Water & Sanitation Committee
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <nav className="hidden md:flex items-center gap-1">
            <Link to="/" className="text-sm text-primary-foreground/80 hover:text-primary-foreground px-3 py-1.5 rounded-md transition-colors">
              Home
            </Link>
            <a href="https://tsrukpetotawatsan.com" target="_blank" rel="noopener noreferrer" className="text-sm text-primary-foreground/80 hover:text-primary-foreground px-3 py-1.5 rounded-md transition-colors">
              Main Website
            </a>
          </nav>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button className="w-10 h-10 flex items-center justify-center rounded-md text-primary-foreground hover:bg-primary-foreground/15 transition-colors">
                <Menu className="w-6 h-6" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:w-[420px] p-0 flex flex-col">
              <div className="bg-primary px-6 py-5">
                <SheetTitle className="flex items-center gap-2 text-primary-foreground">
                  <Droplets className="w-5 h-5" />
                  Check Your Bill
                </SheetTitle>
                <SheetDescription className="text-primary-foreground/70 text-xs mt-1">
                  Look up your water bill by meter number
                </SheetDescription>
              </div>

              <div className="px-6 py-5 flex-1 overflow-y-auto">
                <p className="text-sm text-muted-foreground mb-4">
                  Enter your <span className="font-semibold text-foreground">meter number</span> to view your water bills and make payments.
                </p>
                <form onSubmit={handleLookup} className="flex gap-2 mb-5">
                  <Input
                    value={meterNumber}
                    onChange={e => setMeterNumber(e.target.value)}
                    placeholder="e.g. MT-2241"
                    disabled={searching}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={searching || !meterNumber.trim()} size="sm">
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </form>

                {searched && customer && (
                  <div className="flex flex-col gap-3">
                    <div className="bg-muted rounded-lg p-4">
                      <p className="font-semibold text-sm text-foreground">{customer.fullName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Meter: {customer.meterNumber} • {customer.location}</p>
                    </div>
                    {bills.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">No bills found for this account.</p>
                    ) : (
                      bills.map(bill => (
                        <BillCard key={bill.id} bill={bill} onPay={() => handlePayBill(bill)} />
                      ))
                    )}
                    <button onClick={handleReset} className="text-xs text-primary hover:underline mt-2 self-center">
                      Search a different meter number
                    </button>
                  </div>
                )}

                {searched && !customer && (
                  <div className="text-center py-8">
                    <p className="font-medium text-foreground mb-1">Meter not found</p>
                    <p className="text-sm text-muted-foreground">Check the number on your water meter and try again, or contact our office.</p>
                  </div>
                )}

                {!searched && (
                  <div className="flex flex-col gap-3 mt-6 pt-6 border-t border-border">
                    <Link to="/" onClick={() => setOpen(false)} className="text-sm text-foreground hover:text-primary py-2 transition-colors">
                      Home
                    </Link>
                    <a href="https://tsrukpetotawatsan.com" target="_blank" rel="noopener noreferrer" className="text-sm text-foreground hover:text-primary py-2 transition-colors">
                      Main Website
                    </a>
                    <a href="mailto:watsancommitteetsrukpetota@gmail.com" className="text-sm text-foreground hover:text-primary py-2 transition-colors">
                      Contact Us
                    </a>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
