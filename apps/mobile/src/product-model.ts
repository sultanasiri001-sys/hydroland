/** Shared presentation types for the existing server contracts. No client role is authority. */
export type Row = Record<string, unknown>;
export type Profile = {
  id: string;
  email: string;
  status: string;
  roleAssignments: Array<{id: string; role: string; status: string; updatedAt?: string}>;
  person: {firstName: string; lastName?: string | null; phone?: string | null; professional?: Row | null};
};
export const destinations = [
  {path: '/account', key: 'account', ar: 'حسابي', en: 'My account', hintAr: 'الملف والخصوصية وأمان الدخول', hintEn: 'Profile, privacy and sign-in security'},
  {path: '/credentials', key: 'credentials', ar: 'مؤهلاتي', en: 'Credentials', hintAr: 'إضافة الوثائق ومتابعة مراجعتها', hintEn: 'Upload evidence and follow its review'},
  {path: '/trips', key: 'trips', ar: 'الرحلات', en: 'Trips', hintAr: 'استكشاف الرحلات وتجهيز يوم الرحلة', hintEn: 'Explore trips and prepare for the day'},
  {path: '/bookings', key: 'bookings', ar: 'حجوزاتي', en: 'Bookings', hintAr: 'المشاركون والشروط والدفع والإلغاء', hintEn: 'Participants, terms, checkout and cancellation'},
  {path: '/training', key: 'training', ar: 'التدريب', en: 'Training', hintAr: 'الدورات والتقدم والجلسات والشهادات', hintEn: 'Courses, progress, sessions and certificates'},
  {path: '/finance', key: 'finance', ar: 'المالية', en: 'Finance', hintAr: 'الدفعات والفواتير وطلبات الاسترداد', hintEn: 'Payments, invoices and refund requests'},
  {path: '/store', key: 'store', ar: 'المتجر والخدمات', en: 'Store and services', hintAr: 'السلة والطلبات والمعدات والمرتجعات والولاء', hintEn: 'Cart, orders, equipment, returns and rewards'},
  {path: '/community', key: 'community', ar: 'المجتمع', en: 'Community', hintAr: 'المنشورات والفعاليات والمشاركة والتطوع', hintEn: 'Posts, events, participation and volunteering'},
  {path: '/messages', key: 'messages', ar: 'الرسائل الخاصة', en: 'Private messages', hintAr: 'المحادثات النصية والصوتية وبلاغات المحتوى', hintEn: 'Text and voice conversations and content reports'},
  {path: '/organization', key: 'organization', ar: 'الجهات والحجوزات الجماعية', en: 'Organizations and group bookings', hintAr: 'دعواتك ومشاركو الجهة ومدفوعاتها ومشترياتها', hintEn: 'Invitations, organization participants, payments and procurement'},
  {path: '/center', key: 'center', ar: 'تشغيل المركز والرحلات', en: 'Center and trip operations', hintAr: 'الرحلة والفريق والسلامة والحضور والعودة', hintEn: 'Trips, team, safety, attendance and return accountability'},
  {path: '/center-training', key: 'center-training', ar: 'إدارة التدريب', en: 'Training management', hintAr: 'المناهج والجلسات والتقييم والمراجعة المستقلة', hintEn: 'Standards, sessions, assessment and independent review'},
  {path: '/participation', key: 'participation', ar: 'المشاركة والموافقات', en: 'Participation and consent', hintAr: 'ملف المشارك ومصادر الأهلية والموافقة والسحب', hintEn: 'Participant records, eligibility evidence, consent and withdrawal'},
  {path: '/center-finance', key: 'center-finance', ar: 'مالية المركز', en: 'Center finance', hintAr: 'الوردية والذمم والتسويات وإقفال الفترات', hintEn: 'Shifts, receivables, settlements and period close'},
  {path: '/documents', key: 'documents', ar: 'الوثائق والمراجعات', en: 'Documents and reviews', hintAr: 'النماذج والأصول والإصدارات والتكليفات المستقلة', hintEn: 'Templates, originals, revisions and independent assignments'},
  {path: '/research', key: 'research', ar: 'البحث ودراسة السوق', en: 'Research and market intelligence', hintAr: 'المقترحات والنتائج ومراجعة الأدلة', hintEn: 'Proposals, results and evidence review'},
  {path: '/people', key: 'people', ar: 'الموظفون والموارد البشرية', en: 'People and human resources', hintAr: 'التعيين والعقود والضوابط ومصادر الحضور', hintEn: 'Appointments, contracts, controls and attendance sources'},
  {path: '/executive-decisions', key: 'executive-decisions', ar: 'القرارات والمتابعة التنفيذية', en: 'Executive decisions and follow-up', hintAr: 'التكليفات الموقعة وتقارير التنفيذ والقرارات المستقلة', hintEn: 'Signed assignments, execution reports and independent decisions'},
  {path: '/governance', key: 'governance', ar: 'الحوكمة ومراجع الإدارات', en: 'Governance and department references', hintAr: 'المراجع وتقييم النواقص والسياسات وملخص الإدارات', hintEn: 'References, gap assessment, controls and organization summaries'},
  {path: '/marketing', key: 'marketing', ar: 'الحملات والتسويق', en: 'Campaigns and marketing', hintAr: 'الخطط ومصادر الحقوق والميزانيات ووقائع القياس', hintEn: 'Plans, rights and budget sources, and measurement facts'},
  {path: '/customer-service', key: 'customer-service', ar: 'خدمة العملاء', en: 'Customer service', hintAr: 'طلبات الخدمة والردود والحلول ومراجعة النتيجة', hintEn: 'Service cases, replies, resolutions and outcome review'},
  {path: '/technology', key: 'technology', ar: 'التقنية والأمن', en: 'Technology and security', hintAr: 'الطلبات والتكليفات ومراجعات الوصول والأمن', hintEn: 'Requests, assignments, and access and security reviews'},
  {path: '/agents', key: 'agents', ar: 'الوكلاء وتقارير الإدارات', en: 'Agents and department reports', hintAr: 'التشغيل والمهام والمراجعات ومصادر الإدارات', hintEn: 'Operations, tasks, reviews and department sources'},
  {path: '/administrative-affairs', key: 'administrative-affairs', ar: 'المراسلات والسجلات الإدارية', en: 'Administrative correspondence and records', hintAr: 'الوارد والصادر والإحالة والردود ووقائع السجلات', hintEn: 'Incoming, outgoing, routing, replies and record evidence'},
  {path: '/contract-library', key: 'contract-library', ar: 'مكتبة العقود', en: 'Contract library', hintAr: 'البنود والإصدارات والمراجعات المستقلة', hintEn: 'Clauses, versions and independent reviews'},
  {path: '/cooperation-contracts', key: 'cooperation-contracts', ar: 'عقود التعاون', en: 'Cooperation contracts', hintAr: 'الأطراف والشروط والتوقيع والأصول', hintEn: 'Parties, terms, signatures and original documents'},
  {path: '/provider-courses', key: 'provider-courses', ar: 'عروض دورات المركز', en: 'Center course offers', hintAr: 'البرامج والمواعيد والأسعار والخصومات والنشر', hintEn: 'Programs, schedules, prices, sales and publication'},
  {path: '/procurement-lab', key: 'procurement-lab', ar: 'مختبر المشتريات', en: 'Procurement lab', hintAr: 'سيناريو مصطنع وإعداد الربط والتحقق من الرسائل', hintEn: 'Synthetic scenario, integration setup and message validation'},
  {path: '/center-business-profile', key: 'center-business-profile', ar: 'الملف التجاري للمركز', en: 'Center business profile', hintAr: 'بيانات المركز وتصحيحها ومتابعة مراجعتها', hintEn: 'Center details, corrections and review status'},
  {path: '/maintenance', key: 'maintenance', ar: 'صيانة الأصول والمعدات', en: 'Asset and equipment maintenance', hintAr: 'أوامر العمل والفحص والخطط الوقائية', hintEn: 'Work orders, inspection and preventive plans'},
  {path: '/asset-passports', key: 'asset-passports', ar: 'جوازات الأصول', en: 'Asset passports', hintAr: 'نسخ بيانات الأصل وتاريخها والتحقق من مرجعها', hintEn: 'Versioned asset records, history and reference verification'},
  {path: '/notifications', key: 'notifications', ar: 'الإشعارات', en: 'Notifications', hintAr: 'صندوق الوارد وخيارات التواصل', hintEn: 'Inbox and delivery preferences'},
] as const;
export function object(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
}
export function rows(value: unknown, keys: string[] = ['items']): Row[] {
  if (Array.isArray(value)) return value.map(object);
  const data = object(value);
  for (const key of keys) if (Array.isArray(data[key])) return (data[key] as unknown[]).map(object);
  return [];
}
export function text(value: unknown, fallback = '—'): string {
  return typeof value === 'string' && value.trim() ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : fallback;
}
export function id(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 200 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('Invalid record reference.');
  return encodeURIComponent(value);
}
export function integer(value: string, min = 1, max = 100): number {
  if (!/^\d+$/.test(value)) throw new Error('أدخل عددًا صحيحًا. / Enter a whole number.');
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new Error('القيمة خارج الحد المسموح. / The value is outside the allowed range.');
  return number;
}
export function moneyInput(value: string, currency = 'SAR'): number {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid currency.');
  const digits = new Intl.NumberFormat('en-GB', {style: 'currency', currency}).resolvedOptions().maximumFractionDigits ?? 2;
  const match = value.trim().match(/^(\d{1,10})(?:[.,](\d+))?$/);
  if (!match || (match[2]?.length ?? 0) > digits) throw new Error('تحقق من منازل المبلغ العشرية حسب عملته. / Check the amount’s decimal places for its currency.');
  const result = Number(match[1]) * (10 ** digits) + Number((match[2] ?? '').padEnd(digits, '0'));
  if (!Number.isSafeInteger(result)) throw new Error('Amount is too large.');
  return result;
}
export function money(value: unknown, currency: unknown = 'SAR', locale: 'ar' | 'en' = 'ar'): string {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return '—';
  const code = typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) ? currency : 'SAR';
  const formatter = new Intl.NumberFormat(locale === 'ar' ? 'ar-SA' : 'en-GB', {style: 'currency', currency: code});
  return formatter.format(value / (10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2)));
}
export function date(value: unknown, locale: 'ar' | 'en' = 'ar'): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-GB', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh', calendar: 'gregory'}).format(new Date(value));
}
export function roles(profile: Profile | null): string[] {
  return profile?.roleAssignments?.filter(item => item.status === 'ACTIVE').map(item => item.role) ?? [];
}
export function authorityFingerprint(profile: Profile): string {
  if (!profile || typeof profile.id !== 'string' || profile.status !== 'ACTIVE' || !Array.isArray(profile.roleAssignments)) throw new Error('Account is unavailable.');
  return JSON.stringify([profile.id, profile.status, profile.roleAssignments.map(role => [role.id, role.role, role.status, role.updatedAt ?? '']).sort((a, b) => String(a[0]).localeCompare(String(b[0])))]);
}
export function httpsUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 4096) throw new Error('الرابط غير متاح. / The link is unavailable.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('لم يتم توفير رابط آمن. / A secure link was not provided.');
  return url.href;
}
export function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value));
  const encoded = params.toString();
  return encoded ? '?' + encoded : '';
}
