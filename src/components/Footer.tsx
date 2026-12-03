import { Clock, Instagram, Lock, MapPin, MessageCircle } from 'lucide-react';
import type { BusinessSettings } from '../types.ts';

interface FooterProps {
  settings: BusinessSettings;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

export function Footer({ settings, onNavigateSection, onOpenAdmin }: FooterProps) {
  const cleanWaPhone = settings.whatsapp_business_number.replace(/\D/g, '');
  const waHref = `https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(
    'Hello PURE-FACT! I would like to ask about your cleaning services around FEB UI.',
  )}`;

  return (
    <footer id="contact" className="bg-[#10233D] text-white pt-16 pb-10">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/12">
          <div className="md:col-span-4 space-y-4">
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              PURE-FACT
            </span>
            <p className="text-sm text-white/75 leading-relaxed max-w-sm">
              Specialized care for shoes, bags, hats, and helmets—built for students, lecturers,
              campus staff, and residents around FEB UI, Universitas Indonesia, Depok.
            </p>
            {settings.is_placeholder_contact && (
              <p className="text-xs text-[#9CC2F5]">
                Contact details below are configurable placeholders editable by the admin.
              </p>
            )}
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">Cleaning Categories</h3>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('services')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Shoes Cleaning
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('services')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Bag Cleaning
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('services')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Hat Cleaning
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('services')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Helmet Cleaning
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-5 space-y-3.5">
            <h3 className="font-display text-sm font-bold text-white">Contact &amp; Location</h3>
            <div className="space-y-3 text-sm text-white/80">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2.5 hover:text-white transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#7BD9A8] shrink-0 mt-0.5" />
                <span>
                  WhatsApp Business: <span className="font-mono">+{cleanWaPhone}</span>
                </span>
              </a>

              <div className="flex items-start gap-2.5">
                <Instagram className="h-4 w-4 text-[#9CC2F5] shrink-0 mt-0.5" />
                <span>Instagram: {settings.instagram_handle}</span>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[#9CC2F5] shrink-0 mt-0.5" />
                <span>{settings.operating_hours}</span>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#9CC2F5] shrink-0 mt-0.5" />
                <span>{settings.business_address}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/65">
          <p>
            © {new Date().getFullYear()} PURE-FACT · Entrepreneurship Project, Faculty of Economics and
            Business, Universitas Indonesia (FEB UI).
          </p>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Admin Dashboard</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
