import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, MapPin, Navigation, Phone, Truck } from 'lucide-react';
import { apiFetch } from '../api/client';
import { TRANSLATIONS } from '../i18n/translations';
import { ChatMessage, Language, Order, OrderStatus, Rider } from '../types';
import { ChatPanel } from './ChatPanel';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface RiderDashboardProps {
  lang: Language;
  activeTab: 'orders' | 'map' | 'chat';
  currentId: string;
  currentRider: Rider;
  allRiders: Rider[];
  assignedOrders: Order[];
  onOrderUpdated: (order: Order) => void;
  onRiderSelfUpdated: (rider: Rider) => void;
  incomingWsMessage?: ChatMessage | null;
}

export const RiderDashboard: React.FC<RiderDashboardProps> = ({
  lang,
  activeTab,
  currentId,
  currentRider,
  allRiders,
  assignedOrders,
  onOrderUpdated,
  onRiderSelfUpdated,
  incomingWsMessage,
}) => {
  const t = TRANSLATIONS[lang];
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastSyncRef = useRef<number>(0);

  const activeAssignedOrders = useMemo(
    () =>
      assignedOrders.filter(
        (o) => o.status !== 'completed' && o.status !== 'cancelled'
      ),
    [assignedOrders]
  );

  const pushRiderCoordinates = async (lat: number, lng: number) => {
    const now = Date.now();
    if (now - lastSyncRef.current < 4500) return;
    lastSyncRef.current = now;

    try {
      const res = await apiFetch<{ rider: Rider }>('/api/riders/location', {
        method: 'POST',
        body: JSON.stringify({ lat, lng }),
      });
      onRiderSelfUpdated(res.rider);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Unable to broadcast GPS.');
    }
  };

  const toggleLiveGps = () => {
    setGpsError(null);
    if (gpsActive) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      watchIdRef.current = null;
      setGpsActive(false);
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported on this device.');
      return;
    }

    setGpsActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void pushRiderCoordinates(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGpsError(
          lang === 'ur'
            ? 'لائیو GPS لوکیشن آن کرنے کے لیے لوکیشن کی اجازت دیں۔'
            : 'Please allow location permission to broadcast live GPS.'
        );
        setGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      const res = await apiFetch<{ order: Order }>(`/api/orders/${order.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: nextStatus }),
      });
      onOrderUpdated(res.order);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Rider Live GPS Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-sm sm:text-base text-slate-900 truncate">
            {currentRider.name} ·{' '}
            <span className="text-[#22A84A] capitalize">{currentRider.vehicleType}</span>
          </h2>
          <p className="text-xs text-slate-500 tabular-nums truncate">
            {currentRider.phone} · GPS: {currentRider.lat.toFixed(4)}, {currentRider.lng.toFixed(4)}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleLiveGps}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
            gpsActive
              ? 'bg-[#22A84A] text-white hover:bg-emerald-700'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          <Navigation className="w-4 h-4" />
          <span>{gpsActive ? t.stopLiveGps : t.shareLiveGps}</span>
        </button>
      </div>

      {gpsError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {gpsError}
        </div>
      )}

      {/* TAB 1: ASSIGNED ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            {lang === 'ur' ? 'میرے تفویض کردہ آرڈرز' : 'My Assigned Deliveries'} ({assignedOrders.length})
          </h3>

          {assignedOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              {lang === 'ur'
                ? 'ابھی آپ کو کوئی آرڈر تفویض نہیں کیا گیا۔'
                : 'No orders assigned to you right now.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {assignedOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">{order.customerName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {t.statusLabels[order.status]} ·{' '}
                        <span className="tabular-nums">{order.distanceKm} km</span> ·{' '}
                        <strong className="text-[#22A84A] tabular-nums">
                          Rs. {order.deliveryFeePkr}
                        </strong>
                      </p>
                    </div>
                    <a
                      href={`tel:${order.customerPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-800 shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#22A84A]" />
                      <span className="tabular-nums">{order.customerPhone}</span>
                    </a>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 break-words">
                    {order.itemsText}
                  </p>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-[#22A84A] shrink-0" />
                    <span className="break-words">{order.deliveryAddress}</span>
                  </div>

                  {order.status !== 'completed' && order.status !== 'cancelled' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {order.status === 'assigned' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateOrderStatus(order, 'picked_up')}
                          className="px-3.5 py-2 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 cursor-pointer"
                        >
                          {t.markPickedUp}
                        </button>
                      )}
                      {(order.status === 'assigned' || order.status === 'picked_up') && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateOrderStatus(order, 'on_the_way')}
                          className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          {t.markOnTheWay}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleUpdateOrderStatus(order, 'completed')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22A84A] text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t.completeOrder}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ALL RIDERS LIVE FLEET MAP */}
      {activeTab === 'map' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="text-base sm:text-lg font-bold text-slate-900">{t.fleetMapTitle}</h3>
          <LiveDeliveryMap
            lang={lang}
            mode="fleet"
            riders={allRiders}
            activeOrders={activeAssignedOrders}
          />
        </div>
      )}

      {/* TAB 3: FLEET & CUSTOMER CHAT + VOICE */}
      {activeTab === 'chat' && (
        <ChatPanel
          lang={lang}
          currentId={currentId}
          currentName={currentRider.name}
          currentRole="rider"
          incomingWsMessage={incomingWsMessage}
        />
      )}
    </div>
  );
};
