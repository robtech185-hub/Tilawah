/* نظام إشعارات تطبيق الطالب: Capacitor (Local + Push) + GitHub Feed + Service Worker / Web Fallback */
(function () {
  const C = window.TILAWA_CONFIG || {};
  const Cap = () => window.Capacitor || null;
  const LocalN = () => Cap()?.Plugins?.LocalNotifications || null;
  const PushN = () => Cap()?.Plugins?.PushNotifications || null;

  const storeKey = uid => "tl_notif_state_" + uid;
  const loadState = uid => {
    try { return JSON.parse(localStorage.getItem(storeKey(uid))) || { seen: {}, items: [] }; }
    catch (_) { return { seen: {}, items: [] }; }
  };
  const saveState = (uid, st) => {
    try {
      st.items = (st.items || []).slice(0, 40);
      localStorage.setItem(storeKey(uid), JSON.stringify(st));
    } catch (_) {}
  };

  // حالة الإشعارات البعيدة (FCM): تصبح true بعد نجاح تسجيل الجهاز
  let pushActive = false;
  const TOKEN_KEY = "tl_fcm_token";
  let curSb = null;

  async function saveToken(token) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch (_) {}
    if (!curSb) return;
    try { await curSb.rpc("tl_register_push_token", { p_token: token, p_platform: "android" }); } catch (_) {}
  }
  async function unregisterToken() {
    let t = ""; try { t = localStorage.getItem(TOKEN_KEY) || ""; } catch (_) {}
    if (!t || !curSb) return;
    await Promise.race([
      curSb.rpc("tl_unregister_push_token", { p_token: t }).then(() => {}, () => {}),
      new Promise(r => setTimeout(r, 3000))
    ]);
  }
  // قبل تسجيل الخروج: نحذف رمز الجهاز حتى لا تصل إشعارات الحساب السابق
  document.addEventListener("click", async e => {
    const b = e.target && e.target.closest ? e.target.closest("#out") : null;
    if (!b || b._tlGo) return;
    e.stopImmediatePropagation(); e.preventDefault();
    try { await unregisterToken(); } catch (_) {}
    b._tlGo = true; b.click();
  }, true);


  // ===== تذكيرات الحصص والاختبارات (إشعارات محلية مجدولة: تعمل حتى والتطبيق مغلق) =====
  const REM_KEY = "tl_rem_ids";
  const hash = str => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return 1000000000 + (Math.abs(h) % 900000000); };
  async function syncReminders(c) {
    const ln = LocalN(); if (!ln || !ln.schedule) return;
    try {
      const from = new Date(Date.now() - 36e5).toISOString();
      const [ls, ex, rs] = await Promise.all([
        c.sb.from("tl_lessons").select("id,starts_at,subject").eq("student_id", c.uid).gte("starts_at", from).order("starts_at").limit(40).then(r => r.data || []),
        c.sb.from("tl_exams").select("id,title,student_id,starts_at").not("starts_at", "is", null).gte("starts_at", from).order("starts_at").limit(40).then(r => r.data || []).catch(() => []),
        c.sb.from("tl_exam_results").select("exam_id").eq("student_id", c.uid).then(r => r.data || []).catch(() => [])
      ]);
      const done = new Set(rs.map(r => r.exam_id)), now = Date.now(), list = [];
      const add = (key, at, title, body) => { if (at > now + 5000) list.push({ id: hash(key), title, body, schedule: { at: new Date(at), allowWhileIdle: true }, channelId: CHANNEL_ID, smallIcon: "ic_stat_tilawa", largeIcon: "ic_tilawa_large", iconColor: "#3b1d8a" }); };
      ls.forEach(l => {
        const t = new Date(l.starts_at).getTime(), nm = l.subject || "حصة تلاوة";
        add("L1" + l.id, t - 60 * 6e4, "حصة بعد ساعة", nm);
        add("L2" + l.id, t - 10 * 6e4, "حصتك تبدأ بعد 10 دقائق", nm);
        add("L3" + l.id, t, "حصتك تبدأ الآن", nm);
      });
      ex.filter(e => (!e.student_id || e.student_id === c.uid) && !done.has(e.id)).forEach(e => {
        const t = new Date(e.starts_at).getTime();
        add("E1" + e.id, t - 24 * 36e5, "اختبار غدًا", e.title);
        add("E2" + e.id, t - 60 * 6e4, "اختبار بعد ساعة", e.title);
        add("E3" + e.id, t, "موعد الاختبار الآن", e.title);
      });
      let old = []; try { old = JSON.parse(localStorage.getItem(REM_KEY) || "[]"); } catch (_) {}
      if (old.length) await ln.cancel({ notifications: old.map(id => ({ id })) }).catch(() => {});
      const next = list.slice(0, 60);
      if (next.length) {
        await ensureChannel(ln);
        await ln.schedule({ notifications: next.map(n => ({ ...n, title: clean(n.title), body: clean(n.body) })) });
      }
      try { localStorage.setItem(REM_KEY, JSON.stringify(next.map(n => n.id))); } catch (_) {}
    } catch (_) {}
  }

  async function ensurePermission() {
    try {
      const ln = LocalN();
      if (ln) {
        await ensureChannel(ln);   // قناة tilawa_main يجب أن تكون موجودة ليستخدمها FCM
        const perm = await ln.requestPermissions();
        const pn = PushN();
        if (pn) {
          const pp = await pn.requestPermissions();
          if (pp?.receive === "granted" && C.ENABLE_PUSH) await pn.register().catch(() => {});
        }
        return perm?.display === "granted";
      }
      if ("Notification" in window) {
        if (Notification.permission === "granted") return true;
        if (Notification.permission !== "denied") {
          const res = await Notification.requestPermission();
          return res === "granted";
        }
      }
    } catch (_) {}
    return false;
  }

  const CHANNEL_ID = "tilawa_main";
  let channelReady = null;
  function ensureChannel(ln) {
    if (!channelReady) {
      channelReady = (ln.createChannel ? ln.createChannel({ id: CHANNEL_ID, name: "إشعارات تلاوة", description: "شهادات، رسائل، تقييمات وإعلانات تلاوة", importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#3b1d8a" }) : Promise.resolve()).catch(() => {});
    }
    return channelReady;
  }
  // نص الإشعار بلا علامات تعجب إطلاقًا
  const clean = t => String(t ?? "").replace(/[!！❗❕‼⚠]/g, "").replace(/\s{2,}/g, " ").trim();

  async function fireNative(item) {
    const title = clean(item.title) || "تلاوة";
    const body = clean(item.body);
    try {
      const ln = LocalN();
      if (ln) {
        await ensureChannel(ln);
        await ln.schedule({
          notifications: [{
            id: Math.floor(Date.now() % 2000000000),
            title,
            body,
            channelId: CHANNEL_ID,
            smallIcon: "ic_stat_tilawa",   // شعار تلاوة (أبيض) في شريط الحالة
            largeIcon: "ic_tilawa_large",  // شعار تلاوة الملوّن داخل الإشعار
            iconColor: "#3b1d8a"
          }]
        });
        return;
      }
      if ("serviceWorker" in navigator && "Notification" in window && Notification.permission === "granted") {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) {
          await reg.showNotification(title, { body, icon: "assets/icon-192.png", badge: "assets/icon-192.png", dir: "rtl", lang: "ar" });
          return;
        }
      }
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, icon: "assets/icon-192.png", dir: "rtl", lang: "ar" });
      }
    } catch (_) {}
  }

  function showToast(item) {
    let box = document.getElementById("tlToast");
    if (!box) {
      box = document.createElement("div");
      box.id = "tlToast";
      box.className = "tl-toast";
      document.body.appendChild(box);
    }
    box.innerHTML = `<strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.body)}</span>`;
    box.classList.add("show");
    clearTimeout(box._tm);
    box._tm = setTimeout(() => box.classList.remove("show"), 5000);
  }
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  async function fetchGithubFeed() {
    const url = C.GITHUB_NOTIFICATIONS_URL || "./notifications.json";
    try {
      const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j?.items) ? j.items : Array.isArray(j) ? j : [];
    } catch (_) { return []; }
  }

  function startMonitor(c, onChange) {
    curSb = c.sb;
    const st = loadState(c.uid);
    const firstBoot = Object.keys(st.seen).length === 0;

    const permP = LocalN() ? ensurePermission() : null;
    const pn = PushN();
    if (pn && pn.addListener) {
      pn.addListener("registration", t => { if (t && t.value) { pushActive = true; saveToken(t.value); } });
      pn.addListener("registrationError", () => { pushActive = false; });
      pn.addListener("pushNotificationReceived", n => {
        const k = n.data && n.data.key;
        if (k) { if (st.seen[k]) return; st.seen[k] = 1; }
        const item = { id: k || "push-" + Date.now(), title: clean(n.title) || "إشعار جديد", body: clean(n.body), at: new Date().toISOString(), read: false };
        st.items.unshift(item); saveState(c.uid, st);
        showToast(item); onChange(st.items);
      });
    }

    const pushItem = (key, title, body, at) => {
      if (st.seen[key]) return false;
      st.seen[key] = 1;
      const item = { id: key, title: clean(title), body: clean(body), at: at || new Date().toISOString(), read: firstBoot };
      st.items.unshift(item);
      if (!firstBoot) {
        showToast(item);
        if (!pushActive) fireNative(item);   // مع FCM يصل الإشعار من الخادم، فلا نكرره محليًا
      }
      return true;
    };

    const check = async () => {
      let changed = false;
      try {
        const [gh, certs, prides, msgs, reps] = await Promise.all([
          fetchGithubFeed(),
          c.sb.from("tl_certificates").select("id,title,teacher_name,created_at").eq("student_id", c.uid).order("created_at", { ascending: false }).limit(5).then(r => r.data || []).catch(() => []),
          c.sb.from("tl_pride_messages").select("id,title,badge,parent_name,created_at").eq("student_id", c.uid).order("created_at", { ascending: false }).limit(5).then(r => r.data || []).catch(() => []),
          c.sb.from("tl_messages").select("id,body,created_at").eq("receiver_id", c.uid).order("created_at", { ascending: false }).limit(5).then(r => r.data || []).catch(() => []),
          c.sb.from("tl_reports").select("id,task,level,created_at").eq("student_id", c.uid).order("created_at", { ascending: false }).limit(5).then(r => r.data || []).catch(() => [])
        ]);
        gh.forEach(g => { if (g && g.id && pushItem("gh-" + g.id, g.title || "إشعار تلاوة", g.body || "", g.date)) changed = true; });
        certs.forEach(x => { if (pushItem("cert-" + x.id, "📜 شهادة تقدير جديدة", `${x.title} — من المعلم ${x.teacher_name}`, x.created_at)) changed = true; });
        prides.forEach(x => { if (pushItem("pride-" + x.id, `${x.badge || "🌟"} رسالة فخر من ${x.parent_name}`, x.title, x.created_at)) changed = true; });
        msgs.forEach(x => { if (pushItem("msg-" + x.id, "💬 رسالة جديدة في الدردشة", String(x.body || "").slice(0, 80), x.created_at)) changed = true; });
        reps.forEach(x => { if (pushItem("rep-" + x.id, `📓 تقييم جديد (${x.level})`, x.task, x.created_at)) changed = true; });
      } catch (_) {}
      if (changed || firstBoot) {
        saveState(c.uid, st);
        onChange(st.items);
      }
    };

    check();
    const timer = setInterval(check, 20000);
    // مزامنة التذكيرات عند فتح التطبيق ثم كل 15 دقيقة
    const remTimer = LocalN() ? (permP.then(() => syncReminders(c)), setInterval(() => syncReminders(c), 15 * 60 * 1000)) : null;
    return {
      getItems: () => st.items,
      markAllRead: () => { st.items.forEach(i => i.read = true); saveState(c.uid, st); onChange(st.items); },
      enableNative: async () => { const ok = await ensurePermission(); if (ok) syncReminders(c); return ok; },
      stop: () => { clearInterval(timer); if (remTimer) clearInterval(remTimer); }
    };
  }

  window.TLNotif = { startMonitor, ensurePermission, isCapacitor: () => !!Cap() };
})();
