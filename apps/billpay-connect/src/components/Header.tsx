import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { Droplets, LogOut, User } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Header() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();

  return (
    <header className="w-full bg-primary border-b border-border shadow-sm">
      <div className="container mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <Droplets className="w-6 h-6 text-primary-foreground" />
          <span className="font-bold text-lg text-primary-foreground tracking-tight">WATSAN</span>
          <span className="hidden sm:inline text-xs text-primary-foreground/60 font-normal border-l border-primary-foreground/30 pl-2.5 ml-0.5">
            Bill Payment Portal
          </span>
        </Link>

        {!isLoading && (
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 text-sm text-primary-foreground/80">
                  <User className="w-4 h-4" />
                  <span>{user.firstName || user.email}</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-primary-foreground hover:bg-primary-foreground/15 gap-1.5"
                  onClick={() => logout({ returnTo: window.location.origin })}
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-primary-foreground hover:bg-primary-foreground/15 border border-primary-foreground/30"
                  onClick={() => loginWithRedirect({ initialView: 'login' })}
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  className="bg-background text-foreground hover:bg-background/90 font-medium"
                  onClick={() => loginWithRedirect({ initialView: 'signup' })}
                >
                  Sign Up
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
