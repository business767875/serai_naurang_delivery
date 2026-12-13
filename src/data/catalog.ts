import { VehicleType } from '../types';

export const SERAI_NAURANG_CENTER = {
  lat: 32.8258,
  lng: 70.7811,
};

export const SERVICE_RADIUS_KM = 25;
export const PRICE_PER_KM_PKR = 100;
export const DELIVERY_OPEN_HOUR = 7; // 7:00 AM
export const DELIVERY_CLOSE_HOUR = 18; // 6:00 PM

export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/CZEhpUGcJK6KKJy3Dsw96l';
export const CONTACT_EMAIL = 'business767875@gmail.com';

export interface PublicRiderContact {
  name: string;
  nameUr: string;
  phone: string;
  whatsappDigits: string;
  defaultVehicle: VehicleType;
  defaultEmail: string;
}

export const INITIAL_RIDERS: PublicRiderContact[] = [
  {
    name: 'Munawar Khan',
    nameUr: 'منور خان',
    phone: '0341 4453604',
    whatsappDigits: '923414453604',
    defaultVehicle: 'motorcycle',
    defaultEmail: 'munawarkhan.snd@gmail.com',
  },
  {
    name: 'Zohaib Khan',
    nameUr: 'زوہیب خان',
    phone: '0332 8083697',
    whatsappDigits: '923328083697',
    defaultVehicle: 'motorcycle',
    defaultEmail: 'zohaibkhan.snd@gmail.com',
  },
  {
    name: 'Wasif Khan',
    nameUr: 'واصف خان',
    phone: '03700541072',
    whatsappDigits: '923700541072',
    defaultVehicle: 'rickshaw',
    defaultEmail: 'wasifkhan.snd@gmail.com',
  },
  {
    name: 'Ashir Zaman',
    nameUr: 'عاشر زمان',
    phone: '03295687392',
    whatsappDigits: '923295687392',
    defaultVehicle: 'motorcycle',
    defaultEmail: 'ashirzaman.snd@gmail.com',
  },
];

export interface CatalogItem {
  id: string;
  en: string;
  ur: string;
  unitHintEn: string;
  unitHintUr: string;
}

export interface CatalogCategory {
  id: string;
  en: string;
  ur: string;
  colorBg: string;
  iconKey: 'grocery' | 'meat' | 'dairy' | 'restaurant' | 'medical' | 'household';
  isTop: boolean;
  items: CatalogItem[];
}

export const DELIVERY_CATEGORIES: CatalogCategory[] = [
  {
    id: 'food_grocery',
    en: 'Food & Grocery',
    ur: 'کھانا اور کریانہ',
    colorBg: '#16A34A',
    iconKey: 'grocery',
    isTop: true,
    items: [
      { id: 'vegetables', en: 'Vegetables', ur: 'سبزیاں', unitHintEn: '1 kg / Custom', unitHintUr: '1 کلو / مرضی کے مطابق' },
      { id: 'fruits', en: 'Fruits', ur: 'پھل', unitHintEn: '1 kg / Dozen', unitHintUr: '1 کلو / درجن' },
      { id: 'grocery', en: 'Grocery', ur: 'کریانہ کا سامان', unitHintEn: 'List items', unitHintUr: 'فہرست لکھیں' },
      { id: 'rice', en: 'Rice', ur: 'چاول', unitHintEn: '1 kg / 5 kg', unitHintUr: '1 کلو / 5 کلو' },
      { id: 'flour', en: 'Flour', ur: 'آٹا', unitHintEn: '10 kg / 20 kg', unitHintUr: '10 کلو / 20 کلو' },
      { id: 'daal', en: 'Daal', ur: 'دال', unitHintEn: '1 kg / Half kg', unitHintUr: '1 کلو / آدھا کلو' },
      { id: 'cooking_oil', en: 'Cooking Oil', ur: 'کوکنگ آئل', unitHintEn: '1 Litre / 5 Litre', unitHintUr: '1 لیٹر / 5 لیٹر' },
      { id: 'ghee', en: 'Ghee', ur: 'گھی', unitHintEn: '1 kg / 5 kg', unitHintUr: '1 کلو / 5 کلو' },
      { id: 'masala', en: 'Masala', ur: 'مصالحہ جات', unitHintEn: 'Pack / Custom', unitHintUr: 'پیکٹ / مرضی کے مطابق' },
      { id: 'salt', en: 'Salt', ur: 'نمک', unitHintEn: '1 Pack', unitHintUr: '1 پیکٹ' },
      { id: 'sugar', en: 'Sugar (Cheeni)', ur: 'چینی', unitHintEn: '1 kg / 5 kg', unitHintUr: '1 کلو / 5 کلو' },
      { id: 'tea', en: 'Tea (Chai Patti)', ur: 'چائے کی پتی', unitHintEn: 'Pack / Gram', unitHintUr: 'پیکٹ / گرام' },
    ],
  },
  {
    id: 'meat',
    en: 'Meat',
    ur: 'گوشت',
    colorBg: '#DC2626',
    iconKey: 'meat',
    isTop: true,
    items: [
      { id: 'chicken', en: 'Chicken Meat', ur: 'مرغی کا گوشت', unitHintEn: '1 kg / Whole', unitHintUr: '1 کلو / پورا مرغ' },
      { id: 'beef', en: 'Beef Meat', ur: 'گائے کا گوشت', unitHintEn: '1 kg / Boneless', unitHintUr: '1 کلو / ہڈی کے بغیر' },
      { id: 'mutton', en: 'Mutton Meat', ur: 'بکرے کا گوشت', unitHintEn: '1 kg / Half kg', unitHintUr: '1 کلو / آدھا کلو' },
    ],
  },
  {
    id: 'dairy',
    en: 'Dairy',
    ur: 'ڈیری اور دودھ',
    colorBg: '#38BDF8',
    iconKey: 'dairy',
    isTop: false,
    items: [
      { id: 'milk', en: 'Milk', ur: 'تازہ دودھ', unitHintEn: '1 Litre / 2 Litre', unitHintUr: '1 لیٹر / 2 لیٹر' },
      { id: 'yogurt', en: 'Yogurt', ur: 'دہی', unitHintEn: '1 kg / Half kg', unitHintUr: '1 کلو / آدھا کلو' },
    ],
  },
  {
    id: 'restaurants',
    en: 'Restaurants',
    ur: 'ریسٹورنٹس اور ہوٹل',
    colorBg: '#F59E0B',
    iconKey: 'restaurant',
    isTop: true,
    items: [
      { id: 'fast_food', en: 'Fast Food', ur: 'فاسٹ فوڈ (برگر، پیزا، شوارما)', unitHintEn: 'Meal / Custom', unitHintUr: 'آرڈر تفصیل لکھیں' },
      { id: 'hotels', en: 'Hotels', ur: 'ہوٹل کا کھانا (کڑاہی، چاول، روٹی)', unitHintEn: 'Dish / Custom', unitHintUr: 'ڈش کا نام لکھیں' },
    ],
  },
  {
    id: 'medical',
    en: 'Medical',
    ur: 'میڈیکل اور ادویات',
    colorBg: '#2563EB',
    iconKey: 'medical',
    isTop: true,
    items: [
      { id: 'medicines', en: 'Medicines', ur: 'ادویات / میڈیسن', unitHintEn: 'Medicine name / Pharmacy', unitHintUr: 'دوائی کا نام لکھیں' },
    ],
  },
  {
    id: 'household',
    en: 'Household & Cleaning',
    ur: 'گھریلو اور صفائی کا سامان',
    colorBg: '#0D9488',
    iconKey: 'household',
    isTop: false,
    items: [
      { id: 'broom', en: 'Broom (Jharu)', ur: 'جھاڑو', unitHintEn: '1 Piece', unitHintUr: '1 عدد' },
      { id: 'surf', en: 'Surf', ur: 'سرف', unitHintEn: 'Pack / Kg', unitHintUr: 'پیکٹ / کلو' },
      { id: 'soap', en: 'Soap', ur: 'صابن', unitHintEn: 'Bar / Pack', unitHintUr: 'ٹکیہ / پیکٹ' },
      { id: 'harpic', en: 'Harpic', ur: 'ہارپک', unitHintEn: 'Bottle', unitHintUr: 'بوتل' },
      { id: 'detergent', en: 'Clothes Washing Detergent', ur: 'کپڑے دھونے کا پاؤڈر', unitHintEn: 'Pack / Kg', unitHintUr: 'پیکٹ / کلو' },
      { id: 'shampoo', en: 'Shampoo', ur: 'شیمپو', unitHintEn: 'Bottle / Sachet', unitHintUr: 'بوتل / ساشے' },
      { id: 'face_wash', en: 'Face Wash', ur: 'فیس واش', unitHintEn: 'Tube', unitHintUr: 'ٹیوب' },
      { id: 'hair_oil', en: 'Hair Oil (Baloowala)', ur: 'بالوں کا تیل', unitHintEn: 'Bottle', unitHintUr: 'بوتل' },
      { id: 'cream', en: 'Cream', ur: 'کریم', unitHintEn: 'Jar / Tube', unitHintUr: 'ڈبی / ٹیوب' },
      { id: 'hand_wash', en: 'Hand Wash', ur: 'ہینڈ واش', unitHintEn: 'Bottle', unitHintUr: 'بوتل' },
    ],
  },
];

export function isDaytimeDeliveryOpen(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= DELIVERY_OPEN_HOUR && hour < DELIVERY_CLOSE_HOUR;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function calculateDeliveryFeePkr(distanceKm: number): number {
  const billableKm = Math.max(1, Math.round(distanceKm * 10) / 10);
  return Math.round(billableKm * PRICE_PER_KM_PKR);
}
