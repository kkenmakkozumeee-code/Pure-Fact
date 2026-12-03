import { Award, Check, Clock, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  formatIDR,
  ORDER_STATUS_STEPS,
  type LoyaltyLookupResult,
  type OrderRecord,
} from '../types.ts';

interface TrackOrderSectionProps {
  initialOrderId: string;
}

export function TrackOrderSection({ initialOrderId }: TrackOrderSectionProps) {
  const [orderQuery, setOrderQuery] = useState(initialOrderId);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);

  const [phoneQuery, setPhoneQuery] = useState('');
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  const [loyaltyError, setLoyaltyError] = useState<string | null>(null);
  const [loyaltyData, setLoyaltyData] = useState<LoyaltyLookupResult | null>(null);

  const fetchOrder = async (idToTrack: string) => {
    const clean = idToTrack.trim().toUpperCase();
    if (!clean) return;
    setLoadingOrder(true);
    setOrderError(null);
    try {
      const response = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`);
      const data = await response.json();
      if (!response.ok) {
        setTrackedOrder(null);
        setOrderError(data.error || 'Order ID not found.');
        return;
      }
      setTrackedOrder(data.order);
    } catch {
      setOrderError('Unable to reach the tracking server. Please try again.');
    } finally {
      setLoadingOrder(false);
    }
  };

  useEffect(() => {
    if (initialOrderId) {
      setOrderQuery(initialOrderId);
      void fetchOrder(initialOrderId);
    }
  }, [initialOrderId]);

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    void fetchOrder(orderQuery);
  };

  const handleLoyaltySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = phoneQuery.trim();
    if (!clean) return;
    setLoadingLoyalty(true);
    setLoyaltyError(null);
    try {
      const response = await fetch(`/api/loyalty/${encodeURIComponent(clean)}`);
      const data = await response.json();
      if (!response.ok) {
        setLoyaltyData(null);
        setLoyaltyError(data.error || 'Could not look up loyalty points.');
        return;
      }
      setLoyaltyData(data.loyalty);
    } catch {
      setLoyaltyError('Unable to fetch loyalty balance.');
    } finally {
      setLoadingLoyalty(false);
    }
  };

  const currentStepIndex = trackedOrder
    ? ORDER_STATUS_STEPS.findIndex((s) => s.key === trackedOrder.status)
    : -1;

  return (
    <section id="track-order" className="py-20 bg-white border-y border-[#10233D]/8">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Live 6-Stage Order Tracker */}
          <div className="lg:col-span-8">
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
              Order Tracking · Live Database Status
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D] mb-4"
              style={{ textWrap: 'balance' }}
            >
              Track your cleaning progress
            </h2>
            <p className="text-sm text-[#435670] mb-6 max-w-xl">
              Enter your unique Order ID (for example <span className="font-mono">PF-261203-A1B2</span>) to
              check real-time updates directly from our cleaning workbench.
            </p>

            <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3 mb-8">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#435670] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Enter your Order ID (e.g. PF-261203-XXXX)"
                  aria-label="Order ID"
                  className="w-full rounded-full border border-[#10233D]/15 bg-[#FAF8F3] pl-11 pr-4 py-3.5 text-sm font-mono text-[#10233D] placeholder:font-sans placeholder:text-[#435670]/60 focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingOrder}
                className="rounded-full bg-[#10233D] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#2E6BC6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loadingOrder ? 'Checking...' : 'Check Status'}
              </button>
            </form>

            {orderError && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                {orderError}
              </div>
            )}

            {trackedOrder ? (
              <div className="rounded-3xl border border-[#10233D]/10 bg-[#FAF8F3] p-6 sm:p-8 space-y-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#10233D]/10 pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#435670]">
                      <span className="font-mono font-semibold text-[#10233D]">{trackedOrder.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{trackedOrder.customer_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>In-Store Pickup</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#10233D] mt-1">
                      {trackedOrder.service_name} ({trackedOrder.quantity} item{trackedOrder.quantity > 1 ? 's' : ''})
                    </h3>
                    {trackedOrder.addons && trackedOrder.addons.length > 0 && (
                      <p className="text-xs text-[#1F8A5B] mt-1">
                        Additional Treatments: {trackedOrder.addons.map((a) => `${a.name} (+${formatIDR(a.price)})`).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-xs text-[#435670] block">
                      {trackedOrder.payment_status === 'paid' ? 'Paid Total' : 'Estimated Total'}
                    </span>
                    <span className="font-mono text-lg font-bold text-[#10233D] tabular-nums">
                      {formatIDR(trackedOrder.final_price ?? trackedOrder.estimated_total)}
                    </span>
                  </div>
                </div>

                {/* 6-Step Visual Progress Tracker */}
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ORDER_STATUS_STEPS.map((step, index) => {
                      const isDone = index < currentStepIndex || trackedOrder.status === 'completed';
                      const isCurrent = index === currentStepIndex && trackedOrder.status !== 'completed';
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl border p-4 transition-colors ${
                            isCurrent
                              ? 'border-[#2E6BC6] bg-[#EAF2FB]'
                              : isDone
                                ? 'border-[#1F8A5B]/30 bg-[#E9F7F0]/70'
                                : 'border-[#10233D]/8 bg-white opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono text-[11px] font-semibold text-[#435670] tabular-nums">
                              0{index + 1}
                            </span>
                            {isDone ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F8A5B]">
                                <Check className="h-3.5 w-3.5" />
                                Done
                              </span>
                            ) : isCurrent ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E6BC6]">
                                <Clock className="h-3.5 w-3.5" />
                                Current
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#435670]">Pending</span>
                            )}
                          </div>
                          <p className="font-display text-sm font-bold text-[#10233D]">{step.label}</p>
                          <p className="text-xs text-[#435670] mt-1 leading-snug">{step.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Status History Timeline */}
                {trackedOrder.history && trackedOrder.history.length > 0 && (
                  <div className="border-t border-[#10233D]/10 pt-5">
                    <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#435670] mb-3">
                      Status Activity Log
                    </h4>
                    <div className="space-y-2.5">
                      {trackedOrder.history.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#10233D]">
                              {ORDER_STATUS_STEPS.find((s) => s.key === item.status)?.label || item.status}
                            </span>
                            {item.note && <span className="text-[#435670] ml-2">— {item.note}</span>}
                          </div>
                          <span className="font-mono text-[#435670] tabular-nums shrink-0">
                            {new Date(item.changed_at).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              !orderError && (
                <div className="rounded-3xl border border-dashed border-[#10233D]/15 bg-[#FAF8F3]/60 p-8 text-center">
                  <p className="font-display text-base font-semibold text-[#10233D]">
                    Ready to look up your order
                  </p>
                  <p className="text-sm text-[#435670] mt-1">
                    Submit a booking above or enter an existing Order ID to inspect its 6-stage progress.
                  </p>
                </div>
              )
            )}
          </div>

          {/* Right: Customer Loyalty Points Card */}
          <div className="lg:col-span-4">
            <div className="rounded-3xl border border-[#10233D]/10 bg-[#EAF2FB]/60 p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#2E6BC6]">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#10233D]">PURE-FACT Loyalty</h3>
                  <p className="text-xs text-[#435670]">Simple points from every completed order</p>
                </div>
              </div>

              <p className="text-sm text-[#435670] leading-relaxed">
                Customers earn <strong className="text-[#10233D]">1 point per Rp 10.000</strong> once an
                order is completed and paid. Enter your WhatsApp number to check your recorded balance.
              </p>

              <form onSubmit={handleLoyaltySubmit} className="space-y-3">
                <input
                  type="tel"
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  placeholder="WhatsApp number (e.g. 0812...)"
                  aria-label="WhatsApp phone number for loyalty lookup"
                  className="w-full rounded-xl border border-[#10233D]/15 bg-white px-4 py-3 text-sm text-[#10233D] placeholder:text-[#435670]/60 focus:border-[#2E6BC6] focus:outline-none tabular-nums"
                />
                <button
                  type="submit"
                  disabled={loadingLoyalty}
                  className="w-full rounded-full bg-[#2E6BC6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2356A3] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loadingLoyalty ? 'Checking...' : 'Check Loyalty Points'}
                </button>
              </form>

              {loyaltyError && <p className="text-xs text-red-700">{loyaltyError}</p>}

              {loyaltyData && (
                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-4 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#435670]">Available Points</span>
                    <span className="font-display text-2xl font-bold text-[#1F8A5B] tabular-nums">
                      {loyaltyData.totalPoints} pts
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#435670] border-t border-[#10233D]/8 pt-2">
                    <span>Completed Orders: {loyaltyData.completedOrders}</span>
                    <span>Active: {loyaltyData.activeOrders}</span>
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
