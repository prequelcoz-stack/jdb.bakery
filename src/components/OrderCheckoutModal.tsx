import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext';
import { useOrderCart } from '../context/OrderCartContext';
import { getWhatsAppUrl, MENU_ITEMS } from '../data/bakeryData';
import { placeCustomerOrder } from '../services/orderService';
import { formatOrderTotals, ORDER_CONSTRAINTS } from '../types/order';
import { type StoreProduct } from '../types/product';
import { WhatsAppIcon } from './BrandIcons';

export function FloatingOrderButton() {
  const { totalItems, setIsOpen, activeOrder, activeOrderStatus, toastText } = useOrderCart();

  const showTrack = totalItems === 0 && Boolean(activeOrder);

  return (
    <>
      {toastText && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#2C1A12] px-4 py-2.5 text-xs font-medium text-[#FAF6F0] shadow-xl sm:bottom-6"
        >
          {toastText}
        </div>
      )}

      {(totalItems > 0 || showTrack) && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-5 left-5 z-40 inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#2C1A12] px-5 py-3 text-sm font-semibold text-[#FAF6F0] shadow-[0_12px_28px_-8px_rgba(44,26,18,0.55)] transition-transform duration-200 hover:scale-105 hover:bg-[#43291D] sm:bottom-6 sm:left-6"
        >
          <ShoppingBag className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
          {totalItems > 0 ? (
            <span className="tabular-nums">Your Order ({totalItems})</span>
          ) : (
            <span>
              Track {activeOrder?.orderCode}
              {activeOrderStatus?.status === 'accepted'
                ? ' · Accepted'
                : activeOrderStatus?.status === 'declined'
                  ? ' · Declined'
                  : ' · Pending'}
            </span>
          )}
        </button>
      )}
    </>
  );
}

interface OrderCheckoutModalProps {
  products: StoreProduct[];
}

export function OrderCheckoutModal({ products }: OrderCheckoutModalProps) {
  const {
    items,
    isOpen,
    setIsOpen,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    storeSettings,
    activeOrder,
    activeOrderStatus,
    setActiveOrder,
  } = useOrderCart();
  const { getPrice, getImage } = useCustomization();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [note, setNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'cart' | 'tracking'>('cart');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setLocationError(null);
    setLocationNotice(null);
    setCartNotice(null);
    if (items.length === 0 && activeOrder) {
      setViewMode('tracking');
    } else {
      setViewMode('cart');
    }
  }, [isOpen, items.length, activeOrder]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setIsOpen]);

  if (!isOpen) return null;

  const totals = formatOrderTotals(items);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!storeSettings.isDelivering) {
      setErrorMsg(storeSettings.unavailableMessage);
      return;
    }

    setSubmitting(true);
    try {
      const result = await placeCustomerOrder({
        items,
        customerName,
        customerPhone,
        deliveryAddress,
        note,
      });
      setActiveOrder(result);
      clearCart();
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setNote('');
      setViewMode('tracking');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to place your order right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelCartAndReorder = () => {
    clearCart();
    setSearchQuery('');
    setErrorMsg(null);
    setLocationError(null);
    setLocationNotice(null);
    setCartNotice('Your cart was cancelled. Search below or browse the menu to order something else.');
    setViewMode('cart');
  };

  const handleUseCurrentLocation = () => {
    setLocationError(null);
    setLocationNotice(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Location access is not supported by your browser. Please type your address.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const lat = latitude.toFixed(6);
        const lon = longitude.toFixed(6);
        const mapLink = `https://maps.google.com/?q=${lat},${lon}`;

        try {
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 6000);
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`,
            {
              signal: controller.signal,
              headers: { Accept: 'application/json' },
            },
          );
          window.clearTimeout(timeoutId);

          if (response.ok) {
            const data = (await response.json()) as { display_name?: string };
            if (typeof data.display_name === 'string' && data.display_name.trim()) {
              const formatted = `${data.display_name.trim()} (${mapLink})`.slice(
                0,
                ORDER_CONSTRAINTS.ADDRESS_MAX,
              );
              setDeliveryAddress(formatted);
              setLocationNotice('Location added! Please verify your house number or landmark.');
              setLocating(false);
              return;
            }
          }
        } catch {
          // Fall back gracefully to GPS coordinates link
        }

        const fallback = `Current Location: ${mapLink}`.slice(0, ORDER_CONSTRAINTS.ADDRESS_MAX);
        setDeliveryAddress(fallback);
        setLocationNotice('GPS pin added! Please add your house number or landmark if needed.');
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError('Location permission was denied. Please allow access in your browser or enter your address manually.');
        } else if (err.code === err.TIMEOUT) {
          setLocationError('Location request timed out. Please try again or type your address.');
        } else {
          setLocationError('Could not detect your location. Please enter your address manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const statusVal = activeOrderStatus?.status ?? 'pending';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Order"
      onClick={() => setIsOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0F0A]/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DFCEB5] bg-[#FAF6F0] text-[#2C1A12] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E5D7C3] bg-[#FFFFFF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#9A6E1C]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">
              {viewMode === 'tracking' ? 'Order Status' : 'Place Your Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close order drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2D3BC] text-[#2C1A12] hover:bg-[#F1E8DA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {viewMode === 'tracking' && activeOrder ? (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F1E8DA]">
                {statusVal === 'accepted' ? (
                  <CheckCircle2 className="h-9 w-9 text-[#1D6B3B]" aria-hidden="true" />
                ) : statusVal === 'declined' ? (
                  <XCircle className="h-9 w-9 text-[#8C2D23]" aria-hidden="true" />
                ) : (
                  <Clock className="h-8 w-8 text-[#9A6E1C]" aria-hidden="true" />
                )}
              </div>

              <div>
                <p className="text-xs font-medium tracking-wide text-[#866957]">
                  Order Code · <span className="font-semibold tabular-nums text-[#2C1A12]">{activeOrder.orderCode}</span>
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-[#2C1A12]">
                  {statusVal === 'accepted'
                    ? 'Order Accepted!'
                    : statusVal === 'declined'
                      ? 'Order Declined'
                      : 'Waiting for Store Confirmation'}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6B4E3D]">
                  {statusVal === 'accepted'
                    ? 'JDB Bakery and Fruits Stall has accepted your order and will prepare it for delivery shortly.'
                    : statusVal === 'declined'
                      ? 'Sorry, we could not accept this order right now. Please message us on WhatsApp if you have any questions.'
                      : 'Your order details and address have been sent instantly to our team. This screen updates automatically as soon as they respond.'}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-4 text-left text-sm">
                <p className="text-xs font-medium text-[#866957]">Order Summary</p>
                <p className="mt-1 text-[#2C1A12]">{activeOrder.itemsSummary}</p>
                <div className="mt-3 flex items-center justify-between border-t border-[#F1E8DA] pt-2.5">
                  <span className="text-xs text-[#866957]">Estimated Total</span>
                  <span className="font-semibold tabular-nums text-[#2C1A12]">
                    {activeOrder.estimatedTotal}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <a
                  href={getWhatsAppUrl(
                    `Hello JDB Bakery and Fruits Stall! I placed order ${activeOrder.orderCode}: ${activeOrder.itemsSummary}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1E8E4C] px-5 py-2 text-sm font-semibold text-[#FFFFFF] hover:bg-[#197840]"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>Message on WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveOrder(null);
                    setSearchQuery('');
                    setCartNotice(null);
                    setLocationNotice(null);
                    setViewMode('cart');
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#C89020] bg-[#FAF6F0] px-4 py-2 text-sm font-medium text-[#2C1A12] hover:bg-[#F1E8DA]"
                >
                  <RotateCcw className="h-4 w-4 text-[#9A6E1C]" aria-hidden="true" />
                  <span>Order Something Else</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveOrder(null);
                    setIsOpen(false);
                  }}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[#D4BF9F] px-5 py-2 text-sm font-medium text-[#573A2B] hover:border-[#2C1A12]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitOrder} className="space-y-5">
              {!storeSettings.isDelivering && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#DFB99B] bg-[#FFF4E8] px-4 py-3 text-sm text-[#7A3F13]"
                >
                  <p className="font-semibold">Temporarily Not Delivering</p>
                  <p className="mt-0.5 text-xs">{storeSettings.unavailableMessage}</p>
                </div>
              )}

              {(() => {
                const catalog = [
                  ...products.map((p) => ({
                    id: `prod_${p.id}`,
                    title: p.title,
                    description: p.description,
                    priceLabel: p.price,
                    imageUrl: p.imageUrl,
                  })),
                  ...MENU_ITEMS.map((m) => ({
                    id: `menu_${m.id}`,
                    title: m.name,
                    description: 'Bakery Items',
                    priceLabel: getPrice(m.id).trim() || 'Price on request',
                    imageUrl: getImage(m.id) || m.defaultImage || null,
                  })),
                ];
                const q = searchQuery.trim().toLowerCase();
                const searchMatches = q
                  ? catalog.filter(
                      (c) =>
                        c.title.toLowerCase().includes(q) ||
                        c.description.toLowerCase().includes(q),
                    )
                  : catalog;

                const searchBox = (
                  <div className="space-y-2.5 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-3.5">
                    <label
                      htmlFor="order-product-search"
                      className="block text-xs font-semibold text-[#573A2B]"
                    >
                      Search &amp; Add Products
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#866957]"
                        aria-hidden="true"
                      />
                      <input
                        id="order-product-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search cakes, pastries, cupcakes, or uploaded items..."
                        className="min-h-[40px] w-full rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] pl-9 pr-9 py-2 text-sm text-[#2C1A12] placeholder:text-[#A48A76] focus:border-[#C89020]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear product search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#866957] hover:text-[#2C1A12]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {searchMatches.length === 0 ? (
                      <p className="py-2 text-center text-xs text-[#866957]">
                        No products match &ldquo;{searchQuery}&rdquo;.
                      </p>
                    ) : (
                      <div className="max-h-44 space-y-2 overflow-y-auto pr-0.5">
                        {searchMatches.map((entry) => {
                          const existing = items.find((i) => i.id === entry.id);
                          return (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-3 rounded-lg border border-[#EFE4D3] bg-[#FAF6F0] px-2.5 py-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {entry.imageUrl ? (
                                  <img
                                    src={entry.imageUrl}
                                    alt={entry.title}
                                    referrerPolicy="no-referrer"
                                    className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#E8DAC5]"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#E8DAC5] text-[#6B4E3D]">
                                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-[#2C1A12]">
                                    {entry.title}
                                  </p>
                                  <p className="text-xs tabular-nums text-[#866957]">
                                    {entry.priceLabel}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!storeSettings.isDelivering}
                                onClick={() =>
                                  addToCart({
                                    id: entry.id,
                                    title: entry.title,
                                    priceLabel: entry.priceLabel,
                                    imageUrl: entry.imageUrl,
                                  })
                                }
                                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md bg-[#2C1A12] px-3 py-1.5 text-xs font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:cursor-not-allowed disabled:bg-[#CBBBA8] whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5 text-[#E2AD3B]" aria-hidden="true" />
                                <span>
                                  {existing ? `Add (${existing.quantity})` : 'Add'}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );

                if (items.length === 0) {
                  return (
                    <div className="space-y-4">
                      {cartNotice && (
                        <p
                          role="status"
                          className="rounded-lg border border-[#E2D3BC] bg-[#FFF8EB] px-3.5 py-2.5 text-center text-xs font-medium text-[#6B4E3D]"
                        >
                          {cartNotice}
                        </p>
                      )}
                      <div className="pt-2 text-center">
                        <p className="font-display text-lg font-semibold text-[#2C1A12]">
                          Your order list is empty
                        </p>
                        <p className="mt-1 text-sm text-[#6B4E3D]">
                          Search below to add products directly to your cart, or browse the menu.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="mt-3 inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#2C1A12] transition-colors hover:border-[#2C1A12] hover:bg-[#F3EADF]"
                        >
                          Browse Full Menu
                        </button>
                      </div>
                      {searchBox}
                    </div>
                  );
                }

                return (
                <>
                  {/* Order Summary / Cart items */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#2C1A12]">
                        Order Summary
                      </h3>
                      <button
                        type="button"
                        onClick={handleCancelCartAndReorder}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6C7C2] bg-[#FDF5F4] px-3 py-1.5 text-xs font-semibold text-[#8C2D23] transition-colors hover:bg-[#8C2D23] hover:text-[#FFFFFF]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel Cart &amp; Reorder</span>
                      </button>
                    </div>
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E2D3BC] bg-[#FFFFFF] p-3"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-base font-semibold text-[#2C1A12] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs tabular-nums text-[#866957]">
                            {item.priceLabel || 'Price on request'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2D3BC] text-[#2C1A12] hover:bg-[#F1E8DA]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label={`Increase quantity of ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2D3BC] text-[#2C1A12] hover:bg-[#F1E8DA]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#866957] hover:bg-[#FDF0EE] hover:text-[#8C2D23]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between px-1 pt-1 text-sm">
                      <span className="text-[#6B4E3D]">Estimated Total</span>
                      <span className="font-semibold tabular-nums text-[#2C1A12]">
                        {totals.estimatedTotal}
                      </span>
                    </div>
                    {searchBox}
                  </div>

                  {/* Delivery details */}
                  <div className="space-y-3.5 border-t border-[#E5D7C3] pt-4">
                    <h3 className="font-display text-lg font-semibold text-[#2C1A12]">
                      Delivery Details
                    </h3>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="ord-name" className="block text-xs font-medium text-[#573A2B]">
                          Your Name
                        </label>
                        <input
                          id="ord-name"
                          type="text"
                          required
                          maxLength={ORDER_CONSTRAINTS.NAME_MAX}
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Full name"
                          className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3 py-2 text-sm text-[#2C1A12] focus:border-[#C89020]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ord-phone" className="block text-xs font-medium text-[#573A2B]">
                          Phone Number
                        </label>
                        <input
                          id="ord-phone"
                          type="tel"
                          required
                          maxLength={ORDER_CONSTRAINTS.PHONE_MAX}
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3 py-2 text-sm tabular-nums text-[#2C1A12] focus:border-[#C89020]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="ord-address" className="block text-xs font-medium text-[#573A2B]">
                          Delivery Address
                        </label>
                        <button
                          type="button"
                          onClick={handleUseCurrentLocation}
                          disabled={locating}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#D4BF9F] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#2C1A12] transition-colors hover:border-[#C89020] hover:bg-[#FFF8EB] disabled:opacity-60"
                        >
                          {locating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9A6E1C]" aria-hidden="true" />
                          ) : (
                            <LocateFixed className="h-3.5 w-3.5 text-[#9A6E1C]" aria-hidden="true" />
                          )}
                          <span>{locating ? 'Getting Location...' : 'Use My Location'}</span>
                        </button>
                      </div>
                      <textarea
                        id="ord-address"
                        rows={2}
                        required
                        maxLength={ORDER_CONSTRAINTS.ADDRESS_MAX}
                        value={deliveryAddress}
                        onChange={(e) => {
                          setDeliveryAddress(e.target.value);
                          if (locationError) setLocationError(null);
                        }}
                        placeholder="House no., street, landmark, area (or tap Use My Location)"
                        className="mt-1.5 w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3 py-2 text-sm text-[#2C1A12] focus:border-[#C89020]"
                      />
                      {locationError && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-[#8C2D23]">
                          {locationError}
                        </p>
                      )}
                      {locationNotice && !locationError && (
                        <p role="status" className="mt-1.5 text-xs font-medium text-[#1D6B3B]">
                          {locationNotice}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="ord-note" className="block text-xs font-medium text-[#573A2B]">
                        Special Note (Optional)
                      </label>
                      <input
                        id="ord-note"
                        type="text"
                        maxLength={ORDER_CONSTRAINTS.NOTE_MAX}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Message on cake or preferred delivery time"
                        className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3 py-2 text-sm text-[#2C1A12] focus:border-[#C89020]"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <p role="alert" className="rounded-lg bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#8C2D23]">
                      {errorMsg}
                    </p>
                  )}

                  <div className="space-y-2.5">
                    <button
                      type="submit"
                      disabled={submitting || !storeSettings.isDelivering}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#2C1A12] px-6 py-3 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:opacity-50"
                    >
                      {!storeSettings.isDelivering
                        ? 'Delivery Temporarily Paused'
                        : submitting
                          ? 'Sending Order...'
                          : `Confirm & Place Order (${totals.estimatedTotal})`}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelCartAndReorder}
                      disabled={submitting}
                      className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-5 py-2 text-xs font-semibold text-[#573A2B] transition-colors hover:border-[#8C2D23] hover:bg-[#FDF5F4] hover:text-[#8C2D23] disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancel Cart &amp; Reorder Something Else</span>
                    </button>
                  </div>
                </>
                );
              })()}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
