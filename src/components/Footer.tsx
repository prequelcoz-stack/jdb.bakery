import { MapPin } from 'lucide-react';
import { BRAND_CONFIG, NAV_LINKS, getWhatsAppUrl } from '../data/bakeryData';
import { InstagramIcon, WhatsAppIcon } from './BrandIcons';
import { JdebLogo } from './JdebLogo';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#23140D] text-[#FAF6F0]">
      <div className="w-full px-5 pb-12 pt-16 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid grid-cols-1 gap-10 pb-12 border-b border-[#FAF6F0]/12 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <a href="#home" className="inline-flex items-center gap-3">
              <JdebLogo variant="light" size="md" />
              <span className="font-display text-xl font-bold text-[#FFFFFF]">
                {BRAND_CONFIG.name}
              </span>
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#E3D3BE]">
              Freshly baked treats, savoury food favourites, vibrant seasonal fruits, and chilled
              beverages crafted with care every day.
            </p>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3">
            <h3 className="font-display text-lg font-semibold text-[#FFFFFF]">Quick Links</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E3D3BE]">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="transition-colors hover:text-[#E2AD3B]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Connect */}
          <div className="md:col-span-4">
            <h3 className="font-display text-lg font-semibold text-[#FFFFFF]">Connect With Us</h3>
            <ul className="mt-4 space-y-3 text-sm text-[#E3D3BE]">
              <li>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition-colors hover:text-[#E2AD3B]"
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#E2AD3B]" />
                  <span className="tabular-nums">{BRAND_CONFIG.whatsappNumberDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={BRAND_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition-colors hover:text-[#E2AD3B]"
                >
                  <InstagramIcon className="h-4 w-4 text-[#E2AD3B]" />
                  <span>@{BRAND_CONFIG.instagramHandle}</span>
                </a>
              </li>
              <li>
                <a
                  href={BRAND_CONFIG.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition-colors hover:text-[#E2AD3B]"
                >
                  <MapPin className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                  <span>Visit Our Store on Google Maps</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 text-center text-xs text-[#CBB8A1] sm:flex-row sm:text-left">
          <p className="font-display text-sm text-[#E2AD3B]">{BRAND_CONFIG.footerCaption}</p>
          <p className="tabular-nums">
            &copy; {year} {BRAND_CONFIG.name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
