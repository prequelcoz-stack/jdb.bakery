import { ArrowDown, ArrowRight, MessageCircle } from 'lucide-react';
import { BRAND_CONFIG } from '../data/bakeryData';
import { JdebLogo } from './JdebLogo';

export function HeroSection() {
  return (
    <section
      id="home"
      aria-label="Welcome to JDB Bakery and Fruits Stall"
      className="relative flex min-h-[calc(100svh-68px)] w-full items-center overflow-hidden bg-[#2C1A12]"
    >
      {/* Background photograph with subtle scale settle */}
      <img
        src={BRAND_CONFIG.heroBackground}
        alt="Freshly baked pastries, chocolate cakes, artisan bread loaves, and woven baskets of fruit at a sunlit bakery counter"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
      />

      {/* Measured contrast scrim ensuring >= 4.5:1 text legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#21120B]/92 via-[#2C1A12]/74 to-[#2C1A12]/38"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#21120B]/70 via-transparent to-[#21120B]/25"
      />

      {/* Subtle floating decorative bakery botanical accents */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        fill="none"
        className="pointer-events-none absolute right-[8%] top-[14%] hidden w-24 text-[#E2AD3B]/25 lg:block animate-float-slow"
      >
        <path
          d="M60 12c0 24-12 42-28 54M60 12c0 24 12 42 28 54M60 12v96"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="42" cy="40" r="3" fill="currentColor" />
        <circle cx="78" cy="40" r="3" fill="currentColor" />
        <circle cx="38" cy="58" r="2.5" fill="currentColor" />
        <circle cx="82" cy="58" r="2.5" fill="currentColor" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 80 80"
        fill="none"
        className="pointer-events-none absolute bottom-[16%] right-[18%] hidden w-14 text-[#FAF6F0]/20 lg:block animate-float-reverse"
      >
        <circle cx="40" cy="40" r="28" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 6" />
      </svg>

      <div className="relative z-10 w-full px-5 py-20 sm:px-8 lg:px-12 xl:px-16 lg:py-24">
        <div className="max-w-2xl">
          {/* Brand Logo Lockup */}
          <div className="animate-hero-up flex items-center gap-4">
            <JdebLogo variant="light" size="md" />
            <div>
              <p className="font-display text-lg font-semibold tracking-wide text-[#FAF6F0]">
                {BRAND_CONFIG.name}
              </p>
              <p className="text-xs tracking-wide text-[#E2AD3B]">
                Bakery · Food · Fresh Fruits · Beverages
              </p>
            </div>
          </div>

          <h1
            className="animate-hero-up mt-7 font-display font-bold leading-[1.08] tracking-tight text-[#FFFFFF]"
            style={{
              fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)',
              animationDelay: '90ms',
            }}
          >
            {BRAND_CONFIG.heroHeading}
          </h1>

          <p
            className="animate-hero-up mt-5 max-w-xl text-base leading-relaxed text-[#F5ECE0] sm:text-lg"
            style={{ animationDelay: '170ms' }}
          >
            {BRAND_CONFIG.heroDescription}
          </p>

          <div
            className="animate-hero-up mt-9 flex flex-wrap items-center gap-4"
            style={{ animationDelay: '250ms' }}
          >
            <a
              href="#menu"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#E2AD3B] px-7 py-3 text-sm font-semibold text-[#2C1A12] shadow-sm transition-colors duration-200 hover:bg-[#EFC25C] whitespace-nowrap"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href="#contact"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#FAF6F0]/45 bg-[#2C1A12]/40 px-7 py-3 text-sm font-semibold text-[#FAF6F0] backdrop-blur-xs transition-colors duration-200 hover:border-[#E2AD3B] hover:bg-[#FAF6F0]/15 whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Contact Us</span>
            </a>
          </div>
        </div>
      </div>

      {/* Subtle scroll cue */}
      <a
        href="#about"
        aria-label="Scroll to Meet Our Owner"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-medium tracking-wide text-[#F5ECE0]/80 transition-colors hover:text-[#E2AD3B] sm:inline-flex"
      >
        <span>Scroll to explore</span>
        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </section>
  );
}
