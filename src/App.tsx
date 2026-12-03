/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { BookingSection } from './components/BookingSection.tsx';
import { Footer } from './components/Footer.tsx';
import { Hero } from './components/Hero.tsx';
import { HowItWorksSection } from './components/HowItWorksSection.tsx';
import { Navbar } from './components/Navbar.tsx';
import { PricingSection } from './components/PricingSection.tsx';
import { ReviewsSection } from './components/ReviewsSection.tsx';
import { ServicesSection } from './components/ServicesSection.tsx';
import { TrackOrderSection } from './components/TrackOrderSection.tsx';
import type {
  BusinessSettings,
  CustomerReview,
  ProductCategory,
  ServiceAddon,
  ServiceItem,
} from './types.ts';

const DEFAULT_SETTINGS: BusinessSettings = {
  whatsapp_business_number: '6281200000000',
  instagram_handle: '@purefact.care',
  operating_hours: 'Mon - Sat · 09:00 - 19:00 WIB (Placeholder Schedule)',
  business_address: 'FEB UI Campus Area, Universitas Indonesia, Depok (Placeholder Drop-off Point)',
  promo_notice: '',
  is_placeholder_contact: true,
};

export default function App() {
  const [view, setView] = useState<'storefront' | 'admin'>(() =>
    window.location.pathname === '/admin' ? 'admin' : 'storefront',
  );
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);

  const [preselectedCategory, setPreselectedCategory] = useState<ProductCategory>('shoes');
  const [preselectedServiceId, setPreselectedServiceId] = useState<string>('');
  const [trackedOrderId, setTrackedOrderId] = useState<string>('');

  const loadPublicData = useCallback(async () => {
    try {
      const [svcRes, setRes, revRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/settings/public'),
        fetch('/api/reviews'),
      ]);
      if (svcRes.ok) {
        const svcData = await svcRes.json();
        setServices(svcData.services || []);
        setAddons(svcData.addons || []);
      }
      if (setRes.ok) {
        const setData = await setRes.json();
        if (setData.settings) setSettings(setData.settings);
      }
      if (revRes.ok) {
        const revData = await revRes.json();
        setReviews(revData.reviews || []);
      }
    } catch (err) {
      console.error('Error loading storefront data:', err);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const onPopState = () => {
      setView(window.location.pathname === '/admin' ? 'admin' : 'storefront');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const scrollToSection = (sectionId: string) => {
    if (view !== 'storefront') {
      setView('storefront');
      window.history.pushState({}, '', '/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBookSelection = (category: ProductCategory, serviceId?: string) => {
    setPreselectedCategory(category);
    if (serviceId) setPreselectedServiceId(serviceId);
    scrollToSection('booking');
  };

  const handleTrackOrderJump = (orderId: string) => {
    setTrackedOrderId(orderId);
    scrollToSection('track-order');
  };

  const handleOpenAdmin = () => {
    setView('admin');
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = () => {
    setView('storefront');
    window.history.pushState({}, '', '/');
    void loadPublicData();
  };

  if (view === 'admin') {
    return (
      <AdminDashboard
        onExitAdmin={handleExitAdmin}
        onCatalogUpdated={() => void loadPublicData()}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#10233D]">
      <Navbar onNavigateSection={scrollToSection} onOpenAdmin={handleOpenAdmin} />

      <main className="flex-1">
        <Hero
          promoNotice={settings.promo_notice}
          onBookNow={() => scrollToSection('booking')}
          onExploreServices={() => scrollToSection('services')}
        />

        <ServicesSection
          services={services}
          addons={addons}
          onBookCategory={handleBookSelection}
        />

        <PricingSection
          services={services}
          addons={addons}
          onSelectService={handleBookSelection}
        />

        <HowItWorksSection />

        <BookingSection
          services={services}
          addons={addons}
          preselectedCategory={preselectedCategory}
          preselectedServiceId={preselectedServiceId}
          onOrderCreated={(id) => setTrackedOrderId(id)}
          onTrackOrder={handleTrackOrderJump}
        />

        <TrackOrderSection initialOrderId={trackedOrderId} />

        <ReviewsSection
          reviews={reviews}
          onReviewAdded={(rev) => setReviews((prev) => [rev, ...prev])}
        />
      </main>

      <Footer
        settings={settings}
        onNavigateSection={scrollToSection}
        onOpenAdmin={handleOpenAdmin}
      />
    </div>
  );
}
