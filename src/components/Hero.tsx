import { ArrowRight, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface HeroProps {
  promoNotice?: string;
  onBookNow: () => void;
  onExploreServices: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_purefact_care_1796300296458.jpg';

export function Hero({ promoNotice, onBookNow, onExploreServices }: HeroProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section id="home" className="pt-10 pb-16 lg:pt-14 lg:pb-24">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-4">
              Specialized Care · FEB UI &amp; Universitas Indonesia, Depok
            </p>

            <h1
              className="font-display font-bold tracking-tight text-[#10233D] leading-[1.08] mb-6"
              style={{ fontSize: 'clamp(2.35rem, 4.1vw, 3.65rem)', textWrap: 'balance' }}
            >
              Keep Your Essentials Fresh, Clean &amp; Ready.
            </h1>

            <p className="text-base sm:text-lg text-[#435670] leading-relaxed max-w-xl mb-8">
              Professional care for your everyday essentials. From sneakers and bags to hats and helmets,
              PURE-FACT makes cleaning simple, convenient, and hassle-free.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onBookNow}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#2E6BC6] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#2356A3] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E6BC6]"
              >
                <span>Book Your Cleaning</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onExploreServices}
                className="inline-flex items-center justify-center rounded-full border border-[#10233D]/15 bg-white px-7 py-3.5 text-sm font-semibold text-[#10233D] hover:bg-[#EAF2FB] hover:border-[#2E6BC6]/30 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Our Services
              </button>
            </div>

            {promoNotice && (
              <p className="mt-7 text-xs text-[#1F8A5B] font-medium">
                {promoNotice}
              </p>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] sm:min-h-[400px] lg:min-h-[480px] overflow-hidden rounded-3xl bg-[#DCE9F9] border border-[#10233D]/8">
              {!imgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Freshly cleaned sneakers, canvas tote bag, baseball cap, and commuter helmet cared for by PURE-FACT"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EAF2FB] to-[#FAF8F3] p-8 text-center">
                  <Sparkles className="h-10 w-10 text-[#2E6BC6] mb-3" />
                  <p className="font-display text-lg font-semibold text-[#10233D]">PURE-FACT Studio Care</p>
                  <p className="text-sm text-[#435670] mt-1">Shoes · Bags · Hats · Helmets</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero split */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#10233D]/10 pt-8">
          <div>
            <p className="font-display text-sm font-semibold text-[#10233D]">01. Shoes &amp; Sneakers</p>
            <p className="text-xs text-[#435670] mt-1">Material-safe upper, midsole &amp; insole care</p>
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-[#10233D]">02. Everyday Bags</p>
            <p className="text-xs text-[#435670] mt-1">Backpacks, totes &amp; leather trim conditioning</p>
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-[#10233D]">03. Caps &amp; Hats</p>
            <p className="text-xs text-[#435670] mt-1">Sweatband refresh &amp; shape-preserving dry</p>
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-[#10233D]">04. Commuter Helmets</p>
            <p className="text-xs text-[#435670] mt-1">Hygienic inner liner &amp; streak-free visor</p>
          </div>
        </div>
      </div>
    </section>
  );
}
