import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BRAND_CONFIG } from '../data/bakeryData';
import { subscribePublicSiteSlots } from '../services/siteSlotService';
import { isSiteSlotId, type SiteSlotId, type SiteSlotRecord } from '../types/siteSlot';

const STORAGE_KEY = 'jdeb_bakery_customizations_v1';

interface StoredCustomizations {
  ownerName: string;
  prices: Record<string, string>;
  images: Record<string, string>;
}

interface ManifestData {
  files?: Record<string, string>;
}

interface CustomizationContextValue {
  ownerName: string;
  getPrice: (itemId: string) => string;
  getImage: (slotId: string) => string | null;
  getLocalImage: (slotId: string) => string | null;
  getLocalPrice: (itemId: string) => string;
  cloudSlots: Partial<Record<SiteSlotId, SiteSlotRecord>>;
  statusMessage: string | null;
}

const CustomizationContext = createContext<CustomizationContextValue | null>(null);

function readStorage(): StoredCustomizations {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ownerName: BRAND_CONFIG.defaultOwnerName, prices: {}, images: {} };
    }
    const parsed = JSON.parse(raw) as Partial<StoredCustomizations>;
    return {
      ownerName:
        typeof parsed.ownerName === 'string' &&
        parsed.ownerName.trim() &&
        parsed.ownerName.trim() !== 'Owner Name'
          ? parsed.ownerName
          : BRAND_CONFIG.defaultOwnerName,
      prices: parsed.prices && typeof parsed.prices === 'object' ? parsed.prices : {},
      images: parsed.images && typeof parsed.images === 'object' ? parsed.images : {},
    };
  } catch {
    return { ownerName: BRAND_CONFIG.defaultOwnerName, prices: {}, images: {} };
  }
}

export function CustomizationProvider({ children }: { children: React.ReactNode }) {
  const [data] = useState<StoredCustomizations>(() => readStorage());
  const [manifestFiles, setManifestFiles] = useState<Record<string, string>>({});
  const [cloudSlots, setCloudSlots] = useState<Partial<Record<SiteSlotId, SiteSlotRecord>>>({});
  const [statusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/images/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ManifestData | null) => {
        if (active && json?.files && typeof json.files === 'object') {
          setManifestFiles(json.files);
        }
      })
      .catch(() => {
        // Manifest is optional
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribePublicSiteSlots(
      (slots) => setCloudSlots(slots),
      () => {
        // Error details logged in handleFirestoreError
      },
    );
    return unsubscribe;
  }, []);

  // Public visitors always see the admin-published cloud owner name or the default constant.
  const ownerName =
    cloudSlots.owner?.displayName?.trim() || BRAND_CONFIG.defaultOwnerName;

  const getPrice = useCallback(
    (itemId: string) => {
      if (isSiteSlotId(itemId)) {
        const cloudPrice = cloudSlots[itemId]?.price?.trim();
        if (cloudPrice) return cloudPrice;
      }
      return data.prices[itemId] ?? '';
    },
    [cloudSlots, data.prices],
  );

  const getLocalPrice = useCallback((itemId: string) => data.prices[itemId] ?? '', [data.prices]);

  const getImage = useCallback(
    (slotId: string) => {
      if (isSiteSlotId(slotId)) {
        const cloudImage = cloudSlots[slotId]?.imageUrl?.trim();
        if (cloudImage) return cloudImage;
      }
      return data.images[slotId] || manifestFiles[slotId] || null;
    },
    [cloudSlots, data.images, manifestFiles],
  );

  const getLocalImage = useCallback(
    (slotId: string) => data.images[slotId] || null,
    [data.images],
  );

  return (
    <CustomizationContext.Provider
      value={{
        ownerName,
        getPrice,
        getImage,
        getLocalImage,
        getLocalPrice,
        cloudSlots,
        statusMessage,
      }}
    >
      {children}
    </CustomizationContext.Provider>
  );
}

export function useCustomization() {
  const ctx = useContext(CustomizationContext);
  if (!ctx) {
    throw new Error('useCustomization must be used within CustomizationProvider');
  }
  return ctx;
}
