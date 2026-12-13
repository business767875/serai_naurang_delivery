import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Globe,
  Home,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Package,
  UserCircle2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from './api/client';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerDashboard } from './components/CustomerDashboard';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RiderDashboard } from './components/RiderDashboard';
import { UnifiedAuthPage } from './components/UnifiedAuthPage';
import { SERAI_NAURANG_CENTER } from './data/catalog';
import { TRANSLATIONS } from './i18n/translations';
import { AuthUser, ChatMessage, Language, Order, Rider } from './types';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const t = TRANSLATIONS[lang];

  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authViewOpen, setAuthViewOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('admin') === 'setup'
  );

  const [riders, setRiders] = useState<Rider[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lastWsMessage, setLastWsMessage] = useState<ChatMessage | null>(null);

  // Navigation Tabs per role
  const [customerTab, setCustomerTab] = useState<'home' | 'map' | 'orders' | 'chat'>('home');
  const [riderTab, setRiderTab] = useState<'orders' | 'map' | 'chat'>('orders');
  const [adminTab, setAdminTab] = useState<'orders' | 'riders' | 'map' | 'chat'>('orders');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Google Maps Quota Banner state (Case A Demo Key)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Offline indicator state
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('gmp-quota-exceeded', onQuota);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuota);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const upsertOrder = useCallback((order: Order) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === order.id);
      const next = exists
        ? prev.map((o) => (o.id === order.id ? order : o))
        : [order, ...prev];
      return [...next].sort((a, b) => b.createdAt - a.createdAt);
    });
  }, []);

  // Load role-scoped data on login
  useEffect(() => {
    if (!token || !currentUser) {
      setOrders([]);
      setRiders([]);
      return;
    }

    let cancelled = false;
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => {
        if (!cancelled) setOrders(res.orders);
      })
      .catch(() => {});

    if (currentUser.role === 'admin' || currentUser.role === 'rider') {
      apiFetch<{ riders: Rider[] }>('/api/riders')
        .then((res) => {
          if (!cancelled) setRiders(res.riders);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [token, currentUser]);

  // Real-time WebSocket subscription
  useEffect(() => {
    if (!token || !currentUser) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByCleanup = false;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(url);

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as {
            type: string;
            payload?: {
              order?: Order;
              riders?: Rider[];
              message?: ChatMessage;
            };
          };
          if (parsed.type === 'order:updated' && parsed.payload?.order) {
            upsertOrder(parsed.payload.order);
          } else if (parsed.type === 'riders:updated' && parsed.payload?.riders) {
            setRiders(parsed.payload.riders);
          } else if (parsed.type === 'chat:message' && parsed.payload?.message) {
            setLastWsMessage(parsed.payload.message);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [token, currentUser, upsertOrder]);

  const handleAuthSuccess = (newToken: string, user: AuthUser) => {
    setAuthToken(newToken);
    setToken(newToken);
    setCurrentUser(user);
    setAuthViewOpen(false);
    setDrawerOpen(false);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setToken(null);
    setCurrentUser(null);
    setOrders([]);
    setRiders([]);
    setLastWsMessage(null);
    setCustomerTab('home');
    setDrawerOpen(false);
  };

  const currentRider = useMemo<Rider | null>(() => {
    if (!currentUser || currentUser.role !== 'rider') return null;
    const found = riders.find((r) => r.id === currentUser.id);
    if (found) return found;
    return {
      id: currentUser.id,
      name: currentUser.name,
      phone: currentUser.phone,
      vehicleType: currentUser.vehicleType ?? 'motorcycle',
      active: true,
      lat: SERAI_NAURANG_CENTER.lat,
      lng: SERAI_NAURANG_CENTER.lng,
      locationUpdatedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }, [currentUser, riders]);

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

  const quotaBanner = mapsQuotaExceeded && (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  );

  const offlineBanner = !isOnline && (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>{lang === 'ur' ? 'آف لائن موڈ' : 'Offline Mode — Cached data active'}</span>
    </div>
  );

  if (authViewOpen && !currentUser) {
    return (
      <>
        {quotaBanner}
        {offlineBanner}
        <UnifiedAuthPage
          lang={lang}
          setLang={setLang}
          onAuthSuccess={handleAuthSuccess}
          onBackToHome={() => setAuthViewOpen(false)}
        />
      </>
    );
  }

  const activeRole = currentUser?.role ?? 'customer';

  return (
    <APIProvider apiKey={mapsApiKey} language={lang} region="PK">
      <div
        className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-8 overflow-x-hidden"
        dir={lang === 'ur' ? 'rtl' : 'ltr'}
      >
        {quotaBanner}
        {offlineBanner}

        {/* Green Top Header matching Reference UI (Clean & Android 360px safe) */}
        <header className="bg-[#22A84A] text-white sticky top-0 z-40 shadow-xs">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="p-2 -ml-1.5 rounded-xl hover:bg-white/15 md:hidden cursor-pointer shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <img
                src="/assets/aistudio/logo_14f7aab6.jpeg"
                alt="SND Logo"
                className="w-9 h-9 rounded-full object-cover bg-white p-0.5 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <p className="font-display font-bold text-sm sm:text-base tracking-tight leading-tight truncate">
                  {lang === 'ur' ? 'سرائے نورنگ' : 'SERAI NAURANG'}
                </p>
                <p className="text-[11px] text-emerald-50 font-medium leading-tight truncate">
                  {lang === 'ur' ? 'ڈلیوری ایپ' : 'Delivery App'}
                </p>
              </div>
            </div>

            {/* Desktop Single-Line Navigation */}
            <nav className="hidden md:flex items-center gap-5 text-sm font-semibold">
              {activeRole === 'customer' && (
                <>
                  <button
                    type="button"
                    onClick={() => setCustomerTab('home')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      customerTab === 'home' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.home}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerTab('map')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      customerTab === 'map' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.trackMap}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerTab('orders')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      customerTab === 'orders' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.orders}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerTab('chat')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      customerTab === 'chat' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.chat}
                  </button>
                </>
              )}

              {activeRole === 'rider' && (
                <>
                  <button
                    type="button"
                    onClick={() => setRiderTab('orders')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      riderTab === 'orders' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.orders}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRiderTab('map')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      riderTab === 'map' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.trackMap}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRiderTab('chat')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      riderTab === 'chat' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.chat}
                  </button>
                </>
              )}

              {activeRole === 'admin' && (
                <>
                  <button
                    type="button"
                    onClick={() => setAdminTab('orders')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      adminTab === 'orders' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.orders}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('riders')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      adminTab === 'riders' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {lang === 'ur' ? 'رائیڈرز' : 'Riders'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('map')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      adminTab === 'map' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.trackMap}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('chat')}
                    className={`whitespace-nowrap shrink-0 cursor-pointer transition ${
                      adminTab === 'chat' ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {t.chat}
                  </button>
                </>
              )}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-[11px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[34px]"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
              </button>
              <PWAInstallButton lang={lang} compact />
              {currentUser ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[34px]"
                  title={t.signOut}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthViewOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white text-[#22A84A] hover:bg-emerald-50 text-xs font-bold cursor-pointer whitespace-nowrap min-h-[34px]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.loginRegister}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex">
            <div className="w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/assets/aistudio/logo_14f7aab6.jpeg"
                      alt="SND"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">{t.appName}</p>
                      <p className="text-[11px] text-[#22A84A] font-semibold capitalize">
                        {currentUser ? currentUser.role : lang === 'ur' ? 'مہمان' : 'Guest'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {currentUser ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <p className="font-bold text-slate-900">{currentUser.name}</p>
                    <p className="text-slate-600 tabular-nums">{currentUser.phone}</p>
                    {currentUser.email && (
                      <p className="text-slate-500 truncate">{currentUser.email}</p>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setAuthViewOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#22A84A] text-white text-xs font-bold cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{t.loginRegister}</span>
                  </button>
                )}

                <PWAInstallButton lang={lang} />
              </div>

              {currentUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.signOut}</span>
                </button>
              )}
            </div>
            <div className="flex-1" onClick={() => setDrawerOpen(false)} />
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6">
          {activeRole === 'customer' && (
            <CustomerDashboard
              lang={lang}
              activeTab={customerTab}
              setActiveTab={setCustomerTab}
              user={currentUser}
              orders={orders}
              onOrderCreated={upsertOrder}
              onOrderUpdated={upsertOrder}
              onRequireAuth={() => setAuthViewOpen(true)}
              incomingWsMessage={lastWsMessage}
            />
          )}

          {activeRole === 'rider' && currentUser && currentRider && (
            <RiderDashboard
              lang={lang}
              activeTab={riderTab}
              currentId={currentUser.id}
              currentRider={currentRider}
              allRiders={riders}
              assignedOrders={orders}
              onOrderUpdated={upsertOrder}
              onRiderSelfUpdated={(updated) =>
                setRiders((prev) =>
                  prev.some((r) => r.id === updated.id)
                    ? prev.map((r) => (r.id === updated.id ? updated : r))
                    : [...prev, updated]
                )
              }
              incomingWsMessage={lastWsMessage}
            />
          )}

          {activeRole === 'admin' && currentUser && (
            <AdminDashboard
              lang={lang}
              activeTab={adminTab}
              adminId={currentUser.id}
              adminName={currentUser.name}
              riders={riders}
              orders={orders}
              onOrderUpdated={upsertOrder}
              onRidersUpdated={setRiders}
              incomingWsMessage={lastWsMessage}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (Matches Reference UI) */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 md:hidden pb-safe">
          <div className="grid grid-cols-4 h-16 items-center">
            {activeRole === 'customer' && !currentUser && (
              <>
                <button
                  type="button"
                  onClick={() => setCustomerTab('home')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'home' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Home className="w-5 h-5" />
                  <span>{t.home}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('map')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'map' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MapIcon className="w-5 h-5" />
                  <span>{t.trackMap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('orders')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'orders' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Package className="w-5 h-5" />
                  <span>{t.orders}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthViewOpen(true)}
                  className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                >
                  <UserCircle2 className="w-5 h-5" />
                  <span>{t.account}</span>
                </button>
              </>
            )}

            {activeRole === 'customer' && currentUser && (
              <>
                <button
                  type="button"
                  onClick={() => setCustomerTab('home')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'home' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Home className="w-5 h-5" />
                  <span>{t.home}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('map')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'map' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MapIcon className="w-5 h-5" />
                  <span>{t.trackMap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('orders')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'orders' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Package className="w-5 h-5" />
                  <span>{t.orders}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('chat')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    customerTab === 'chat' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>{t.chat}</span>
                </button>
              </>
            )}

            {activeRole === 'rider' && (
              <>
                <button
                  type="button"
                  onClick={() => setRiderTab('orders')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    riderTab === 'orders' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Package className="w-5 h-5" />
                  <span>{t.orders}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRiderTab('map')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    riderTab === 'map' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MapIcon className="w-5 h-5" />
                  <span>{t.trackMap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRiderTab('chat')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    riderTab === 'chat' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>{t.chat}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 cursor-pointer"
                >
                  <UserCircle2 className="w-5 h-5" />
                  <span>{t.account}</span>
                </button>
              </>
            )}

            {activeRole === 'admin' && (
              <>
                <button
                  type="button"
                  onClick={() => setAdminTab('orders')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    adminTab === 'orders' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Package className="w-5 h-5" />
                  <span>{t.orders}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('riders')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    adminTab === 'riders' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <Users className="w-5 h-5" />
                  <span>{lang === 'ur' ? 'رائیڈرز' : 'Riders'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('map')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    adminTab === 'map' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MapIcon className="w-5 h-5" />
                  <span>{t.trackMap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('chat')}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    adminTab === 'chat' ? 'text-[#22A84A]' : 'text-slate-500'
                  }`}
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>{t.chat}</span>
                </button>
              </>
            )}
          </div>
        </nav>
      </div>
    </APIProvider>
  );
}
