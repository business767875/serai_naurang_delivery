import React from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  CONTACT_EMAIL,
  INITIAL_RIDERS,
  WHATSAPP_GROUP_URL,
} from '../data/catalog';
import { TRANSLATIONS } from '../i18n/translations';
import { Language } from '../types';

interface ContactDirectoryProps {
  lang: Language;
}

export const ContactDirectory: React.FC<ContactDirectoryProps> = ({ lang }) => {
  const t = TRANSLATIONS[lang];

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{t.contactDirectory}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            {t.serviceAreaLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            {t.deliveryHoursLabel}
          </span>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline font-medium"
          >
            <Mail className="w-3.5 h-3.5" />
            {CONTACT_EMAIL}
          </a>
        </div>
      </div>

      {/* 4 Core Riders with Phone & WhatsApp */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {INITIAL_RIDERS.map((rider) => (
          <div
            key={rider.phone}
            className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 flex flex-col justify-between gap-3"
          >
            <div>
              <p className="font-bold text-sm text-slate-900">
                {lang === 'ur' ? rider.nameUr : rider.name}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{rider.phone}</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`tel:${rider.phone.replace(/\s+/g, '')}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-100 transition"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                {lang === 'ur' ? 'کال' : 'Call'}
              </a>
              <a
                href={`https://wa.me/${rider.whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Official WhatsApp Group Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
        <div>
          <p className="font-bold text-sm text-emerald-950">
            {lang === 'ur' ? 'واٹس ایپ کمیونٹی' : 'WhatsApp Community'}
          </p>
          <p className="text-xs text-emerald-800 mt-0.5">
            {lang === 'ur'
              ? 'تازہ ترین معلومات اور فوری آرڈر کے لیے گروپ جوائن کریں'
              : 'Join our Serai Naurang Delivery WhatsApp community for fast updates.'}
          </p>
        </div>
        <a
          href={WHATSAPP_GROUP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition whitespace-nowrap shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          {t.whatsappGroup}
        </a>
      </div>
    </section>
  );
};
