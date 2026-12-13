import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  UserPlus,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { TRANSLATIONS } from '../i18n/translations';
import { ChatMessage, Language, Order, Rider, VehicleType } from '../types';
import { ChatPanel } from './ChatPanel';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface AdminDashboardProps {
  lang: Language;
  activeTab: 'orders' | 'riders' | 'map' | 'chat';
  adminId: string;
  adminName: string;
  riders: Rider[];
  orders: Order[];
  onOrderUpdated: (order: Order) => void;
  onRidersUpdated: (riders: Rider[]) => void;
  incomingWsMessage?: ChatMessage | null;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  activeTab,
  adminId,
  adminName,
  riders,
  orders,
  onOrderUpdated,
  onRidersUpdated,
  incomingWsMessage,
}) => {
  const t = TRANSLATIONS[lang];
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'active' | 'completed'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  // Rider Add / Edit State (Phone + Password — NO Google email needed!)
  const [editingRiderId, setEditingRiderId] = useState<string | null>(null);
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [riderPassword, setRiderPassword] = useState('');
  const [riderVehicle, setRiderVehicle] = useState<VehicleType>('motorcycle');
  const [riderActive, setRiderActive] = useState(true);
  const [savingRider, setSavingRider] = useState(false);

  // Initial Seed Riders Password
  const [seedPassword, setSeedPassword] = useState('');
  const [seeding, setSeeding] = useState(false);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'pending') {
      return orders.filter((o) => o.status === 'pending' || o.status === 'scheduled_daytime');
    }
    if (orderFilter === 'active') {
      return orders.filter(
        (o) => o.status === 'assigned' || o.status === 'picked_up' || o.status === 'on_the_way'
      );
    }
    if (orderFilter === 'completed') {
      return orders.filter((o) => o.status === 'completed');
    }
    return orders;
  }, [orders, orderFilter]);

  const assignRiderToOrder = async (orderId: string, payload: { riderId?: string; autoAssign?: boolean }) => {
    setActionError(null);
    try {
      const res = await apiFetch<{ order: Order }>(`/api/orders/${orderId}/assign`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onOrderUpdated(res.order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to assign rider.');
    }
  };

  const resetRiderForm = () => {
    setEditingRiderId(null);
    setRiderName('');
    setRiderPhone('');
    setRiderPassword('');
    setRiderVehicle('motorcycle');
    setRiderActive(true);
  };

  const startEditRider = (rider: Rider) => {
    setEditingRiderId(rider.id);
    setRiderName(rider.name);
    setRiderPhone(rider.phone);
    setRiderPassword('');
    setRiderVehicle(rider.vehicleType);
    setRiderActive(rider.active);
    setActionError(null);
  };

  const handleSaveRider = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = riderName.trim();
    const cleanPhone = riderPhone.trim();
    const cleanPass = riderPassword.trim();
    if (!cleanName || !cleanPhone || savingRider) return;
    if (!editingRiderId && cleanPass.length < 4) {
      setActionError(
        lang === 'ur'
          ? 'نئے رائیڈر کے لیے کم از کم 4 حروف کا پاس ورڈ درج کریں۔'
          : 'Please enter a password (min 4 characters) for the new rider.'
      );
      return;
    }

    setSavingRider(true);
    setActionError(null);
    try {
      if (editingRiderId) {
        const res = await apiFetch<{ rider: Rider }>(`/api/riders/${editingRiderId}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: cleanName,
            phone: cleanPhone,
            password: cleanPass || undefined,
            vehicleType: riderVehicle,
            active: riderActive,
          }),
        });
        onRidersUpdated(riders.map((r) => (r.id === res.rider.id ? res.rider : r)));
      } else {
        const res = await apiFetch<{ rider: Rider }>('/api/riders', {
          method: 'POST',
          body: JSON.stringify({
            name: cleanName,
            phone: cleanPhone,
            password: cleanPass,
            vehicleType: riderVehicle,
            active: riderActive,
          }),
        });
        onRidersUpdated([...riders, res.rider]);
      }
      resetRiderForm();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save rider.');
    } finally {
      setSavingRider(false);
    }
  };

  const handleDeleteRider = async (rider: Rider) => {
    setActionError(null);
    try {
      await apiFetch(`/api/riders/${rider.id}`, { method: 'DELETE' });
      onRidersUpdated(riders.filter((r) => r.id !== rider.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete rider.');
    }
  };

  const handleSeedInitialRiders = async () => {
    if (riders.length > 0 || seeding) return;
    if (seedPassword.trim().length < 4) {
      setActionError(
        lang === 'ur'
          ? '4 رائیڈرز شامل کرنے کے لیے کم از کم 4 حروف کا ابتدائی پاس ورڈ لکھیں۔'
          : 'Enter a shared initial password (min 4 characters) to register the 4 core riders.'
      );
      return;
    }
    setSeeding(true);
    setActionError(null);
    try {
      const res = await apiFetch<{ riders: Rider[] }>('/api/riders/seed-default', {
        method: 'POST',
        body: JSON.stringify({ initialPassword: seedPassword.trim() }),
      });
      onRidersUpdated(res.riders);
      setSeedPassword('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load default riders.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs">
          <p className="text-xs text-slate-500">{lang === 'ur' ? 'کل آرڈرز' : 'Total Orders'}</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{orders.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs">
          <p className="text-xs text-slate-500">{lang === 'ur' ? 'زیر التواء' : 'Pending / Scheduled'}</p>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
            {orders.filter((o) => o.status === 'pending' || o.status === 'scheduled_daytime').length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs">
          <p className="text-xs text-slate-500">{lang === 'ur' ? 'مکمل شدہ' : 'Completed'}</p>
          <p className="text-xl sm:text-2xl font-extrabold text-[#22A84A] mt-1 tabular-nums">
            {orders.filter((o) => o.status === 'completed').length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs">
          <p className="text-xs text-slate-500">{lang === 'ur' ? 'کل رائیڈرز' : 'Registered Riders'}</p>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{riders.length}</p>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      {/* TAB 1: ORDERS & DISPATCH */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
              {(['all', 'pending', 'active', 'completed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOrderFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer whitespace-nowrap ${
                    orderFilter === f ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {order.customerName} · <span className="tabular-nums">{order.customerPhone}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {order.category} · {t.statusLabels[order.status]} ·{' '}
                      <strong className="text-[#22A84A] tabular-nums">
                        Rs. {order.deliveryFeePkr}
                      </strong>
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-700 capitalize shrink-0">
                    {order.vehicleType === 'rickshaw' ? '🛺' : '🏍️'} {order.vehicleType}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100 break-words">
                  {order.itemsText}
                </p>
                <p className="text-xs text-slate-600 break-words">{order.deliveryAddress}</p>

                {order.status === 'completed' && order.completedByRiderName && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-[#22A84A] shrink-0" />
                    <span>
                      {t.completedBy}: {order.completedByRiderName}
                    </span>
                  </div>
                )}

                {order.status !== 'completed' && order.status !== 'cancelled' && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <select
                      value={order.assignedRiderId ?? ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          void assignRiderToOrder(order.id, { riderId: e.target.value });
                        }
                      }}
                      className="flex-1 min-w-[150px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
                    >
                      <option value="">{t.manualAssign}...</option>
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.vehicleType})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => void assignRiderToOrder(order.id, { autoAssign: true })}
                      disabled={riders.filter((r) => r.active).length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#22A84A] text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{t.autoAssignRider}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: RIDERS MANAGEMENT (Admin Registers/Edits/Deletes Riders with Phone & Password) */}
      {activeTab === 'riders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveRider}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#22A84A]" />
                <span>{editingRiderId ? t.editRider : t.addRider}</span>
              </h3>
              {editingRiderId && (
                <button
                  type="button"
                  onClick={resetRiderForm}
                  className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.fullName}
              </label>
              <input
                type="text"
                required
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneNumber} ({lang === 'ur' ? 'لاگ ان کے لیے' : 'for Login'})
              </label>
              <input
                type="tel"
                required
                placeholder="03XX XXXXXXX"
                value={riderPhone}
                onChange={(e) => setRiderPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {editingRiderId
                  ? lang === 'ur'
                    ? 'نیا پاس ورڈ (تبدیل کرنے کے لیے لکھیں)'
                    : 'New Password (optional when editing)'
                  : lang === 'ur'
                  ? 'رائیڈر لاگ ان پاس ورڈ (کم از کم 4 حروف)'
                  : 'Rider Login Password (min 4 chars)'}
              </label>
              <input
                type="password"
                required={!editingRiderId}
                placeholder="••••••••"
                value={riderPassword}
                onChange={(e) => setRiderPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.vehicleType}
                </label>
                <select
                  value={riderVehicle}
                  onChange={(e) => setRiderVehicle(e.target.value as VehicleType)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="motorcycle">Motorcycle</option>
                  <option value="rickshaw">Rickshaw</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={riderActive}
                    onChange={(e) => setRiderActive(e.target.checked)}
                    className="rounded border-slate-300 text-[#22A84A]"
                  />
                  <span>{lang === 'ur' ? 'فعال ہے' : 'Active'}</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingRider}
              className="w-full py-2.5 rounded-xl bg-[#22A84A] text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {savingRider ? '...' : editingRiderId ? t.editRider : t.addRider}
            </button>

            {riders.length === 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  {lang === 'ur'
                    ? 'تمام 4 بنیادی رائیڈرز کو ایک ساتھ شامل کریں:'
                    : 'Quick-Register Your 4 Core Riders (Munawar, Zohaib, Wasif, Ashir):'}
                </p>
                <input
                  type="password"
                  value={seedPassword}
                  onChange={(e) => setSeedPassword(e.target.value)}
                  placeholder={
                    lang === 'ur'
                      ? 'ابتدائی رائیڈر پاس ورڈ لکھیں...'
                      : 'Set initial password for all 4 riders...'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSeedInitialRiders}
                  disabled={seeding}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{seeding ? '...' : t.seedInitialRiders}</span>
                </button>
              </div>
            )}
          </form>

          <div className="lg:col-span-7 space-y-3">
            {riders.map((rider) => (
              <div
                key={rider.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">
                    {rider.name} ·{' '}
                    <span className="capitalize text-[#22A84A]">
                      {rider.vehicleType === 'rickshaw' ? '🛺' : '🏍️'} {rider.vehicleType}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 tabular-nums">{rider.phone}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {rider.active ? 'Active' : 'Inactive'} · GPS: {rider.lat.toFixed(4)}, {rider.lng.toFixed(4)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditRider(rider)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.editRider}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRider(rider)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.deleteRider}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: FLEET GOOGLE MAP */}
      {activeTab === 'map' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="text-base sm:text-lg font-bold text-slate-900">{t.fleetMapTitle}</h3>
          <LiveDeliveryMap
            lang={lang}
            mode="fleet"
            riders={riders}
            activeOrders={orders}
          />
        </div>
      )}

      {/* TAB 4: ADMIN CHAT & VOICE */}
      {activeTab === 'chat' && (
        <ChatPanel
          lang={lang}
          currentId={adminId}
          currentName={adminName}
          currentRole="admin"
          incomingWsMessage={incomingWsMessage}
        />
      )}
    </div>
  );
};
