/* هيكل تطبيق الطالب: بطاقة الطالب المخصصة + شاشة انتظار بالشعار + إشعارات Capacitor/GitHub + دردشة احترافية */
(function () {
  const T = window.TLA, esc = T.esc, $ = (s, r = document) => r.querySelector(s);
  const LV = ["مبتدئ", "متوسط", "متقدم", "ممتاز"], DAYN = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  const fd = d => new Date(d).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const ft = d => new Date(d).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
  const fdate = d => new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
  const q = async p => { const r = await p; if (r.error) throw r.error; return r.data; };
  const opts = (a, v) => a.map(x => `<option${x === v ? " selected" : ""}>${x}</option>`).join("");
  const names = async (sb, ids) => ids.length ? Object.fromEntries((await q(sb.from("tl_students").select("user_id,full_name").in("user_id", [...new Set(ids)]))).map(s => [s.user_id, s.full_name])) : {};

  async function start(o) {
    const root = $("#app"); let sb;
    try { sb = await T.client(); } catch (e) { root.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const { data: { session } } = await sb.auth.getSession(); if (!session) return location.replace("account.html");
    const uid = session.user.id, { data: me } = await sb.from(o.table).select("*").eq("user_id", uid).maybeSingle();
    if (!me) return location.replace("account.html");
    const role = o.role || "student", rm = T.ROLE_META[role] || { label: "طالب تلاوة", icon: "🎓" };
    const pal = T.userPalette(uid, role, true);
    const c = { sb, uid, me, role, tm: 0, chatTarget: null };
    root.innerHTML = `<div class="ph"><div class="ph-user"><div class="ph-av" id="phAv" style="${T.cardVars(pal)}">${me.photo ? `<img src="${esc(me.photo)}" alt="">` : esc(T.initials(me.full_name))}</div><div class="ph-meta"><b>${esc(me.full_name)}</b><span class="ph-role">${rm.icon} ${esc(rm.label)}</span></div></div><div class="ph-acts"><button type="button" class="notif-btn" id="nBtn" aria-label="الإشعارات">🔔<i class="nbadge" id="nCnt" hidden>0</i></button><button id="out" class="btn small line" style="width:auto">خروج</button></div></div><div id="pg"></div><div class="pn" role="navigation" aria-label="التنقل">${o.tabs.map((t, i) => `<button type="button" data-i="${i}"><em>${t.icon}</em><span>${t.label}</span></button>`).join("")}</div><dialog id="notifDlg"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0;color:var(--blue)">🔔 الإشعارات</h3><button type="button" id="nClose" style="background:none;border:0;font-size:1.5rem;cursor:pointer;color:var(--mute)">×</button></div><div id="nList"></div><button type="button" class="btn gold" id="nEnable" style="margin-top:8px">🔔 تفعيل إشعارات التطبيق (Capacitor)</button></dialog>`;

    const nav = [...root.querySelectorAll(".pn button")];
    const go = async (i, extra) => {
      if (extra && extra.chatWith) c.chatTarget = extra.chatWith;
      nav.forEach((b, k) => b.classList.toggle("on", k === i));
      clearInterval(c.tm);
      const pg = $("#pg");
      pg.innerHTML = `<div class="tl-splash" style="min-height:46vh"><div class="tl-halo"><img src="assets/logo.png" alt="تلاوة"></div><small>جارٍ التحميل…</small></div>`;
      try { await o.tabs[i].render(pg, c); } catch (e) { pg.innerHTML = `<p class="err">${esc(T.authErr(e.message))}</p>`; }
    };
    nav.forEach((b, i) => b.onclick = () => go(i));
    c.go = go;
    c.openChat = partnerId => {
      const idx = o.tabs.findIndex(t => t.isChat || t.label === "الدردشة");
      if (idx >= 0) go(idx, { chatWith: partnerId });
    };
    $("#out").onclick = async () => { await sb.auth.signOut(); location.replace("account.html"); };

    if (window.TLNotif) {
      const dlg = $("#notifDlg"), nList = $("#nList"), nCnt = $("#nCnt");
      const drawNotifs = items => {
        const unread = items.filter(x => !x.read).length;
        nCnt.hidden = !unread;
        nCnt.textContent = unread;
        nList.innerHTML = items.length ? items.slice(0, 20).map(x => `<div class="notif-item${x.read ? "" : " unread"}"><b>${esc(x.title)}</b><p style="margin:2px 0;font-size:.88rem">${esc(x.body)}</p><small>${x.at ? fdate(x.at) : ""}</small></div>`).join("") : '<p class="lead">لا توجد إشعارات بعد.</p>';
      };
      const mon = window.TLNotif.startMonitor(c, drawNotifs);
      $("#nBtn").onclick = () => { drawNotifs(mon.getItems()); dlg.showModal(); mon.markAllRead(); };
      $("#nClose").onclick = () => dlg.close();
      (async () => {
        const ln = window.Capacitor?.Plugins?.LocalNotifications;
        const on = ln ? (await ln.checkPermissions()).display === "granted" : window.Notification?.permission === "granted";
        if (on) $("#nEnable").textContent = "✅ الإشعارات مفعّلة";
      })().catch(() => {});
      $("#nEnable").onclick = async () => {
        const ok = await mon.enableNative();
        $("#nEnable").textContent = ok ? "✅ الإشعارات مفعّلة بنجاح" : "⚠ فعّل الإشعارات من إعدادات المتصفح/الجهاز";
      };
    }

    go(0);
  }

  function shrink(file, max = 1400, q = .86) {
    return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); c.toBlob(b => b ? ok(b) : no(new Error("تعذّر معالجة الصورة")), "image/jpeg", q); }; im.onerror = () => no(new Error("ملف الصورة غير صالح")); im.src = URL.createObjectURL(file); });
  }

  function userCard({ phone, email, id, role, name, photo, sub, chips = [], editablePhoto = false, onPhoto, allowTheme = true }) {
    const pal = T.userPalette(id, role, allowTheme);
    const rm = T.ROLE_META[role] || { label: "طالب تلاوة", icon: "🎓" };
    const swatches = allowTheme ? `<div class="swatches"><small>🎨 لون بطاقتك:</small>${T.PALETTES.map(p => `<button type="button" class="sw${p.id === pal.id ? " on" : ""}" data-sw="${p.id}" title="${esc(p.name)}" aria-label="لون ${esc(p.name)}" style="--sc1:${p.g1};--sc2:${p.g2}"></button>`).join("")}</div>` : "";
    const html = `<section class="pvc-wrap" data-ucard="${esc(id)}" style="${T.cardVars(pal)}">
      <div class="pvc-svg">${PvcCard({ id, role, name, photo, phone, email, code: T.userCode(id) })}${editablePhoto ? `<label class="pvc-up" title="تغيير الصورة" aria-label="تغيير الصورة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.6A1.5 1.5 0 0 1 10 3.7h4a1.5 1.5 0 0 1 1.3.7l1 1.6h1.2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><input type="file" id="ucPh" accept="image/*" hidden></label>` : ""}</div>
      ${sub && role === "teacher" ? `<p class="pvc-note">${sub}</p>` : ""}
      <div class="pvc-tools">${chips.map(ch => `<span class="pvc-tag">${ch}</span>`).join("")}</div>
    </section>`;
    return {
      html,
      bind(root) {
        const card = root.querySelector(`[data-ucard="${id}"]`); if (!card) return;
        if (editablePhoto && onPhoto) {
          const inp = card.querySelector("#ucPh");
          if (inp) inp.onchange = e => { if (e.target.files[0]) onPhoto(e.target.files[0]); };
        }
        card.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => {
          const p = T.PALETTES.find(x => x.id === b.dataset.sw); if (!p) return;
          T.saveTheme(id, p.id);
          card.setAttribute("style", T.cardVars(p));
          const phAv = document.getElementById("phAv"); if (phAv) phAv.setAttribute("style", T.cardVars(p));
          card.querySelectorAll("[data-sw]").forEach(x => x.classList.toggle("on", x === b));
        });
      }
    };
  }

  function memberCard({ id, role, name, photo, cover, badge, pills = [], body = "", footer = "" }) {
    const pal = T.userPalette(id || name, role, false);
    const av = photo ? `<img src="${esc(photo)}" alt="">` : esc(T.initials(name));
    return `<article class="mcard${cover ? " has-cover" : ""}" style="${T.cardVars(pal)}">${cover ? `<div class="mcard-cover" style="background-image:url('${esc(cover)}')"></div>` : ""}
      <div class="mcard-head">
        <div class="mcard-av">${av}</div>
        <div class="mcard-title"><h3>${esc(name)}</h3>${badge ? `<span class="mcard-badge">${badge}</span>` : ""}</div>
      </div>
      ${pills.length ? `<div class="mcard-meta">${pills.map(p => `<span class="mpill">${p}</span>`).join("")}</div>` : ""}
      ${body}${footer}
    </article>`;
  }

  async function chat(el, c, extra) {
    const ps = await q(c.sb.rpc("tl_chat_partners"));
    const R = { teacher: "معلم", student: "طالب", parent: "ولي أمر" };
    const EDIT_MS = 15 * 60 * 1000; // مهلة تعديل الرسالة (مثل واتساب)
    let cur = null, lastSig = "", editing = null, msgs = [];
    if (c.chatTarget && ps.some(p => p.id === c.chatTarget)) { cur = c.chatTarget; c.chatTarget = null; }

    const partnerBtns = ps.map(p => {
      const pal = T.userPalette(p.id, p.role, false);
      return `<button type="button" class="cp-item${p.id === cur ? " on" : ""}" data-pid="${esc(p.id)}" style="${T.cardVars(pal)}"><span class="cp-av">${esc(T.initials(p.name))}</span><span><b>${esc(p.name)}</b><small>${esc(R[p.role] || "")}</small></span></button>`;
    }).join("");

    el.innerHTML = (extra || "") + `<h3>💬 الدردشة المباشرة</h3>
      <div class="chat-shell">
        <div class="cp-list" id="cpl">${ps.length ? partnerBtns : '<span class="mut">لا توجد محادثات متاحة بعد — تظهر بعد قبول معلم لك أو ربط ولي الأمر.</span>'}</div>
        <div class="chat-head" id="chHead" hidden></div>
        <div id="th" class="th"><p class="lead">${ps.length ? "اختر محادثة من الأعلى للبدء" : "لا توجد محادثات بعد. اطلب الانضمام إلى معلم من تبويب «اختيار معلم»."}</p></div>
        <div class="edit-bar" id="edBar" hidden><span>✏️ تعديل الرسالة</span><button type="button" id="edCancel" aria-label="إلغاء التعديل">✕</button></div>
        <div class="snd"><input id="mi" placeholder="اكتب رسالتك هنا…" maxlength="2000" ${cur ? "" : "disabled"}><button class="btn gold" id="ms" ${cur ? "" : "disabled"} aria-label="إرسال">➤</button></div>
      </div>`;

    const updateHead = () => {
      const h = $("#chHead"), p = ps.find(x => x.id === cur);
      if (!p) { h.hidden = true; return; }
      const pal = T.userPalette(p.id, p.role, false);
      h.hidden = false; h.setAttribute("style", T.cardVars(pal));
      h.innerHTML = `<button type="button" class="ch-back" id="chBack" aria-label="رجوع">➜</button><div class="chat-head-p"><div class="cp-av">${esc(T.initials(p.name))}</div><div><b>${esc(p.name)}</b><small>${esc(R[p.role] || "")}</small></div></div>`;
      $("#chBack").onclick = () => pick(null);
    };

    const isHidden = x => Array.isArray(x.deleted_for) && x.deleted_for.includes(c.uid);
    const msgHtml = x => {
      const mine = x.sender_id === c.uid;
      if (x.deleted_for_all) return `<div class="m gone${mine ? " me" : ""}" data-mid="${esc(x.id)}">🚫 ${mine ? "لقد حذفت هذه الرسالة" : "تم حذف هذه الرسالة"}<div class="mtime">${ft(x.created_at)}</div></div>`;
      return `<div class="m${mine ? " me" : ""}" data-mid="${esc(x.id)}"><button type="button" class="m-dd" data-dd="${esc(x.id)}" aria-label="خيارات الرسالة">⌄</button>${esc(x.body)}<div class="mtime">${x.edited_at ? "تم التعديل · " : ""}${ft(x.created_at)}${mine ? " ✓" : ""}</div></div>`;
    };

    const load = async force => {
      if (!cur) return;
      const m = await q(c.sb.from("tl_messages").select("*").or(`and(sender_id.eq.${c.uid},receiver_id.eq.${cur}),and(sender_id.eq.${cur},receiver_id.eq.${c.uid})`).order("created_at").limit(200));
      const vis = m.filter(x => !isHidden(x));
      const sig = cur + ":" + vis.map(x => x.id + (x.edited_at || "") + (x.deleted_for_all ? "d" : "")).join("|");
      if (!force && sig === lastSig) return;
      lastSig = sig; msgs = vis;
      const th = $("#th");
      const down = force || th.scrollHeight - th.scrollTop - th.clientHeight < 80;
      let day = "";
      th.innerHTML = vis.map(x => { const k = fdate(x.created_at), sep = k !== day ? `<div class="day">${k}</div>` : ""; day = k; return sep + msgHtml(x); }).join("") || '<div class="day">ابدأ المحادثة بكتابة أول رسالة</div>';
      if (down) th.scrollTop = th.scrollHeight;
    };

    /* ===== قائمة خيارات الرسالة (مثل واتساب): ضغطة مطوّلة أو السهم ⌄ ===== */
    const closeSheet = () => { const s = $("#msgSheet"); if (s) s.remove(); };
    const stopEdit = () => { editing = null; $("#edBar").hidden = true; $("#mi").value = ""; };
    const fail = e => TLUI.alert({ tone: "warn", title: "تعذّر تنفيذ الإجراء", text: /function|schema cache|PGRST202/i.test(e.message || "") ? "ميزة حذف/تعديل الرسائل غير مفعّلة بعد في قاعدة البيانات. شغّل ملف supabase-fixes.sql من لوحة Supabase." : T.authErr(e.message) });
    const openSheet = id => {
      const x = msgs.find(k => String(k.id) === String(id)); if (!x || x.deleted_for_all) return;
      closeSheet();
      const mine = x.sender_id === c.uid, canEdit = mine && Date.now() - new Date(x.created_at).getTime() < EDIT_MS;
      const sh = document.createElement("div"); sh.id = "msgSheet"; sh.className = "msg-sheet";
      sh.innerHTML = `<div class="ms-box" role="dialog" aria-label="خيارات الرسالة"><div class="ms-prev">${esc(x.body.length > 90 ? x.body.slice(0, 90) + "…" : x.body)}</div>
        <button type="button" data-act="copy">📋 نسخ</button>
        ${canEdit ? '<button type="button" data-act="edit">✏️ تعديل</button>' : ""}
        <button type="button" data-act="me" class="dng">🗑 حذف لدي</button>
        ${mine ? '<button type="button" data-act="all" class="dng">🗑 حذف للجميع</button>' : ""}
        <button type="button" data-act="x" class="cnl">إلغاء</button></div>`;
      el.querySelector(".chat-shell").appendChild(sh);
      sh.onclick = async ev => {
        if (ev.target === sh) return closeSheet();
        const a = ev.target.closest("[data-act]"); if (!a) return;
        const act = a.dataset.act; closeSheet();
        try {
          if (act === "copy") { try { await navigator.clipboard.writeText(x.body); } catch (_) { } }
          else if (act === "edit") { editing = x.id; $("#edBar").hidden = false; $("#mi").value = x.body; $("#mi").focus(); }
          else if (act === "me") { await q(c.sb.rpc("tl_delete_message", { p_id: String(x.id), p_scope: "me" })); await load(true); }
          else if (act === "all") { if (!(await TLUI.confirm({ tone: "danger", title: "حذف الرسالة للجميع", text: "ستُحذف هذه الرسالة من محادثتك ومن محادثة الطرف الآخر، ولا يمكن التراجع عن ذلك.", ok: "حذف للجميع", cancel: "تراجع" }))) return; await q(c.sb.rpc("tl_delete_message", { p_id: String(x.id), p_scope: "all" })); await load(true); }
        } catch (e) { fail(e); }
      };
    };
    const th0 = $("#th");
    th0.addEventListener("click", e => { const b = e.target.closest("[data-dd]"); if (b) openSheet(b.dataset.dd); });
    th0.addEventListener("contextmenu", e => { const m = e.target.closest("[data-mid]"); if (m) { e.preventDefault(); openSheet(m.dataset.mid); } });
    let lp = null, lpXY = null;
    th0.addEventListener("touchstart", e => { const m = e.target.closest("[data-mid]"); if (!m) return; lpXY = [e.touches[0].clientX, e.touches[0].clientY]; lp = setTimeout(() => { lp = null; if (navigator.vibrate) navigator.vibrate(15); openSheet(m.dataset.mid); }, 480); }, { passive: true });
    th0.addEventListener("touchmove", e => { if (lp && lpXY && (Math.abs(e.touches[0].clientX - lpXY[0]) > 8 || Math.abs(e.touches[0].clientY - lpXY[1]) > 8)) { clearTimeout(lp); lp = null; } }, { passive: true });
    ["touchend", "touchcancel"].forEach(t => th0.addEventListener(t, () => { clearTimeout(lp); lp = null; }));
    $("#edCancel").onclick = stopEdit;

    const pick = pid => {
      cur = pid || null; lastSig = ""; closeSheet(); stopEdit();
      el.querySelectorAll("[data-pid]").forEach(b => b.classList.toggle("on", b.dataset.pid === cur));
      $("#mi").disabled = !cur; $("#ms").disabled = !cur;
      el.querySelector(".chat-shell").classList.toggle("open", !!cur);
      updateHead();
      if (cur) load(true);
    };

    el.querySelectorAll("[data-pid]").forEach(b => b.onclick = () => pick(b.dataset.pid));
    const send = async () => {
      const b = $("#mi").value.trim(); if (!b || !cur) return;
      try {
        if (editing) { const id = editing; stopEdit(); await q(c.sb.rpc("tl_edit_message", { p_id: String(id), p_body: b })); }
        else { $("#mi").value = ""; await q(c.sb.from("tl_messages").insert({ sender_id: c.uid, receiver_id: cur, body: b })); }
        await load(true);
      } catch (e) { fail(e); }
    };
    $("#ms").onclick = send;
    $("#mi").onkeydown = e => { if (e.key === "Enter") send(); };
    if (cur) pick(cur);
    c.tm = setInterval(() => load(false), 4500);
  }

  window.Portal = { start, userCard, memberCard, chat, q, esc, fd, ft, fdate, LV, DAYN, opts, names, shrink, $ };
})();
