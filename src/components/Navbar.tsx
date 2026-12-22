import { useEffect, useState } from 'react';
import { MapPin, Menu, X } from 'lucide-react';
import { BRAND_CONFIG, NAV_LINKS } from '../data/bakeryData';
import { JdebLogo } from './JdebLogo';

interface NavbarProps {
  onOpenAdmin: () => void;
}

export function Navbar({ onOpenAdmin }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled || mobileOpen
          ? 'bg-[#FAF6F0]/95 backdrop-blur-md border-b border-[#E5D7C3]'
          : 'bg-[#FAF6F0]/88 backdrop-blur-sm border-b border-[#E5D7C3]/60'
      }`}
    >
      <div className="flex h-[68px] w-full items-center justify-between gap-8 px-5 sm:px-8 lg:px-12 xl:px-16">
        {/* Zone 1: Single-line Brand lockup (tapping JDB logo opens Admin Portal) */}
        <div className="inline-flex items-center gap-2.5 text-[#2C1A12] whitespace-nowrap shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAdmin();
            }}
            aria-label="Open JDB Admin Portal"
            title="Admin Portal"
            className="rounded-full transition-transform duration-150 hover:scale-105 focus-visible:outline-[#C89020]"
          >
            <JdebLogo variant="dark" size="sm" />
          </button>
          <a
            href="#home"
            onClick={() => setMobileOpen(false)}
            className="font-display text-xl font-bold tracking-tight text-[#2C1A12]"
          >
            JDB Bakery
          </a>
        </div>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="group relative py-1 text-sm font-medium text-[#43291D] transition-colors duration-200 hover:text-[#2C1A12] whitespace-nowrap shrink-0"
            >
              {link.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#C89020] transition-transform duration-200 group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action + mobile hamburger */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={BRAND_CONFIG.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2C1A12] px-4 py-2 text-sm font-medium text-[#FAF6F0] transition-colors duration-200 hover:bg-[#43291D] whitespace-nowrap shrink-0"
          >
            <MapPin className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
            <span>Visit Our Store</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5D7C3] text-[#2C1A12] transition-colors hover:bg-[#F1E8DA] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      <div
        id="mobile-nav"
        className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden ${
          mobileOpen ? 'max-h-[420px] opacity-100 border-t border-[#E5D7C3]' : 'max-h-0 opacity-0'
        }`}
      >
        <nav aria-label="Mobile Navigation" className="bg-[#FAF6F0] px-5 py-4 space-y-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[46px] items-center rounded-lg px-3 text-base font-medium text-[#2C1A12] transition-colors hover:bg-[#F1E8DA]"
            >
              {link.label}
            </a>
          ))}
          <div className="pt-3 mt-2 border-t border-[#E5D7C3]">
            <a
              href={BRAND_CONFIG.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#2C1A12] px-5 py-3 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D]"
            >
              <MapPin className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
              <span>Visit Our Store</span>
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
