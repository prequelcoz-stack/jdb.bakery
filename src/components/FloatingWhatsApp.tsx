import { getWhatsAppUrl } from '../data/bakeryData';
import { WhatsAppIcon } from './BrandIcons';

export function FloatingWhatsApp() {
  return (
    <a
      href={getWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with JDB Bakery and Fruits Stall on WhatsApp"
      className="group fixed bottom-5 right-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#1E8E4C] text-[#FFFFFF] shadow-[0_10px_28px_-6px_rgba(30,142,76,0.55)] transition-transform duration-200 hover:scale-105 hover:bg-[#197840] sm:bottom-6 sm:right-6"
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[68px] hidden whitespace-nowrap rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-medium text-[#FAF6F0] opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100 sm:block"
      >
        Chat on WhatsApp
      </span>
    </a>
  );
}
