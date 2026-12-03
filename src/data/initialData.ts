export interface ChecklistItem {
  id: string;
  text: string;
  required: boolean;
  checked?: boolean;
}

export interface ChecklistRecord {
  id: string;
  title: string;
  category: string;
  items: ChecklistItem[];
  isActive: boolean;
  createdAt: string;
}

export interface TrainingRecord {
  id: string;
  personnelId: string;
  trainingType: string;
  date: string;
  duration: number;
  instructor: string;
  certificate: string;
  notes: string;
}

export interface RiskAssessmentRecord {
  id: string;
  task: string;
  hazards: string[];
  riskLevel: string;
  controls: string[];
  assessor: string;
  date: string;
}

export interface IncidentRecord {
  id: string;
  date: string;
  location: string;
  description: string;
  severity: string;
  actions: string;
}

export interface PersonnelRecord {
  id: string;
  code: string;
  name: string;
  unit: string;
  jobTitle: string;
}

export interface SettingRecord {
  key: string;
  value: string;
}

export const initialPersonnel: PersonnelRecord[] = [
  {
    id: 'per-001',
    code: 'DS-1001',
    name: 'علی رضایی',
    unit: 'خط تولید نورد',
    jobTitle: 'اپراتور ارشد نورد',
  },
  {
    id: 'per-002',
    code: 'DS-1002',
    name: 'مهدی کریمی',
    unit: 'تأسیسات و تعمیرات',
    jobTitle: 'تکنسین جوشکاری و برشکاری',
  },
  {
    id: 'per-003',
    code: 'DS-1003',
    name: 'سارا محمدی',
    unit: 'ایمنی و بهداشت (HSE)',
    jobTitle: 'کارشناس ارشد HSE',
  },
  {
    id: 'per-004',
    code: 'DS-1004',
    name: 'حسین احمدی',
    unit: 'برق صنعتی',
    jobTitle: 'تکنسین برق فشار متوسط',
  },
];

export const initialChecklists: ChecklistRecord[] = [
  {
    id: 'chk-001',
    title: 'چک‌لیست ایمنی کار در ارتفاع',
    category: 'کار در ارتفاع',
    isActive: true,
    createdAt: '2025-01-10T08:00:00.000Z',
    items: [
      { id: 'chk-001-1', text: 'بررسی سلامت هارنس تمام‌تنه و طناب نجات پیش از شروع کار', required: true },
      { id: 'chk-001-2', text: 'اطمینان از استحکام داربست، گاردریل و تخته کار', required: true },
      { id: 'chk-001-3', text: 'ایمن‌سازی محوطه زیرین با نوار خطر و علائم هشدار', required: true },
      { id: 'chk-001-4', text: 'استفاده از کلاه ایمنی بنددار و کفش ایمنی استاندارد', required: true },
    ],
  },
  {
    id: 'chk-002',
    title: 'چک‌لیست کار گرم، جوشکاری و برشکاری',
    category: 'کار گرم',
    isActive: true,
    createdAt: '2025-01-12T09:30:00.000Z',
    items: [
      { id: 'chk-002-1', text: 'پاکسازی مواد قابل اشتعال تا شعاع ۱۱ متری محل کار', required: true },
      { id: 'chk-002-2', text: 'استقرار کپسول اطفای حریق آماده به کار و دیده‌بان آتش', required: true },
      { id: 'chk-002-3', text: 'بررسی سالم بودن کابل‌ها، شیلنگ‌های گاز و فلاش‌بک ارستر', required: true },
      { id: 'chk-002-4', text: 'تأمین تهویه مناسب و استفاده از شیلد و دستکش چرمی جوشکاری', required: true },
    ],
  },
  {
    id: 'chk-003',
    title: 'چک‌لیست ورود به فضای بسته (Confined Space)',
    category: 'فضای بسته',
    isActive: true,
    createdAt: '2025-01-15T10:15:00.000Z',
    items: [
      { id: 'chk-003-1', text: 'اندازه‌گیری درصد اکسیژن و گازهای سمی/قابل اشتعال پیش از ورود', required: true },
      { id: 'chk-003-2', text: 'ایزوله‌سازی کامل خطوط انرژی و قفل و برچسب‌گذاری (LOTO)', required: true },
      { id: 'chk-003-3', text: 'برقراری تهویه اجباری و حضور مستمر نگهبان ورودی', required: true },
      { id: 'chk-003-4', text: 'آماده‌باش تجهیزات نجات و ارتباط رادیویی', required: false },
    ],
  },
];

export const initialTrainingRecords: TrainingRecord[] = [
  {
    id: 'trn-001',
    personnelId: 'per-001',
    trainingType: 'ایمنی کار با جرثقیل سقفی و باربرداری',
    date: '2025-02-01',
    duration: 8,
    instructor: 'مهندس سارا محمدی',
    certificate: 'CERT-HSE-2025-01',
    notes: 'قبولی با نمره ۹۲ و انجام آزمون عملی در سالن نورد',
  },
  {
    id: 'trn-002',
    personnelId: 'per-002',
    trainingType: 'اصول ایمنی کار گرم و اطفای حریق مقدماتی',
    date: '2025-02-10',
    duration: 6,
    instructor: 'مهندس رضا شریفی',
    certificate: 'CERT-HSE-2025-02',
    notes: 'تمرین عملی کار با خاموش‌کننده‌های پودر و CO2 انجام شد',
  },
  {
    id: 'trn-003',
    personnelId: 'per-004',
    trainingType: 'ایمنی برق صنعتی و روش قفل و برچسب (LOTO)',
    date: '2025-02-18',
    duration: 12,
    instructor: 'مهندس حمید نوری',
    certificate: 'CERT-HSE-2025-03',
    notes: 'دوره تخصصی ویژه پرسنل واحد برق و تعمیرات',
  },
];

export const initialRiskAssessments: RiskAssessmentRecord[] = [
  {
    id: 'rsk-001',
    task: 'جوشکاری و تعمیر سقف سوله خط تولید A',
    hazards: ['سقوط از ارتفاع', 'جرقه و حریق', 'استنشاق دود جوشکاری'],
    riskLevel: 'بالا',
    controls: ['نصب خط نجات افقی و استفاده از هارنس', 'پاکسازی مواد اشتعال‌زا و استقرار کپسول اطفا', 'صدور مجوز کار گرم و کار در ارتفاع'],
    assessor: 'سارا محمدی',
    date: '2025-02-05',
  },
  {
    id: 'rsk-002',
    task: 'تعویض تابلو برق اصلی پست شماره ۲',
    hazards: ['برق‌گرفتگی', 'قوس الکتریکی (Arc Flash)', 'انرژی ذخیره شده'],
    riskLevel: 'بالا',
    controls: ['اجرای کامل دستورالعمل LOTO', 'استفاده از دستکش عایق و لباس مقاوم در برابر قوس', 'تست بی‌برق بودن مدار قبل از شروع کار'],
    assessor: 'حسین احمدی',
    date: '2025-02-12',
  },
  {
    id: 'rsk-003',
    task: 'جابه جایی شمش فولادی با لیفتراک در انبار',
    hazards: ['برخورد با عابرین', 'سقوط بار', 'محدودیت دید راننده'],
    riskLevel: 'متوسط',
    controls: ['خط‌کشی مسیر تردد عابرین', 'کنترل محدودیت سرعت ۱۰ کیلومتر بر ساعت', 'بازدید روزانه ترمز و شاخک‌های لیفتراک'],
    assessor: 'علی رضایی',
    date: '2025-02-20',
  },
];

export const initialIncidents: IncidentRecord[] = [
  {
    id: 'inc-001',
    date: '2025-01-22',
    location: 'سالن ذوب - کوره شماره ۱',
    description: 'پاشش جزئی سرباره داغ در حین نمونه‌گیری بدون بروز جراحت شدید',
    severity: 'متوسط',
    actions: 'توقف موقت عملیات، بررسی حفاظ سپر صورت و بازآموزی دستورالعمل نمونه‌گیری ایمن',
  },
  {
    id: 'inc-002',
    date: '2025-02-04',
    location: 'انبار مواد اولیه - راهرو B',
    description: 'لغزش کارگر روی لکه روغن ریخته‌شده از لیفتراک (شبه‌حادثه)',
    severity: 'کم',
    actions: 'پاکسازی فوری محل با جاذب روغن، تعمیر نشتی هیدرولیک لیفتراک و نصب تابلوی سطح لغزنده',
  },
  {
    id: 'inc-003',
    date: '2025-02-16',
    location: 'کارگاه تعمیرات مکانیکی',
    description: 'بریدگی سطحی انگشت دست چپ هنگام باز کردن فلنج با آچار نامناسب',
    severity: 'کم',
    actions: 'ارائه کمک‌های اولیه، جایگزینی ابزار فرسوده و الزام استفاده از دستکش مقاوم در برابر برش',
  },
];

export const initialSettings: SettingRecord[] = [
  { key: 'siteName', value: 'سامانه یکپارچه ایمنی و بهداشت کار (HSE)' },
  { key: 'language', value: 'fa' },
  { key: 'theme', value: 'light' },
  { key: 'autoBackup', value: 'true' },
  { key: 'sessionTimeout', value: '30' },
  { key: 'emailAlerts', value: 'true' },
  { key: 'incidentAlerts', value: 'true' },
  { key: 'reportReminders', value: 'true' },
  { key: 'offlineAiEnabled', value: 'false' },
  { key: 'offlineAiEndpoint', value: 'http://localhost:11434' },
  { key: 'offlineAiModel', value: 'llama3.1' },
  { key: 'offlineAiPreferOffline', value: 'false' },
];
