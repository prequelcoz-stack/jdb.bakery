import { BRAND_CONFIG } from '../data/bakeryData';
import { useCustomization } from '../context/CustomizationContext';
import { Reveal } from './Reveal';
import { UploadSlot } from './UploadSlot';

export function OwnerSection() {
  const { ownerName } = useCustomization();

  return (
    <section id="about" className="bg-[#FAF6F0] py-20 sm:py-28">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Owner Photograph — strictly read-only on home screen; editable only inside Admin Portal */}
          <Reveal className="lg:col-span-5">
            <div className="mx-auto max-w-md lg:max-w-none">
              <div className="rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-3 shadow-[0_18px_45px_-22px_rgba(44,26,18,0.25)]">
                <UploadSlot
                  slotId="owner"
                  label={ownerName}
                  folderPath={BRAND_CONFIG.ownerPhotoPath}
                  fallbackImage={BRAND_CONFIG.ownerPhotoPath}
                  objectPosition="center top"
                  aspectClass="aspect-[4/5]"
                  roundedClass="rounded-xl"
                  iconKind="owner"
                  subtitle="Portrait coming soon"
                />
              </div>
            </div>
          </Reveal>

          {/* Owner Copy */}
          <Reveal delayMs={100} className="lg:col-span-7">
            <p className="text-sm font-medium tracking-wide text-[#9A6E1C]">About Us</p>
            <h2
              className="mt-2 font-display font-bold leading-tight text-[#2C1A12]"
              style={{ fontSize: 'clamp(2rem, 3.3vw, 2.85rem)' }}
            >
              {BRAND_CONFIG.ownerHeading}
            </h2>

            <div className="mt-4 h-[2px] w-16 bg-[#C89020]" aria-hidden="true" />

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#573A2B] sm:text-lg">
              {BRAND_CONFIG.ownerDescription}
            </p>

            {/* Read-only Owner Name (editable exclusively in Admin Portal) */}
            <div className="mt-8 border-t border-[#E5D7C3] pt-6">
              <p className="text-xs font-medium tracking-wide text-[#866957]">
                Proprietor · {BRAND_CONFIG.name}
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold text-[#2C1A12]">
                {ownerName}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#menu"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#2C1A12] px-6 py-2.5 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] whitespace-nowrap"
              >
                Explore Our Menu
              </a>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
