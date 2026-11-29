# مطابقة HYD-82 — 24 نطاقاً تجارياً

تدقيق قراءة فقط، 29 نوفمبر 2026، 11:15 الرياض. لم تعدل هذه المراجعة Linear أو السجل أو الإنتاج، ولم تشغّل اختبارات جديدة.

## تثبيت المصدر

- المهمة: https://linear.app/hydroland/issue/HYD-82/khdmat-altjarh-alaslyh-fy-mtjr-hydrwland
- وصف المهمة الحالي آخر تعديل له 21 نوفمبر 2026 الساعة 18:59:27 UTC؛ الحالة In Progress.
- main المقروء: `79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455`، شجرة `97a47393a3561562bd1ecc67223d638f344b22a4`.
- شجرة checkout المحلي النظيف `closure-first-release` عند `033adff` مطابقة تماماً لشجرة main البعيد. كما طابقت بصمات الملفات الـ13 في PR735 جميعها.
- الأب الأول لـmain هو `751230beee03e00fd77141b088969c49d7a7e624`. المصدر المحلي صالح لتدقيق main79ef دون الاعتماد على PR736 أو أي فرع جوال غير مدمج.
- في لقطة GitHub وقت التدقيق كانت API/Web/Mobile/A02 full-policy على main79ef قيد التنفيذ؛ نجاح وجود الكود والاختبارات لا يُرقّى إلى قبول التشغيل الحالي. سجلات الاختبار التاريخية ووصف المهمة تُذكر بوصفها تاريخية فقط. تحقق النشر النهائي يتولاه المسار الرئيسي.

## النتيجة

يبقى **HYD-82 قيد التنفيذ**. تقدم التنفيذ الأساسي أكبر مما تعكسه الخانات القديمة، لكن الخانات الـ24 أوسع من الدفعات المنفذة، وتتضمن فروقاً برمجية فعلية. لا يجوز تحويلها كلها إلى «بانتظار قبول بشري» أو إغلاقها من وجود وحدات عامة. لا ربط مع زد، ولا تغيير لمقام البنود الـ77.

الرموز E1–E18 تربط كل صف بالكود والاختبارات المحددة في قسم الأدلة. «اختبارات موجودة» تعني أن مصدر الاختبار قُرئ، ولا تدعي هذه المراجعة تشغيله الآن.

| # | النطاق | التصنيف | الموجود ودليله | الفارق المتبقي |
|---|---|---|---|---|
| 1 | تجهيز حساب التاجر | منفذ جزئياً، قبول المسار الكامل غير مثبت | استيراد CSV ذري، كتالوج مرتبط بالمركز، نشر وإخفاء صفحة المركز مع ساعات وFAQ؛ اختبارات صلاحيات المراكز/replay. (E1/E17) | لا إيصال موحد لتهيئة مركز جديد حتى أول منتج منشور ضمن جميع وظائف الهوية والفروع والتنبيهات المطلوبة. |
| 2 | دورة الطلب | منفذ جزئياً مع فجوة فنية | طلب سلع/خدمات مختلط ولقطة عقد ثابتة، تجهيز وتسليم وإرجاع جزئي ورد مالي ومسارات أثر. (E2/E13) | تعديل بنود طلب محفوظ قبل التنفيذ والاستبدال السلعي الكامل غير ظاهرين كمسارين؛ لا يُعد تغيير الحالة أو remedy المالي استبدالاً. |
| 3 | أصناف المتجر | منفذ جزئياً مع فجوة فنية | SKU، مجموعات المقاس/اللون، وصف وصور، تصنيف/علامة/باركود، خصم مؤقت، CSV؛ StoreProductKind يقتصر على GOODS/SERVICE. (E1/E3) | المنتج الرقمي وتسليم تنزيله، الحزم المرنة والطلب المسبق ليست أنواعاً/دورات أصلية موجودة. |
| 4 | المستودعات والفروع | تنفيذ قائم مع قبول تقني تاريخي | مواقع مخزون وجرد وتحويلات تحت أقفال، قيد حركات وحدات المركز. الاختبار يقارن الكميات قبل/بعد النقل ويمنع التكرار وعزل مركز آخر. (E4) | تُحفظ نتيجة القبول السابقة؛ لا يوجد نقص كود محدد في النطاق المقروء. ربط القبول النهائي بالإصدار الفعلي عند Q01. |
| 5 | حسابات المشترين | منفذ جزئياً | الملف والمحفظة/المكافآت، مفضلة وتنبيه عودة مخزون داخل المنصة، أسئلة وتقييم بعد تسليم ومراجعة منشور. (E5/E16) | سجل عناوين تسليم ومجموعات مشترين تجارية موحدة غير ظاهرين في مخطط المتجر/الملف. قبول ربط جميع الرحلات لا يثبت بمجرد وجود وحدات. |
| 6 | تسويق المتجر | منفذ جزئياً مع فجوة فنية | مسودة حملة ودورة حقوق/ميزانية/قرار/دليل، ونقاط ولاء. attribution في MarketingOperationsService دالة تعيد كائناً فقط. (E6/E5) | لا مسار تجاري دائم يربط إحالة/طلباً فعلياً ثم يعكس إسنادها عند الاسترداد؛ لا محرك شرائح وتلقائيات تسويق موصول بالطلبات. نشر الحملة يعرض NOT_CONNECTED صراحة. |
| 7 | الحملات السعرية | منفذ جزئياً مع فجوة فنية | سعر خاص قبل السلة مع وقت سريان، للسِلع والدورات والرحلات والتأجير؛ تثبيت السعر في العقد ورفض عرض قديم. (E3) | أكواد قسائم مستقلة وخصم كمية وحزم وشحن مجاني وعروض بطاقة وكاش باك وتعارض حملات متعددة غير منفذة في محرك السعر المقروء. |
| 8 | محادثات التاجر | منفذ جزئياً ومدخل خارجي | محادثات هيدرولاند الخاصة وقنوات حجز/فاتورة مع موافقة/قوالب/حد ميزانية وإيصالات. (E7) | لا صندوق WhatsApp تجاري ثنائي الاتجاه لكل تاجر مرتبط بمحادثات وقوالبه. الإثبات الحالي لقناتي حجز/فاتورة ليس قبول مراسلة تاجر كاملة؛ يحتاج المزود والرقم والتفويض عند التشغيل. |
| 9 | واجهة المتجر | منفذ جزئياً | صفحة مركز عامة، وصف وساعات وFAQ وروابط مشاركة وفلاتر المتجر؛ ثيمات موسمية للمنصة. (E8) | لا ثيمات وصفحات تسويق وقوائم/فهرسة مستقلة لكل تاجر كما تصف الخانة؛ ThemesService جدول منصة بلا merchant scope. |
| 10 | قناة الجوال | جزئي على main ومربوط بالعمل النشط | سبع شاشات أساسية أصلية وبناء محاكيات وتفضيلات إشعارات؛ إصلاح QA في PR735. (E9/E7) | تجارة الجوال الموسعة في PR736 مستبعدة لأنها غير مدمجة؛ لا مؤشر أصل قناة الطلب mobile ضمن StoreOrder/UnifiedStoreOrder، ولا قبول جهاز/إشعار فعلي. |
| 11 | الكاشير | منفذ جزئياً ومدخل خارجي | وردية محاسب وفتح/تسليم/إقفال ومراجعة مستقلة وإيصالات وذمم وتسوية. (E10/E13) | لا دليل أن شراء SKU من نقطة بيع ثم رده ومخزونه ودفع الجهاز موصولون كوردية بيع متجر كاملة. إقفال الوردية المحاسبي لا يكفي. |
| 12 | قنوات البيع الخارجية | فجوة فنية مع تبعية مزود | سوق هيدرولاند الداخلي وIntegrationKey للمزودين العامين موجودان. (E11/E2) | لا كتالوج قناة ومخصص مخزون/سعر منفصل ولا inbound order adapter وإلغاء مرة واحدة لقناة خارجية. التكاملات العامة لا تحقق هذا النطاق. |
| 13 | الشحن والتسليم | منفذ جزئياً مع تبعية مزود | تجهيز/جاهز للاستلام/شُحن وحقلا الناقل والتتبع وإثبات استلام وإرجاع. (E12) | حالات الشحن تسجلها جهة المركز؛ لا API شحن متصل أو تعرفة مناطق أو بوليصة مرتجع أو مطابقة رسوم ناقل. |
| 14 | الدفع الإلكتروني | منفذ أصلي جزئياً ومدخل خارجي | Moyasar checkout ومطابقة التحصيل واسترداد وتسويات المركز والأقساط الداخلية للذمم. (E13) | الأقساط الداخلية ليست مزود تقسيط. قبول الدفع الحقيقي/نزاع الشبكة/تحويل البنك يحتاج مصدره؛ لا يغلق بسبب اختبارات loopback. |
| 15 | تمويل ونمو التاجر | فجوة فنية مع تبعية تعاقد | بحث داخلي ووظائف مالية عامة موجودة. (E14/E11) | لا طلب تمويل خاص بالتاجر أو مقدم خدمة تمويل أو دورة قرار مرتبطة بعقده؛ وظيفة البحث لا تنفذ تمويل التاجر. |
| 16 | تحليلات التجارة | منفذ جزئياً مع فجوة مستقلة محددة | تقرير أحدث200 طلب حسب فترة الرياض وحصة المركز الأصلية، CSV للمعروض، وتقارير حجوزات/دفع منفصلة تحذر من مساواة القيم بالتحصيل. (E15) | لا إجمالي غير مقطوع لكل الفترة ولا مقارنة فترتين في تقرير المتجر؛ لا إسناد قناة في نموذج الطلب. هذه فجوة قابلة للعمل مستقلاً مع الحفاظ على دفتر الطلب الأصلي. |
| 17 | دليل إضافات هيدرولاند | فجوة فنية | ActivationController لإدارة طلبات أدوار المستخدم وIntegrationKey لمزودين معروفين. (E11) | لا سجل تثبيت إضافة وأذوناتها/إصدارها/إلغاء تفويضها/اشتراكها. تفعيل الدور لا يساوي تثبيت إضافة تجارية. |
| 18 | فوترة اشتراك التاجر | فجوة فنية ومدخل سياسة | فواتير المركز للمبيعات ومصادر خدماته منفذة. (E11/E13) | لا نموذج خطة اشتراك تاجر أو تجديد/إلغاء/فواتير منصة منفصلة. لا تستعمل فواتير المركز بوصفها اشتراك المنصة. |
| 19 | مساندة المتجر | تنفيذ قائم، يحتاج قبول نطاقه | تذكرة مرتبطة بطلب أصلي، إسناد وموعد وتواصل وطلب معلومات وتصعيد وحل وقبول/اعتراض ومراقبة مصدر. (E16) | اختبارات lifecycle موجودة. لا نقص برمجي محدد في نطاق التذكرة المقروء؛ يبقى قبول الحالة التشغيلية المحددة وعدم ادعاء معالجة نزاع دفع خارجي. |
| 20 | الإعدادات العامة | منفذ جزئياً | مصادقة/أدوار وعضويات المركز، لغة واجهة، صادرات؛ منتجات المركز تثبت SAR وفق السياسة القائمة. (E17/E1) | لا لوحة مفاتيح تطبيقات/روابط تحويل تجارية لكل تاجر ضمن المصدر المقروء. لا يُفترض أن تغيير عملة المركز مطلوب خلاف قرار SAR السابق. |
| 21 | قواعد إتمام الشراء | منفذ جزئياً مع فجوة فنية | طلب مختلط، عقود الأصل، شروط وسياسات وضرائب صريحة وإصدار فاتورة البائع. (E18) | لا هدايا أو عنوان مستلم/توصيل في مخطط الطلب ولا guest checkout؛ endpoint الجديد يلزم حساباً. لا تختزل الخانة في نجاح checkout الحالي. |
| 22 | بيانات وهوية المتجر | منفذ جزئياً | هوية مركز/ساعات/FAQ ونشر صفحة، صلاحية مالك/عضو ومراجعة النسخة؛ إيقاف العرض يحفظ عقوده. (E17/E8) | إخفاء storefront ليس بذاته إيقاف كل منتجات المركز. لا واجهة شروط/نطاق مخصص لكل تاجر واضحة؛ قبول دورة الإيقاف الكلية يحتاج تحديد نطاقها وربطها بالمسار النافذ. |
| 23 | الإشعارات التجارية | منفذ جزئياً | CustomerEvent محصور في BOOKING_CONFIRMED/INVOICE_ISSUED، بريد PDF الأصلي، قنوات وموافقات وهدوء ومنع تكرار، تنبيه مخزون داخلي. (E7/E5/E18) | لا أحداث كل حالات الطلب والسلة المتروكة/التقييمات والأسئلة متعددة القنوات؛ السلة في الويب Map ذاكرة بلا سجل abandoned-cart دائم. |
| 24 | برنامج سفراء هيدرولاند | فجوة فنية مع مدخل اتفاق | نقاط ولاء ومصادر حملة عامة، لكن لا برنامج سفراء تجاري. (E5/E6/E11) | لا انضمام/صفحة سفير/رابط إحالة دائم وربط بيع واستحقاق ومراجعة وصرف/عكس وفق عقد مستقل. referralComponent مالي عام ليس دورة سفير. |

## أصغر تحديث دقيق مقترح للمهمة

تُضاف فقرة مؤرخة أعلى الوصف، مع إبقاء التاريخ والخانات الأصلية والحالة In Progress:

> طوبقت النطاقات التجارية الـ24 بتاريخ 29 نوفمبر 2026 مع main `79ef8f13` وشجرته المثبتة. تشمل النسخة الحالية الكتالوج والخيارات والخصومات المؤقتة والمخزون والجرد والتحويلات والمفضلة والتقييمات ودورة الطلب المختلط والدفع والاسترداد والفواتير الأصلية وإرفاق PDF بالبريد. بقيت فروق تنفيذ محددة في الأنواع والحملات المتقدمة، القنوات الخارجية والشحن، اشتراك/تمويل التاجر والإضافات والسفراء، بعض قواعد checkout والإشعارات وتحليلات التجارة. تجارة الجوال الموسعة في PR736 لا تُحسب ضمن النسخة المدمجة في هذه المطابقة. تبقى المهمة قيد التنفيذ، وتُربط أعمال الجوال والقبول والقنوات بإجراءاتها الحالية مع منع ازدواج العمل.

لا تُعلَّم أي خانة مركبة كاملة قبل مطابقة جميع أجزائها ومعيار قبولها. يمكن تحديث الوصف التاريخي الذي يصف PR688/689 بالاختبار فقط إلى أنه تاريخ تلك الدفعة، دون محو محتواه أو ادعاء اكتمال النطاقات الإضافية.

## العمل المستقل المقترح

نطاق16: مقارنة فترتين وإجماليات كل طلبات المركز خلالهما من StoreOrder/StoreOrderItem الأصلية، مع تجميع كل عملة وحالة منفصلتين. التقرير الحالي يعرض أحدث200 طلب ويصرح بهذا الحد، لذا لا يسمى عيب اقتطاع مخفي. الفجوة هي عدم وجود مقارنة وإجماليات شاملة للمحدد الزمني. يُضاف endpoint مستقل وواجهة صغيرة وتصدير للمقارنة، مع بقاء endpoint وقائمة الطلبات القديمة. لا تُختلق قنوات طلب غير مسجلة ولا تُسمى قيمة الطلب تحصيلاً أو ربحاً. هذه الخطوة لا تغلق نطاق16 بكامله، إذ تظل تحليلات التحويل/القناة/الفرع الموسعة مستقلة.

## الأدلة المحددة

### E1

- [apps/api/src/store/store-offerings.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-offerings.controller.ts)
- [apps/api/src/store/store-offerings.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-offerings.service.ts)
- [apps/api/src/store/storefront.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/storefront.controller.ts)
- [apps/web/src/hydroland-catalog-import.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-catalog-import.js)
- [apps/web/e2e/store-offerings.spec.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/e2e/store-offerings.spec.js)
- [apps/api/scripts/store-offerings-http-e2e.mjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/store-offerings-http-e2e.mjs)

### E2

- [apps/api/src/store/store.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store.service.ts)
- [apps/api/src/store/store-goods.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-goods.service.ts)
- [apps/api/src/store/unified-store-orders.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/unified-store-orders.service.ts)
- [apps/api/scripts/mixed-commerce-http-checks.cjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/mixed-commerce-http-checks.cjs)
- [apps/web/e2e/store-unified-orders.spec.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/e2e/store-unified-orders.spec.js)

### E3

- [apps/api/src/store/product-catalog.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/product-catalog.ts)
- [apps/api/src/store/activity-promotions.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/activity-promotions.ts)
- [apps/web/src/hydroland-product-catalog.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-product-catalog.js)
- [apps/api/prisma/schema.prisma](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/prisma/schema.prisma)

### E4

- [apps/api/src/store/store-inventory.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-inventory.controller.ts)
- [apps/web/src/hydroland-store-inventory.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-store-inventory.js)
- [apps/api/scripts/store-offerings-http-e2e.mjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/store-offerings-http-e2e.mjs)

### E5

- [apps/api/src/store/store-preferences.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-preferences.controller.ts)
- [apps/api/src/store/store-feedback.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-feedback.service.ts)
- [apps/api/src/wallet/wallet-posting.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/wallet/wallet-posting.service.ts)
- [apps/api/src/rewards/loyalty-posting.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/rewards/loyalty-posting.service.ts)

### E6

- [apps/api/src/marketing/marketing.module.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/marketing/marketing.module.ts)
- [apps/api/src/marketing/campaign-lifecycle.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/marketing/campaign-lifecycle.service.ts)
- [apps/api/src/marketing/marketing-operations.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/marketing/marketing-operations.service.ts)
- [apps/api/scripts/marketing-draft-http-e2e.mjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/marketing-draft-http-e2e.mjs)

### E7

- [apps/api/src/notifications/customer-channel.domain.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/notifications/customer-channel.domain.ts)
- [apps/api/src/integrations/customer-channel.worker.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/integrations/customer-channel.worker.ts)
- [apps/api/src/integrations/customer-notice-email.worker.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/integrations/customer-notice-email.worker.ts)
- [apps/api/src/integrations/customer-notice-invoice-document.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/integrations/customer-notice-invoice-document.ts)
- [apps/api/scripts/customer-channels-http-db-e2e.mjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/customer-channels-http-db-e2e.mjs)

### E8

- [apps/api/src/store/storefront.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/storefront.controller.ts)
- [apps/api/src/themes/themes.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/themes/themes.service.ts)
- [apps/web/src/hydroland-storefronts.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-storefronts.js)

### E9

- [apps/mobile/README.md](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/mobile/README.md)
- [docs/MOBILE_PRODUCT_D05_TECHNICAL_ACCEPTANCE_2026-11-27.md](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/docs/MOBILE_PRODUCT_D05_TECHNICAL_ACCEPTANCE_2026-11-27.md)

### E10

- [apps/api/src/finance/finance-shifts.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/finance/finance-shifts.service.ts)
- [apps/api/src/finance/finance-shift-close.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/finance/finance-shift-close.service.ts)
- [apps/api/src/finance/finance-settlement.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/finance/finance-settlement.service.ts)
- [apps/web/e2e/center-finance.spec.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/e2e/center-finance.spec.js)

### E11

- [apps/api/src/integrations/integration.types.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/integrations/integration.types.ts)
- [apps/api/src/activation/activation.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/activation/activation.controller.ts)
- [apps/api/prisma/schema.prisma](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/prisma/schema.prisma)

### E12

- [apps/api/src/store/store-goods.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-goods.service.ts)
- [apps/web/src/hydroland-store-fulfillment.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-store-fulfillment.js)

### E13

- [apps/api/src/payments/moyasar-payment-provider.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/payments/moyasar-payment-provider.service.ts)
- [apps/api/src/commerce/commerce-source-finance.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/commerce/commerce-source-finance.service.ts)
- [apps/api/src/finance/finance-receivables.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/finance/finance-receivables.service.ts)
- [apps/api/scripts/commerce-refund-execution-db-checks.cjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/commerce-refund-execution-db-checks.cjs)

### E14

- [apps/api/src/research-market/research-market-operations.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/research-market/research-market-operations.service.ts)
- [apps/api/src/research-market/internal-research.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/research-market/internal-research.controller.ts)

### E15

- [apps/api/src/store/store-offerings.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-offerings.service.ts)
- [apps/web/src/hydroland-product-catalog.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-product-catalog.js)
- [apps/web/src/hydroland-center-reports.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-center-reports.js)

### E16

- [apps/api/src/customer-service/customer-case.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/customer-service/customer-case.service.ts)
- [apps/api/src/customer-service/customer-case-management.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/customer-service/customer-case-management.service.ts)
- [apps/api/scripts/customer-case-lifecycle-http-e2e.mjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/customer-case-lifecycle-http-e2e.mjs)
- [apps/web/e2e/customer-case-lifecycle.spec.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/e2e/customer-case-lifecycle.spec.js)

### E17

- [apps/api/src/organizations/organization-membership.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/organizations/organization-membership.service.ts)
- [apps/api/src/organizations/organization-financial-profile.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/organizations/organization-financial-profile.service.ts)
- [apps/api/src/store/storefront.controller.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/storefront.controller.ts)
- [apps/api/src/store/store-offerings.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/store-offerings.service.ts)

### E18

- [apps/api/src/store/unified-store-orders.service.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/store/unified-store-orders.service.ts)
- [apps/api/src/commerce/commerce-invoice-finalization.ts](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/src/commerce/commerce-invoice-finalization.ts)
- [apps/web/src/hydroland-store.js](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/web/src/hydroland-store.js)
- [apps/api/scripts/mixed-commerce-finance-checks.cjs](https://github.com/sultanasiri001-sys/hydroland/blob/79ef8f13b8eb4a6f83605c574d7cd9c8a8a10455/apps/api/scripts/mixed-commerce-finance-checks.cjs)

## إضافة تنفيذ لاحقة — النطاق16، 29 نوفمبر 2026

يبقى الجدول أعلاه تدقيقاً للمصدر `79ef8f13` **قبل هذه الإضافة**، بمراجعه الأصلية. أُنجزت بعده فجوة محددة في فرع مستقل من الشجرة نفسها: مقارنة فترتين وإجماليات كل طلبات السلع والخدمات التابعة للمركز، مع واجهة عربية/إنجليزية وتصدير CSV. هذه نتيجة تنفيذ واختبار محليين؛ لا تثبت الدمج أو النشر أو قبول الإنتاج، ولا تغيّر حالة بقية النطاقات الـ24 أو تُغلق HYD-82.

### السلوك المنفذ

- أُضيف `GET /store/provider/reports/orders/comparison` بمعاملات `from`, `to`, `compareFrom`, `compareTo` المطلوبة، بصيغة يوم تقويمي صحيح `YYYY-MM-DD`. يشمل كل تاريخ نهاية حتى منتصف الليل التالي بتوقيت الرياض؛ يمكن مقارنة فترتين متداخلتين.
- يستند إلى `StoreOrder` و`StoreOrderItem` الأصليين، ويجمع بنود المركز المنسوبة إلى مصدر العقد الثابت، مع fallback لمالك المنتج المسجل **فقط** للصفوف القديمة التي لا تحتوي عقداً (`SQL NULL`). يُحسب الطلب متعدد البنود مرة واحدة داخل كل مجموعة، ولا تُعرض هويات العملاء أو طلبات المركز الآخر.
- تُجمع كل الطلبات الموافقة للفترتين بلا حد200، حسب **الحالة الحالية** للطلب والعملة، مع عدد الطلبات وقيمتها والفرق (الأولى ناقص الثانية). تبقى الأعداد والمبالغ نصوص أعداد صحيحة في JSON، ويستخدم حساب الفرق وعرض CSV أعداداً صحيحة دقيقة. لا تُجمع عملات مختلفة ولا تُفترض أسعار صرف أو قناة بيع غير مسجلة.
- القيم هي قيمة البنود الأصلية. تظل الملغاة والمكتملة منفصلة، ولا يُعتبر التنفيذ تحصيلاً، ولا يُخصم المرتجع من سجل البيع الأصلي. التحصيل والاسترداد وصافي الإيراد تبقى في دفاترها القائمة.
- يبقى مسار تفاصيل الطلبات القديم وشكل استجابته الرقمي وحد200 كما هي. كشف الاختبار اختلاف حد اليوم عند تغيير منطقة جلسة PostgreSQL؛ صُحح تحويل حدَّي التاريخ إلى UTC في المسارين لتتطابق التفاصيل والمقارنة مع فترة الرياض المعلنة.
- الواجهة تمحو النتائج والتصدير عند تعديل التاريخ أو فشل التحميل، وتتجاهل الرد القديم، وتزول عند سحب الدور. جداول المقارنة قابلة للتمرير الأفقي على شاشة ضيقة. CSV يحفظ القيم الدقيقة ويستعمل حماية الصيغ الموجودة.

### أدلة التحقق لهذه الإضافة

| الفحص المحلي | النتيجة |
|---|---|
| Nest HTTP مع الحراس الحقيقيين وPostgreSQL16.16، قاعدة اختبار loopback منفصلة | 8/8 مجموعات تحقق: عزل مركزين وطلب متعدد البائعين؛ 208 طلبات CREATED كاملة مقابل200 للتفاصيل؛ حدود يوم الرياض في جلستي UTC وAsia/Riyadh؛ المرتجع والمكتمل غير المحصل؛ فصل SAR/USD/EUR؛ فروق سالبة وفترات متطابقة/خالية؛ رفض التاريخ غير الصحيح/المكرر؛ سحب العضوية/الدور/الجلسة. |
| Playwright على390px، مقارنة جديدة وانحدار التقرير السابق | 5/5: العربية والإنجليزية، أرقام تتجاوز دقة Number دون تغيير، CSV، منع نتيجة طلب قديم، إخفاء البيانات عند سحب الدور، خطأ ثم إعادة محاولة فارغة، استمرار تقرير أحدث200. |
| حدود ترجمة التجارة | 4/4. |
| TypeScript، بناء API، lint، بناء الويب، وفحص صياغة JavaScript وgit diff | نجحت. |

المراجع التنفيذية: [تجميع المقارنة](../../apps/api/src/store/store-order-comparison.ts)، [ربط الصلاحيات والتقرير](../../apps/api/src/store/store-offerings.service.ts)، [المسار](../../apps/api/src/store/store-offerings.controller.ts)، [واجهة المقارنة](../../apps/web/src/hydroland-product-catalog.js)، [اختبار HTTP/PostgreSQL](../../apps/api/scripts/store-order-comparison-http-db-e2e.mjs)، [اختبار المتصفح](../../apps/web/e2e/store-offerings.spec.js). أُضيف اختبار القاعدة إلى [بوابة API القائمة](../../.github/workflows/api-validation.yml).

لإعادة التحقق، ابنِ API أولاً ثم شغّل `STORE_REPORT_DB_TEST_CONFIRM=DISPOSABLE_LOOPBACK_ONLY node apps/api/scripts/store-order-comparison-http-db-e2e.mjs` مع `DATABASE_URL` لقاعدة loopback اختبارية مجهزة بالمخطط. اختبارات المتصفح المحددة: `store-offerings.spec.js --grep 'period comparison|discount dashboard'`. لا يتصل الاختبار بمزودي دفع أو بريد أو خدمات خارجية، ويزيل سجلاته الصناعية بعده.

**ما يبقى في النطاق16:** إسناد القناة والتحويل والمنتج/الفرع الموسع غير منفذ بهذه الإضافة. المقارنة تخص دفتر طلبات السلع والخدمات؛ تقارير الحجز والدورات والتأجير والدفاتر المالية منفصلة. لم تُضف فهارس أو يُنفذ اختبار حمل على حجم الإنتاج؛ الفترات الواسعة تجمع كامل السجل الموافق ضمن مهلة المعاملة القائمة. يظل HYD-82 قيد التنفيذ.
