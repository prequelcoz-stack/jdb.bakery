import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { BRAND_CONFIG } from '../data/bakeryData';
import { useCustomization } from '../context/CustomizationContext';
import { Reveal } from './Reveal';
import { UploadSlot } from './UploadSlot';

export function OwnerSection() {
  const { ownerName, setOwnerName } = useCustomization();
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(ownerName);

  const commitName = () => {
    const cleaned = draftName.trim();
    setOwnerName(cleaned || BRAND_CONFIG.defaultOwnerName);
    setEditingName(false);
  };

  return (
    <section id="about" className="bg-[#FAF6F0] py-20 sm:py-28">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Owner Photograph Slot — intentionally NO fake generated portrait */}
          <Reveal className="lg:col-span-5">
            <div className="mx-auto max-w-md lg:max-w-none">
              <div className="rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-3 shadow-[0_18px_45px_-22px_rgba(44,26,18,0.25)]">
                <UploadSlot
                  slotId="owner"
                  label="DURGA RAO"
                  folderPath={BRAND_CONFIG.ownerPhotoPath}
                  aspectClass="aspect-[4/5]"
                  roundedClass="rounded-xl"
                  iconKind="owner"
                  subtitle="Replace with the owner's real portrait photo here or via public/images/owner.jpg."
                  alwaysShowUploadPrompt={true}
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

            {/* Editable Owner Name */}
            <div className="mt-8 border-t border-[#E5D7C3] pt-6">
              <p className="text-xs font-medium tracking-wide text-[#866957]">
                Proprietor · {BRAND_CONFIG.name}
              </p>

              {editingName ? (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitName();
                    }}
                    placeholder="Enter owner's name"
                    aria-label="Owner's name"
                    className="min-h-[42px] w-full max-w-xs rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3.5 py-2 font-display text-lg font-semibold text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                  />
                  <button
                    type="button"
                    onClick={commitName}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#2C1A12] px-4 py-2 text-sm font-medium text-[#FAF6F0] transition-colors hover:bg-[#43291D]"
                  >
                    <Check className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                    <span>Save Name</span>
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-3">
                  <p className="font-display text-2xl font-semibold text-[#2C1A12]">{ownerName}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(ownerName === BRAND_CONFIG.defaultOwnerName ? '' : ownerName);
                      setEditingName(true);
                    }}
                    aria-label="Edit owner's name"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5D7C3] bg-[#FFFFFF] text-[#6B4E3D] transition-colors hover:border-[#C89020] hover:text-[#2C1A12]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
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
