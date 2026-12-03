import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { formatIDR, type ProductCategory, type ServiceAddon, type ServiceItem } from '../types.ts';

interface PricingSectionProps {
  services: ServiceItem[];
  addons: ServiceAddon[];
  onSelectService: (category: ProductCategory, serviceId: string) => void;
}

const FILTER_TABS: Array<{ id: 'all' | ProductCategory; label: string }> = [
  { id: 'all', label: 'All Items' },
  { id: 'shoes', label: 'Sepatu (Shoes)' },
  { id: 'bag', label: 'Tas (Bags)' },
  { id: 'hat', label: 'Topi (Hats)' },
  { id: 'helmet', label: 'Helm (Helmets)' },
];

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  shoes: 'Sepatu · Shoes',
  bag: 'Tas · Bag',
  hat: 'Topi · Hat',
  helmet: 'Helm · Helmet',
};

export function PricingSection({ services, addons, onSelectService }: PricingSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | ProductCategory>('all');

  const filteredAddons =
    activeCategory === 'all' ? addons : addons.filter((a) => a.category === activeCategory);

  return (
    <section id="pricing" className="py-20 bg-[#FAF8F3]">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
              Pricing · Main Cleaning &amp; Additional Treatments
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D]"
              style={{ textWrap: 'balance' }}
            >
              Clear, transparent care rates
            </h2>
          </div>

          <p className="text-xs text-[#435670] max-w-sm leading-relaxed">
            Every order starts with the main cleaning rate for your item. Additional treatments can be
            added as needed.
          </p>
        </div>

        {/* Main Laundry Rates (4 Categories) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="flex flex-col justify-between rounded-3xl border border-[#10233D]/10 bg-white p-6"
            >
              <div>
                <span className="text-xs font-medium text-[#2E6BC6]">
                  {CATEGORY_LABELS[svc.category]}
                </span>
                <h3 className="font-display text-lg font-bold text-[#10233D] mt-1">{svc.name}</h3>
                <p className="text-xs text-[#435670] mt-2 leading-relaxed">{svc.description}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#10233D]/8">
                <div className="flex items-baseline justify-between mb-4">
                  <span className="font-display text-2xl font-bold text-[#10233D] tabular-nums">
                    {formatIDR(svc.price)}
                  </span>
                  <span className="text-xs text-[#435670]">{svc.duration_label}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectService(svc.category, svc.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2E6BC6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2356A3] transition-colors cursor-pointer"
                >
                  <span>Book {CATEGORY_LABELS[svc.category].split(' · ')[0]}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Additional Treatments */}
        <div className="rounded-3xl border border-[#10233D]/10 bg-white p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#10233D]/10">
            <div>
              <h3 className="font-display text-xl font-bold text-[#10233D]">
                Additional Price (Perawatan Tambahan)
              </h3>
              <p className="text-xs text-[#435670] mt-1">
                Optional extra treatments added outside the main cleaning rate
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF8F3] rounded-xl border border-[#10233D]/8">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === tab.id
                      ? 'bg-[#10233D] text-white'
                      : 'text-[#435670] hover:text-[#10233D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#10233D]/8">
            {filteredAddons.map((addon) => {
              const parentSvc = services.find((s) => s.category === addon.category);
              return (
                <div
                  key={addon.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-xs font-medium text-[#2E6BC6]">
                      {CATEGORY_LABELS[addon.category]}
                    </span>
                    <h4 className="font-display text-base font-bold text-[#10233D] mt-0.5">
                      {addon.name}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                    <span className="font-mono text-sm font-bold text-[#1F8A5B] tabular-nums">
                      +{formatIDR(addon.price)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectService(addon.category, parentSvc?.id || '')}
                      className="rounded-full border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#10233D] hover:bg-[#2E6BC6] hover:text-white hover:border-[#2E6BC6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Book with Add-on
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
