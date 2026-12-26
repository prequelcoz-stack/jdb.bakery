import React, { useEffect, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LogOut,
  MapPin,
  PauseCircle,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Truck,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { playOrderAlertChime, unlockAlertAudio } from '../lib/alertSound';
import {
  disableBackgroundPushNotifications,
  enableBackgroundPushNotifications,
  getBackgroundPushStatus,
  isBackgroundPushSupported,
  isIOSNonStandalone,
  sendServerTestPush,
  showTestAdminNotification,
  type AdminNotificationPermission,
} from '../lib/adminNotifications';
import {
  deleteOrderRecord,
  saveStoreSettings,
  updateOrderStatus,
} from '../services/orderService';
import {
  compressProductImage,
  createStoreProduct,
  deleteStoreProduct,
  updateStoreProduct,
} from '../services/productService';
import {
  DEFAULT_UNAVAILABLE_MESSAGE,
  ORDER_CONSTRAINTS,
  type OrderStatusValue,
  type StoreOrder,
  type StoreSettings,
} from '../types/order';
import {
  ADMIN_EMAIL,
  PRODUCT_CONSTRAINTS,
  type StoreProduct,
  validateProductInput,
} from '../types/product';
import { getWhatsAppUrl } from '../data/bakeryData';
import { WhatsAppIcon } from './BrandIcons';
import { InstallAdminAppButton } from './InstallAdminAppButton';
import { JdebLogo } from './JdebLogo';
import { SitePhotosAdminTab } from './SitePhotosAdminTab';

interface AdminPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: StoreProduct[];
  orders: StoreOrder[];
  pendingOrderCount: number;
  storeSettings: StoreSettings;
  fbUser: User | null;
  fbAuthReady: boolean;
  isVerifiedAdminUser: boolean;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  notificationPermission: AdminNotificationPermission;
  setNotificationPermission: (permission: AdminNotificationPermission) => void;
  initialTab?: 'products' | 'orders' | 'delivery' | 'sitePhotos';
}

type AdminTab = 'products' | 'orders' | 'delivery' | 'sitePhotos';

interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
}

function formatOrderTime(ms: number): string {
  if (!ms) return 'Just now';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function AdminPortalModal({
  isOpen,
  onClose,
  products,
  orders,
  pendingOrderCount,
  storeSettings,
  fbUser,
  fbAuthReady,
  isVerifiedAdminUser,
  soundEnabled,
  setSoundEnabled,
  notificationsEnabled,
  setNotificationsEnabled,
  notificationPermission,
  setNotificationPermission,
  initialTab = 'products',
}: AdminPortalModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [statusLoading, setStatusLoading] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordFallback, setShowPasswordFallback] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [fbBusy, setFbBusy] = useState(false);

  // Product form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Orders state
  const [orderFilter, setOrderFilter] = useState<'all' | 'custom_cake' | OrderStatusValue>('pending');
  const [orderActionBusyId, setOrderActionBusyId] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);
  const [previewRefImage, setPreviewRefImage] = useState<{ url: string; code: string } | null>(null);

  // Background Web Push state
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushDeviceCount, setPushDeviceCount] = useState(0);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const pushSupported = isBackgroundPushSupported();
  const iosNeedsInstall = isIOSNonStandalone();

  // Delivery settings state
  const [draftDelivering, setDraftDelivering] = useState(storeSettings.isDelivering);
  const [draftUnavailableMsg, setDraftUnavailableMsg] = useState(storeSettings.unavailableMessage);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setDraftDelivering(storeSettings.isDelivering);
      setDraftUnavailableMsg(storeSettings.unavailableMessage || DEFAULT_UNAVAILABLE_MESSAGE);
    }
  }, [isOpen, initialTab, storeSettings.isDelivering, storeSettings.unavailableMessage]);

  // Check whether this phone is already subscribed for background push notifications
  useEffect(() => {
    if (!isOpen || activeTab !== 'orders' || !(isUnlocked || isVerifiedAdminUser)) return;
    let active = true;
    void getBackgroundPushStatus().then((status) => {
      if (!active) return;
      setNotificationPermission(status.permission);
      setPushSubscribed(status.subscribed);
      setPushDeviceCount(status.deviceCount);
    });
    return () => {
      active = false;
    };
  }, [isOpen, activeTab, isUnlocked, isVerifiedAdminUser, setNotificationPermission]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewRefImage) {
          setPreviewRefImage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, previewRefImage]);

  // Automatically restore persistent admin session across page refreshes
  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    fetch('/api/admin/session', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { valid?: boolean } | null) => {
        if (active && data?.valid) {
          setIsUnlocked(true);
        }
      })
      .catch(() => {
        // Ignore offline errors
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen || isUnlocked) return;
    let active = true;
    setStatusLoading(true);
    setAuthError(null);
    Promise.all([
      fetch('/api/admin/session', { credentials: 'include', cache: 'no-store' }).then((res) =>
        res.ok ? (res.json() as Promise<{ valid?: boolean }>) : null,
      ),
      fetch('/api/admin/status', { credentials: 'include', cache: 'no-store' }).then((res) =>
        res.ok ? (res.json() as Promise<AdminStatus>) : null,
      ),
    ])
      .then(([sessionData, statusData]) => {
        if (!active) return;
        if (sessionData?.valid) {
          setIsUnlocked(true);
          return;
        }
        if (statusData) {
          setAdminStatus(statusData);
        }
      })
      .catch(() => {
        if (active) {
          setAuthError('Unable to reach server verification. Please try again.');
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isUnlocked]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setPrice('');
    setImageUrl('');
    setFormError(null);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setVerifying(true);
    // Unlock audio context right on user gesture so incoming order chimes play cleanly
    void unlockAlertAudio();
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JDB-Admin',
        },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; needsSetup?: boolean };
      if (!res.ok || !data.ok) {
        if (data.needsSetup) {
          setAdminStatus({ configured: false, source: 'none' });
        }
        setAuthError(data.error || 'Incorrect admin password.');
        return;
      }
      setIsUnlocked(true);
      setPasswordInput('');
      setShowPassword(false);
    } catch {
      setAuthError('Could not verify password. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    void unlockAlertAudio();
    if (passwordInput.length < 6) {
      setAuthError('Please choose a password with at least 6 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setVerifying(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JDB-Admin',
        },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        alreadyConfigured?: boolean;
      };

      // If the password was already configured on the server, switch straight to login
      // and check whether the entered password already matches so the owner isn't blocked.
      if (res.status === 409 || data.alreadyConfigured) {
        setAdminStatus({ configured: true, source: 'claimed' });
        setConfirmPasswordInput('');
        const verifyRes = await fetch('/api/admin/verify', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'JDB-Admin',
          },
          body: JSON.stringify({ password: passwordInput }),
        });
        const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
        if (verifyRes.ok && verifyData.ok) {
          setIsUnlocked(true);
          setPasswordInput('');
          setShowPassword(false);
          return;
        }
        setAuthError(
          'An admin password is already set. Enter that existing password below to unlock the admin panel.',
        );
        return;
      }

      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Could not configure admin password.');
        return;
      }
      setIsUnlocked(true);
      setAdminStatus({ configured: true, source: 'claimed' });
      setPasswordInput('');
      setConfirmPasswordInput('');
      setShowPassword(false);
    } catch {
      setAuthError('Could not save password. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setAuthError(null);
    setFbBusy(true);
    void unlockAlertAudio();
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await signInWithPopup(auth, googleProvider);
      const signedEmail = cred.user.email?.toLowerCase() || '';
      if (!cred.user.emailVerified || signedEmail !== ADMIN_EMAIL.toLowerCase()) {
        setAuthError(
          `Signed in as ${cred.user.email || 'another account'}. Please sign in with ${ADMIN_EMAIL} to access the Admin Portal.`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      const friendly = msg.includes('popup-closed') ? 'Sign-in window was closed.' : msg;
      setFormError(friendly);
      setAuthError(friendly);
    } finally {
      setFbBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setCompressing(true);
    try {
      const compressed = await compressProductImage(file);
      setImageUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);

    if (!isVerifiedAdminUser) {
      setFormError(`Please sign in with Google using ${ADMIN_EMAIL} to save products to Firebase.`);
      return;
    }

    const payload = { title, description, price, imageUrl, published: true };
    const validationErr = validateProductInput(payload);
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateStoreProduct(editingId, payload);
        setFormNotice('Product updated and synced live.');
      } else {
        await createStoreProduct(payload);
        setFormNotice('Product uploaded and shown on the home screen.');
      }
      resetForm();
      window.setTimeout(() => setFormNotice(null), 3500);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save product. Please check permissions.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (product: StoreProduct) => {
    setActiveTab('products');
    setEditingId(product.id);
    setTitle(product.title);
    setDescription(product.description);
    setPrice(product.price);
    setImageUrl(product.imageUrl);
    setImageMode(product.imageUrl.startsWith('https://') ? 'url' : 'upload');
    setFormError(null);
    setFormNotice(null);
    setConfirmDeleteId(null);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!isVerifiedAdminUser) {
      setFormError(`Please sign in with Google using ${ADMIN_EMAIL} to delete products.`);
      return;
    }
    setDeletingId(productId);
    setFormError(null);
    try {
      await deleteStoreProduct(productId);
      if (editingId === productId) resetForm();
      setConfirmDeleteId(null);
      setFormNotice('Product removed from the website.');
      window.setTimeout(() => setFormNotice(null), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleOrderDecision = async (orderId: string, decision: 'accepted' | 'declined') => {
    if (!isVerifiedAdminUser) {
      setOrderFeedback(`Please sign in with Google (${ADMIN_EMAIL}) first.`);
      return;
    }
    setOrderActionBusyId(orderId);
    setOrderFeedback(null);
    try {
      await updateOrderStatus(orderId, decision);
      setOrderFeedback(
        decision === 'accepted'
          ? 'Order accepted! Customer screen updated instantly.'
          : 'Order declined. Customer screen updated instantly.',
      );
      window.setTimeout(() => setOrderFeedback(null), 3200);
    } catch (err) {
      setOrderFeedback(err instanceof Error ? err.message : 'Could not update order status.');
    } finally {
      setOrderActionBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!isVerifiedAdminUser) return;
    setOrderActionBusyId(orderId);
    try {
      await deleteOrderRecord(orderId);
      setOrderFeedback('Order removed from history.');
      window.setTimeout(() => setOrderFeedback(null), 2600);
    } catch (err) {
      setOrderFeedback(err instanceof Error ? err.message : 'Could not delete order.');
    } finally {
      setOrderActionBusyId(null);
    }
  };

  const handleSaveDeliverySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedAdminUser) {
      setSettingsNotice(`Please sign in with Google (${ADMIN_EMAIL}) to update delivery status.`);
      return;
    }
    setSavingSettings(true);
    setSettingsNotice(null);
    try {
      await saveStoreSettings({
        isDelivering: draftDelivering,
        unavailableMessage: draftUnavailableMsg.trim() || DEFAULT_UNAVAILABLE_MESSAGE,
      });
      setSettingsNotice(
        draftDelivering
          ? 'Delivery is now OPEN on the home screen.'
          : 'Delivery is now PAUSED — customers see "Temporarily Not Delivering".',
      );
      window.setTimeout(() => setSettingsNotice(null), 3800);
    } catch (err) {
      setSettingsNotice(err instanceof Error ? err.message : 'Could not update delivery settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleManualLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'JDB-Admin' },
      });
    } catch {
      // Clear local state regardless
    }
    try {
      await signOut(auth);
    } catch {
      // Ignore if not signed into Firebase
    }
    setIsUnlocked(false);
    resetForm();
    setConfirmDeleteId(null);
    setFormNotice(null);
    setAuthError(null);
  };

  const hasAccess = isUnlocked || isVerifiedAdminUser;

  const filteredOrders =
    orderFilter === 'all'
      ? orders
      : orderFilter === 'custom_cake'
        ? orders.filter((o) => o.orderType === 'custom_cake')
        : orders.filter((o) => o.status === orderFilter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="JDB Admin Portal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0F0A]/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DFCEB5] bg-[#FAF6F0] text-[#2C1A12] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#E5D7C3] bg-[#FFFFFF] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <JdebLogo variant="dark" size="sm" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold truncate">JDB Admin Portal</h2>
              <p className="text-xs text-[#866957]">
                Products · Live Orders · Delivery Status
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasAccess && <InstallAdminAppButton compact />}
            {hasAccess && (
              <button
                type="button"
                onClick={() => void handleManualLogout()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6C7C2] bg-[#FDF5F4] px-3 py-1.5 text-xs font-semibold text-[#8C2D23] transition-colors hover:bg-[#8C2D23] hover:text-[#FFFFFF] whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin portal"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2D3BC] text-[#2C1A12] transition-colors hover:bg-[#F1E8DA]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div ref={scrollRef} className="overflow-y-auto px-6 py-6">
          {!hasAccess ? (
            <div className="mx-auto max-w-sm py-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F1E8DA] text-[#9A6E1C]">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="mt-4 text-center">
                <h3 className="font-display text-2xl font-bold">Owner Admin Sign In</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B4E3D]">
                  Sign in directly with your Firebase Google account (
                  <span className="font-medium text-[#2C1A12]">{ADMIN_EMAIL}</span>). You stay
                  logged in until you manually tap <span className="font-medium text-[#2C1A12]">Log Out</span>.
                </p>
              </div>

              {/* Primary Direct Firebase Google Sign-In */}
              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  disabled={fbBusy || !fbAuthReady}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#2C1A12] px-5 py-2.5 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-60"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M3.7 7.6l3.2 2.3C7.8 7.5 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6c-3.6 0-6.8 2.1-8.3 5z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 21.4c2.5 0 4.6-.8 6.2-2.2l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.5 3.1 4.7 5.2 8.6 5.2z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21 12.3c0-.6-.1-1.1-.2-1.6H12v3.4h5.4c-.2 1.1-.9 2-1.9 2.7l2.9 2.4c1.7-1.6 2.6-3.9 2.6-6.9z"
                    />
                  </svg>
                  <span>
                    {!fbAuthReady
                      ? 'Checking Google Session...'
                      : fbBusy
                        ? 'Signing in...'
                        : fbUser && !isVerifiedAdminUser
                          ? 'Switch Google Account'
                          : 'Sign in with Google'}
                  </span>
                </button>

                {fbUser && !isVerifiedAdminUser && (
                  <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#8C2D23]">
                    Signed in as {fbUser.email || 'another account'}, which is not authorized. Please
                    switch to {ADMIN_EMAIL}.
                  </p>
                )}

                {authError && !showPasswordFallback && (
                  <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#8C2D23]">
                    {authError}
                  </p>
                )}

                <InstallAdminAppButton />
              </div>

              {/* Subtle Secondary Admin Password Option */}
              <div className="mt-6 border-t border-[#E5D7C3] pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordFallback((prev) => !prev);
                    setAuthError(null);
                  }}
                  className="text-xs font-medium text-[#6B4E3D] underline-offset-4 hover:text-[#2C1A12] hover:underline"
                >
                  {showPasswordFallback
                    ? 'Hide password login'
                    : 'Or sign in with admin password'}
                </button>
              </div>

              {showPasswordFallback && (statusLoading ? (
                <p className="mt-4 text-center text-sm text-[#6B4E3D]">Checking portal status...</p>
              ) : adminStatus?.configured === false ? (
                <form onSubmit={handleFirstRunSetup} className="mt-4 space-y-4">
                  <div className="text-center">
                    <h3 className="font-display text-2xl font-bold">Set Admin Password</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#6B4E3D]">
                      No server password is configured yet. Create your admin password now to unlock
                      this session. For permanent storage across restarts, add{' '}
                      <span className="font-semibold text-[#2C1A12]">ADMIN_PASSWORD</span> in
                      Settings &rarr; Secrets.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="admin-setup-pass" className="block text-xs font-medium text-[#573A2B]">
                      New Password
                    </label>
                    <input
                      id="admin-setup-pass"
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      placeholder="Enter admin password"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#2C1A12] focus:border-[#C89020]"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-setup-confirm" className="block text-xs font-medium text-[#573A2B]">
                      Confirm Password
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      placeholder="Re-enter password"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#2C1A12] focus:border-[#C89020]"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#8C2D23]">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={verifying}
                    className="flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#2C1A12] px-5 py-2.5 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-60"
                  >
                    {verifying ? 'Saving...' : 'Set Password & Enter'}
                  </button>

                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminStatus({ configured: true, source: 'claimed' });
                        setConfirmPasswordInput('');
                        setAuthError(null);
                      }}
                      className="text-xs font-medium text-[#9A6E1C] underline-offset-4 hover:underline"
                    >
                      Already have an admin password? Log in instead
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleUnlock} className="mt-5 space-y-4">
                  <div className="text-center">
                    <h3 className="font-display text-2xl font-bold">Enter Admin Password</h3>
                    <p className="mt-1.5 text-xs text-[#6B4E3D]">
                      Protected access for products, live orders, and delivery status.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="admin-password" className="block text-xs font-medium text-[#573A2B]">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        autoComplete="current-password"
                        autoFocus
                        required
                        placeholder="Enter admin password"
                        className="min-h-[44px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] py-2 pl-3.5 pr-11 text-sm text-[#2C1A12] focus:border-[#C89020]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#6B4E3D] hover:bg-[#F1E8DA] hover:text-[#2C1A12]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#8C2D23]">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={verifying}
                    className="flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#2C1A12] px-5 py-2.5 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-60"
                  >
                    {verifying ? 'Verifying...' : 'Unlock Admin Panel'}
                  </button>
                </form>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Firebase Auth Verification Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#866957]">Database Sync Status</p>
                  {!fbAuthReady ? (
                    <p className="mt-0.5 text-sm font-medium text-[#2C1A12]">Checking sign-in...</p>
                  ) : isVerifiedAdminUser ? (
                    <p className="mt-0.5 text-sm font-semibold text-[#1D6B3B]">
                      Connected as {fbUser?.email}
                    </p>
                  ) : fbUser ? (
                    <p className="mt-0.5 text-sm font-medium text-[#8C2D23]">
                      Signed in as {fbUser.email}. Please switch to {ADMIN_EMAIL}.
                    </p>
                  ) : (
                    <p className="mt-0.5 text-sm text-[#573A2B]">
                      Sign in with Google ({ADMIN_EMAIL}) to manage products, orders, and delivery status.
                    </p>
                  )}
                </div>

                {isVerifiedAdminUser ? (
                  <button
                    type="button"
                    onClick={() => void signOut(auth)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2D3BC] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#573A2B] transition-colors hover:border-[#2C1A12]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={fbBusy}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2C1A12] px-4 py-2 text-xs font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-60 whitespace-nowrap"
                  >
                    <span>{fbBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                )}
              </div>

              {/* Admin Tabs */}
              <div
                role="tablist"
                aria-label="Admin Portal Sections"
                className="flex flex-wrap items-center gap-2 border-b border-[#E5D7C3] pb-3"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'orders'}
                  onClick={() => setActiveTab('orders')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'orders'
                      ? 'bg-[#2C1A12] text-[#FAF6F0]'
                      : 'bg-[#FFFFFF] text-[#43291D] border border-[#E2D3BC] hover:bg-[#F1E8DA]'
                  }`}
                >
                  <Bell className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                  <span>Orders</span>
                  {pendingOrderCount > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B45309] px-1.5 text-[11px] font-bold tabular-nums text-[#FFFFFF]">
                      {pendingOrderCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'products'}
                  onClick={() => setActiveTab('products')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'products'
                      ? 'bg-[#2C1A12] text-[#FAF6F0]'
                      : 'bg-[#FFFFFF] text-[#43291D] border border-[#E2D3BC] hover:bg-[#F1E8DA]'
                  }`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Products ({products.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'sitePhotos'}
                  onClick={() => setActiveTab('sitePhotos')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'sitePhotos'
                      ? 'bg-[#2C1A12] text-[#FAF6F0]'
                      : 'bg-[#FFFFFF] text-[#43291D] border border-[#E2D3BC] hover:bg-[#F1E8DA]'
                  }`}
                >
                  <ImagePlus className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                  <span>Site Photos</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'delivery'}
                  onClick={() => setActiveTab('delivery')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'delivery'
                      ? 'bg-[#2C1A12] text-[#FAF6F0]'
                      : 'bg-[#FFFFFF] text-[#43291D] border border-[#E2D3BC] hover:bg-[#F1E8DA]'
                  }`}
                >
                  {storeSettings.isDelivering ? (
                    <Truck className="h-4 w-4 text-[#1D7A43]" aria-hidden="true" />
                  ) : (
                    <PauseCircle className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  )}
                  <span>
                    Delivery: {storeSettings.isDelivering ? 'Open' : 'Paused'}
                  </span>
                </button>
              </div>

              {activeTab === 'sitePhotos' && (
                <SitePhotosAdminTab isVerifiedAdminUser={isVerifiedAdminUser} />
              )}

              {/* TAB 1: LIVE ORDERS */}
              {activeTab === 'orders' && (
                <div className="space-y-5">
                  {/* Alert sound & device notification controls */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] px-4 py-3">
                      <div className="flex items-center gap-2.5 text-sm">
                        {soundEnabled ? (
                          <Bell
                            className={`h-4 w-4 ${
                              pendingOrderCount > 0
                                ? 'animate-bounce text-[#B45309]'
                                : 'text-[#1D6B3B]'
                            }`}
                            aria-hidden="true"
                          />
                        ) : (
                          <BellOff className="h-4 w-4 text-[#866957]" aria-hidden="true" />
                        )}
                        <div>
                          <span className="font-medium text-[#2C1A12]">
                            Order Alert Sound (Loud High-Tone): {soundEnabled ? 'On' : 'Muted'}
                          </span>
                          {soundEnabled && pendingOrderCount > 0 && (
                            <p className="text-xs font-medium text-[#B45309]">
                              Ringing continuously for {pendingOrderCount} pending{' '}
                              {pendingOrderCount === 1 ? 'order' : 'orders'} until accepted or declined
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void playOrderAlertChime()}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2D3BC] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#2C1A12] hover:border-[#C89020]"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Test Sound</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!soundEnabled) void unlockAlertAudio();
                            setSoundEnabled(!soundEnabled);
                          }}
                          className="inline-flex min-h-[34px] items-center rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D]"
                        >
                          {soundEnabled ? 'Mute' : 'Enable'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] px-4 py-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5 text-sm">
                        <BellRing
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            notificationPermission === 'granted' && pushSubscribed && notificationsEnabled
                              ? 'text-[#1D6B3B]'
                              : notificationPermission === 'denied'
                                ? 'text-[#8C2D23]'
                                : 'text-[#9A6E1C]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="font-medium text-[#2C1A12]">
                            Background Phone Notifications:{' '}
                            {notificationPermission === 'unsupported'
                              ? 'Not supported in this browser'
                              : notificationPermission === 'denied'
                                ? 'Blocked in phone/browser settings'
                                : pushSubscribed && notificationPermission === 'granted' && notificationsEnabled
                                  ? 'Active (works when closed)'
                                  : notificationPermission === 'granted' && !notificationsEnabled
                                    ? 'Paused'
                                    : 'Off'}
                          </span>
                          <p className="mt-0.5 text-xs text-[#6B4E3D]">
                            {notificationPermission === 'denied'
                              ? 'Open your phone or browser site settings, set Notifications to Allow, then return here.'
                              : iosNeedsInstall
                                ? 'On iPhone, install JDB Admin to your Home Screen first (Share → Add to Home Screen), then open it to enable background phone alerts.'
                                : pushSubscribed && notificationPermission === 'granted'
                                  ? `Sends order alerts straight to your phone notification panel even when the app is minimized or closed${
                                      pushDeviceCount > 0
                                        ? ` · ${pushDeviceCount} ${pushDeviceCount === 1 ? 'device' : 'devices'} connected`
                                        : ''
                                    }.`
                                  : 'Delivers incoming orders directly to your phone notification panel even when the app runs in the background or is closed.'}
                          </p>
                          {pushNotice && (
                            <p role="status" className="mt-1.5 text-xs font-medium text-[#1D6B3B]">
                              {pushNotice}
                            </p>
                          )}
                          {pushError && (
                            <p role="alert" className="mt-1.5 text-xs font-medium text-[#8C2D23]">
                              {pushError}
                            </p>
                          )}
                        </div>
                      </div>

                      {notificationPermission !== 'unsupported' && notificationPermission !== 'denied' && (
                        <div className="flex flex-wrap items-center gap-2">
                          {pushSubscribed && notificationPermission === 'granted' && notificationsEnabled ? (
                            <>
                              <button
                                type="button"
                                disabled={pushBusy}
                                onClick={async () => {
                                  setPushBusy(true);
                                  setPushNotice(null);
                                  setPushError(null);
                                  const res = await sendServerTestPush();
                                  setPushBusy(false);
                                  if (res.ok && res.sent > 0) {
                                    setPushNotice(
                                      `Test notification sent to ${res.sent} ${res.sent === 1 ? 'device' : 'devices'}. Check your notification panel.`,
                                    );
                                  } else if (res.ok && res.sent === 0) {
                                    // Fall back to local notification if server just restarted
                                    void showTestAdminNotification();
                                    setPushNotice('Test alert sent locally. Tap Turn Off and re-enable to refresh phone sync.');
                                  } else {
                                    setPushError(res.error || 'Could not send test push.');
                                  }
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2D3BC] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#2C1A12] hover:border-[#C89020] disabled:opacity-60"
                              >
                                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{pushBusy ? 'Sending...' : 'Test Phone Push'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={pushBusy}
                                onClick={async () => {
                                  setPushBusy(true);
                                  setPushNotice(null);
                                  setPushError(null);
                                  const next = await disableBackgroundPushNotifications();
                                  setPushSubscribed(next.subscribed);
                                  setPushDeviceCount(next.deviceCount);
                                  setNotificationsEnabled(false);
                                  setPushBusy(false);
                                }}
                                className="inline-flex min-h-[34px] items-center rounded-lg bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D] disabled:opacity-60"
                              >
                                Turn Off
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={pushBusy || (!pushSupported && iosNeedsInstall)}
                              onClick={async () => {
                                setPushBusy(true);
                                setPushNotice(null);
                                setPushError(null);
                                void unlockAlertAudio();
                                const next = await enableBackgroundPushNotifications();
                                setNotificationPermission(next.permission);
                                setPushSubscribed(next.subscribed);
                                setPushDeviceCount(next.deviceCount);
                                if (next.subscribed) {
                                  setNotificationsEnabled(true);
                                  const testRes = await sendServerTestPush();
                                  if (testRes.ok && testRes.sent > 0) {
                                    setPushNotice(
                                      'Enabled! A test alert was sent straight to your notification panel.',
                                    );
                                  } else {
                                    setPushNotice(
                                      'Background phone notifications are enabled on this device.',
                                    );
                                  }
                                } else if (next.error) {
                                  setPushError(next.error);
                                }
                                setPushBusy(false);
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#2C1A12] px-3.5 py-1.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#43291D] disabled:opacity-60"
                            >
                              <BellRing className="h-3.5 w-3.5 text-[#E2AD3B]" aria-hidden="true" />
                              <span>{pushBusy ? 'Enabling...' : 'Enable Background Push'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Filter tabs for order status & custom cakes */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(['pending', 'custom_cake', 'accepted', 'declined', 'all'] as const).map((statusKey) => {
                      const count =
                        statusKey === 'all'
                          ? orders.length
                          : statusKey === 'custom_cake'
                            ? orders.filter((o) => o.orderType === 'custom_cake').length
                            : orders.filter((o) => o.status === statusKey).length;
                      const label =
                        statusKey === 'pending'
                          ? 'Pending'
                          : statusKey === 'custom_cake'
                            ? 'Custom Cakes'
                            : statusKey === 'accepted'
                              ? 'Accepted'
                              : statusKey === 'declined'
                                ? 'Declined'
                                : 'All';
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setOrderFilter(statusKey)}
                          className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors tabular-nums whitespace-nowrap ${
                            orderFilter === statusKey
                              ? 'bg-[#2C1A12] text-[#FAF6F0]'
                              : 'bg-[#F1E8DA] text-[#43291D] hover:bg-[#E5D7C3]'
                          }`}
                        >
                          {label} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {orderFeedback && (
                    <p role="status" className="rounded-lg bg-[#ECF6EF] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3B]">
                      {orderFeedback}
                    </p>
                  )}

                  {!isVerifiedAdminUser ? (
                    <div className="rounded-xl border border-dashed border-[#D8C5AA] bg-[#FFFFFF]/70 px-6 py-10 text-center">
                      <p className="text-sm text-[#573A2B]">
                        Sign in with Google ({ADMIN_EMAIL}) above to view live customer orders and addresses.
                      </p>
                    </div>
                  ) : filteredOrders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D8C5AA] bg-[#FFFFFF]/70 px-6 py-10 text-center">
                      <p className="text-sm text-[#6B4E3D]">
                        No{' '}
                        {orderFilter === 'all'
                          ? ''
                          : orderFilter === 'custom_cake'
                            ? 'custom cake '
                            : `${orderFilter} `}
                        orders right now. New orders will chime instantly here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredOrders.map((order) => {
                        const busy = orderActionBusyId === order.id;
                        return (
                          <article
                            key={order.id}
                            className={`rounded-2xl border p-5 ${
                              order.status === 'pending'
                                ? 'border-[#C89020] bg-[#FFFDF8]'
                                : 'border-[#E2D3BC] bg-[#FFFFFF]'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-medium tabular-nums text-[#866957]">
                                  {order.orderCode} · {formatOrderTime(order.createdAtMs)}
                                  {order.orderType === 'custom_cake' ? ' · Custom Cake Request' : ''}
                                </p>
                                <h4 className="mt-0.5 font-display text-xl font-bold text-[#2C1A12]">
                                  {order.customerName}
                                </h4>
                              </div>
                              <span
                                className={`text-xs font-semibold ${
                                  order.status === 'accepted'
                                    ? 'text-[#1D6B3B]'
                                    : order.status === 'declined'
                                      ? 'text-[#8C2D23]'
                                      : 'text-[#B45309]'
                                }`}
                              >
                                {order.status === 'accepted'
                                  ? 'Accepted'
                                  : order.status === 'declined'
                                    ? 'Declined'
                                    : 'New Order · Pending'}
                              </span>
                            </div>

                            <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                              <div className="flex items-start gap-2 text-[#43291D]">
                                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6E1C]" aria-hidden="true" />
                                <a
                                  href={`tel:${order.customerPhone}`}
                                  className="font-medium tabular-nums hover:underline"
                                >
                                  {order.customerPhone}
                                </a>
                              </div>
                              <div className="flex items-start gap-2 text-[#43291D]">
                                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6E1C]" aria-hidden="true" />
                                <span>{order.deliveryAddress}</span>
                              </div>
                            </div>

                            <div className="mt-4 rounded-xl bg-[#FAF6F0] p-3.5 text-sm">
                              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
                                {order.referenceImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewRefImage({
                                        url: order.referenceImageUrl!,
                                        code: order.orderCode,
                                      })
                                    }
                                    aria-label={`View full-size reference cake photo for ${order.orderCode}`}
                                    className="group relative h-28 w-36 shrink-0 overflow-hidden rounded-lg border border-[#D8C5AA] bg-[#EEDFCB] text-left"
                                  >
                                    <img
                                      src={order.referenceImageUrl}
                                      alt={`Reference cake photo for ${order.orderCode}`}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                    />
                                    <span className="absolute inset-x-0 bottom-0 bg-[#2C1A12]/75 px-2 py-1 text-[11px] font-medium text-[#FAF6F0]">
                                      Tap to enlarge
                                    </span>
                                  </button>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-medium text-[#866957]">
                                    {order.orderType === 'custom_cake'
                                      ? 'Custom Cake Request Details'
                                      : `Ordered Items (${order.itemCount})`}
                                  </p>
                                  <p className="mt-1 whitespace-pre-line font-medium text-[#2C1A12]">
                                    {order.itemsSummary}
                                  </p>
                                  {order.note && (
                                    <p className="mt-2 text-xs text-[#6B4E3D]">
                                      {order.orderType === 'custom_cake' ? order.note : `Note: ${order.note}`}
                                    </p>
                                  )}
                                  <p className="mt-2 text-xs font-semibold tabular-nums text-[#9A6E1C]">
                                    Estimated Total: {order.estimatedTotal}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {order.status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleOrderDecision(order.id, 'accepted')}
                                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1D6B3B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#16552E] disabled:opacity-60"
                                    >
                                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                      <span>Accept Order</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleOrderDecision(order.id, 'declined')}
                                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#8C2D23] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#73231B] disabled:opacity-60"
                                    >
                                      <XCircle className="h-4 w-4" aria-hidden="true" />
                                      <span>Decline</span>
                                    </button>
                                  </>
                                )}
                                <a
                                  href={getWhatsAppUrl(
                                    `Hello ${order.customerName}, regarding your JDB Bakery order ${order.orderCode} (${order.status}).`,
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E2D3BC] bg-[#FAF6F0] px-3 py-2 text-xs font-medium text-[#2C1A12] hover:border-[#C89020]"
                                >
                                  <WhatsAppIcon className="h-3.5 w-3.5 text-[#1D7A43]" />
                                  <span>WhatsApp Customer</span>
                                </a>
                              </div>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteOrder(order.id)}
                                aria-label={`Delete order ${order.orderCode}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[#866957] hover:bg-[#FDF0EE] hover:text-[#8C2D23]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: PRODUCTS */}
              {activeTab === 'products' && (
                <div className="space-y-8">
                  <form
                    onSubmit={handleSubmitProduct}
                    className="rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-[#2C1A12]">
                        {editingId ? 'Edit Product' : 'Upload New Product'}
                      </h3>
                      {editingId && (
                        <button
                          type="button"
                          onClick={resetForm}
                          className="text-xs font-medium text-[#866957] underline-offset-2 hover:text-[#2C1A12] hover:underline"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#573A2B]">Product Image</span>
                        <div className="flex items-center gap-1 rounded-lg bg-[#F4ECE1] p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setImageMode('upload')}
                            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                              imageMode === 'upload'
                                ? 'bg-[#FFFFFF] text-[#2C1A12] shadow-xs'
                                : 'text-[#6B4E3D]'
                            }`}
                          >
                            Upload File
                          </button>
                          <button
                            type="button"
                            onClick={() => setImageMode('url')}
                            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                              imageMode === 'url'
                                ? 'bg-[#FFFFFF] text-[#2C1A12] shadow-xs'
                                : 'text-[#6B4E3D]'
                            }`}
                          >
                            Image URL
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-col gap-4 sm:flex-row sm:items-center">
                        <div className="relative h-28 w-36 shrink-0 overflow-hidden rounded-xl border border-[#E2D3BC] bg-[#F3EADF] flex items-center justify-center">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt="Product preview"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImagePlus className="h-7 w-7 text-[#9A7B5F]" aria-hidden="true" />
                          )}
                        </div>

                        <div className="flex-1 space-y-2">
                          {imageMode === 'upload' ? (
                            <>
                              <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleFileChange}
                                className="sr-only"
                              />
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={compressing}
                                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-4 py-2 text-xs font-semibold text-[#2C1A12] transition-colors hover:border-[#2C1A12] disabled:opacity-60"
                              >
                                <ImagePlus className="h-4 w-4 text-[#9A6E1C]" aria-hidden="true" />
                                <span>
                                  {compressing
                                    ? 'Optimizing image...'
                                    : imageUrl
                                      ? 'Change Image'
                                      : 'Choose Image'}
                                </span>
                              </button>
                              <p className="text-[11px] text-[#866957]">
                                JPEG, PNG, or WebP. Automatically optimized for fast home screen loading.
                              </p>
                            </>
                          ) : (
                            <input
                              type="url"
                              value={imageUrl.startsWith('data:') ? '' : imageUrl}
                              onChange={(e) => setImageUrl(e.target.value)}
                              placeholder="https://example.com/cake.jpg"
                              className="min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3 py-2 text-sm text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label htmlFor="prod-title" className="block text-xs font-medium text-[#573A2B]">
                          Product Title
                        </label>
                        <input
                          id="prod-title"
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          maxLength={PRODUCT_CONSTRAINTS.TITLE_MAX}
                          required
                          placeholder="e.g. Black Forest Cake"
                          className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3.5 py-2 text-sm text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                        />
                      </div>
                      <div>
                        <label htmlFor="prod-price" className="block text-xs font-medium text-[#573A2B]">
                          Price
                        </label>
                        <input
                          id="prod-price"
                          type="text"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          maxLength={PRODUCT_CONSTRAINTS.PRICE_MAX}
                          required
                          placeholder="e.g. ₹450"
                          className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3.5 py-2 text-sm tabular-nums text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="prod-desc" className="block text-xs font-medium text-[#573A2B]">
                        Description
                      </label>
                      <textarea
                        id="prod-desc"
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={PRODUCT_CONSTRAINTS.DESC_MAX}
                        placeholder="Short description of flavour, layers, or serving size"
                        className="mt-1.5 w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                      />
                    </div>

                    {formError && (
                      <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#8C2D23]">
                        {formError}
                      </p>
                    )}

                    {formNotice && (
                      <p role="status" className="flex items-center gap-2 rounded-lg bg-[#ECF6EF] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3B]">
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{formNotice}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={saving || compressing}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2C1A12] px-6 py-2.5 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-60"
                      >
                        {editingId ? <Check className="h-4 w-4 text-[#E2AD3B]" /> : <Plus className="h-4 w-4 text-[#E2AD3B]" />}
                        <span>
                          {saving
                            ? editingId
                              ? 'Updating...'
                              : 'Uploading...'
                            : editingId
                              ? 'Save Changes'
                              : 'Upload Product'}
                        </span>
                      </button>

                      {editingId && (
                        <button
                          type="button"
                          onClick={resetForm}
                          className="inline-flex min-h-[44px] items-center rounded-lg border border-[#D4BF9F] px-5 py-2.5 text-sm font-medium text-[#573A2B] hover:border-[#2C1A12] hover:text-[#2C1A12]"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div>
                    <div className="mb-4 flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-[#2C1A12]">
                        Uploaded Products
                      </h3>
                      <span className="text-xs font-medium tabular-nums text-[#866957]">
                        {products.length} {products.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    {products.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D8C5AA] bg-[#FFFFFF]/60 px-6 py-10 text-center">
                        <p className="text-sm text-[#6B4E3D]">
                          No products uploaded yet. Add your first product above to show it live on the home screen.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {products.map((product) => (
                          <div
                            key={product.id}
                            className="flex flex-col gap-3 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <img
                                src={product.imageUrl}
                                alt={product.title}
                                referrerPolicy="no-referrer"
                                className="h-16 w-20 shrink-0 rounded-lg object-cover bg-[#F3EADF]"
                              />
                              <div className="min-w-0">
                                <p className="font-display text-base font-semibold text-[#2C1A12] truncate">
                                  {product.title}
                                </p>
                                <p className="text-xs font-semibold tabular-nums text-[#9A6E1C]">
                                  {product.price}
                                </p>
                                {product.description && (
                                  <p className="mt-0.5 text-xs text-[#6B4E3D] line-clamp-1">
                                    {product.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {confirmDeleteId === product.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={deletingId === product.id}
                                    onClick={() => handleDeleteProduct(product.id)}
                                    className="inline-flex min-h-[36px] items-center rounded-lg bg-[#8C2D23] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#73231B] disabled:opacity-60"
                                  >
                                    {deletingId === product.id ? 'Deleting...' : 'Confirm Delete'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="inline-flex min-h-[36px] items-center rounded-lg border border-[#E2D3BC] px-3 py-1.5 text-xs font-medium text-[#573A2B]"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(product)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2D3BC] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#2C1A12] transition-colors hover:border-[#C89020]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(product.id)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6C7C2] bg-[#FDF5F4] px-3 py-1.5 text-xs font-medium text-[#8C2D23] transition-colors hover:bg-[#8C2D23] hover:text-[#FFFFFF]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Delete</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: DELIVERY STATUS */}
              {activeTab === 'delivery' && (
                <form
                  onSubmit={handleSaveDeliverySettings}
                  className="rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-6 space-y-6"
                >
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#2C1A12]">
                      Store Delivery Availability
                    </h3>
                    <p className="mt-1 text-sm text-[#6B4E3D]">
                      Pause delivery anytime if the kitchen is busy or temporarily closed. Customers on the home screen will see your status instantly.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setDraftDelivering(true)}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                        draftDelivering
                          ? 'border-[#1D6B3B] bg-[#ECF6EF]'
                          : 'border-[#E2D3BC] bg-[#FAF6F0] hover:border-[#2C1A12]'
                      }`}
                    >
                      <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#1D6B3B]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#2C1A12]">Delivering Now</p>
                        <p className="mt-0.5 text-xs text-[#573A2B]">
                          Customers can add items and place orders on the home screen.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraftDelivering(false)}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                        !draftDelivering
                          ? 'border-[#B45309] bg-[#FFF4E8]'
                          : 'border-[#E2D3BC] bg-[#FAF6F0] hover:border-[#2C1A12]'
                      }`}
                    >
                      <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#2C1A12]">Temporarily Not Delivering</p>
                        <p className="mt-0.5 text-xs text-[#573A2B]">
                          Disables online ordering and displays your notice banner live.
                        </p>
                      </div>
                    </button>
                  </div>

                  <div>
                    <label htmlFor="delivery-msg" className="block text-xs font-medium text-[#573A2B]">
                      Message shown when delivery is paused
                    </label>
                    <textarea
                      id="delivery-msg"
                      rows={3}
                      maxLength={ORDER_CONSTRAINTS.UNAVAILABLE_MSG_MAX}
                      value={draftUnavailableMsg}
                      onChange={(e) => setDraftUnavailableMsg(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2C1A12] focus:border-[#C89020]"
                    />
                  </div>

                  {settingsNotice && (
                    <p role="status" className="rounded-lg bg-[#ECF6EF] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3B]">
                      {settingsNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2C1A12] px-6 py-2.5 text-sm font-semibold text-[#FAF6F0] hover:bg-[#43291D] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                    <span>{savingSettings ? 'Saving Status...' : 'Save Delivery Status'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full-size reference cake photo viewer for admin inspection */}
      {previewRefImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Reference cake photo for ${previewRefImage.code}`}
          onClick={() => setPreviewRefImage(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#180E0A]/90 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#C89020]/50 bg-[#2C1A12] p-3"
          >
            <div className="mb-2 flex items-center justify-between px-2 text-sm text-[#FAF6F0]">
              <span className="font-medium tabular-nums">
                Reference Photo · {previewRefImage.code}
              </span>
              <button
                type="button"
                onClick={() => setPreviewRefImage(null)}
                aria-label="Close reference photo preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <img
              src={previewRefImage.url}
              alt={`Full-size reference cake photo for ${previewRefImage.code}`}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-full rounded-xl object-contain bg-[#FAF6F0]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
