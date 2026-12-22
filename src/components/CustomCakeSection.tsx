import React, { useEffect, useRef, useState } from 'react';
import {
  CakeSlice,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  LocateFixed,
  PauseCircle,
  Trash2,
  XCircle,
} from 'lucide-react';
import { BRAND_CONFIG, getWhatsAppUrl } from '../data/bakeryData';
import { useOrderCart } from '../context/OrderCartContext';
import {
  compressReferenceImage,
  placeCustomCakeOrder,
  subscribeOrderStatus,
} from '../services/orderService';
import {
  ORDER_CONSTRAINTS,
  type OrderStatusSnapshot,
} from '../types/order';
import { WhatsAppIcon } from './BrandIcons';
import { Reveal } from './Reveal';

interface SubmittedCustomCake {
  orderId: string;
  orderCode: string;
  itemsSummary: string;
  referenceImageUrl: string;
  customerName: string;
}

export function CustomCakeSection() {
  const { storeSettings } = useOrderCart();

  const [customizations, setCustomizations] = useState('');
  const [weight, setWeight] = useState('');
  const [flavour, setFlavour] = useState('');
  const [neededDate, setNeededDate] = useState('');
  const [cakeMessage, setCakeMessage] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState<SubmittedCustomCake | null>(null);
  const [liveStatus, setLiveStatus] = useState<OrderStatusSnapshot | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!submitted?.orderId) {
      setLiveStatus(null);
      return;
    }
    const unsub = subscribeOrderStatus(
      submitted.orderId,
      (snap) => setLiveStatus(snap),
      () => {
        // Ignore transient status listener errors
      },
    );
    return unsub;
  }, [submitted?.orderId]);

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setCompressing(true);
    try {
      const compressed = await compressReferenceImage(file);
      setReferenceImageUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload cake reference photo.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleImageFile(file);
  };

  const handleUseLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice('Location access is not supported on this device. Please type your address.');
      return;
    }
    setLocating(true);
    setLocationNotice(null);
    setFormError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const fallbackCoords = `Location: ${lat.toFixed(5)}, ${lon.toFixed(5)} (https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)})`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`,
            { headers: { Accept: 'application/json' } },
          );
          if (res.ok) {
            const data = (await res.json()) as { display_name?: string };
            if (data.display_name && data.display_name.trim()) {
              setDeliveryAddress(data.display_name.trim().slice(0, ORDER_CONSTRAINTS.ADDRESS_MAX));
              setLocationNotice('Location filled in. Please add house/flat number or landmark if needed.');
              setLocating(false);
              return;
            }
          }
          setDeliveryAddress(fallbackCoords.slice(0, ORDER_CONSTRAINTS.ADDRESS_MAX));
          setLocationNotice('GPS coordinates added. Please add house/flat number or landmark if needed.');
        } catch {
          setDeliveryAddress(fallbackCoords.slice(0, ORDER_CONSTRAINTS.ADDRESS_MAX));
          setLocationNotice('GPS coordinates added. Please add house/flat number or landmark if needed.');
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationNotice('Location permission was denied. Please allow access or type your address.');
        } else {
          setLocationNotice('Could not detect your location right now. Please type your address.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeSettings.isDelivering) {
      setFormError(storeSettings.unavailableMessage);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const result = await placeCustomCakeOrder({
        customizations,
        weight,
        flavour,
        neededDate,
        cakeMessage,
        referenceImageUrl,
        customerName,
        customerPhone,
        deliveryAddress,
      });
      setSubmitted({
        orderId: result.orderId,
        orderCode: result.orderCode,
        itemsSummary: result.itemsSummary,
        referenceImageUrl,
        customerName: customerName.trim(),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send custom cake request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setLiveStatus(null);
    setCustomizations('');
    setWeight('');
    setFlavour('');
    setNeededDate('');
    setCakeMessage('');
    setReferenceImageUrl('');
    setFormError(null);
    setLocationNotice(null);
  };

  const currentStatus = liveStatus?.status ?? 'pending';

  return (
    <section id="custom-cake" className="bg-[#FAF6F0] py-20 sm:py-28">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid items-stretch gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Editorial Intro & Inspiration Photo */}
          <Reveal className="flex flex-col lg:col-span-5">
            <p className="text-sm font-medium tracking-wide text-[#9A6E1C]">Made to Order</p>
            <h2
              className="mt-2 font-display font-bold leading-tight text-[#2C1A12] text-balance"
              style={{ fontSize: 'clamp(2rem, 3.3vw, 2.85rem)' }}
            >
              Design Your Custom Cake
            </h2>
            <div className="mt-4 h-[2px] w-16 bg-[#C89020]" aria-hidden="true" />
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#573A2B] sm:text-lg">
              Planning a birthday, anniversary, or special celebration? Tell us every detail you
              want and upload a reference photo of the cake design—our baker receives it straight in
              the JDB Admin Portal.
            </p>

            <div className="mt-8 space-y-4 border-t border-[#E5D7C3] pt-6 text-sm text-[#43291D]">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-semibold tabular-nums text-[#9A6E1C]">
                  01.
                </span>
                <span>Type your preferred flavour, tiers, colours, theme, and writing.</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-semibold tabular-nums text-[#9A6E1C]">
                  02.
                </span>
                <span>Upload a photo of the cake style or inspiration you have in mind.</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-semibold tabular-nums text-[#9A6E1C]">
                  03.
                </span>
                <span>We review your request and confirm acceptance &amp; pricing right away.</span>
              </div>
            </div>

            <div className="mt-8 overflow-hidden rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-2.5 lg:mt-auto">
              <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F3EADF]">
                <img
                  src="/assets/aistudio/step_cake_34f565da.jpeg"
                  alt="Custom tiered heart cake freshly crafted at JDB Bakery"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: 'center 62%' }}
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="px-2 pb-1.5 pt-3 text-xs text-[#6B4E3D]">
                Hand-finished custom celebration cake by {BRAND_CONFIG.name}
              </p>
            </div>
          </Reveal>

          {/* Right Column: Interactive Custom Cake Request Form / Live Tracker */}
          <Reveal delayMs={80} className="lg:col-span-7">
            <div className="h-full rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-6 shadow-[0_18px_45px_-24px_rgba(44,26,18,0.22)] sm:p-8">
              {submitted ? (
                <div className="flex h-full flex-col justify-center space-y-6 py-4">
                  <div className="flex items-start gap-3.5">
                    {currentStatus === 'accepted' ? (
                      <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-[#1D6B3B]" aria-hidden="true" />
                    ) : currentStatus === 'declined' ? (
                      <XCircle className="mt-0.5 h-8 w-8 shrink-0 text-[#8C2D23]" aria-hidden="true" />
                    ) : (
                      <Clock className="mt-0.5 h-8 w-8 shrink-0 text-[#B45309]" aria-hidden="true" />
                    )}
                    <div>
                      <p className="text-xs font-medium tabular-nums text-[#866957]">
                        Request {submitted.orderCode}
                      </p>
                      <h3 className="mt-0.5 font-display text-2xl font-bold text-[#2C1A12]">
                        {currentStatus === 'accepted'
                          ? 'Custom Cake Request Accepted!'
                          : currentStatus === 'declined'
                            ? 'Request Could Not Be Accepted'
                            : 'Custom Cake Request Sent!'}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#573A2B]">
                        {currentStatus === 'accepted'
                          ? 'Great news! Our bakery has accepted your custom cake request and will contact you shortly to confirm the final price and timing.'
                          : currentStatus === 'declined'
                            ? 'Sorry, we could not take this custom cake order right now. Feel free to message us on WhatsApp to discuss alternatives.'
                            : 'Your customisation details and reference photo have been sent to our admin portal. Keep this page open for live confirmation.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 border-y border-[#F1E8DA] py-5 sm:flex-row sm:items-start">
                    {submitted.referenceImageUrl ? (
                      <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E2D3BC] bg-[#F3EADF]">
                        <img
                          src={submitted.referenceImageUrl}
                          alt="Your uploaded reference cake"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-[#F3EADF] text-[#9A7B5F]">
                        <CakeSlice className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-semibold text-[#2C1A12]">{submitted.customerName}</p>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed text-[#573A2B]">
                        {submitted.itemsSummary}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={getWhatsAppUrl(
                        `Hello JDB Bakery and Fruits Stall! I just submitted custom cake request ${submitted.orderCode} (${submitted.customerName}).`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1D7A43] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#176236] whitespace-nowrap"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      <span>Chat on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-5 py-2.5 text-sm font-semibold text-[#2C1A12] transition-colors hover:border-[#2C1A12] whitespace-nowrap"
                    >
                      Request Another Custom Cake
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#2C1A12]">
                      Custom Cake Details
                    </h3>
                    <p className="mt-1 text-sm text-[#6B4E3D]">
                      Share your design ideas below. Final pricing is confirmed after our baker
                      reviews your request.
                    </p>
                  </div>

                  {!storeSettings.isDelivering && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 rounded-xl border border-[#DFB99B] bg-[#FFF4E8] px-4 py-3 text-sm text-[#7A3F13]"
                    >
                      <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#6E350E]">Temporarily Not Accepting Orders</p>
                        <p className="mt-0.5 text-xs">{storeSettings.unavailableMessage}</p>
                      </div>
                    </div>
                  )}

                  {/* Customisations Textarea */}
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="custom-cake-details"
                        className="text-sm font-semibold text-[#2C1A12]"
                      >
                        Customisations you want <span className="text-[#8C2D23]">*</span>
                      </label>
                      <span className="text-xs tabular-nums text-[#866957]">
                        {customizations.length}/{ORDER_CONSTRAINTS.CUSTOM_DETAILS_MAX}
                      </span>
                    </div>
                    <textarea
                      id="custom-cake-details"
                      required
                      rows={4}
                      maxLength={ORDER_CONSTRAINTS.CUSTOM_DETAILS_MAX}
                      value={customizations}
                      onChange={(e) => setCustomizations(e.target.value)}
                      placeholder="Describe the design, theme, colours, frosting, layers, fillings, toppings, egg/eggless preference, or any special instructions..."
                      className="mt-1.5 w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-4 py-3 text-sm leading-relaxed text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                    />
                  </div>

                  {/* Quick Details Grid */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="custom-cake-weight"
                        className="text-xs font-semibold text-[#2C1A12]"
                      >
                        Weight / Size (optional)
                      </label>
                      <input
                        id="custom-cake-weight"
                        type="text"
                        maxLength={40}
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        placeholder="e.g. 1 kg, 2 kg, 3-tier"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="custom-cake-flavour"
                        className="text-xs font-semibold text-[#2C1A12]"
                      >
                        Flavour (optional)
                      </label>
                      <input
                        id="custom-cake-flavour"
                        type="text"
                        maxLength={60}
                        value={flavour}
                        onChange={(e) => setFlavour(e.target.value)}
                        placeholder="e.g. Chocolate Truffle, Red Velvet"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="custom-cake-date"
                        className="text-xs font-semibold text-[#2C1A12]"
                      >
                        Date Needed (optional)
                      </label>
                      <input
                        id="custom-cake-date"
                        type="date"
                        value={neededDate}
                        onChange={(e) => setNeededDate(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm tabular-nums text-[#2C1A12] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="custom-cake-message"
                        className="text-xs font-semibold text-[#2C1A12]"
                      >
                        Message on Cake (optional)
                      </label>
                      <input
                        id="custom-cake-message"
                        type="text"
                        maxLength={100}
                        value={cakeMessage}
                        onChange={(e) => setCakeMessage(e.target.value)}
                        placeholder="e.g. Happy Birthday Ananya"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                      />
                    </div>
                  </div>

                  {/* Reference Image Upload Block */}
                  <div>
                    <label className="text-sm font-semibold text-[#2C1A12]">
                      Upload Reference Cake Photo (optional)
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleImageFile(e.target.files?.[0])}
                      className="sr-only"
                      aria-label="Upload reference cake photo"
                    />

                    {referenceImageUrl ? (
                      <div className="mt-1.5 flex flex-col gap-4 rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] p-3.5 sm:flex-row sm:items-center">
                        <div className="h-28 w-36 shrink-0 overflow-hidden rounded-lg bg-[#EEDFCB]">
                          <img
                            src={referenceImageUrl}
                            alt="Uploaded reference cake preview"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <p className="text-sm font-medium text-[#2C1A12]">
                            Reference photo ready to send
                          </p>
                          <p className="text-xs text-[#6B4E3D]">
                            Optimized automatically so our baker receives it clearly.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={compressing}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4BF9F] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#2C1A12] transition-colors hover:border-[#2C1A12] whitespace-nowrap"
                            >
                              <ImagePlus className="h-3.5 w-3.5 text-[#9A6E1C]" aria-hidden="true" />
                              <span>Change Photo</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setReferenceImageUrl('')}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#8C2D23] transition-colors hover:bg-[#FDF0EE] whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        className={`mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
                          isDragging
                            ? 'border-[#C89020] bg-[#FFF8EB]'
                            : 'border-[#D8C5AA] bg-[#FAF6F0] hover:border-[#C89020] hover:bg-[#FDF9F3]'
                        }`}
                      >
                        {compressing ? (
                          <Loader2 className="h-7 w-7 animate-spin text-[#9A6E1C]" aria-hidden="true" />
                        ) : (
                          <ImagePlus className="h-7 w-7 text-[#9A6E1C]" aria-hidden="true" />
                        )}
                        <p className="mt-2.5 text-sm font-semibold text-[#2C1A12]">
                          {compressing ? 'Preparing your photo...' : 'Click to upload or drag a cake photo here'}
                        </p>
                        <p className="mt-1 text-xs text-[#6B4E3D]">
                          JPEG, PNG, or WebP · Sent privately to our bakery admin portal
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Customer Contact & Delivery */}
                  <div className="border-t border-[#F1E8DA] pt-5 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="custom-cake-name"
                          className="text-xs font-semibold text-[#2C1A12]"
                        >
                          Your Name <span className="text-[#8C2D23]">*</span>
                        </label>
                        <input
                          id="custom-cake-name"
                          type="text"
                          required
                          maxLength={ORDER_CONSTRAINTS.NAME_MAX}
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Full name"
                          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="custom-cake-phone"
                          className="text-xs font-semibold text-[#2C1A12]"
                        >
                          Phone Number <span className="text-[#8C2D23]">*</span>
                        </label>
                        <input
                          id="custom-cake-phone"
                          type="tel"
                          required
                          maxLength={ORDER_CONSTRAINTS.PHONE_MAX}
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2 text-sm tabular-nums text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="custom-cake-address"
                          className="text-xs font-semibold text-[#2C1A12]"
                        >
                          Delivery Address <span className="text-[#8C2D23]">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleUseLocation}
                          disabled={locating}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4BF9F] bg-[#FAF6F0] px-3 py-1 text-xs font-semibold text-[#2C1A12] transition-colors hover:border-[#C89020] disabled:opacity-60 whitespace-nowrap"
                        >
                          {locating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9A6E1C]" aria-hidden="true" />
                          ) : (
                            <LocateFixed className="h-3.5 w-3.5 text-[#9A6E1C]" aria-hidden="true" />
                          )}
                          <span>{locating ? 'Locating...' : 'Use My Location'}</span>
                        </button>
                      </div>
                      <textarea
                        id="custom-cake-address"
                        required
                        rows={2}
                        maxLength={ORDER_CONSTRAINTS.ADDRESS_MAX}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House/flat number, street, area, landmark"
                        className="mt-1.5 w-full rounded-xl border border-[#D8C5AA] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2C1A12] placeholder:text-[#9A806E] focus:border-[#C89020] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C89020]/20"
                      />
                      {locationNotice && (
                        <p className="mt-1.5 text-xs text-[#6B4E3D]" role="status">
                          {locationNotice}
                        </p>
                      )}
                    </div>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="rounded-xl bg-[#FDF0EE] px-4 py-3 text-xs font-medium text-[#8C2D23]"
                    >
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || compressing || !storeSettings.isDelivering}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2C1A12] px-6 py-3 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D] disabled:cursor-not-allowed disabled:bg-[#CBBBA8]"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-[#E2AD3B]" aria-hidden="true" />
                        <span>Sending Request...</span>
                      </>
                    ) : (
                      <>
                        <CakeSlice className="h-4 w-4 text-[#E2AD3B]" aria-hidden="true" />
                        <span>
                          {storeSettings.isDelivering
                            ? 'Send Custom Cake Request'
                            : 'Ordering Temporarily Paused'}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
