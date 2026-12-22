import React, { useEffect, useRef, useState } from 'react';
import { Check, CloudUpload, ImagePlus, Trash2 } from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext';
import { BRAND_CONFIG, MENU_ITEMS } from '../data/bakeryData';
import {
  compressDataUrlForFirestore,
  compressSiteSlotFile,
  deleteSiteSlot,
  saveSiteSlot,
} from '../services/siteSlotService';
import { ADMIN_EMAIL } from '../types/product';
import {
  SITE_SLOT_CONSTRAINTS,
  SITE_SLOT_IDS,
  SITE_SLOT_META,
  type SiteSlotId,
} from '../types/siteSlot';

interface SitePhotosAdminTabProps {
  isVerifiedAdminUser: boolean;
}

export function SitePhotosAdminTab({ isVerifiedAdminUser }: SitePhotosAdminTabProps) {
  const { cloudSlots, getLocalImage, getLocalPrice } = useCustomization();

  const [draftImages, setDraftImages] = useState<Record<SiteSlotId, string>>({
    owner: '',
    cakes: '',
    pastries: '',
    cupcakes: '',
  });
  const [draftPrices, setDraftPrices] = useState<Record<SiteSlotId, string>>({
    owner: '',
    cakes: '',
    pastries: '',
    cupcakes: '',
  });
  const [draftOwnerName, setDraftOwnerName] = useState<string>(BRAND_CONFIG.defaultOwnerName);
  const [busySlot, setBusySlot] = useState<SiteSlotId | 'all' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileRefs = useRef<Partial<Record<SiteSlotId, HTMLInputElement | null>>>({});

  // Sync draft previews from cloud (preferred), localStorage, or bundled defaults
  useEffect(() => {
    const defaultFor = (id: SiteSlotId) =>
      id === 'owner'
        ? BRAND_CONFIG.ownerPhotoPath
        : MENU_ITEMS.find((m) => m.id === id)?.defaultImage || '';

    setDraftImages({
      owner: cloudSlots.owner?.imageUrl || getLocalImage('owner') || defaultFor('owner'),
      cakes: cloudSlots.cakes?.imageUrl || getLocalImage('cakes') || defaultFor('cakes'),
      pastries: cloudSlots.pastries?.imageUrl || getLocalImage('pastries') || defaultFor('pastries'),
      cupcakes: cloudSlots.cupcakes?.imageUrl || getLocalImage('cupcakes') || defaultFor('cupcakes'),
    });
    setDraftPrices({
      owner: '',
      cakes: cloudSlots.cakes?.price || getLocalPrice('cakes') || '',
      pastries: cloudSlots.pastries?.price || getLocalPrice('pastries') || '',
      cupcakes: cloudSlots.cupcakes?.price || getLocalPrice('cupcakes') || '',
    });
    setDraftOwnerName(cloudSlots.owner?.displayName?.trim() || BRAND_CONFIG.defaultOwnerName);
  }, [cloudSlots, getLocalImage, getLocalPrice]);

  const localOnlySlots = SITE_SLOT_IDS.filter((slotId) => {
    const localImg = getLocalImage(slotId);
    const cloudImg = cloudSlots[slotId]?.imageUrl?.trim();
    return Boolean(localImg && !cloudImg);
  });

  const handleChooseFile = async (slotId: SiteSlotId, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setNotice(null);
    setBusySlot(slotId);
    try {
      const compressed = await compressSiteSlotFile(file);
      setDraftImages((prev) => ({ ...prev, [slotId]: compressed }));
      if (isVerifiedAdminUser) {
        await saveSiteSlot({
          slotId,
          imageUrl: compressed,
          price: SITE_SLOT_META[slotId].showPrice ? draftPrices[slotId] : '',
          displayName:
            slotId === 'owner'
              ? draftOwnerName.trim() || BRAND_CONFIG.defaultOwnerName
              : undefined,
        });
        setNotice(`${SITE_SLOT_META[slotId].label} photo uploaded and live for everyone!`);
      } else {
        setNotice(`Photo ready. Sign in with Google (${ADMIN_EMAIL}) above, then tap Save to Website.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setBusySlot(null);
      e.target.value = '';
    }
  };

  const handleSaveSlot = async (slotId: SiteSlotId) => {
    if (!isVerifiedAdminUser) {
      setErrorMsg(`Please sign in with Google (${ADMIN_EMAIL}) above to publish photos to everyone.`);
      return;
    }
    setErrorMsg(null);
    setNotice(null);
    setBusySlot(slotId);
    try {
      const rawImg = draftImages[slotId].trim();
      const imageUrl = rawImg ? await compressDataUrlForFirestore(rawImg) : '';
      await saveSiteSlot({
        slotId,
        imageUrl,
        price: SITE_SLOT_META[slotId].showPrice ? draftPrices[slotId] : '',
        displayName:
          slotId === 'owner'
            ? draftOwnerName.trim() || BRAND_CONFIG.defaultOwnerName
            : undefined,
      });
      setNotice(`${SITE_SLOT_META[slotId].label} saved and now visible to everyone opening the link.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save homepage photo.');
    } finally {
      setBusySlot(null);
    }
  };

  const handleRemoveSlot = async (slotId: SiteSlotId) => {
    if (!isVerifiedAdminUser) {
      setErrorMsg(`Please sign in with Google (${ADMIN_EMAIL}) above to remove published photos.`);
      return;
    }
    setErrorMsg(null);
    setNotice(null);
    setBusySlot(slotId);
    try {
      await deleteSiteSlot(slotId);
      setDraftImages((prev) => ({ ...prev, [slotId]: '' }));
      setNotice(`${SITE_SLOT_META[slotId].label} cloud photo removed.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setBusySlot(null);
    }
  };

  const handlePublishAllLocalPhotos = async () => {
    if (!isVerifiedAdminUser) {
      setErrorMsg(`Please sign in with Google (${ADMIN_EMAIL}) above to publish your browser photos.`);
      return;
    }
    setErrorMsg(null);
    setNotice(null);
    setBusySlot('all');
    try {
      let publishedCount = 0;
      for (const slotId of localOnlySlots) {
        const localImg = getLocalImage(slotId);
        if (!localImg) continue;
        const compressed = await compressDataUrlForFirestore(localImg);
        await saveSiteSlot({
          slotId,
          imageUrl: compressed,
          price: SITE_SLOT_META[slotId].showPrice ? draftPrices[slotId] || getLocalPrice(slotId) : '',
          displayName:
            slotId === 'owner'
              ? draftOwnerName.trim() || BRAND_CONFIG.defaultOwnerName
              : undefined,
        });
        publishedCount += 1;
      }
      setNotice(
        `Published ${publishedCount} ${publishedCount === 1 ? 'photo' : 'photos'} to Firebase! Every visitor opening your link will see them now.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not sync browser photos to cloud.');
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-4">
        <h3 className="font-display text-lg font-bold text-[#2C1A12]">
          Owner Details &amp; Homepage Block Photos
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#6B4E3D]">
          Only signed-in admins can edit these details here. Changes are saved in Firebase Cloud so
          every customer sees your latest <span className="font-semibold text-[#2C1A12]">Owner Name</span>,{' '}
          <span className="font-semibold text-[#2C1A12]">Owner Photo</span>,{' '}
          <span className="font-semibold text-[#2C1A12]">Cakes</span>,{' '}
          <span className="font-semibold text-[#2C1A12]">Pastries</span>, and{' '}
          <span className="font-semibold text-[#2C1A12]">Cupcakes</span> blocks in read-only mode.
        </p>
      </div>

      {localOnlySlots.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#C89020] bg-[#FFF8EB] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#2C1A12]">
              Found {localOnlySlots.length} {localOnlySlots.length === 1 ? 'photo' : 'photos'} saved only in this browser
            </p>
            <p className="mt-0.5 text-xs text-[#6B4E3D]">
              Publish them now so other people opening the website link can see them too:{' '}
              <span className="font-medium text-[#2C1A12]">
                {localOnlySlots.map((id) => SITE_SLOT_META[id].label).join(', ')}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={busySlot !== null}
            onClick={() => void handlePublishAllLocalPhotos()}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2C1A12] px-4 py-2 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D] disabled:opacity-60 whitespace-nowrap"
          >
            <CloudUpload className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
            <span>
              {busySlot === 'all' ? 'Publishing...' : 'Publish All to Everyone'}
            </span>
          </button>
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#8C2D23]">
          {errorMsg}
        </p>
      )}
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-[#ECF6EF] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3B]">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SITE_SLOT_IDS.map((slotId) => {
          const meta = SITE_SLOT_META[slotId];
          const isCloudLive = Boolean(cloudSlots[slotId]?.imageUrl?.trim());
          const isLocalOnly = !isCloudLive && Boolean(getLocalImage(slotId));
          const preview = draftImages[slotId];
          const isBusy = busySlot === slotId || busySlot === 'all';

          return (
            <div
              key={slotId}
              className="flex flex-col rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-4 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-lg font-bold text-[#2C1A12]">{meta.label}</h4>
                  <p className="text-xs text-[#6B4E3D]">{meta.helper}</p>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-semibold ${
                    isCloudLive
                      ? 'text-[#1D6B3B]'
                      : isLocalOnly
                        ? 'text-[#B45309]'
                        : 'text-[#866957]'
                  }`}
                >
                  {isCloudLive
                    ? 'Live for Everyone'
                    : isLocalOnly
                      ? 'Browser Only'
                      : 'Not Set'}
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="h-24 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E2D3BC] bg-[#F3EADF] flex items-center justify-center">
                  {preview ? (
                    <img
                      src={preview}
                      alt={meta.label}
                      referrerPolicy="no-referrer"
                      style={{
                        objectPosition:
                          slotId === 'owner'
                            ? 'center top'
                            : MENU_ITEMS.find((m) => m.id === slotId)?.objectPosition || 'center center',
                      }}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-[#9A7B5F]" aria-hidden="true" />
                  )}
                </div>

                <div className="flex-1 space-y-2 min-w-0">
                  <input
                    ref={(el) => {
                      fileRefs.current[slotId] = el;
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleChooseFile(slotId, e)}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileRefs.current[slotId]?.click()}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-[#2C1A12] hover:border-[#2C1A12] disabled:opacity-60"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#9A6E1C]" aria-hidden="true" />
                    <span>{preview ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>

                  {slotId === 'owner' && (
                    <input
                      type="text"
                      value={draftOwnerName}
                      maxLength={SITE_SLOT_CONSTRAINTS.DISPLAY_NAME_MAX}
                      onChange={(e) => setDraftOwnerName(e.target.value)}
                      placeholder="Owner name (e.g. DURGA RAO)"
                      aria-label="Owner name"
                      className="min-h-[36px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                    />
                  )}

                  {meta.showPrice && (
                    <input
                      type="text"
                      value={draftPrices[slotId]}
                      maxLength={SITE_SLOT_CONSTRAINTS.PRICE_MAX}
                      onChange={(e) =>
                        setDraftPrices((prev) => ({ ...prev, [slotId]: e.target.value }))
                      }
                      placeholder="Price (e.g. ₹450)"
                      aria-label={`Price for ${meta.label}`}
                      className="min-h-[36px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3 py-1.5 text-xs tabular-nums text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                    />
                  )}
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#F1E8DA] pt-3">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSaveSlot(slotId)}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D] disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5 text-[#E2AD3B]" aria-hidden="true" />
                  <span>{busySlot === slotId ? 'Saving...' : 'Save to Website'}</span>
                </button>
                {isCloudLive && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRemoveSlot(slotId)}
                    aria-label={`Remove ${meta.label} cloud photo`}
                    className="inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E6C7C2] bg-[#FDF5F4] text-[#8C2D23] hover:bg-[#8C2D23] hover:text-[#FFFFFF] disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
