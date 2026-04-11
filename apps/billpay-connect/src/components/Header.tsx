import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { LogOut, User, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

const MAIN_SITE = 'https://tsrukpetotawatsan.com';
const LOGO_URL = 'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

export default function Header() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();

  return (
    <header className="w-full bg-primary border-b border-border shadow-sm">
      <div className="container mx-auto px-6 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <img
            src={LOGO_URL}
            alt="WATSAN Logo"
            className="h-10 w-10 rounded-full object-contain border-2 border-primary-foreground/30 bg-white/10"
          />
          <div className="flex flex-col leading-tight">
            <span className="font-bold text-primary-foreground tracking-tight text-sm sm:text-base">
              Tsrukpe-Tota WATSAN
            </span>
            <span className="text-primary-foreground/70 text-xs hidden sm:block">
              Bill Payment Portal
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={MAIN_SITE}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs text-primary-foreground/70 hover:text-primary-foreground transition-colors border border-primary-foreground/20 rounded-md px-2.5 py-1.5"
          >
            <ExternalLink className="w-3 h-3" />
            Main Website
          </a>

          {!isLoading && (
            <>
              {user ? (
                <>
                  <div className="hidden sm:flex items-center gap-1.5 text-sm text-primary-foreground/80">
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}
