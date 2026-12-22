import { ArrowUpRight, MapPin } from 'lucide-react';
import { BRAND_CONFIG, getWhatsAppUrl } from '../data/bakeryData';
import { InstagramIcon, WhatsAppIcon } from './BrandIcons';
import { Reveal } from './Reveal';

export function ContactSection() {
  const whatsappUrl = getWhatsAppUrl();

  return (
    <section id="contact" className="bg-[#F3EADF] py-20 sm:py-28">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium tracking-wide text-[#9A6E1C]">Contact Us</p>
            <h2
              className="mt-2 font-display font-bold leading-tight text-[#2C1A12]"
              style={{ fontSize: 'clamp(2rem, 3.4vw, 2.85rem)' }}
            >
              Visit or Reach Out Anytime
            </h2>
            <p className="mt-3 text-base text-[#573A2B] sm:text-lg">
              {BRAND_CONFIG.name} · {BRAND_CONFIG.whatsappNumberDisplay} · @{BRAND_CONFIG.instagramHandle}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Card 1: WhatsApp Us */}
          <Reveal delayMs={0}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex h-full flex-col rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#C89020] hover:shadow-[0_18px_36px_-22px_rgba(44,26,18,0.28)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4ECE1] text-[#1D7A43] transition-colors group-hover:bg-[#1D7A43] group-hover:text-[#FFFFFF]">
                <WhatsAppIcon className="h-6 w-6" />
              </div>
              <h3 className="mt-6 font-display text-2xl font-bold text-[#2C1A12]">WhatsApp Us</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B4E3D]">
                Chat directly with us to check today&apos;s fresh bakes, fruits, and food availability.
              </p>
              <p className="mt-4 text-base font-semibold tabular-nums text-[#2C1A12]">
                {BRAND_CONFIG.whatsappNumberDisplay}
              </p>
              <div className="mt-auto pt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#9A6E1C] group-hover:text-[#2C1A12]">
                <span>Start Chat</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </div>
            </a>
          </Reveal>

          {/* Card 2: Follow on Instagram */}
          <Reveal delayMs={80}>
            <a
              href={BRAND_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex h-full flex-col rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#C89020] hover:shadow-[0_18px_36px_-22px_rgba(44,26,18,0.28)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4ECE1] text-[#A23B67] transition-colors group-hover:bg-[#A23B67] group-hover:text-[#FFFFFF]">
                <InstagramIcon className="h-6 w-6" />
              </div>
              <h3 className="mt-6 font-display text-2xl font-bold text-[#2C1A12]">
                Follow on Instagram
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B4E3D]">
                See our latest cakes, fresh fruit platters, snacks, and daily updates.
              </p>
              <p className="mt-4 text-base font-semibold text-[#2C1A12]">
                @{BRAND_CONFIG.instagramHandle}
              </p>
              <div className="mt-auto pt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#9A6E1C] group-hover:text-[#2C1A12]">
                <span>Open Instagram</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </div>
            </a>
          </Reveal>

          {/* Card 3: Find Our Location */}
          <Reveal delayMs={160}>
            <a
              href={BRAND_CONFIG.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex h-full flex-col rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#C89020] hover:shadow-[0_18px_36px_-22px_rgba(44,26,18,0.28)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4ECE1] text-[#C89020] transition-colors group-hover:bg-[#2C1A12] group-hover:text-[#E2AD3B]">
                <MapPin className="h-6 w-6" />
              </div>
              <h3 className="mt-6 font-display text-2xl font-bold text-[#2C1A12]">
                Find Our Location
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B4E3D]">
                Open Google Maps for direct directions to {BRAND_CONFIG.name}.
              </p>
              <p className="mt-4 text-base font-semibold text-[#2C1A12]">Google Maps Directions</p>
              <div className="mt-auto pt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#9A6E1C] group-hover:text-[#2C1A12]">
                <span>Visit Our Store</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </div>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
