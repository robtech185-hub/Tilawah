# تطبيق الطالب المنفصل — تلاوة

تطبيق ويب تقدّمي وتطبيق موبايل (Capacitor Android/iOS + PWA) مخصّص للطالب فقط ومنفصل عن موقع تلاوة الرسمي (المخصّص لأولياء الأمور والمعلمين).

## الصفحات والملفات الرئيسية
- `index.html`: شاشة الإقلاع وفتح التطبيق
- `account.html`: تسجيل دخول الطالب فقط
- `register.html`: إنشاء حساب طالب جديد
- `student.html`: بوابة الطالب بخمسة تبويبات (الرئيسية ببطاقته الملوّنة + الشهادات ورسائل الفخر، كراستي، الاختبارات، اختيار معلم، وتبويب `💬 الدردشة` المستقل)
- `notifications.js` و `notifications.json`: نظام الإشعارات عبر Capacitor (`LocalNotifications` و`PushNotifications`) وملف الإعلانات على GitHub
- `capacitor.config.json` و `package.json`: إعدادات بناء تطبيق Android/iOS عبر Capacitor (وملف `.github/workflows/student-capacitor-apk.yml` لبناء الـ APK تلقائيًا عبر GitHub Actions)

## قاعدة البيانات والوظائف السحابية
1. شغّل ملفات SQL في Supabase بهذا الترتيب:
   `database/supabase-accounts.txt` ← `supabase-platform.txt` ← `supabase-student.txt` ← `supabase-hardening.txt` ← `supabase-growth.sql` (في المجلد الرئيسي)
2. انشر دوال كاشير في Supabase Edge Functions:
   `portal-checkout` و `portal-verify`
3. في `config.js`: حدّث `GITHUB_NOTIFICATIONS_URL` إلى رابط Raw لملف `notifications.json` في مستودعك على GitHub لنشر إشعارات فورية لكل الطلاب.

## بناء APK و AAB عبر GitHub
- مجلد `.github` يوضع في **جذر المستودع** (بجانب `index.html` ومجلد `Tilawah Student`) وليس داخل `Tilawah Student`.
- بعد الرفع: GitHub ← Actions ← Build Tilawah Student (APK + AAB) ← Run workflow، ثم نزّل `tilawah-student-release` من Artifacts وبداخله `tilawa-student.apk` و`tilawa-student.aab`.
- مجلد `android-res` يحوي أيقونة التطبيق وأيقونة الإشعار (شعار تلاوة) ويُنسخ تلقائيًا أثناء البناء. لا تحذفه.
- التوقيع: بدون أسرار يُنشأ مفتاح مؤقت (مناسب للتجربة فقط). للنشر على Google Play أو Uptodown وتحديث التطبيق لاحقًا أضف في Settings ← Secrets: `ANDROID_KEYSTORE_BASE64` و`ANDROID_KEYSTORE_PASSWORD` و`ANDROID_KEY_ALIAS` و`ANDROID_KEY_PASSWORD`.
  إنشاء المفتاح مرة واحدة: `keytool -genkeypair -v -keystore tilawa.jks -alias tilawa -keyalg RSA -keysize 2048 -validity 10000` ثم `base64 -w0 tilawa.jks` والصق الناتج في السر الأول. احتفظ بملف `tilawa.jks` في مكان آمن ولا ترفعه إلى GitHub.
- الإشعارات البعيدة (Push) معطّلة افتراضيًا (`ENABLE_PUSH:false` في config.js). لتفعيلها أضف محتوى `google-services.json` كسر `GOOGLE_SERVICES_JSON` ثم غيّر `ENABLE_PUSH` إلى `true`.
