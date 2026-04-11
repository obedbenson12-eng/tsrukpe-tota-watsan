import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import Header from '@/components/Header';
import BillCard from '@/components/BillCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { lookupBill } from 'zite-endpoints-sdk';
import type { LookupBillOutputType } from 'zite-endpoints-sdk';
import { Droplets, Search, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

type CustomerInfo = LookupBillOutputType['customer'];
type BillInfo = LookupBillOutputType['bills'][0];

export default function Home() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [accountNumber, setAccountNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [customer, setCustomer] = useState<CustomerInfo>(null);
  const [bills, setBills] = useState<BillInfo[]>([]);
  const [searched, setSearched] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountNumber.trim()) return;
    setSearching(true);
    setSearched(false);
    try {
      const result = await lookupBill({ accountNumber: accountNumber.trim() });
      if (result.found) {
        setCustomer(result.customer);
        setBills(result.bills);
      } else {
        setCustomer(null);
        setBills([]);
        toast.error('Account not found. Please check your account number or contact your WATSAN office.');
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setSearching(false);
      setSearched(true);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-12 max-w-2xl space-y-4">
          <Skeleton className="h-36 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (!user) return <LandingPage onSignIn={() => loginWithRedirect({ initialView: 'login' })} onSignUp={() => loginWithRedirect({ initialView: 'signup' })} />;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-10 max-w-2xl">
        <div className="bg-card border border-border rounded-lg p-7 mb-7 shadow-sm">
          <h2 className="text-xl font-semibold text-card-foreground mb-1">Find Your Bill</h2>
          <p className="text-sm text-muted-foreground mb-5">
            Enter your WATSAN account number to view and pay your outstanding bills.
          </p>
          <form onSubmit={handleLookup} className="flex gap-3">
            <Input
              value={accountNumber}
              onChange={e => setAccountNumber(e.target.value)}
              placeholder="e.g. WS-00421"
              disabled={searching}
              className="flex-1"
            />
            <Button type="submit" disabled={searching || !accountNumber.trim()}>
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span className="ml-2 hidden sm:inline">Search</span>
            </Button>
          </form>
        </div>

        {searched && customer && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground px-1">
              Bills for <span className="font-medium text-foreground">{customer.fullName}</span>
            </p>
            {bills.length === 0 ? (
              <div className="bg-card border border-border rounded-lg p-10 text-center">
                <p className="text-muted-foreground text-sm">No bills found for this account.</p>
              </div>
            ) : (
              bills.map(bill => (
                <BillCard
                  key={bill.id}
                  bill={bill}
                  onPay={() => navigate(`/bill/${bill.id}`, { state: { bill, customer } })}
                />
              ))
            )}
          </div>
        )}

        {searched && !customer && (
          <div className="bg-card border border-border rounded-lg p-8 flex flex-col items-center gap-3 text-center">
            <AlertCircle className="w-8 h-8 text-muted-foreground" />
            <p className="font-medium text-foreground">Account not found</p>
            <p className="text-sm text-muted-foreground max-w-xs">
              Make sure the account number matches your WATSAN bill exactly. Contact our office if you need help.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function LandingPage({ onSignIn, onSignUp }: { onSignIn: () => void; onSignUp: () => void }) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex flex-col items-center justify-center py-24 px-6 text-center gap-7">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
          <Droplets className="w-10 h-10 text-primary" />
        </div>
        <div className="flex flex-col gap-3 max-w-md">
          <h1 className="text-4xl font-bold text-foreground leading-tight">Pay Your Water Bill</h1>
          <p className="text-lg text-muted-foreground">
            Create an account or sign in to view and pay your WATSAN water bills online via Mobile Money.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Button size="lg" onClick={onSignUp} className="px-8">Create Account</Button>
          <Button size="lg" variant="outline" onClick={onSignIn} className="px-8">Sign In</Button>
        </div>
        <div className="grid grid-cols-3 gap-6 mt-6 max-w-lg w-full">
          {[
            { icon: '📱', title: 'Mobile Money', desc: 'Pay with MTN, Vodafone Cash or AirtelTigo' },
            { icon: '🧾', title: 'Instant Receipt', desc: 'Get a printable receipt right away' },
            { icon: '🔒', title: 'Secure & Easy', desc: 'Safe payments, no cash needed' },
          ].map(f => (
            <div key={f.title} className="bg-card border border-border rounded-lg p-4 flex flex-col gap-1.5">
              <span className="text-2xl">{f.icon}</span>
              <p className="font-medium text-sm text-card-foreground">{f.title}</p>
              <p className="text-xs text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
