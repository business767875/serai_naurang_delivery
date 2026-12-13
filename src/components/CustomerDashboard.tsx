import React, { useMemo, useRef, useState } from 'react';
import {
  Bike,
  Clock,
  Crosshair,
  LogIn,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import {
  calculateDeliveryFeePkr,
  calculateDistanceKm,
  CatalogCategory,
  DELIVERY_CATEGORIES,
  isDaytimeDeliveryOpen,
  SERAI_NAURANG_CENTER,
  SERVICE_RADIUS_KM,
} from '../data/catalog';
import { TRANSLATIONS } from '../i18n/translations';
import { AuthUser, ChatMessage, Language, Order, VehicleType } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { ChatPanel } from './ChatPanel';
import { ContactDirectory } from './ContactDirectory';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface CustomerDashboardProps {
  lang: Language;
  activeTab: 'home' | 'map' | 'orders' | 'chat';
  setActiveTab: (tab: 'home' | 'map' | 'orders' | 'chat') => void;
  user: AuthUser | null;
  orders: Order[];
  onOrderCreated: (order: Order) => void;
  onOrderUpdated: (order: Order) => void;
  onRequireAuth: () => void;
  incomingWsMessage?: ChatMessage | null;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  lang,
  activeTab,
  setActiveTab,
  user,
  orders,
  onOrderCreated,
  onOrderUpdated,
  onRequireAuth,
  incomingWsMessage,
}) => {
  const t = TRANSLATIONS[lang];
  const daytimeOpen = isDaytimeDeliveryOpen();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CatalogCategory | null>(null);
  const [basketItems, setBasketItems] = useState<string[]>([]);
  const [customItemText, setCustomItemText] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || 'Serai Naurang');
  const [deliveryLoc, setDeliveryLoc] = useState<{ lat: number; lng: number }>(
    SERAI_NAURANG_CENTER
  );
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const pickerRef = useRef<HTMLElement | null>(null);

  const straightDistanceKm = useMemo(
    () =>
      calculateDistanceKm(
        SERAI_NAURANG_CENTER.lat,
        SERAI_NAURANG_CENTER.lng,
        deliveryLoc.lat,
        deliveryLoc.lng
      ),
    [deliveryLoc]
  );

  const effectiveDistanceKm = routeDistanceKm ?? Math.max(1, straightDistanceKm);
  const deliveryFeePkr = calculateDeliveryFeePkr(effectiveDistanceKm);
  const isOutOfRange = straightDistanceKm > SERVICE_RADIUS_KM;

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DELIVERY_CATEGORIES;
    return DELIVERY_CATEGORIES.filter(
      (cat) =>
        cat.en.toLowerCase().includes(q) ||
        cat.ur.includes(q) ||
        cat.items.some(
          (item) => item.en.toLowerCase().includes(q) || item.ur.includes(q)
        )
    );
  }, [searchQuery]);

  const matchingItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ cat: CatalogCategory; label: string }> = [];
    for (const cat of DELIVERY_CATEGORIES) {
      for (const item of cat.items) {
        if (item.en.toLowerCase().includes(q) || item.ur.includes(q)) {
          results.push({ cat, label: lang === 'ur' ? item.ur : item.en });
        }
      }
    }
    return results;
  }, [searchQuery, lang]);

  const activeTrackedOrder = useMemo(() => {
    if (selectedOrderId) {
      return orders.find((o) => o.id === selectedOrderId) ?? null;
    }
    return (
      orders.find(
        (o) =>
          o.status === 'assigned' ||
          o.status === 'picked_up' ||
          o.status === 'on_the_way'
      ) ?? orders[0] ?? null
    );
  }, [orders, selectedOrderId]);

  const openCategoryPicker = (cat: CatalogCategory, autoAddLabel?: string) => {
    setSelectedCategory(cat);
    if (autoAddLabel) {
      setBasketItems((prev) => (prev.includes(autoAddLabel) ? prev : [...prev, autoAddLabel]));
    }
    setTimeout(() => {
      pickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const toggleItemInBasket = (label: string) => {
    setBasketItems((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  };

  const handleAddCustomItem = () => {
    const clean = customItemText.trim();
    if (!clean) return;
    if (basketItems.length < 30 && !basketItems.includes(clean)) {
      setBasketItems((prev) => [...prev, clean]);
    }
    setCustomItemText('');
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRouteDistanceKm(null);
        setDeliveryLoc({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setOrderFeedback(
          lang === 'ur'
            ? 'GPS لوکیشن حاصل نہیں ہو سکی۔ براہ کرم نقشے پر جگہ منتخب کریں۔'
            : 'Unable to read device GPS. Please tap your location on the map.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (basketItems.length === 0 || isOutOfRange || submitting) return;

    setSubmitting(true);
    setOrderFeedback(null);

    try {
      const categoryLabel = selectedCategory
        ? lang === 'ur'
          ? selectedCategory.ur
          : selectedCategory.en
        : lang === 'ur'
        ? 'مکس آرڈر'
        : 'General Delivery';

      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          category: categoryLabel,
          items: basketItems.slice(0, 30),
          vehicleType,
          deliveryAddress: deliveryAddress.trim() || 'Serai Naurang',
          deliveryLat: deliveryLoc.lat,
          deliveryLng: deliveryLoc.lng,
          routeDistanceKm: effectiveDistanceKm,
          notes: notes.trim(),
        }),
      });

      onOrderCreated(res.order);
      setBasketItems([]);
      setNotes('');
      setSelectedCategory(null);
      setOrderFeedback(
        res.order.scheduledForDaytime
          ? `${t.orderPlacedSuccess} (${t.scheduledOrderNote})`
          : t.orderPlacedSuccess
      );
      setActiveTab('orders');
    } catch (err) {
      setOrderFeedback(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReorder = (order: Order) => {
    setBasketItems(order.items);
    setVehicleType(order.vehicleType);
    setDeliveryAddress(order.deliveryAddress);
    setDeliveryLoc({ lat: order.deliveryLat, lng: order.deliveryLng });
    setSelectedCategory(DELIVERY_CATEGORIES[0]);
    setActiveTab('home');
  };

  const handleCancelOrder = async (order: Order) => {
    try {
      const res = await apiFetch<{ order: Order }>(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
      });
      onOrderUpdated(res.order);
    } catch (err) {
      setOrderFeedback(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  };

  // Top 4 Quick Tiles matching Reference UI: Food, Medicine, Grocery, Fruits & Vegetables
  const foodCat = DELIVERY_CATEGORIES.find((c) => c.id === 'restaurants')!;
  const medCat = DELIVERY_CATEGORIES.find((c) => c.id === 'medical')!;
  const groceryCat = DELIVERY_CATEGORIES.find((c) => c.id === 'food_grocery')!;
  const householdCat = DELIVERY_CATEGORIES.find((c) => c.id === 'household')!;

  const topQuickTiles = [
    {
      id: 'top-food',
      labelEn: 'Food',
      labelUr: 'کھانا',
      iconKey: 'restaurant' as const,
      colorBg: '#F59E0B',
      onClick: () => openCategoryPicker(foodCat),
    },
    {
      id: 'top-med',
      labelEn: 'Medicine',
      labelUr: 'ادویات',
      iconKey: 'medical' as const,
      colorBg: '#2563EB',
      onClick: () => openCategoryPicker(medCat),
    },
    {
      id: 'top-grocery',
      labelEn: 'Grocery',
      labelUr: 'کریانہ',
      iconKey: 'grocery' as const,
      colorBg: '#22A84A',
      onClick: () => openCategoryPicker(groceryCat),
    },
    {
      id: 'top-fruits',
      labelEn: 'Fruits & Veg',
      labelUr: 'پھل و سبزیاں',
      iconKey: 'fruits_veg' as const,
      colorBg: '#84CC16',
      onClick: () =>
        openCategoryPicker(
          groceryCat,
          lang === 'ur' ? 'سبزیاں' : 'Vegetables'
        ),
    },
  ];

  const renderGuestPrompt = (title: string, subtitle: string) => (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
      <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#22A84A] flex items-center justify-center mx-auto">
        <LogIn className="w-7 h-7" />
      </div>
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-md mx-auto">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onRequireAuth}
        className="px-6 py-3 rounded-2xl bg-[#22A84A] text-white font-bold text-sm hover:bg-emerald-700 transition cursor-pointer"
      >
        {t.loginRegister}
      </button>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {orderFeedback && (
        <div className="rounded-2xl bg-[#22A84A] text-white px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-2 shadow-xs">
          <span>{orderFeedback}</span>
          <button
            type="button"
            onClick={() => setOrderFeedback(null)}
            className="p-1 hover:bg-white/20 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: HOME (Faithful to Reference UI + 360px Android responsive) */}
      {activeTab === 'home' && (
        <div className="space-y-5 sm:space-y-6">
          {/* Reference Pill Search Bar */}
          <div className="relative">
            <Search className="w-5 h-5 text-slate-500 absolute top-1/2 -translate-y-1/2 left-4" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-full bg-[#EAECEF] border border-slate-200/80 pl-11 pr-4 py-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#22A84A] transition shadow-2xs"
            />
          </div>

          {/* Direct Matching Items Quick-Add when searching */}
          {matchingItems.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
              <div className="flex flex-wrap gap-2">
                {matchingItems.map((m, idx) => (
                  <button
                    key={`${m.label}-${idx}`}
                    type="button"
                    onClick={() => openCategoryPicker(m.cat, m.label)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Top Categories Row (Matches Reference UI 4-card compact row) */}
          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-2.5 sm:mb-3">
              {t.topCategories}
            </h2>
            <div className="grid grid-cols-4 gap-2 sm:gap-4">
              {topQuickTiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className="bg-white rounded-2xl border border-slate-200/80 p-2 sm:p-4 shadow-xs hover:shadow-md hover:border-[#22A84A] transition flex flex-col items-center text-center gap-1.5 sm:gap-2 cursor-pointer min-w-0"
                >
                  <CategoryIcon iconKey={tile.iconKey} colorBg={tile.colorBg} variant="square" />
                  <span className="text-[11px] sm:text-xs font-bold text-slate-800 leading-tight line-clamp-2 w-full">
                    {lang === 'ur' ? tile.labelUr : tile.labelEn}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Main Delivery Banners */}
          <section className="space-y-2.5 sm:space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {lang === 'ur' ? 'نمایاں ڈلیوری سروسز' : 'Featured Delivery Banners'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center">
              <button
                type="button"
                onClick={() => openCategoryPicker(groceryCat)}
                className="md:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer text-left"
              >
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-09_at_7.33.05_PM_d0383e93.jpeg"
                  alt="Serai Naurang Delivery App - Rs 100 Per KM"
                  className="w-full h-auto block"
                  referrerPolicy="no-referrer"
                />
              </button>
              <button
                type="button"
                onClick={() => openCategoryPicker(groceryCat)}
                className="md:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer text-left"
              >
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-10_at_7.49.46_PM_79bc464c.jpeg"
                  alt="Serai Naurang Fast Delivery"
                  className="w-full h-auto block"
                  referrerPolicy="no-referrer"
                />
              </button>
            </div>
          </section>

          {/* Categories 2-Column Mobile / 3-Column Desktop Grid (Matches Reference UI) */}
          <section>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-2.5 sm:mb-3">
              {t.categories}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filteredCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openCategoryPicker(cat)}
                  className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-5 shadow-xs hover:shadow-md hover:border-[#22A84A] transition flex flex-col items-center text-center gap-2.5 sm:gap-3 cursor-pointer min-w-0"
                >
                  <CategoryIcon iconKey={cat.iconKey} colorBg={cat.colorBg} variant="circle" />
                  <div className="min-w-0 w-full">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {lang === 'ur' ? cat.ur : cat.en}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {cat.items.length} {lang === 'ur' ? 'اشیاء' : 'items'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Special Shops & Daily Essentials Banners */}
          <section className="space-y-2.5 sm:space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {lang === 'ur' ? 'خصوصی پیشکشیں اور دکانیں' : 'Special Shops & Daily Offers'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 items-start">
              <button
                type="button"
                onClick={() =>
                  openCategoryPicker(
                    foodCat,
                    lang === 'ur'
                      ? 'فاسٹ فوڈ (برگر، پیزا، شوارما)'
                      : 'Fast Food'
                  )
                }
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col text-left"
              >
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-09_at_7.13.25_PM_3647b171.jpeg"
                  alt="Chatkaara Express Local Fast Food Delivery"
                  className="w-full h-auto block"
                  referrerPolicy="no-referrer"
                />
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {lang === 'ur' ? 'فاسٹ فوڈ آرڈر کریں' : 'Fast Food & Restaurants'}
                  </span>
                  <span className="text-[11px] font-bold text-[#22A84A] shrink-0">
                    {lang === 'ur' ? 'آرڈر +' : 'Order +'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  openCategoryPicker(
                    householdCat,
                    lang === 'ur' ? 'فیس واش' : 'Face Wash'
                  )
                }
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col text-left"
              >
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-09_at_7.13.23_PM_13fecc84.jpeg"
                  alt="Beauty and Care Cosmetics and Daily Use Shop"
                  className="w-full h-auto block"
                  referrerPolicy="no-referrer"
                />
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {lang === 'ur' ? 'بیوٹی اینڈ کیئر آئٹمز' : 'Beauty, Soap & Shampoo'}
                  </span>
                  <span className="text-[11px] font-bold text-[#22A84A] shrink-0">
                    {lang === 'ur' ? 'آرڈر +' : 'Order +'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  openCategoryPicker(
                    groceryCat,
                    lang === 'ur' ? 'چائے کی پتی' : 'Tea (Chai Patti)'
                  )
                }
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col text-left"
              >
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-09_at_7.13.24_PM_bcc5195f.jpeg"
                  alt="Winter Essentials, Honey, Green Tea & Dry Fruits"
                  className="w-full h-auto block"
                  referrerPolicy="no-referrer"
                />
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {lang === 'ur' ? 'روزمرہ و سردیوں کا سامان' : 'Honey, Tea & Essentials'}
                  </span>
                  <span className="text-[11px] font-bold text-[#22A84A] shrink-0">
                    {lang === 'ur' ? 'آرڈر +' : 'Order +'}
                  </span>
                </div>
              </button>
            </div>
          </section>

          {/* Compact Daytime Hours + Fee Strip */}
          <div
            className={`rounded-2xl px-3.5 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
              daytimeOpen
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="font-medium leading-snug">
                {daytimeOpen ? t.daytimeOpen : t.nighttimeNotice}
              </span>
            </div>
            <span className="font-bold whitespace-nowrap shrink-0">{t.deliveryFeeRate}</span>
          </div>

          {/* Category Item Picker & Order Builder Panel */}
          {(selectedCategory || basketItems.length > 0) && (
            <section
              ref={pickerRef}
              className="bg-white rounded-3xl border border-emerald-200 p-4 sm:p-6 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                    {selectedCategory
                      ? lang === 'ur'
                        ? selectedCategory.ur
                        : selectedCategory.en
                      : t.cartSummary}
                  </h3>
                  <p className="text-xs text-slate-500">{t.selectItems}</p>
                </div>
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {selectedCategory && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
                  {selectedCategory.items.map((item) => {
                    const label = lang === 'ur' ? item.ur : item.en;
                    const active = basketItems.includes(label);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItemInBasket(label)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer min-w-0 ${
                          active
                            ? 'bg-[#22A84A] border-[#22A84A] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#22A84A]'
                        }`}
                      >
                        <p className="font-semibold text-xs sm:text-sm leading-snug break-words">
                          {label}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          {lang === 'ur' ? item.unitHintUr : item.unitHintEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Custom Item / Any Product in Serai Naurang */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customItemText}
                  onChange={(e) => setCustomItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomItem();
                    }
                  }}
                  placeholder={t.customItemPlaceholder}
                  className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomItem}
                  className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.addCustomItem}
                </button>
              </div>

              {/* Order Checkout Form */}
              {basketItems.length > 0 && (
                <form onSubmit={handlePlaceOrder} className="space-y-4 pt-3 border-t border-slate-200">
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">
                      {t.cartSummary} ({basketItems.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {basketItems.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItemInBasket(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold cursor-pointer"
                        >
                          <span>{item}</span>
                          <Trash2 className="w-3 h-3 text-rose-500" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Vehicle Type: Motorcycle or Rickshaw */}
                  <div>
                    <p className="text-xs font-bold text-slate-700 mb-2">{t.vehicleType}</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setVehicleType('motorcycle')}
                        className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          vehicleType === 'motorcycle'
                            ? 'bg-[#22A84A] text-white border-[#22A84A]'
                            : 'bg-slate-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        <Bike className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t.motorcycle}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVehicleType('rickshaw')}
                        className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          vehicleType === 'rickshaw'
                            ? 'bg-[#22A84A] text-white border-[#22A84A]'
                            : 'bg-slate-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        <span>🛺</span>
                        <span className="truncate">{t.rickshaw}</span>
                      </button>
                    </div>
                  </div>

                  {/* Address & Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {t.deliveryAddress}
                      </label>
                      <input
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'ur' ? 'اضافی ہدایات (اختیاری)' : 'Quantity / Notes (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={lang === 'ur' ? 'مثلاً 2 کلو چینی...' : 'e.g. 2kg sugar, call on arrival...'}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                      />
                    </div>
                  </div>

                  {/* Google Maps Pin Picker & Live Fee Calculator */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-600">{t.pickOnMap}</p>
                      <button
                        type="button"
                        onClick={handleUseGps}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#22A84A] text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>{t.useMyLocation}</span>
                      </button>
                    </div>

                    <LiveDeliveryMap
                      lang={lang}
                      mode="picker"
                      selectedLocation={deliveryLoc}
                      onSelectLocation={(loc) => {
                        setRouteDistanceKm(null);
                        setDeliveryLoc(loc);
                      }}
                      onRouteDistance={(km) => setRouteDistanceKm(km)}
                      heightClass="h-[240px] sm:h-[310px]"
                    />
                  </div>

                  {isOutOfRange && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                      {t.outOfRangeWarning}
                    </div>
                  )}

                  {/* Pricing Summary & Submit */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="space-y-0.5 text-sm">
                      <p className="text-slate-600">
                        {t.distanceLabel}:{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {effectiveDistanceKm} km
                        </strong>
                      </p>
                      <p className="text-slate-600">
                        {t.feeLabel}:{' '}
                        <strong className="text-[#22A84A] text-base tabular-nums">
                          Rs. {deliveryFeePkr}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting || isOutOfRange}
                      className="px-6 py-3.5 rounded-xl bg-[#22A84A] text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer"
                    >
                      {!user
                        ? lang === 'ur'
                          ? 'آرڈر کے لیے لاگ ان / رجسٹر کریں'
                          : 'Login / Register to Place Order'
                        : submitting
                        ? '...'
                        : daytimeOpen
                        ? t.placeOrder
                        : t.scheduleDaytimeOrder}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          <ContactDirectory lang={lang} />
        </div>
      )}

      {/* TAB 2: LIVE MAP (Assigned Rider Only) */}
      {activeTab === 'map' && (
        !user ? (
          renderGuestPrompt(
            t.customerMapTitle,
            lang === 'ur'
              ? 'اپنے آرڈر کے رائیڈر کی لائیو لوکیشن دیکھنے کے لیے لاگ ان کریں۔'
              : 'Login or register to track your assigned rider live on Google Maps.'
          )
        ) : (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">{t.customerMapTitle}</h2>
                  <p className="text-xs text-slate-500">{t.liveTrackingHint}</p>
                </div>
                {orders.length > 0 && (
                  <select
                    value={activeTrackedOrder?.id ?? ''}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="text-xs bg-slate-100 rounded-xl px-3 py-2 font-semibold text-slate-900 max-w-full"
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.category} — {t.statusLabels[o.status]}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {activeTrackedOrder ? (
                <>
                  <LiveDeliveryMap
                    lang={lang}
                    mode="customer_tracking"
                    trackedOrder={activeTrackedOrder}
                  />

                  {activeTrackedOrder.assignedRiderName ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#22A84A] font-semibold">
                          {t.assignedRider}
                        </p>
                        <p className="font-bold text-sm text-slate-900">
                          {activeTrackedOrder.assignedRiderName} (
                          {activeTrackedOrder.assignedRiderVehicle})
                        </p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {activeTrackedOrder.assignedRiderPhone}
                        </p>
                      </div>
                      {activeTrackedOrder.assignedRiderPhone && (
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${activeTrackedOrder.assignedRiderPhone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#22A84A]" />
                            {lang === 'ur' ? 'کال' : 'Call'}
                          </a>
                          <a
                            href={`https://wa.me/${activeTrackedOrder.assignedRiderPhone
                              .replace(/\s+/g, '')
                              .replace(/^0/, '92')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#22A84A] text-white text-xs font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {lang === 'ur'
                        ? 'آپ کے آرڈر پر ابھی کوئی رائیڈر مقرر نہیں ہوا۔ مقرر ہوتے ہی ان کی لائیو لوکیشن نظر آئے گی۔'
                        : 'No rider is assigned to this order yet. Once assigned, their live GPS location will appear here.'}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500 py-8 text-center">{t.noOrdersYet}</p>
              )}
            </div>
          </div>
        )
      )}

      {/* TAB 3: MY ORDERS */}
      {activeTab === 'orders' && (
        !user ? (
          renderGuestPrompt(
            t.myOrders,
            lang === 'ur'
              ? 'اپنے آرڈرز دیکھنے اور ٹریک کرنے کے لیے لاگ ان یا رجسٹر کریں۔'
              : 'Login or register with your mobile number to view your orders.'
          )
        ) : (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.myOrders}</h2>
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                {t.noOrdersYet}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">{order.category}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {t.statusLabels[order.status]} ·{' '}
                            <span className="tabular-nums">{order.distanceKm} km</span> ·{' '}
                            <strong className="text-[#22A84A] tabular-nums">
                              Rs. {order.deliveryFeePkr}
                            </strong>
                          </p>
                        </div>
                        <span className="text-xs font-bold text-slate-700 capitalize shrink-0">
                          {order.vehicleType === 'rickshaw' ? '🛺' : '🏍️'} {order.vehicleType}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-100 break-words">
                        {order.itemsText}
                      </p>

                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-[#22A84A] shrink-0" />
                        <span className="break-words">{order.deliveryAddress}</span>
                      </div>

                      {order.assignedRiderName && (
                        <p className="text-xs font-semibold text-[#22A84A]">
                          {t.assignedRider}: {order.assignedRiderName} ({order.assignedRiderPhone})
                        </p>
                      )}

                      {order.completedByRiderName && (
                        <p className="text-xs font-semibold text-slate-700">
                          {t.completedBy}: {order.completedByRiderName}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {order.assignedRiderId && order.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setActiveTab('map');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#22A84A] text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          {t.trackMap}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                      >
                        {lang === 'ur' ? 'دوبارہ آرڈر کریں' : 'Quick Reorder'}
                      </button>
                      {(order.status === 'pending' || order.status === 'scheduled_daytime') && (
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(order)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                        >
                          {lang === 'ur' ? 'منسوخ کریں' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 4: LIVE CHAT & VOICE */}
      {activeTab === 'chat' && (
        !user ? (
          renderGuestPrompt(
            t.customerSupportChannel,
            lang === 'ur'
              ? 'ایڈمن اور رائیڈرز سے لائیو چیٹ اور وائس میسج کے لیے لاگ ان کریں۔'
              : 'Login or register to chat and send voice notes with Admin & all Riders.'
          )
        ) : (
          <div className="space-y-4">
            <ChatPanel
              lang={lang}
              currentId={user.id}
              currentName={user.name}
              currentRole="customer"
              incomingWsMessage={incomingWsMessage}
            />
            <ContactDirectory lang={lang} />
          </div>
        )
      )}
    </div>
  );
};
