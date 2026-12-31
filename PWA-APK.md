# تجهيز التطبيق للتغليف APK

## ما هو جاهز الآن (PWA)
- `client/public/manifest.webmanifest`: اسم «سعراتي»، عرض standalone، اتجاه عمودي، ألوان بدء/سمة كحلية `#0e1420`، عربي RTL.
- أيقونات `client/public/icons/`: ‏192 و512 وmaskable-512.
- `client/public/sw.js`: service worker يخزّن هيكل التطبيق (network-first للتنقل، cache-first للأصول، ولا يخزّن نداءات `/actions` أبدًا).
- تسجيل الـservice worker في `client/src/main.tsx` عند التشغيل كموقع مستقل (يُتخطى داخل iframe).
- وسوم theme-color وapple-mobile-web-app في `client/index.html`.

## شرط أساسي قبل أي تغليف
التطبيق الحالي يعتمد على خادم Muse (actions + قاعدة بيانات). نسخة APK تحتاج أحد مسارين:
1. **TWA (الأسهل)**: نشر النسخة على رابط HTTPS عام يخدم نفس الواجهة والـAPI، ثم تغليف الرابط.
2. **Capacitor**: تضمين ملفات الواجهة داخل APK مع توجيه نداءات الـactions إلى خادم مستضاف (يتطلب تعديل عنوان الـAPI في العميل واستضافة الخادم وقاعدة البيانات خارج Muse).

## خطوات TWA (Bubblewrap)
1. انشر الموقع على HTTPS وتأكد أن `manifest.webmanifest` و`sw.js` والأيقونات تُخدم من الجذر، وأن التطبيق قابل للتثبيت (Lighthouse PWA).
2. ثبّت Bubblewrap: `npm i -g @bubblewrap/cli` ثم `bubblewrap init --manifest https://<domain>/manifest.webmanifest`.
3. أنشئ مفتاح توقيع واحفظه جيدًا (فقدانه يمنع تحديث التطبيق لاحقًا).
4. انشر `/.well-known/assetlinks.json` على النطاق ببصمة SHA-256 لمفتاح التوقيع لإثبات الملكية وإخفاء شريط المتصفح.
5. `bubblewrap build` لإنتاج APK/AAB، واختبر على جهاز أندرويد حقيقي.

## خطوات Capacitor (بديل)
1. `npm i @capacitor/core @capacitor/cli @capacitor/android` ثم `npx cap init` و`npx cap add android`.
2. اجعل `webDir` يشير لمخرجات بناء العميل، ووجّه الـAPI لخادمك المستضاف.
3. افتح المشروع في Android Studio، اضبط الأيقونة وشاشة البدء من `client/public/icons`، ووقّع نسخة الإصدار.

## ملاحظات
- استيراد ساعة Huawei يبقى إدخالًا يدويًا/جسر Health Sync؛ داخل APK يمكن لاحقًا إضافة إضافة Health Connect أصلية عبر Capacitor.
- خط Rubik يُحمّل من Google Fonts؛ للتغليف دون اتصال يُفضّل استضافته ذاتيًا داخل المشروع.
