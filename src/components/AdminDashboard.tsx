import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Settings,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  formatIDR,
  ORDER_STATUS_STEPS,
  type AdminDashboardSummary,
  type BusinessSettings,
  type OrderRecord,
  type OrderStatus,
  type PaymentStatus,
  type ProductCategory,
  type ServiceAddon,
  type ServiceItem,
  type WhatsAppConfigStatus,
  type WhatsAppLogRecord,
  type WhatsAppTemplateType,
} from '../types.ts';

interface AdminDashboardProps {
  onExitAdmin: () => void;
  onCatalogUpdated: () => void;
}

type AdminTab = 'overview' | 'orders' | 'pricing' | 'whatsapp';

export function AdminDashboard({ onExitAdmin, onCatalogUpdated }: AdminDashboardProps) {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'env' | 'claimed' | 'unclaimed' | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [dashboard, setDashboard] = useState<AdminDashboardSummary | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [waLogs, setWaLogs] = useState<WhatsAppLogRecord[]>([]);
  const [waConfig, setWaConfig] = useState<WhatsAppConfigStatus | null>(null);

  // Orders Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Service Editor State
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceDraft, setServiceDraft] = useState<{
    name: string;
    description: string;
    price: string;
    duration_label: string;
    is_placeholder_price: boolean;
    active: boolean;
  } | null>(null);

  // Addon Editor State
  const [editingAddonId, setEditingAddonId] = useState<string | null>(null);
  const [addonDraft, setAddonDraft] = useState<{
    name: string;
    price: string;
    active: boolean;
  } | null>(null);

  // New Service Form
  const [showNewServiceForm, setShowNewServiceForm] = useState(false);
  const [newService, setNewService] = useState<{
    category: ProductCategory;
    name: string;
    description: string;
    price: string;
    duration_label: string;
  }>({
    category: 'shoes',
    name: '',
    description: '',
    price: '35000',
    duration_label: '2 Days',
  });

  // New Addon Form
  const [showNewAddonForm, setShowNewAddonForm] = useState(false);
  const [newAddon, setNewAddon] = useState<{
    category: ProductCategory;
    name: string;
    price: string;
  }>({
    category: 'shoes',
    name: '',
    price: '10000',
  });

  // Settings Draft
  const [settingsDraft, setSettingsDraft] = useState<BusinessSettings | null>(null);

  const checkAuthStatus = useCallback(async (token: string | null) => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setAuthMode(data.mode);
      if (!data.authenticated && token) {
        setAuthToken(null);
      }
    } catch {
      setAuthError('Cannot verify admin authentication status.');
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkAuthStatus(authToken);
  }, [checkAuthStatus, authToken]);

  const loadAllAdminData = useCallback(async (token: string) => {
    setLoadingData(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [dashRes, ordRes, svcRes, waRes, setRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers }),
        fetch('/api/admin/orders', { headers }),
        fetch('/api/admin/services', { headers }),
        fetch('/api/admin/whatsapp/logs', { headers }),
        fetch('/api/admin/settings', { headers }),
      ]);

      if ([dashRes, ordRes, svcRes, waRes, setRes].some((r) => r.status === 401)) {
        setAuthToken(null);
        return;
      }

      const [dashData, ordData, svcData, waData, setData] = await Promise.all([
        dashRes.json(),
        ordRes.json(),
        svcRes.json(),
        waRes.json(),
        setRes.json(),
      ]);

      setDashboard(dashData.dashboard);
      setOrders(ordData.orders || []);
      const drafts: Record<string, string> = {};
      for (const o of ordData.orders || []) {
        drafts[o.id] = String(o.final_price ?? o.estimated_total);
      }
      setPriceDrafts(drafts);
      setServices(svcData.services || []);
      setAddons(svcData.addons || []);
      setWaLogs(waData.logs || []);
      setWaConfig(waData.config || null);
      setSettingsDraft(setData.settings || null);
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Failed to load admin data from server.' });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void loadAllAdminData(authToken);
    }
  }, [authToken, loadAllAdminData]);

  const handleClaimPassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not save admin password.');
        return;
      }
      setAuthToken(data.token);
      setAuthMode(data.mode);
      setPasswordInput('');
      setConfirmInput('');
    } catch {
      setAuthError('Network error claiming admin access.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Login failed.');
        return;
      }
      setAuthToken(data.token);
      setPasswordInput('');
    } catch {
      setAuthError('Network error signing in.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: {
      status?: OrderStatus;
      payment_status?: PaymentStatus;
      final_price?: number;
      notify_whatsapp?: boolean;
    },
  ) => {
    if (!authToken) return;
    setUpdatingOrderId(orderId);
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Failed to update order.' });
        return;
      }

      const waNote = data.whatsapp
        ? data.whatsapp.deliveryStatus === 'sent'
          ? ' WhatsApp Cloud API notification sent.'
          : ' WhatsApp template logged (click-to-chat ready).'
        : '';

      setFeedbackBanner({
        type: 'success',
        text: `Order ${orderId} updated.${waNote}`,
      });
      await loadAllAdminData(authToken);
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error updating order.' });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleManualWhatsappSend = async (orderId: string, templateType: WhatsAppTemplateType) => {
    if (!authToken) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/admin/whatsapp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ order_id: orderId, template_type: templateType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Could not trigger WhatsApp template.' });
        return;
      }
      await loadAllAdminData(authToken);
      if (data.whatsapp?.deliveryStatus === 'sent') {
        setFeedbackBanner({ type: 'success', text: `Automated WhatsApp (${templateType}) sent for ${orderId}.` });
      } else {
        setFeedbackBanner({
          type: 'success',
          text: `Template logged for ${orderId}. Open WhatsApp & Settings tab to send via click-to-chat or configure Cloud API keys.`,
        });
      }
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Failed to prepare WhatsApp notification.' });
    }
  };

  const startEditService = (svc: ServiceItem) => {
    setEditingServiceId(svc.id);
    setServiceDraft({
      name: svc.name,
      description: svc.description,
      price: String(svc.price),
      duration_label: svc.duration_label,
      is_placeholder_price: svc.is_placeholder_price,
      active: svc.active,
    });
  };

  const handleSaveService = async (id: string) => {
    if (!authToken || !serviceDraft) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/admin/services/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: serviceDraft.name,
          description: serviceDraft.description,
          price: Number(serviceDraft.price),
          duration_label: serviceDraft.duration_label,
          is_placeholder_price: serviceDraft.is_placeholder_price,
          active: serviceDraft.active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Could not update service.' });
        return;
      }
      setEditingServiceId(null);
      setServiceDraft(null);
      setFeedbackBanner({ type: 'success', text: `Service "${data.service.name}" updated.` });
      await loadAllAdminData(authToken);
      onCatalogUpdated();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Error saving service changes.' });
    }
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/admin/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...newService,
          price: Number(newService.price),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Could not create service.' });
        return;
      }
      setShowNewServiceForm(false);
      setNewService({
        category: 'shoes',
        name: '',
        description: '',
        price: '35000',
        duration_label: '2 Days',
      });
      setFeedbackBanner({ type: 'success', text: `Added "${data.service.name}" to catalog.` });
      await loadAllAdminData(authToken);
      onCatalogUpdated();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error adding service.' });
    }
  };

  const startEditAddon = (addon: ServiceAddon) => {
    setEditingAddonId(addon.id);
    setAddonDraft({
      name: addon.name,
      price: String(addon.price),
      active: addon.active,
    });
  };

  const handleSaveAddon = async (id: string) => {
    if (!authToken || !addonDraft) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/admin/addons/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: addonDraft.name,
          price: Number(addonDraft.price),
          active: addonDraft.active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Could not update additional treatment.' });
        return;
      }
      setEditingAddonId(null);
      setAddonDraft(null);
      setFeedbackBanner({ type: 'success', text: `Additional treatment "${data.addon.name}" updated.` });
      await loadAllAdminData(authToken);
      onCatalogUpdated();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Error saving additional treatment.' });
    }
  };

  const handleCreateAddon = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/admin/addons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...newAddon,
          price: Number(newAddon.price),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Could not create additional treatment.' });
        return;
      }
      setShowNewAddonForm(false);
      setNewAddon({ category: 'shoes', name: '', price: '10000' });
      setFeedbackBanner({ type: 'success', text: `Added "${data.addon.name}" additional treatment.` });
      await loadAllAdminData(authToken);
      onCatalogUpdated();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error adding treatment.' });
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !settingsDraft) return;
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(settingsDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({ type: 'error', text: data.error || 'Failed to save settings.' });
        return;
      }
      setSettingsDraft(data.settings);
      setFeedbackBanner({ type: 'success', text: 'Business contact and storefront settings saved.' });
      onCatalogUpdated();
    } catch {
      setFeedbackBanner({ type: 'error', text: 'Network error saving settings.' });
    }
  };

  // --- AUTH GATE UI ---
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
        <p className="text-sm text-[#435670]">Verifying admin session...</p>
      </div>
    );
  }

  if (!authToken) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-[#10233D]/10 bg-white p-8 space-y-6">
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-extrabold text-[#10233D]">PURE-FACT</span>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#435670] hover:text-[#10233D] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Storefront</span>
            </button>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF2FB] text-[#2E6BC6]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#10233D]">
                {authMode === 'unclaimed' ? 'First-Run Admin Setup' : 'Admin Dashboard Sign In'}
              </h1>
              <p className="text-xs text-[#435670]">
                {authMode === 'unclaimed'
                  ? 'Create an admin password to secure orders & revenue.'
                  : 'Authorized PURE-FACT operations team only.'}
              </p>
            </div>
          </div>

          {authMode === 'unclaimed' ? (
            <form onSubmit={handleClaimPassword} className="space-y-4">
              <div>
                <label htmlFor="claim-pass" className="block text-xs font-semibold text-[#10233D] mb-1">
                  New Admin Password (min. 8 characters)
                </label>
                <input
                  id="claim-pass"
                  type="password"
                  required
                  minLength={8}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="claim-confirm" className="block text-xs font-semibold text-[#10233D] mb-1">
                  Confirm Password
                </label>
                <input
                  id="claim-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-red-700">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-full bg-[#2E6BC6] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2356A3] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {authSubmitting ? 'Saving...' : 'Set Password & Enter Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-pass" className="block text-xs font-semibold text-[#10233D] mb-1">
                  Admin Password
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin passcode"
                  className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-3 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-red-700">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-full bg-[#10233D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2E6BC6] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {authSubmitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- FILTERED ORDERS ---
  const filteredOrders = orders.filter((order) => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;
    if (paymentFilter !== 'all' && order.payment_status !== paymentFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        order.id.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.whatsapp_phone.includes(q) ||
        order.service_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const maxDailyRevenue = Math.max(
    ...(dashboard?.dailySeries.map((d) => d.revenue) || [0]),
    10000,
  );

  const navTabs: Array<{ id: AdminTab; label: string; Icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Revenue & Overview', Icon: BarChart3 },
    { id: 'orders', label: 'Order Management', Icon: ClipboardList },
    { id: 'pricing', label: 'Pricing & Add-ons', Icon: Tag },
    { id: 'whatsapp', label: 'WhatsApp & Settings', Icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#10233D]/10 bg-white flex flex-col justify-between">
        <div>
          <div className="px-6 py-5 border-b border-[#10233D]/8 flex items-center justify-between">
            <div>
              <span className="font-display text-lg font-extrabold text-[#10233D]">PURE-FACT</span>
              <span className="block text-[11px] text-[#435670]">Operations Console</span>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navTabs.map((tab) => {
              const Icon = tab.Icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#EAF2FB] text-[#2E6BC6] font-semibold'
                      : 'text-[#435670] hover:bg-[#FAF8F3] hover:text-[#10233D]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#10233D]/8 space-y-2">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#10233D]/12 px-3 py-2 text-xs font-semibold text-[#10233D] hover:bg-[#FAF8F3] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>View Customer Site</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#435670] hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="bg-white border-b border-[#10233D]/8 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm">
            <span className="text-[#435670]">PURE-FACT Admin</span>
            <span className="mx-2 text-[#435670]">/</span>
            <span className="font-semibold text-[#10233D]">
              {navTabs.find((t) => t.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => authToken && void loadAllAdminData(authToken)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#10233D]/12 bg-[#FAF8F3] px-4 py-2 text-xs font-semibold text-[#10233D] hover:bg-[#EAF2FB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onExitAdmin}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-[#10233D]/12 bg-white px-4 py-2 text-xs font-semibold text-[#10233D]"
            >
              Storefront
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-6 max-w-[1200px] w-full">
          {feedbackBanner && (
            <div
              role="status"
              className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-4 ${
                feedbackBanner.type === 'success'
                  ? 'border-[#1F8A5B]/30 bg-[#E9F7F0] text-[#10233D]'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <span>{feedbackBanner.text}</span>
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                className="text-xs font-semibold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW & REVENUE */}
          {activeTab === 'overview' && dashboard && (
            <div className="space-y-6">
              {/* Primary 4 KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-5">
                  <span className="text-xs text-[#435670]">Today&apos;s Realized Revenue</span>
                  <p className="font-display text-2xl font-bold text-[#10233D] mt-1 tabular-nums">
                    {formatIDR(dashboard.todayRealizedRevenue)}
                  </p>
                  <span className="text-xs text-[#1F8A5B] mt-1 block tabular-nums">
                    {dashboard.todayPaidTransactions} paid &amp; completed today ({dashboard.todayDate})
                  </span>
                </div>

                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-5">
                  <span className="text-xs text-[#435670]">Today&apos;s Incoming Orders</span>
                  <p className="font-display text-2xl font-bold text-[#10233D] mt-1 tabular-nums">
                    {dashboard.todayIncomingOrders}
                  </p>
                  <span className="text-xs text-[#435670] mt-1 block">
                    Recorded automatically via web booking
                  </span>
                </div>

                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-5">
                  <span className="text-xs text-[#435670]">Orders In Processing</span>
                  <p className="font-display text-2xl font-bold text-[#2E6BC6] mt-1 tabular-nums">
                    {dashboard.activeProcessingOrders}
                  </p>
                  <span className="text-xs text-[#435670] mt-1 block">
                    Received through Ready for Pickup
                  </span>
                </div>

                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-5">
                  <span className="text-xs text-[#435670]">Completed Orders (All-Time)</span>
                  <p className="font-display text-2xl font-bold text-[#10233D] mt-1 tabular-nums">
                    {dashboard.completedOrdersTotal}
                  </p>
                  <span className="text-xs text-[#435670] mt-1 block tabular-nums">
                    Total Realized: {formatIDR(dashboard.totalRealizedRevenue)}
                  </span>
                </div>
              </div>

              {/* Revenue Distinction Banner */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#1F8A5B]/25 bg-[#E9F7F0]/60 p-5 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-[#1F8A5B]">
                      Realized Revenue (Completed &amp; Paid Only)
                    </span>
                    <p className="font-display text-xl font-bold text-[#10233D] mt-1 tabular-nums">
                      {formatIDR(dashboard.totalRealizedRevenue)}
                    </p>
                  </div>
                  <CheckCircle2 className="h-6 w-6 text-[#1F8A5B] shrink-0" />
                </div>

                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-5 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-[#435670]">
                      Pending / Unpaid Pipeline Value (Excluded from Revenue)
                    </span>
                    <p className="font-display text-xl font-bold text-[#10233D] mt-1 tabular-nums">
                      {formatIDR(dashboard.pendingPipelineValue)}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#435670] tabular-nums">
                    {dashboard.pendingUnpaidCount} open
                  </span>
                </div>
              </div>

              {/* Daily Revenue Chart (Last 14 Days) */}
              <div className="rounded-2xl border border-[#10233D]/10 bg-white p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#10233D]">
                      Daily Realized Revenue (Last 14 Days)
                    </h2>
                    <p className="text-xs text-[#435670]">
                      Calculated strictly from completed and paid orders grouped by payment date (WIB)
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#435670] tabular-nums">
                    Peak scale: {formatIDR(maxDailyRevenue)}
                  </span>
                </div>

                <div className="h-52 flex items-end gap-2 sm:gap-3 pt-6 border-b border-[#10233D]/10 pb-2">
                  {dashboard.dailySeries.map((day) => {
                    const heightPct = day.revenue > 0 ? Math.max(8, Math.round((day.revenue / maxDailyRevenue) * 100)) : 2;
                    return (
                      <div key={day.date} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute -top-7 bg-[#10233D] text-white text-[10px] font-mono px-2 py-1 rounded whitespace-nowrap z-10 tabular-nums">
                          {day.date}: {formatIDR(day.revenue)} ({day.transactions} tx)
                        </div>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                            day.revenue > 0 ? 'bg-[#2E6BC6]' : 'bg-[#10233D]/8'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] font-mono text-[#435670] pt-2 tabular-nums">
                  <span>{dashboard.dailySeries[0]?.date}</span>
                  <span>{dashboard.dailySeries[dashboard.dailySeries.length - 1]?.date}</span>
                </div>
              </div>

              {/* Recent Paid Transactions Table */}
              <div className="rounded-2xl border border-[#10233D]/10 bg-white overflow-hidden">
                <div className="px-6 py-4 border-b border-[#10233D]/8 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#10233D]">
                    Recent Paid &amp; Completed Transactions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#2E6BC6] hover:underline cursor-pointer"
                  >
                    Manage All Orders
                  </button>
                </div>

                {dashboard.recentPaidTransactions.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#435670]">
                    No completed &amp; paid transactions recorded yet. Mark an order as{' '}
                    <strong className="text-[#10233D]">Completed</strong> and{' '}
                    <strong className="text-[#10233D]">Paid</strong> in Order Management to record real
                    daily revenue.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#FAF8F3] text-xs text-[#435670] border-b border-[#10233D]/8">
                        <tr>
                          <th className="px-6 py-3 font-semibold">Order ID</th>
                          <th className="px-6 py-3 font-semibold">Customer</th>
                          <th className="px-6 py-3 font-semibold">Service</th>
                          <th className="px-6 py-3 font-semibold">Paid Date</th>
                          <th className="px-6 py-3 font-semibold text-right">Realized Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#10233D]/8">
                        {dashboard.recentPaidTransactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#FAF8F3]/60">
                            <td className="px-6 py-3 font-mono text-xs font-semibold text-[#10233D] tabular-nums">
                              {tx.id}
                            </td>
                            <td className="px-6 py-3 text-[#10233D]">{tx.customer_name}</td>
                            <td className="px-6 py-3 text-[#435670]">
                              {tx.service_name}
                              {tx.addons && tx.addons.length > 0
                                ? ` (+ ${tx.addons.map((a) => a.name).join(', ')})`
                                : ''}{' '}
                              × {tx.quantity}
                            </td>
                            <td className="px-6 py-3 font-mono text-xs text-[#435670] tabular-nums">
                              {tx.paid_at
                                ? new Date(tx.paid_at).toLocaleString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
                            </td>
                            <td className="px-6 py-3 font-mono font-semibold text-[#1F8A5B] text-right tabular-nums">
                              {formatIDR(tx.final_price ?? tx.estimated_total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ORDER MANAGEMENT */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#10233D]/10 bg-white p-4 flex flex-col md:flex-row gap-3">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search Order ID, customer name, phone, or service..."
                  className="flex-1 rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by order status"
                  className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#10233D]"
                >
                  <option value="all">All Statuses</option>
                  {ORDER_STATUS_STEPS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>

                <select
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value)}
                  aria-label="Filter by payment status"
                  className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#10233D]"
                >
                  <option value="all">All Payments</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                </select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#10233D]/15 bg-white p-10 text-center">
                  <p className="font-display text-base font-bold text-[#10233D]">No matching orders</p>
                  <p className="text-sm text-[#435670] mt-1">
                    {orders.length === 0
                      ? 'Customer bookings submitted on the storefront will appear here automatically.'
                      : 'Try clearing your search or status filters.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => {
                    const isUpdating = updatingOrderId === order.id;
                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-[#10233D]/10 bg-white p-5 space-y-4"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#10233D]/8 pb-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#435670]">
                              <span className="font-mono font-bold text-[#10233D] tabular-nums">
                                {order.id}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {new Date(order.created_at).toLocaleString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  order.payment_status === 'paid'
                                    ? 'font-semibold text-[#1F8A5B]'
                                    : 'font-semibold text-amber-700'
                                }
                              >
                                {order.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
                              </span>
                            </div>

                            <h3 className="font-display text-lg font-bold text-[#10233D] mt-1">
                              {order.customer_name}{' '}
                              <span className="font-mono text-sm font-normal text-[#435670]">
                                (+{order.whatsapp_phone})
                              </span>
                            </h3>
                            <p className="text-xs text-[#435670] mt-0.5">
                              Customer Loyalty: {order.customer_total_points || 0} pts ·{' '}
                              {order.customer_completed_orders || 0} completed orders
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div>
                              <label className="block text-[11px] text-[#435670] mb-1">
                                Workflow Status
                              </label>
                              <select
                                disabled={isUpdating}
                                value={order.status}
                                onChange={(e) =>
                                  void handleUpdateOrder(order.id, {
                                    status: e.target.value as OrderStatus,
                                  })
                                }
                                className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-[#10233D]"
                              >
                                {ORDER_STATUS_STEPS.map((st) => (
                                  <option key={st.key} value={st.key}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] text-[#435670] mb-1">
                                Payment
                              </label>
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  void handleUpdateOrder(order.id, {
                                    payment_status: order.payment_status === 'paid' ? 'unpaid' : 'paid',
                                  })
                                }
                                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                  order.payment_status === 'paid'
                                    ? 'border-[#1F8A5B]/30 bg-[#E9F7F0] text-[#1F8A5B]'
                                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-[#E9F7F0] hover:text-[#1F8A5B]'
                                }`}
                              >
                                {order.payment_status === 'paid' ? 'Marked Paid' : 'Mark as Paid'}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-xs text-[#435670] block">Service &amp; Quantity</span>
                            <span className="font-semibold text-[#10233D]">
                              {order.service_name} × {order.quantity}
                            </span>
                            {order.addons && order.addons.length > 0 && (
                              <p className="text-xs text-[#1F8A5B] mt-0.5">
                                + {order.addons.map((a) => `${a.name} (${formatIDR(a.price)})`).join(', ')}
                              </p>
                            )}
                            {order.notes && (
                              <p className="text-xs text-[#435670] mt-1">Notes: {order.notes}</p>
                            )}
                          </div>

                          <div>
                            <span className="text-xs text-[#435670] block">Schedule &amp; Handoff</span>
                            <span className="font-medium text-[#10233D] tabular-nums">
                              {order.dropoff_date} · {order.dropoff_time}
                            </span>
                            <p className="text-xs text-[#435670] mt-1">
                              {order.fulfillment_method === 'pickup'
                                ? `Pickup: ${order.pickup_location}`
                                : 'Drop-off at FEB UI Area'}
                            </p>
                          </div>

                          <div>
                            <span className="text-xs text-[#435670] block mb-1">
                              Est. {formatIDR(order.estimated_total)} · Final Price (IDR)
                            </span>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={priceDrafts[order.id] ?? String(order.final_price ?? order.estimated_total)}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                                }
                                className="w-32 rounded-lg border border-[#10233D]/15 bg-[#FAF8F3] px-2.5 py-1.5 font-mono text-xs text-[#10233D] tabular-nums"
                              />
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  void handleUpdateOrder(order.id, {
                                    final_price: Number(priceDrafts[order.id] ?? order.estimated_total),
                                  })
                                }
                                className="rounded-lg bg-[#10233D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E6BC6] cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#10233D]/8 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#435670]">
                            Send WhatsApp Update Template:
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {(
                              [
                                { type: 'order_received', label: 'Order Received' },
                                { type: 'cleaning_in_progress', label: 'Cleaning in Progress' },
                                { type: 'ready_for_pickup', label: 'Ready for Pickup' },
                                { type: 'order_completed', label: 'Order Completed' },
                              ] as Array<{ type: WhatsAppTemplateType; label: string }>
                            ).map((tpl) => (
                              <button
                                key={tpl.type}
                                type="button"
                                onClick={() => void handleManualWhatsappSend(order.id, tpl.type)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#10233D]/12 bg-[#FAF8F3] px-3 py-1 text-xs font-medium text-[#10233D] hover:bg-[#EAF2FB] hover:border-[#2E6BC6]/30 transition-colors cursor-pointer"
                              >
                                <MessageCircle className="h-3 w-3 text-[#1F8A5B]" />
                                <span>{tpl.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PRICING & ADD-ONS */}
          {activeTab === 'pricing' && (
            <div className="space-y-8">
              {/* Main Services Section */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#10233D]">
                      Main Cleaning Services (Tarif Laundry Utama)
                    </h2>
                    <p className="text-xs text-[#435670]">
                      Update base rates or add new main services—changes sync immediately to the customer booking form.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNewServiceForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6BC6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2356A3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{showNewServiceForm ? 'Close Form' : 'Add Main Service'}</span>
                  </button>
                </div>

                {showNewServiceForm && (
                  <form
                    onSubmit={handleCreateService}
                    className="rounded-2xl border border-[#2E6BC6]/25 bg-white p-6 space-y-4"
                  >
                    <h3 className="font-display text-base font-bold text-[#10233D]">
                      Create Main Cleaning Service
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Category</label>
                        <select
                          value={newService.category}
                          onChange={(e) =>
                            setNewService((prev) => ({
                              ...prev,
                              category: e.target.value as ProductCategory,
                            }))
                          }
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                        >
                          <option value="shoes">Shoes (Sepatu)</option>
                          <option value="bag">Bag (Tas)</option>
                          <option value="hat">Hat (Topi)</option>
                          <option value="helmet">Helmet (Helm)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Service Name</label>
                        <input
                          type="text"
                          required
                          value={newService.name}
                          onChange={(e) => setNewService((prev) => ({ ...prev, name: e.target.value }))}
                          placeholder="e.g. Shoes Express Clean"
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Price (IDR)</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={newService.price}
                          onChange={(e) => setNewService((prev) => ({ ...prev, price: e.target.value }))}
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Turnaround</label>
                        <input
                          type="text"
                          required
                          value={newService.duration_label}
                          onChange={(e) =>
                            setNewService((prev) => ({ ...prev, duration_label: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#10233D] mb-1">Description</label>
                      <input
                        type="text"
                        required
                        value={newService.description}
                        onChange={(e) =>
                          setNewService((prev) => ({ ...prev, description: e.target.value }))
                        }
                        placeholder="Short explanation of what this service includes"
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-full bg-[#10233D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2E6BC6] cursor-pointer"
                      >
                        Save New Service
                      </button>
                    </div>
                  </form>
                )}

                <div className="rounded-2xl border border-[#10233D]/10 bg-white divide-y divide-[#10233D]/8">
                  {services.map((svc) => {
                    const isEditing = editingServiceId === svc.id && serviceDraft;
                    return (
                      <div key={svc.id} className="p-5">
                        {isEditing ? (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <input
                                type="text"
                                value={serviceDraft.name}
                                onChange={(e) =>
                                  setServiceDraft({ ...serviceDraft, name: e.target.value })
                                }
                                className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm font-semibold"
                              />
                              <input
                                type="number"
                                value={serviceDraft.price}
                                onChange={(e) =>
                                  setServiceDraft({ ...serviceDraft, price: e.target.value })
                                }
                                className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm font-mono tabular-nums"
                              />
                              <input
                                type="text"
                                value={serviceDraft.duration_label}
                                onChange={(e) =>
                                  setServiceDraft({ ...serviceDraft, duration_label: e.target.value })
                                }
                                className="rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm"
                              />
                            </div>
                            <input
                              type="text"
                              value={serviceDraft.description}
                              onChange={(e) =>
                                setServiceDraft({ ...serviceDraft, description: e.target.value })
                              }
                              className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                              <label className="inline-flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={serviceDraft.active}
                                  onChange={(e) =>
                                    setServiceDraft({ ...serviceDraft, active: e.target.checked })
                                  }
                                />
                                <span>Active on Storefront</span>
                              </label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingServiceId(null);
                                    setServiceDraft(null);
                                  }}
                                  className="rounded-full border border-[#10233D]/15 px-4 py-1.5 font-medium text-[#435670] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveService(svc.id)}
                                  className="rounded-full bg-[#2E6BC6] px-4 py-1.5 font-semibold text-white cursor-pointer"
                                >
                                  Save Changes
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#435670]">
                                <span className="font-semibold uppercase text-[#2E6BC6]">
                                  {svc.category}
                                </span>
                                <span>· {svc.duration_label}</span>
                                {!svc.active && <span className="text-red-700 font-semibold">· Hidden</span>}
                              </div>
                              <h3 className="font-display text-base font-bold text-[#10233D] mt-0.5">
                                {svc.name}
                              </h3>
                              <p className="text-xs text-[#435670] mt-1">{svc.description}</p>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <span className="font-mono text-base font-bold text-[#10233D] tabular-nums">
                                {formatIDR(svc.price)}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditService(svc)}
                                className="rounded-full border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-1.5 text-xs font-semibold text-[#10233D] hover:bg-[#EAF2FB] cursor-pointer"
                              >
                                Edit Price
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Additional Treatments Section */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#10233D]">
                      Additional Treatments (Perawatan Tambahan)
                    </h2>
                    <p className="text-xs text-[#435670]">
                      Manage optional add-ons added on top of the main laundry rate.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNewAddonForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#10233D]/15 bg-white px-5 py-2.5 text-xs font-semibold text-[#10233D] hover:bg-[#EAF2FB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{showNewAddonForm ? 'Close Add-on Form' : 'Add Additional Treatment'}</span>
                  </button>
                </div>

                {showNewAddonForm && (
                  <form
                    onSubmit={handleCreateAddon}
                    className="rounded-2xl border border-[#2E6BC6]/25 bg-white p-6 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Category</label>
                        <select
                          value={newAddon.category}
                          onChange={(e) =>
                            setNewAddon((prev) => ({
                              ...prev,
                              category: e.target.value as ProductCategory,
                            }))
                          }
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                        >
                          <option value="shoes">Shoes (Sepatu)</option>
                          <option value="bag">Bag (Tas)</option>
                          <option value="hat">Hat (Topi)</option>
                          <option value="helmet">Helmet (Helm)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Treatment Name</label>
                        <input
                          type="text"
                          required
                          value={newAddon.name}
                          onChange={(e) => setNewAddon((prev) => ({ ...prev, name: e.target.value }))}
                          placeholder="e.g. Deep Cleaning"
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#10233D] mb-1">Additional Price (IDR)</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={newAddon.price}
                          onChange={(e) => setNewAddon((prev) => ({ ...prev, price: e.target.value }))}
                          className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-full bg-[#10233D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2E6BC6] cursor-pointer"
                      >
                        Save Add-on
                      </button>
                    </div>
                  </form>
                )}

                <div className="rounded-2xl border border-[#10233D]/10 bg-white divide-y divide-[#10233D]/8">
                  {addons.map((addon) => {
                    const isEditing = editingAddonId === addon.id && addonDraft;
                    return (
                      <div key={addon.id} className="p-4 sm:p-5">
                        {isEditing ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <input
                              type="text"
                              value={addonDraft.name}
                              onChange={(e) => setAddonDraft({ ...addonDraft, name: e.target.value })}
                              className="flex-1 rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm font-semibold"
                            />
                            <input
                              type="number"
                              value={addonDraft.price}
                              onChange={(e) => setAddonDraft({ ...addonDraft, price: e.target.value })}
                              className="w-36 rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2 text-sm font-mono tabular-nums"
                            />
                            <label className="inline-flex items-center gap-1.5 text-xs">
                              <input
                                type="checkbox"
                                checked={addonDraft.active}
                                onChange={(e) => setAddonDraft({ ...addonDraft, active: e.target.checked })}
                              />
                              <span>Active</span>
                            </label>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAddonId(null);
                                  setAddonDraft(null);
                                }}
                                className="rounded-full border border-[#10233D]/15 px-3.5 py-1.5 text-xs font-medium text-[#435670] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveAddon(addon.id)}
                                className="rounded-full bg-[#2E6BC6] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <span className="text-xs font-semibold uppercase text-[#2E6BC6]">
                                {addon.category}
                              </span>
                              {!addon.active && (
                                <span className="text-xs text-red-700 font-semibold ml-2">· Hidden</span>
                              )}
                              <p className="font-display text-sm font-bold text-[#10233D]">{addon.name}</p>
                            </div>
                            <div className="flex items-center gap-4 shrink-0">
                              <span className="font-mono text-sm font-bold text-[#1F8A5B] tabular-nums">
                                +{formatIDR(addon.price)}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditAddon(addon)}
                                className="rounded-full border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-1.5 text-xs font-semibold text-[#10233D] hover:bg-[#EAF2FB] cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: WHATSAPP INTEGRATION & BUSINESS SETTINGS */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-6">
              {waConfig && (
                <div className="rounded-2xl border border-[#10233D]/10 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#10233D]">
                        WhatsApp Business Platform / Cloud API Status
                      </h2>
                      <p className="text-xs text-[#435670] mt-0.5">
                        Server-side Graph API v21.0 integration status (credentials are never exposed to the browser)
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-3 py-1 rounded-full ${
                        waConfig.cloudApiConfigured
                          ? 'bg-[#E9F7F0] text-[#1F8A5B]'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {waConfig.cloudApiConfigured
                        ? 'Cloud API Active'
                        : 'Awaiting API Credentials (Manual Click-to-Chat Mode)'}
                    </span>
                  </div>

                  {!waConfig.cloudApiConfigured && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 space-y-2 leading-relaxed">
                      <p className="font-semibold">
                        Automated outbound Cloud API messaging requires server-side environment secrets:
                      </p>
                      <ul className="list-disc pl-5 space-y-1 font-mono">
                        <li>WHATSAPP_ACCESS_TOKEN ({waConfig.hasAccessToken ? 'Configured' : 'Missing'})</li>
                        <li>WHATSAPP_PHONE_NUMBER_ID ({waConfig.hasPhoneNumberId ? 'Configured' : 'Missing'})</li>
                        <li>
                          WHATSAPP_BUSINESS_NUMBER ({waConfig.isPlaceholderNumber ? 'Using placeholder' : waConfig.businessNumber})
                        </li>
                      </ul>
                      <p>
                        Until those Meta WhatsApp Business Cloud API credentials are added to your runtime
                        environment secrets, PURE-FACT prepares your automated templates and provides
                        click-to-chat (<span className="font-mono">wa.me</span>) links as a temporary manual
                        alternative.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {settingsDraft && (
                <form
                  onSubmit={handleSaveSettings}
                  className="rounded-2xl border border-[#10233D]/10 bg-white p-6 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#10233D]">
                      Business Contact &amp; Location Configuration
                    </h2>
                    <p className="text-xs text-[#435670]">
                      Replace placeholder business details once finalized—updates Footer and Hero immediately.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#10233D] mb-1">
                        WhatsApp Business Number
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.whatsapp_business_number}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            whatsapp_business_number: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#10233D] mb-1">
                        Instagram Account
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.instagram_handle}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, instagram_handle: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#10233D] mb-1">
                        Operating Hours
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.operating_hours}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, operating_hours: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#10233D] mb-1">
                        Service Location / Address
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.business_address}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, business_address: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#10233D] mb-1">
                      Homepage Promotional Notice
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.promo_notice}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, promo_notice: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[#435670]">
                      <input
                        type="checkbox"
                        checked={settingsDraft.is_placeholder_contact}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            is_placeholder_contact: e.target.checked,
                          })
                        }
                      />
                      <span>Display placeholder disclaimer in footer</span>
                    </label>

                    <button
                      type="submit"
                      className="rounded-full bg-[#10233D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2E6BC6] cursor-pointer"
                    >
                      Save Business Settings
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl border border-[#10233D]/10 bg-white overflow-hidden">
                <div className="px-6 py-4 border-b border-[#10233D]/8">
                  <h2 className="font-display text-base font-bold text-[#10233D]">
                    WhatsApp Notification Dispatch Log
                  </h2>
                </div>

                {waLogs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#435670]">
                    No WhatsApp notifications logged yet. New bookings and status updates automatically
                    generate template dispatches here.
                  </div>
                ) : (
                  <div className="divide-y divide-[#10233D]/8">
                    {waLogs.map((log) => (
                      <div key={log.id} className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#10233D]">{log.order_id}</span>
                            <span>·</span>
                            <span className="font-semibold text-[#2E6BC6]">{log.template_type}</span>
                            <span>·</span>
                            <span className="font-mono text-[#435670]">+{log.recipient_phone}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[#435670] tabular-nums">
                              {new Date(log.created_at).toLocaleString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <span
                              className={`font-semibold ${
                                log.delivery_status === 'sent'
                                  ? 'text-[#1F8A5B]'
                                  : log.delivery_status === 'failed'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                              }`}
                            >
                              {log.delivery_status === 'sent'
                                ? 'Sent (Cloud API)'
                                : log.delivery_status === 'failed'
                                  ? 'API Error'
                                  : 'Template Ready (Manual Fallback)'}
                            </span>
                          </div>
                        </div>

                        <pre className="whitespace-pre-wrap rounded-xl bg-[#FAF8F3] border border-[#10233D]/8 p-3 font-sans text-xs text-[#10233D]">
                          {log.message_body}
                        </pre>

                        {log.click_to_chat_url && (
                          <div className="flex justify-end">
                            <a
                              href={log.click_to_chat_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#1F8A5B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#176E48]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Open Click-to-Chat (wa.me)</span>
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
