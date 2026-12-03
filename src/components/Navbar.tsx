import { Menu, X } from 'lucide-react';
import { useState } from 'react';

interface NavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Our Services' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'track-order', label: 'Track Order' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({ onNavigateSection, onOpenAdmin }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#10233D]/8 bg-[#FAF8F3]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          className="font-display text-xl font-extrabold tracking-tight text-[#10233D] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2E6BC6]"
        >
          PURE-FACT
        </button>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleLinkClick(link.id)}
              className="text-sm font-medium text-[#435670] hover:text-[#10233D] transition-colors duration-150 whitespace-nowrap shrink-0 border-b border-transparent hover:border-[#2E6BC6] py-1 cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('booking')}
            className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#2E6BC6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2356A3] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E6BC6]"
          >
            Book Now
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex lg:hidden items-center justify-center rounded-xl border border-[#10233D]/12 bg-white p-2.5 text-[#10233D] hover:bg-[#EAF2FB] transition-colors min-h-[44px] min-w-[44px]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#10233D]/8 bg-[#FAF8F3] px-6 py-5 space-y-3">
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLinkClick(link.id)}
                className="text-left py-2.5 text-base font-medium text-[#10233D] hover:text-[#2E6BC6] transition-colors"
              >
                {link.label}
              </button>
            ))}
          </div>
          <div className="pt-3 border-t border-[#10233D]/8 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => handleLinkClick('booking')}
              className="w-full rounded-full bg-[#2E6BC6] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2356A3] transition-colors"
            >
              Book Now
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAdmin();
              }}
              className="w-full rounded-full border border-[#10233D]/15 bg-white px-5 py-2.5 text-sm font-medium text-[#435670] hover:text-[#10233D] transition-colors"
            >
              Admin Dashboard
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
