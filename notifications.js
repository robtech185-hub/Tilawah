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

  async function ensurePermission() {
    try {
      const ln = LocalN();
      if (ln) {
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
            schedule: { at: new Date(Date.now() + 250) },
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
    const st = loadState(c.uid);
    const firstBoot = Object.keys(st.seen).length === 0;

    if (LocalN()) ensurePermission();
    const pn = PushN();
    if (pn && pn.addListener) {
      pn.addListener("pushNotificationReceived", n => {
        const item = { id: "push-" + Date.now(), title: clean(n.title) || "إشعار جديد", body: clean(n.body), at: new Date().toISOString(), read: false };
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
        fireNative(item);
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
    return {
      getItems: () => st.items,
      markAllRead: () => { st.items.forEach(i => i.read = true); saveState(c.uid, st); onChange(st.items); },
      enableNative: async () => { const ok = await ensurePermission(); return ok; },
      stop: () => clearInterval(timer)
    };
  }

  window.TLNotif = { startMonitor, ensurePermission, isCapacitor: () => !!Cap() };
})();
