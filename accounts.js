/* مشترك لتطبيق الطالب: عميل Supabase وثوابت وأدوات البطاقات والألوان */
(function () {
  const C = window.TILAWA_CONFIG; let p;
  const client = () => p || (p = new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
    s.onload = () => ok(window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY));
    s.onerror = () => { p = null; no(new Error("تعذر الاتصال. تأكد من الإنترنت.")); };
    document.head.appendChild(s);
  }));
  const DAYS = [["sat", "السبت"], ["sun", "الأحد"], ["mon", "الإثنين"], ["tue", "الثلاثاء"], ["wed", "الأربعاء"], ["thu", "الخميس"], ["fri", "الجمعة"]];
  const CUR = [["EGP", "جنيه مصري"], ["SAR", "ريال سعودي"], ["AED", "درهم إماراتي"], ["KWD", "دينار كويتي"], ["QAR", "ريال قطري"], ["BHD", "دينار بحريني"], ["OMR", "ريال عماني"], ["JOD", "دينار أردني"], ["USD", "دولار أمريكي"], ["EUR", "يورو"], ["GBP", "جنيه إسترليني"]];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wa = p => { let x = String(p || "").replace(/\D/g, ""); if (x.startsWith("00")) x = x.slice(2); return x.startsWith("0") ? "20" + x.slice(1) : x; };
  const t12 = t => { if (!t) return ""; const [h, m] = String(t).split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "ص" : "م"}`; };
  const dayNames = a => DAYS.filter(d => (a || []).includes(d[0])).map(d => d[1]).join("، ");
  const curName = c => (CUR.find(x => x[0] === c) || [, c])[1];
  const authErr = m => {
    m = String(m || "");
    if (/signups? not allowed|signup.*disabled/i.test(m)) return "التسجيل متوقف في إعدادات Supabase: فعّل Allow new users to sign up ثم أعد المحاولة";
    if (/already registered/i.test(m)) return "هذا البريد مسجّل من قبل، سجّل دخولك بدل إنشاء حساب جديد";
    if (/invalid login/i.test(m)) return "البريد أو كلمة المرور غير صحيحة";
    if (/not confirmed/i.test(m)) return "الحساب غير مفعّل بعد. شغّل ملف supabase-growth.sql في Supabase (أو أوقف Confirm email) ثم أعد المحاولة";
    if (/email rate limit/i.test(m)) return "تجاوز Supabase حد رسائل البريد: أوقف Confirm email من Authentication ← Providers ← Email ثم أعد المحاولة";
    if (/rate limit|too many/i.test(m)) return "محاولات كثيرة، انتظر قليلًا ثم أعد المحاولة";
    if (/at least/i.test(m)) return "كلمة المرور قصيرة، استخدم 6 أحرف على الأقل";
    if (/database error/i.test(m)) return "تعذّر إنشاء الحساب: شغّل ملفات قاعدة البيانات في Supabase أولًا";
    if (/relation .* does not exist|tl_students|tl_teachers/i.test(m)) return "شغّل ملفات قاعدة البيانات في Supabase أولًا";
    return m || "حدث خطأ، حاول مرة أخرى";
  };
  const COUNTRIES = ["مصر", "السعودية", "الإمارات", "الكويت", "قطر", "البحرين", "عُمان", "الأردن", "فلسطين", "لبنان", "سوريا", "العراق", "اليمن", "ليبيا", "تونس", "الجزائر", "المغرب", "السودان", "موريتانيا", "تركيا", "بريطانيا", "ألمانيا", "فرنسا", "كندا", "أمريكا", "أخرى"];

  const PALETTES = [
    { id: "violet", name: "بنفسجي", g1: "#3b1d8a", g2: "#7c3aed", accent: "#fde047", soft: "#f5f3ff", ink: "#4c1d95" },
    { id: "sapphire", name: "أزرق ملكي", g1: "#0a367a", g2: "#1d63dc", accent: "#ffd873", soft: "#eef4ff", ink: "#0a367a" },
    { id: "emerald", name: "زمردي", g1: "#064e3b", g2: "#0d9488", accent: "#fcd34d", soft: "#ecfdf5", ink: "#065f46" },
    { id: "cyan", name: "فيروزي", g1: "#0f4c5c", g2: "#0284c7", accent: "#fde68a", soft: "#ecfeff", ink: "#155e75" },
    { id: "amber", name: "ذهبي ملكي", g1: "#78350f", g2: "#d97706", accent: "#fef08a", soft: "#fffbeb", ink: "#78350f" },
    { id: "rose", name: "ياقوتي", g1: "#881337", g2: "#e11d48", accent: "#fde047", soft: "#fff1f2", ink: "#9f1239" },
    { id: "indigo", name: "نيلي", g1: "#1e1b4b", g2: "#4f46e5", accent: "#67e8f9", soft: "#eef2ff", ink: "#312e81" },
    { id: "plum", name: "أرجواني", g1: "#581c87", g2: "#c026d3", accent: "#fde68a", soft: "#fdf4ff", ink: "#6b21a8" }
  ];
  const ROLE_META = {
    teacher: { label: "معلم تلاوة", icon: "👨‍🏫", def: "emerald" },
    parent: { label: "ولي أمر", icon: "👪", def: "sapphire" },
    student: { label: "طالب تلاوة", icon: "🎓", def: "violet" }
  };
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const getSavedTheme = id => { try { return localStorage.getItem("tl_card_theme_" + id) || ""; } catch (_) { return ""; } };
  const saveTheme = (id, pid) => { try { localStorage.setItem("tl_card_theme_" + id, pid); } catch (_) {} };
  const userPalette = (id, role, useSaved) => {
    const saved = useSaved && id ? getSavedTheme(id) : "";
    if (saved) { const f = PALETTES.find(x => x.id === saved); if (f) return f; }
    if (id) return PALETTES[hashStr(String(id)) % PALETTES.length];
    const def = ROLE_META[role]?.def || "violet";
    return PALETTES.find(x => x.id === def) || PALETTES[0];
  };
  const cardVars = p => `--c1:${p.g1};--c2:${p.g2};--ca:${p.accent};--cs:${p.soft};--ci:${p.ink}`;
  const userCode = id => "TL-" + String(id || "0000").replace(/-/g, "").slice(0, 5).toUpperCase();
  const initials = name => { const w = String(name || "ت").trim().split(/\s+/); return w[0] ? w[0][0] : "ت"; };

  window.TLA = { client, COUNTRIES, DAYS, CUR, esc, wa, t12, dayNames, curName, authErr, PALETTES, ROLE_META, userPalette, saveTheme, cardVars, userCode, initials };
})();
