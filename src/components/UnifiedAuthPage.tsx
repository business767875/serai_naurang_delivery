import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  Truck,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { TRANSLATIONS } from '../i18n/translations';
import { AuthUser, Language } from '../types';
import { ContactDirectory } from './ContactDirectory';
import { PWAInstallButton } from './PWAInstallButton';

interface UnifiedAuthPageProps {
  lang: Language;
  setLang: (l: Language) => void;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onBackToHome?: () => void;
}

export const UnifiedAuthPage: React.FC<UnifiedAuthPageProps> = ({
  lang,
  setLang,
  onAuthSuccess,
  onBackToHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Customer registration fields
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('Serai Naurang');
  const [regPassword, setRegPassword] = useState('');

  // First-time Admin setup (visible only via ?admin=setup when unconfigured, never on regular customer login)
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [isAdminSetupUrl] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('admin') === 'setup'
  );
  const [adminSetupPassword, setAdminSetupPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdminSetupUrl) return;
    apiFetch<{ adminConfigured: boolean }>('/api/auth/admin-status')
      .then((res) => {
        setAdminConfigured(res.adminConfigured);
      })
      .catch(() => {});
  }, [isAdminSetupUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !loginPassword) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: loginPassword,
        }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regName.trim().length < 2 || regPhone.trim().length < 7 || regPassword.length < 4) {
      setErrorMsg(
        lang === 'ur'
          ? 'براہ کرم نام، درست موبائل نمبر اور کم از کم 4 ہندسوں کا پاس ورڈ درج کریں۔'
          : 'Please enter a valid name, mobile number, and password (at least 4 characters).'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName.trim(),
          phone: regPhone.trim(),
          address: regAddress.trim() || 'Serai Naurang',
          password: regPassword,
        }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminSetupPassword.trim().length < 4) {
      setErrorMsg('Admin password must be at least 4 characters.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({ password: adminSetupPassword.trim() }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden"
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
    >
      {/* Top Green Header */}
      <header className="bg-[#22A84A] text-white px-3 sm:px-4 h-14 sm:h-16 flex items-center shadow-xs">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="p-2 -ml-1 rounded-xl hover:bg-white/15 cursor-pointer shrink-0"
                aria-label="Back to store"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <img
              src="/assets/aistudio/logo_14f7aab6.jpeg"
              alt="Serai Naurang Delivery Logo"
              className="w-9 h-9 rounded-full object-cover bg-white p-0.5 shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-tight truncate">
                {lang === 'ur' ? 'سرائے نورنگ' : 'SERAI NAURANG'}
              </p>
              <p className="text-[11px] text-emerald-50 font-medium leading-tight truncate">
                {lang === 'ur' ? 'ڈلیوری ایپ' : 'Delivery App'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
            </button>
            <PWAInstallButton lang={lang} compact />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 py-5 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Login & Customer Registration Card */}
          <div className="lg:col-span-6 lg:order-2 bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#22A84A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ur' ? 'لاگ ان' : 'Login'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#22A84A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ur' ? 'کسٹمر رجسٹریشن' : 'Customer Register'}
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t.loginTitle}</h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.loginSubtitle}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ur' ? 'موبائل نمبر' : 'Mobile Number'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3.5" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="03XX XXXXXXX"
                      className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ur' ? 'پاس ورڈ' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3.5" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-[#22A84A] text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer shadow-xs"
                >
                  {loading ? '...' : lang === 'ur' ? 'لاگ ان کریں' : 'Login to Account'}
                </button>

                {isAdminSetupUrl && !adminConfigured && (
                  <div className="pt-3 border-t border-slate-200">
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                      <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4" />
                        <span>
                          {lang === 'ur'
                            ? 'ایڈمن پاس ورڈ مقرر کریں'
                            : 'Initial Owner Setup: Set Admin Password'}
                        </span>
                      </p>
                      <input
                        type="password"
                        value={adminSetupPassword}
                        onChange={(e) => setAdminSetupPassword(e.target.value)}
                        placeholder={lang === 'ur' ? 'نیا ایڈمن پاس ورڈ' : 'Create Admin password (min 4 chars)'}
                        className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleClaimAdmin}
                        disabled={loading}
                        className="w-full py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer"
                      >
                        {lang === 'ur' ? 'ایڈمن فعال کریں' : 'Activate Owner Account'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleRegisterCustomer} className="space-y-3.5">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    {t.customerRegTitle}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{t.customerRegSubtitle}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.fullName}
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={lang === 'ur' ? 'آپ کا نام' : 'Your full name'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.phoneNumber}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="03XX XXXXXXX"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.homeArea}
                  </label>
                  <input
                    type="text"
                    required
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ur' ? 'پاس ورڈ بنائیں (کم از کم 4 حروف)' : 'Create Password (min 4 chars)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#22A84A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-[#22A84A] text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {loading ? '...' : t.saveProfile}
                </button>
              </form>
            )}
          </div>

          {/* Brand & Service Highlights Card */}
          <div className="lg:col-span-6 lg:order-1 bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 flex flex-col justify-between shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/logo_14f7aab6.jpeg"
                  alt="SERAI NAURANG DELIVERY"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
                    {t.appName}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#22A84A] font-semibold mt-1">
                    {t.tagline}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <Truck className="w-5 h-5 text-[#22A84A] mb-1" />
                  <p className="font-bold text-xs text-slate-900">
                    {lang === 'ur' ? 'تیز رفتار ڈلیوری' : 'Fast Delivery'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'ur'
                      ? 'موٹر سائیکل اور رکشہ سروس'
                      : 'Motorcycle & Rickshaw options'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <MapPin className="w-5 h-5 text-[#22A84A] mb-1" />
                  <p className="font-bold text-xs text-slate-900">
                    {lang === 'ur' ? 'لائیو ٹریکنگ' : 'Live Tracking'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'ur'
                      ? 'گوگل میپس پر آرڈر لوکیشن'
                      : 'Track your delivery on Google Maps'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <Clock className="w-5 h-5 text-[#22A84A] mb-1" />
                  <p className="font-bold text-xs text-slate-900">
                    {lang === 'ur' ? 'ڈے ٹائم سروس' : 'Daytime Service'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'ur'
                      ? 'صبح 7:00 تا شام 6:00 بجے'
                      : '7:00 AM – 6:00 PM daily'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>{t.deliveryHoursLabel}</span>
              <span className="font-bold text-[#22A84A]">{t.deliveryFeeRate}</span>
            </div>
          </div>
        </div>

        <ContactDirectory lang={lang} />
      </main>
    </div>
  );
};
