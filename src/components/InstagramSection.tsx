import { ArrowUpRight } from 'lucide-react';
import { BRAND_CONFIG } from '../data/bakeryData';
import { InstagramIcon } from './BrandIcons';
import { Reveal } from './Reveal';

export function InstagramSection() {
  return (
    <section className="relative overflow-hidden bg-[#2C1A12] py-20 text-[#FAF6F0] sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#E2AD3B]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#C89020]/10 blur-3xl"
      />

      <div className="relative w-full px-5 text-center sm:px-8 lg:px-12 xl:px-16">
        <Reveal>
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2AD3B]/40 bg-[#43291D]/70 text-[#E2AD3B]">
            <InstagramIcon className="h-7 w-7" />
          </div>

          <h2
            className="mt-6 font-display font-bold leading-tight text-[#FFFFFF]"
            style={{ fontSize: 'clamp(2rem, 3.4vw, 2.75rem)' }}
          >
            Follow Us on Instagram
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#EEDFCB] sm:text-lg">
            Stay connected with our latest food updates, delicious creations, and special moments!
          </p>

          <p className="mt-3 text-sm font-medium tracking-wide text-[#E2AD3B]">
            @{BRAND_CONFIG.instagramHandle}
          </p>

          <div className="mt-8">
            <a
              href={BRAND_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-[#E2AD3B] px-7 py-3 text-sm font-semibold text-[#2C1A12] transition-colors duration-200 hover:bg-[#EFC25C] whitespace-nowrap"
            >
              <InstagramIcon className="h-5 w-5" />
              <span>Follow @{BRAND_CONFIG.instagramHandle}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
