import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { formatIDR, type ProductCategory, type ServiceAddon, type ServiceItem } from '../types.ts';

interface ServicesSectionProps {
  services: ServiceItem[];
  addons: ServiceAddon[];
  onBookCategory: (category: ProductCategory, serviceId?: string) => void;
}

const CATEGORY_CARDS: Array<{
  category: ProductCategory;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  imageAlt: string;
}> = [
  {
    category: 'shoes',
    title: 'Shoes Cleaning',
    subtitle: 'Sepatu',
    description: 'Specialized cleaning and care for everyday shoes and sneakers.',
    image: '/src/assets/images/service_shoes_cleaning_1796300298922.jpg',
    imageAlt: 'Freshly cleaned white and soft-blue suede sneakers on travertine stone',
  },
  {
    category: 'bag',
    title: 'Bag Cleaning',
    subtitle: 'Tas',
    description: 'Cleaning and maintenance for everyday bags and personal accessories.',
    image: '/src/assets/images/service_bag_cleaning_1796300299395.jpg',
    imageAlt: 'Spotless canvas and tan leather commuter backpack in soft daylight',
  },
  {
    category: 'hat',
    title: 'Hat Cleaning',
    subtitle: 'Topi',
    description: 'Cleaning services to maintain the freshness and appearance of hats.',
    image: '/src/assets/images/service_hat_cleaning_1796300299085.jpg',
    imageAlt: 'Freshly reshaped navy blue and cream cotton twill baseball cap',
  },
  {
    category: 'helmet',
    title: 'Helmet Cleaning',
    subtitle: 'Helm',
    description: 'Cleaning and hygiene maintenance for frequently used helmets.',
    image: '/src/assets/images/service_helmet_cleaning_1796300298560.jpg',
    imageAlt: 'Matte off-white and soft-blue commuter helmet with clean visor',
  },
];

export function ServicesSection({ services, addons, onBookCategory }: ServicesSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section id="services" className="py-20 bg-white border-y border-[#10233D]/8">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
              Our Services · Four Specialized Categories
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D]"
              style={{ textWrap: 'balance' }}
            >
              Tailored care for the gear you carry every day
            </h2>
          </div>
          <p className="text-sm text-[#435670] max-w-md leading-relaxed">
            Start with our main cleaning service for each item, then add optional specialized treatments
            when your gear needs extra care.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {CATEGORY_CARDS.map((card) => {
            const categoryServices = services.filter((s) => s.category === card.category);
            const mainService = categoryServices[0] || null;
            const categoryAddons = addons.filter((a) => a.category === card.category);

            return (
              <article
                key={card.category}
                className="group flex flex-col overflow-hidden rounded-3xl border border-[#10233D]/10 bg-[#FAF8F3] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAF2FB]">
                  {!failedImages[card.category] ? (
                    <img
                      src={card.image}
                      alt={card.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [card.category]: true,
                        }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#EAF2FB] p-6 text-center">
                      <ShieldCheck className="h-8 w-8 text-[#2E6BC6] mb-2" />
                      <span className="font-display text-base font-semibold text-[#10233D]">{card.title}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-7">
                  <div>
                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <h3 className="font-display text-2xl font-bold text-[#10233D]">
                        {card.title}{' '}
                        <span
                          className={`text-base font-medium text-[#435670] ${
                            card.category === 'bag' || card.category === 'hat' ? 'block mt-0.5' : ''
                          }`}
                        >
                          ({card.subtitle})
                        </span>
                      </h3>
                      {mainService && (
                        <span className="font-mono text-base font-bold text-[#2E6BC6] tabular-nums whitespace-nowrap">
                          {formatIDR(mainService.price)}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-[#435670] leading-relaxed mb-5">{card.description}</p>

                    {categoryAddons.length > 0 && (
                      <div className="border-t border-[#10233D]/10 pt-4 space-y-2">
                        <p className="text-xs font-semibold text-[#435670]">
                          Optional Additional Treatments
                        </p>
                        {categoryAddons.map((addon) => (
                          <div key={addon.id} className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-[#10233D]">{addon.name}</span>
                            <span className="font-mono text-xs font-medium text-[#1F8A5B] tabular-nums whitespace-nowrap shrink-0">
                              +{formatIDR(addon.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#10233D]/10 flex items-center justify-between gap-4">
                    <span className="text-xs text-[#435670]">
                      {mainService ? `${mainService.duration_label} · Base Rate` : 'Standard Rate'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onBookCategory(card.category, mainService?.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#10233D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2E6BC6] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Book Now</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
