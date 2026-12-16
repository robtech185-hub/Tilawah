// ضع هنا بيانات مشروعك في Supabase + رابط إشعارات GitHub لتطبيق الطالب
// المفتاح المطلوب هو anon / publishable فقط. لا تضع service_role أبدًا.
window.TILAWA_CONFIG = {
  SUPABASE_URL: "https://fvydecjoebdihtgiteka.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_boW5ygRV5k_DQKBv9nnYRQ_rW1WQhSK",
  EMAIL: "tilawa601@gmail.com",
  // ضع رابط raw.githubusercontent.com لملف notifications.json في مستودعك على GitHub لنشر الإشعارات العامة لجميع الطلاب
  GITHUB_NOTIFICATIONS_URL: "./notifications.json",
  // اتركه false إلا بعد إضافة google-services.json من Firebase، وإلا يتوقف التطبيق عند تفعيل الإشعارات البعيدة
  ENABLE_PUSH: false
};
