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
  setOwnerName: (name: string) => void;
  getPrice: (itemId: string) => string;
  setPrice: (itemId: string, price: string) => void;
  getImage: (slotId: string) => string | null;
  getLocalImage: (slotId: string) => string | null;
  getLocalPrice: (itemId: string) => string;
  cloudSlots: Partial<Record<SiteSlotId, SiteSlotRecord>>;
  uploadImage: (slotId: string, file: File) => Promise<void>;
  clearImage: (slotId: string) => void;
  resetAll: () => void;
  exportConfig: () => string;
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

function compressImageToDataUrl(file: File, maxDimension = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid image data.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Preserve transparency for PNG logos, otherwise JPEG saves localStorage space
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function CustomizationProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<StoredCustomizations>(() => readStorage());
  const [manifestFiles, setManifestFiles] = useState<Record<string, string>>({});
  const [cloudSlots, setCloudSlots] = useState<Partial<Record<SiteSlotId, SiteSlotRecord>>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => {
      setStatusMessage((current) => (current === message ? null : current));
    }, 3200);
  }, []);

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

  const persist = useCallback((next: StoredCustomizations) => {
    setData(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      showToast('Browser storage is full. Try smaller photos or drop files into public/images.');
    }
  }, [showToast]);

  const setOwnerName = useCallback(
    (name: string) => {
      persist({ ...data, ownerName: name });
    },
    [data, persist],
  );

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

  const setPrice = useCallback(
    (itemId: string, price: string) => {
      persist({
        ...data,
        prices: {
          ...data.prices,
          [itemId]: price,
        },
      });
    },
    [data, persist],
  );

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

  const uploadImage = useCallback(
    async (slotId: string, file: File) => {
      try {
        const maxSize = slotId === 'logo' ? 512 : 1100;
        const dataUrl = await compressImageToDataUrl(file, maxSize, 0.8);
        setData((prev) => {
          const next = {
            ...prev,
            images: { ...prev.images, [slotId]: dataUrl },
          };
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            showToast('Image updated and saved locally.');
          } catch {
            showToast('Image previewed, but browser storage is full.');
          }
          return next;
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to upload image.');
      }
    },
    [showToast],
  );

  const clearImage = useCallback(
    (slotId: string) => {
      setData((prev) => {
        const nextImages = { ...prev.images };
        delete nextImages[slotId];
        const next = { ...prev, images: nextImages };
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
      showToast('Reverted to default slot.');
    },
    [showToast],
  );

  const resetAll = useCallback(() => {
    const empty: StoredCustomizations = {
      ownerName: BRAND_CONFIG.defaultOwnerName,
      prices: {},
      images: {},
    };
    setData(empty);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast('All local customizations reset.');
  }, [showToast]);

  const exportConfig = useCallback(() => {
    return JSON.stringify(
      {
        ownerName: data.ownerName,
        prices: data.prices,
        uploadedSlots: Object.keys(data.images),
      },
      null,
      2,
    );
  }, [data]);

  return (
    <CustomizationContext.Provider
      value={{
        ownerName: data.ownerName,
        setOwnerName,
        getPrice,
        setPrice,
        getImage,
        getLocalImage,
        getLocalPrice,
        cloudSlots,
        uploadImage,
        clearImage,
        resetAll,
        exportConfig,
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
