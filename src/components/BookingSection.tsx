import { Calendar, CheckCircle2, Copy, MessageCircle, Search, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  formatIDR,
  type OrderRecord,
  type ProductCategory,
  type ServiceAddon,
  type ServiceItem,
} from '../types.ts';

interface BookingSectionProps {
  services: ServiceItem[];
  addons: ServiceAddon[];
  preselectedCategory: ProductCategory;
  preselectedServiceId: string;
  onOrderCreated: (orderId: string) => void;
  onTrackOrder: (orderId: string) => void;
}

interface BookingResult {
  order: OrderRecord;
  whatsapp: {
    deliveryMode: 'cloud_api' | 'template_preview_manual';
    deliveryStatus: 'sent' | 'awaiting_api_config' | 'failed';
    confirmationMessage: string;
    customerClickToChatUrl: string;
    businessClickToChatUrl: string;
    cloudApiConfigured: boolean;
  };
}

const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> = [
  { value: 'shoes', label: 'Shoes (Sepatu)' },
  { value: 'bag', label: 'Bags (Tas)' },
  { value: 'hat', label: 'Hats (Topi)' },
  { value: 'helmet', label: 'Helmets (Helm)' },
];

const TIME_SLOTS = [
  '09:00 - 11:00 WIB',
  '11:00 - 13:00 WIB',
  '13:00 - 15:00 WIB',
  '15:00 - 17:00 WIB',
  '17:00 - 19:00 WIB',
];

function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function BookingSection({
  services,
  addons,
  preselectedCategory,
  preselectedServiceId,
  onOrderCreated,
  onTrackOrder,
}: BookingSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [category, setCategory] = useState<ProductCategory>(preselectedCategory);
  const [serviceId, setServiceId] = useState<string>(preselectedServiceId);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [dropoffDate, setDropoffDate] = useState<string>(getTodayDateISO());
  const [dropoffTime, setDropoffTime] = useState<string>(TIME_SLOTS[0]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<BookingResult | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const categoryServices = useMemo(
    () => services.filter((s) => s.category === category),
    [services, category],
  );

  const categoryAddons = useMemo(
    () => addons.filter((a) => a.category === category),
    [addons, category],
  );

  useEffect(() => {
    setCategory(preselectedCategory);
    setSelectedAddonIds([]);
  }, [preselectedCategory]);

  useEffect(() => {
    if (preselectedServiceId && services.some((s) => s.id === preselectedServiceId)) {
      setServiceId(preselectedServiceId);
      return;
    }
    const firstInCat = services.find((s) => s.category === category);
    if (firstInCat) {
      setServiceId(firstInCat.id);
    }
  }, [preselectedServiceId, category, services]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) || categoryServices[0] || null,
    [services, serviceId, categoryServices],
  );

  const selectedAddons = useMemo(
    () => categoryAddons.filter((a) => selectedAddonIds.includes(a.id)),
    [categoryAddons, selectedAddonIds],
  );

  const addonsPerItem = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const estimatedTotal = selectedService ? (selectedService.price + addonsPerItem) * quantity : 0;

  const handleCategoryChange = (nextCategory: ProductCategory) => {
    setCategory(nextCategory);
    setSelectedAddonIds([]);
    const first = services.find((s) => s.category === nextCategory);
    if (first) setServiceId(first.id);
  };

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedService) {
      setErrorMsg('Please select a cleaning service.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          whatsapp_phone: whatsappPhone,
          product_category: category,
          service_id: selectedService.id,
          addon_ids: selectedAddonIds,
          quantity,
          notes,
          dropoff_date: dropoffDate,
          dropoff_time: dropoffTime,
          fulfillment_method: 'drop-off',
          pickup_location: '',
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'Could not place booking. Please check your details.');
        return;
      }

      setResult(data);
      onOrderCreated(data.order.id);
    } catch {
      setErrorMsg('Network error while submitting your booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOrderId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleResetForNewOrder = () => {
    setResult(null);
    setNotes('');
    setQuantity(1);
    setSelectedAddonIds([]);
    setErrorMsg(null);
  };

  return (
    <section id="booking" className="py-20 bg-[#FAF8F3]">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Context & Summary Column */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
              Online Booking · Direct Database &amp; WhatsApp Sync
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D] mb-4"
              style={{ textWrap: 'balance' }}
            >
              Book your cleaning in under a minute
            </h2>
            <p className="text-sm sm:text-base text-[#435670] leading-relaxed mb-8">
              Every order is assigned a unique Order ID immediately, saved directly into our operations
              system, and paired with WhatsApp confirmation so you never need to re-type details in chat.
            </p>

            {/* Live Order Estimate Box */}
            <div className="rounded-3xl border border-[#10233D]/10 bg-[#EAF2FB]/70 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#10233D]/10 pb-3">
                <span className="font-display text-sm font-bold text-[#10233D]">
                  Live Order Estimate
                </span>
                <span className="text-xs text-[#435670]">Standard + Add-ons</span>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#435670]">Main Cleaning</span>
                  <span className="font-medium text-[#10233D] text-right">
                    {selectedService ? selectedService.name : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#435670]">Base Price</span>
                  <span className="font-mono text-[#10233D] tabular-nums">
                    {selectedService ? formatIDR(selectedService.price) : '—'}
                  </span>
                </div>

                {selectedAddons.length > 0 && (
                  <div className="pt-1 space-y-1 border-t border-[#10233D]/8">
                    {selectedAddons.map((addon) => (
                      <div key={addon.id} className="flex justify-between gap-4 text-xs">
                        <span className="text-[#435670]">+ {addon.name}</span>
                        <span className="font-mono text-[#1F8A5B] tabular-nums">
                          +{formatIDR(addon.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-between gap-4 pt-1">
                  <span className="text-[#435670]">Quantity</span>
                  <span className="font-mono text-[#10233D] tabular-nums">{quantity}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#435670]">Collection</span>
                  <span className="font-medium text-[#10233D]">
                    In-Store Drop-off &amp; Pickup
                  </span>
                </div>
              </div>

              <div className="border-t border-[#10233D]/10 pt-4 flex items-baseline justify-between">
                <span className="text-sm font-semibold text-[#10233D]">Estimated Total</span>
                <span className="font-display text-2xl font-bold text-[#2E6BC6] tabular-nums">
                  {formatIDR(estimatedTotal)}
                </span>
              </div>

              <p className="text-xs text-[#435670] leading-relaxed">
                Earn loyalty points automatically once your order is completed and paid (1 point per
                Rp 10.000).
              </p>
            </div>
          </div>

          {/* Right Form or Confirmation Column */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[#10233D]/10 bg-white p-6 sm:p-9">
              {!result ? (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="booking-name" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Customer Name *
                      </label>
                      <input
                        id="booking-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Nadia Putri"
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] placeholder:text-[#435670]/60 focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="booking-phone" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        WhatsApp Phone Number *
                      </label>
                      <input
                        id="booking-phone"
                        type="tel"
                        required
                        value={whatsappPhone}
                        onChange={(e) => setWhatsappPhone(e.target.value)}
                        placeholder="e.g. 081234567890"
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] placeholder:text-[#435670]/60 focus:border-[#2E6BC6] focus:bg-white focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="booking-category" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Product Category *
                      </label>
                      <select
                        id="booking-category"
                        value={category}
                        onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                      >
                        {CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="booking-service" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Main Cleaning Service *
                      </label>
                      <select
                        id="booking-service"
                        value={selectedService?.id || ''}
                        onChange={(e) => setServiceId(e.target.value)}
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                      >
                        {categoryServices.map((svc) => (
                          <option key={svc.id} value={svc.id}>
                            {svc.name} — {formatIDR(svc.price)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {categoryAddons.length > 0 && (
                    <div>
                      <span className="block text-xs font-semibold text-[#10233D] mb-2">
                        Additional Treatments (Optional · Added per item)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {categoryAddons.map((addon) => {
                          const checked = selectedAddonIds.includes(addon.id);
                          return (
                            <label
                              key={addon.id}
                              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#2E6BC6] bg-[#EAF2FB] text-[#10233D]'
                                  : 'border-[#10233D]/12 bg-[#FAF8F3] text-[#435670] hover:border-[#10233D]/25'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddon(addon.id)}
                                  className="h-4 w-4 accent-[#2E6BC6] rounded"
                                />
                                <span className="font-medium text-[#10233D] truncate">{addon.name}</span>
                              </span>
                              <span className="font-mono text-xs font-semibold text-[#1F8A5B] tabular-nums shrink-0">
                                +{formatIDR(addon.price)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div className="min-w-0">
                      <label htmlFor="booking-qty" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Quantity *
                      </label>
                      <input
                        id="booking-qty"
                        type="number"
                        min={1}
                        max={50}
                        required
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                        className="w-full min-w-0 box-border h-[46px] rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none tabular-nums"
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="booking-date" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Preferred Date *
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        required
                        min={getTodayDateISO()}
                        value={dropoffDate}
                        onChange={(e) => setDropoffDate(e.target.value)}
                        className="block w-full min-w-0 max-w-full box-border appearance-none h-[46px] rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none tabular-nums"
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="booking-time" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                        Preferred Time *
                      </label>
                      <select
                        id="booking-time"
                        value={dropoffTime}
                        onChange={(e) => setDropoffTime(e.target.value)}
                        className="w-full min-w-0 box-border h-[46px] rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="booking-notes" className="block text-xs font-semibold text-[#10233D] mb-1.5">
                      Special Notes About Item Condition
                    </label>
                    <textarea
                      id="booking-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Suede toe box stain, coffee spill on canvas lining, please preserve shape"
                      className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] placeholder:text-[#435670]/60 focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-[#435670]">
                      <Calendar className="h-4 w-4 text-[#2E6BC6] shrink-0" />
                      <span>Instant Order ID &amp; WhatsApp confirmation upon submit</span>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2E6BC6] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#2356A3] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>{submitting ? 'Submitting Order...' : 'Submit Booking'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F0] text-[#1F8A5B]">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#1F8A5B]">Booking Confirmed &amp; Saved</p>
                      <h3 className="font-display text-2xl font-bold text-[#10233D] mt-0.5">
                        Thank you, {result.order.customer_name}!
                      </h3>
                      <p className="text-sm text-[#435670] mt-1">
                        Your order is now visible in our operations dashboard. Save your Order ID below to
                        track cleaning progress anytime.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#10233D]/10 bg-[#FAF8F3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-[#435670]">Unique Order ID</span>
                      <p className="font-mono text-2xl font-bold text-[#10233D] tracking-tight tabular-nums">
                        {result.order.id}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyOrderId(result.order.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#10233D]/15 bg-white px-4 py-2 text-xs font-semibold text-[#10233D] hover:bg-[#EAF2FB] transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTrackOrder(result.order.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#10233D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E6BC6] transition-colors cursor-pointer"
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span>Track Order</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border-y border-[#10233D]/10 py-4">
                    <div>
                      <span className="text-xs text-[#435670] block">Service</span>
                      <span className="font-semibold text-[#10233D]">{result.order.service_name}</span>
                      {result.order.addons && result.order.addons.length > 0 && (
                        <span className="block text-xs text-[#1F8A5B] mt-0.5">
                          + {result.order.addons.map((a) => a.name).join(', ')}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-xs text-[#435670] block">Quantity</span>
                      <span className="font-mono font-semibold text-[#10233D] tabular-nums">
                        {result.order.quantity} item(s)
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-[#435670] block">Schedule</span>
                      <span className="font-medium text-[#10233D] tabular-nums">
                        {result.order.dropoff_date} · {result.order.dropoff_time}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-[#435670] block">Estimated Total</span>
                      <span className="font-mono font-bold text-[#2E6BC6] tabular-nums">
                        {formatIDR(result.order.estimated_total)}
                      </span>
                    </div>
                  </div>

                  {/* WhatsApp Business Status & Confirmation Message */}
                  <div className="rounded-2xl border border-[#2E6BC6]/20 bg-[#EAF2FB]/60 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#10233D]">
                        WhatsApp Business Notification
                      </span>
                      <span className="text-xs font-medium text-[#2E6BC6]">
                        {result.whatsapp.deliveryStatus === 'sent'
                          ? 'Automated message sent via WhatsApp Cloud API'
                          : 'Click-to-chat backup ready (Cloud API awaiting credentials)'}
                      </span>
                    </div>

                    <pre className="whitespace-pre-wrap rounded-xl bg-white border border-[#10233D]/8 p-3.5 font-sans text-xs text-[#10233D] leading-relaxed">
                      {result.whatsapp.confirmationMessage}
                    </pre>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <a
                        href={result.whatsapp.businessClickToChatUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#1F8A5B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#176E48] transition-colors"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Send Order Summary via WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleResetForNewOrder}
                        className="text-xs font-semibold text-[#2E6BC6] hover:underline cursor-pointer"
                      >
                        Place Another Booking
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
