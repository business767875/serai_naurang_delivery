import { Language, OrderStatus } from '../types';

export const TRANSLATIONS: Record<Language, {
  appName: string;
  tagline: string;
  searchPlaceholder: string;
  topCategories: string;
  categories: string;
  home: string;
  trackMap: string;
  orders: string;
  chat: string;
  account: string;
  adminPanel: string;
  riderPanel: string;
  loginRegister: string;
  signOut: string;
  installApp: string;
  daytimeOpen: string;
  nighttimeNotice: string;
  deliveryFeeRate: string;
  selectItems: string;
  customItemPlaceholder: string;
  addCustomItem: string;
  cartSummary: string;
  vehicleType: string;
  motorcycle: string;
  rickshaw: string;
  deliveryAddress: string;
  useMyLocation: string;
  pickOnMap: string;
  distanceLabel: string;
  feeLabel: string;
  placeOrder: string;
  scheduleDaytimeOrder: string;
  outOfRangeWarning: string;
  orderPlacedSuccess: string;
  scheduledOrderNote: string;
  myOrders: string;
  noOrdersYet: string;
  assignedRider: string;
  liveTrackingHint: string;
  completeOrder: string;
  markPickedUp: string;
  markOnTheWay: string;
  completedBy: string;
  autoAssignRider: string;
  manualAssign: string;
  addRider: string;
  editRider: string;
  deleteRider: string;
  seedInitialRiders: string;
  shareLiveGps: string;
  stopLiveGps: string;
  fleetMapTitle: string;
  customerMapTitle: string;
  contactDirectory: string;
  whatsappGroup: string;
  deliveryHoursLabel: string;
  serviceAreaLabel: string;
  voiceRecordStart: string;
  voiceRecordStop: string;
  sendMessage: string;
  chatPlaceholder: string;
  riderFleetChannel: string;
  customerSupportChannel: string;
  loginTitle: string;
  loginSubtitle: string;
  signInWithGoogle: string;
  customerRegTitle: string;
  customerRegSubtitle: string;
  riderOnlyAdminNote: string;
  saveProfile: string;
  fullName: string;
  phoneNumber: string;
  homeArea: string;
  statusLabels: Record<OrderStatus, string>;
}> = {
  en: {
    appName: 'SERAI NAURANG DELIVERY',
    tagline: 'Fast Daytime Delivery Across Serai Naurang',
    searchPlaceholder: 'Search on Serai Naurang...',
    topCategories: 'Top Categories',
    categories: 'Categories',
    home: 'Home',
    trackMap: 'Live Map',
    orders: 'Orders',
    chat: 'Chat',
    account: 'Account',
    adminPanel: 'Admin',
    riderPanel: 'Rider',
    loginRegister: 'Login / Register',
    signOut: 'Sign Out',
    installApp: 'Install App',
    daytimeOpen: 'Daytime Delivery Active (7:00 AM – 6:00 PM)',
    nighttimeNotice: 'Nighttime Mode (6:00 PM – 7:00 AM): Orders placed now are saved and will be delivered during Daytime Hours (7:00 AM – 6:00 PM).',
    deliveryFeeRate: 'Rs. 100 / km',
    selectItems: 'Tap items to add to your delivery list',
    customItemPlaceholder: 'Or write any item / shop name (e.g. 2kg Tomatoes from Bazaar)...',
    addCustomItem: 'Add Item',
    cartSummary: 'Order Basket',
    vehicleType: 'Select Delivery Vehicle',
    motorcycle: 'Motorcycle (Fast)',
    rickshaw: 'Rickshaw (Bulk / Family)',
    deliveryAddress: 'Delivery Address / Mohallah in Serai Naurang',
    useMyLocation: 'Use My GPS Location',
    pickOnMap: 'Tap on Google Map below to pin exact delivery location',
    distanceLabel: 'Distance',
    feeLabel: 'Delivery Charges (Rs. 100/km)',
    placeOrder: 'Confirm & Place Order',
    scheduleDaytimeOrder: 'Schedule for 7:00 AM Daytime Delivery',
    outOfRangeWarning: 'Delivery is restricted to Serai Naurang and nearby areas (within 25 km).',
    orderPlacedSuccess: 'Order placed successfully! You can track & chat below.',
    scheduledOrderNote: 'Scheduled for daytime delivery (7:00 AM – 6:00 PM).',
    myOrders: 'My Orders & Live Tracking',
    noOrdersYet: 'No orders yet. Pick a category on Home to place your first order.',
    assignedRider: 'Assigned Rider',
    liveTrackingHint: 'Live map shows only the rider assigned to your active order.',
    completeOrder: 'Complete Order',
    markPickedUp: 'Picked Up',
    markOnTheWay: 'On the Way',
    completedBy: 'Completed by',
    autoAssignRider: 'Auto-Assign Nearest Rider',
    manualAssign: 'Assign Rider',
    addRider: 'Add New Rider',
    editRider: 'Edit',
    deleteRider: 'Delete',
    seedInitialRiders: 'Load Default 4 Riders',
    shareLiveGps: 'Share Live GPS',
    stopLiveGps: 'Live GPS Active',
    fleetMapTitle: 'All Riders Live Fleet Map',
    customerMapTitle: 'Assigned Rider Live Location',
    contactDirectory: 'Serai Naurang Riders & Contact',
    whatsappGroup: 'Join Our WhatsApp Group',
    deliveryHoursLabel: 'Delivery Hours: 7:00 AM – 6:00 PM',
    serviceAreaLabel: 'Service Area: Serai Naurang, Khyber Pakhtunkhwa, Pakistan',
    voiceRecordStart: 'Record Voice',
    voiceRecordStop: 'Stop & Send',
    sendMessage: 'Send',
    chatPlaceholder: 'Type a message in English or Urdu...',
    riderFleetChannel: 'Rider Fleet & Admin Dispatch',
    customerSupportChannel: 'Admin & All Riders Chat',
    loginTitle: 'Customer Login',
    loginSubtitle: 'Sign in with your mobile number and password.',
    signInWithGoogle: 'Login',
    customerRegTitle: 'New Customer Registration',
    customerRegSubtitle: 'Create your customer delivery account in seconds.',
    riderOnlyAdminNote: '',
    saveProfile: 'Register as Customer',
    fullName: 'Full Name',
    phoneNumber: 'Mobile / WhatsApp Number',
    homeArea: 'Mohallah / Village / Address',
    statusLabels: {
      pending: 'Pending Dispatch',
      scheduled_daytime: 'Scheduled (7 AM Daytime)',
      assigned: 'Rider Assigned',
      picked_up: 'Picked Up',
      on_the_way: 'On the Way',
      completed: 'Completed',
      cancelled: 'Cancelled',
    },
  },
  ur: {
    appName: 'سرائے نورنگ ڈلیوری',
    tagline: 'سرائے نورنگ اور قریبی علاقوں میں تیز رفتار ڈے ٹائم ڈلیوری',
    searchPlaceholder: 'سرائے نورنگ میں تلاش کریں...',
    topCategories: 'اہم کیٹیگریز',
    categories: 'تمام کیٹیگریز',
    home: 'ہوم',
    trackMap: 'لائیو نقشہ',
    orders: 'آرڈرز',
    chat: 'چیٹ',
    account: 'اکاؤنٹ',
    adminPanel: 'ایڈمن',
    riderPanel: 'رائیڈر',
    loginRegister: 'لاگ ان / رجسٹریشن',
    signOut: 'لاگ آؤٹ',
    installApp: 'ایپ انسٹال',
    daytimeOpen: 'ڈے ٹائم ڈلیوری جاری ہے (صبح 7:00 تا شام 6:00 بجے)',
    nighttimeNotice: 'رات کا وقت (شام 6 تا صبح 7 بجے): آپ ابھی آرڈر دے سکتے ہیں، لیکن ڈلیوری دن کے وقت (صبح 7:00 تا شام 6:00) کی جائے گی۔',
    deliveryFeeRate: '100 روپے فی کلومیٹر',
    selectItems: 'آرڈر میں شامل کرنے کے لیے اشیاء پر کلک کریں',
    customItemPlaceholder: 'یا کوئی بھی چیز یا دکان کا نام لکھیں (مثلاً بازار سے 2 کلو ٹماٹر)...',
    addCustomItem: 'شامل کریں',
    cartSummary: 'آرڈر کی تفصیل',
    vehicleType: 'سواری منتخب کریں',
    motorcycle: 'موٹر سائیکل (تیز رفتار)',
    rickshaw: 'رکشہ (زیادہ سامان)',
    deliveryAddress: 'سرائے نورنگ میں ڈلیوری کا مکمل پتہ / محلہ',
    useMyLocation: 'میری موجودہ لوکیشن لگائیں',
    pickOnMap: 'صحیح جگہ کے لیے نیچے گوگل میپ پر کلک کریں',
    distanceLabel: 'فاصلہ',
    feeLabel: 'ڈلیوری فیس (100 روپے/کلومیٹر)',
    placeOrder: 'آرڈر کنفرم کریں',
    scheduleDaytimeOrder: 'صبح 7 بجے ڈے ٹائم ڈلیوری کے لیے آرڈر کریں',
    outOfRangeWarning: 'ڈلیوری صرف سرائے نورنگ اور 25 کلومیٹر کے قریبی علاقوں تک محدود ہے۔',
    orderPlacedSuccess: 'آپ کا آرڈر کامیابی سے بک ہو گیا ہے!',
    scheduledOrderNote: 'دن کے وقت (صبح 7 تا شام 6 بجے) ڈلیوری کے لیے شیڈول کیا گیا۔',
    myOrders: 'میرے آرڈرز اور لائیو ٹریکنگ',
    noOrdersYet: 'ابھی کوئی آرڈر نہیں ہے۔ نیا آرڈر دینے کے لیے ہوم سے کیٹیگری منتخب کریں۔',
    assignedRider: 'مقرر کردہ رائیڈر',
    liveTrackingHint: 'نقشے پر صرف آپ کے آرڈر کا رائیڈر نظر آئے گا۔',
    completeOrder: 'آرڈر مکمل کریں',
    markPickedUp: 'سامان اٹھا لیا',
    markOnTheWay: 'راستے میں ہے',
    completedBy: 'مکمل کیا گیا بذریعہ',
    autoAssignRider: 'قریبی رائیڈر خودکار لگائیں',
    manualAssign: 'رائیڈر مقرر کریں',
    addRider: 'نیا رائیڈر شامل کریں',
    editRider: 'ترمیم',
    deleteRider: 'حذف کریں',
    seedInitialRiders: 'ابتدائی 4 رائیڈرز شامل کریں',
    shareLiveGps: 'لائیو لوکیشن آن کریں',
    stopLiveGps: 'لائیو لوکیشن جاری ہے',
    fleetMapTitle: 'تمام رائیڈرز کا لائیو نقشہ',
    customerMapTitle: 'آپ کے رائیڈر کی لائیو لوکیشن',
    contactDirectory: 'سرائے نورنگ رائیڈرز اور رابطہ نمبرز',
    whatsappGroup: 'ہمارا واٹس ایپ گروپ جوائن کریں',
    deliveryHoursLabel: 'ڈلیوری اوقات: صبح 7:00 بجے تا شام 6:00 بجے',
    serviceAreaLabel: 'علاقہ: سرائے نورنگ، خیبر پختونخوا، پاکستان',
    voiceRecordStart: 'وائس ریکارڈ',
    voiceRecordStop: 'بھیجیں',
    sendMessage: 'بھیجیں',
    chatPlaceholder: 'اردو یا انگریزی میں پیغام لکھیں...',
    riderFleetChannel: 'رائیڈرز اور ایڈمن گروپ چیٹ',
    customerSupportChannel: 'ایڈمن اور تمام رائیڈرز سے چیٹ',
    loginTitle: 'لاگ ان کریں',
    loginSubtitle: 'اپنے موبائل نمبر اور پاس ورڈ سے لاگ ان کریں۔',
    signInWithGoogle: 'لاگ ان کریں',
    customerRegTitle: 'نیا کسٹمر اکاؤنٹ بنائیں',
    customerRegSubtitle: 'آرڈر دینے کے لیے اپنا نیا کسٹمر اکاؤنٹ بنائیں۔',
    riderOnlyAdminNote: '',
    saveProfile: 'کسٹمر رجسٹریشن مکمل کریں',
    fullName: 'مکمل نام',
    phoneNumber: 'موبائل / واٹس ایپ نمبر',
    homeArea: 'محلہ / گاؤں / مکمل پتہ',
    statusLabels: {
      pending: 'رائیڈر کے انتظار میں',
      scheduled_daytime: 'صبح 7 بجے کے لیے شیڈول',
      assigned: 'رائیڈر مقرر ہو گیا',
      picked_up: 'سامان اٹھا لیا گیا',
      on_the_way: 'راستے میں ہے',
      completed: 'مکمل ہو گیا',
      cancelled: 'منسوخ کر دیا گیا',
    },
  },
};
