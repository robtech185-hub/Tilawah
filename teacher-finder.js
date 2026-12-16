/* معالج «اختيار المعلم» — أربع خطوات: الدولة ← الأيام ← الوقت ← الميزانية، ثم أفضل المعلمين بنسبة تطابق */
(function () {
  const T = window.TLA, esc = T.esc;
  const FLAGS = { "مصر": "🇪🇬", "السعودية": "🇸🇦", "الإمارات": "🇦🇪", "الكويت": "🇰🇼", "قطر": "🇶🇦", "البحرين": "🇧🇭", "عُمان": "🇴🇲", "الأردن": "🇯🇴", "فلسطين": "🇵🇸", "لبنان": "🇱🇧", "سوريا": "🇸🇾", "العراق": "🇮🇶", "اليمن": "🇾🇪", "ليبيا": "🇱🇾", "تونس": "🇹🇳", "الجزائر": "🇩🇿", "المغرب": "🇲🇦", "السودان": "🇸🇩", "موريتانيا": "🇲🇷", "تركيا": "🇹🇷", "بريطانيا": "🇬🇧", "ألمانيا": "🇩🇪", "فرنسا": "🇫🇷", "كندا": "🇨🇦", "أمريكا": "🇺🇸" };
  const PERIODS = [
    { id: "dawn", icon: "🌅", name: "الفجر والصباح", hint: "٥ ص – ١٢ ظ", a: 300, b: 720 },
    { id: "noon", icon: "☀️", name: "بعد الظهر", hint: "١٢ ظ – ٥ م", a: 720, b: 1020 },
    { id: "eve", icon: "🌇", name: "المساء", hint: "٥ م – ١٠ م", a: 1020, b: 1320 },
    { id: "night", icon: "🌙", name: "الليل", hint: "١٠ م – ١٢ ص", a: 1320, b: 1440 }
  ];
  const STEPS = [
    { k: "country", icon: "🌍", label: "الدولة", q: "من أي دولة تفضّل معلمك؟", h: "اختر دولة المعلم أو تخطَّ إن لم يهمّك ذلك" },
    { k: "days", icon: "📅", label: "الأيام", q: "ما الأيام المناسبة لك؟", h: "يمكنك اختيار أكثر من يوم" },
    { k: "time", icon: "🕒", label: "الوقت", q: "في أي وقت تحب الحصة؟", h: "اختر فترة من اليوم أو حدّد ساعة بعينها" },
    { k: "budget", icon: "💰", label: "الميزانية", q: "ما أقصى سعر للحصة؟", h: "اكتب الحد الأعلى وسنعرض لك الأنسب" }
  ];
  const mins = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  const stars = r => { const n = Math.round(Number(r) || 0); return "★".repeat(n) + "☆".repeat(Math.max(0, 5 - n)); };

  function mount(pg, c, teachers, links) {
    const { q, openChat } = window.Portal, lk = { ...links };
    let step = 0, results = false;
    const crit = { country: "", days: [], period: "", at: "", max: "", cur: "EGP" };

    const active = () => ({ country: !!crit.country, days: crit.days.length > 0, time: !!(crit.period || crit.at), budget: Number(crit.max) > 0 });

    function score(t) {
      const a = active(); let earned = 0, total = 0; const why = [], miss = [];
      if (a.country) { total += 3; if (t.country === crit.country) { earned += 3; why.push("🌍 " + t.country); } else miss.push("الدولة"); }
      if (a.days) {
        total += 3; const od = crit.days.filter(d => (t.work_days || []).includes(d)).length;
        earned += 3 * od / crit.days.length;
        if (od) why.push(`📅 ${od} من ${crit.days.length} أيام`); else miss.push("الأيام");
      }
      if (a.time) {
        total += 2; let from = mins(t.hour_from), to = mins(t.hour_to); if (to <= from) to += 1440;
        let ok = false;
        if (crit.at) { const x = mins(crit.at); ok = (x >= from && x <= to) || (x + 1440 >= from && x + 1440 <= to); }
        else { const p = PERIODS.find(z => z.id === crit.period); ok = p && ((p.a < to && p.b > from) || (p.a + 1440 < to && p.b + 1440 > from)); }
        if (ok) { earned += 2; why.push("🕒 الوقت مناسب"); } else miss.push("الوقت");
      }
      if (a.budget) {
        total += 2;
        if (t.currency === crit.cur && Number(t.price) <= Number(crit.max)) { earned += 2; why.push("💰 ضمن ميزانيتك"); } else miss.push("السعر");
      }
      return { t, why, miss, pct: total ? Math.round(earned / total * 100) : 100, earned };
    }
    const ranked = () => teachers.map(score).filter(x => !Object.values(active()).some(Boolean) || x.earned > 0)
      .sort((a, b) => b.pct - a.pct || Number(b.t.rating || 0) - Number(a.t.rating || 0));
    const matchCount = () => teachers.map(score).filter(x => x.pct >= 100).length;

    /* رسم ثابت بلا قفزات: نحافظ على الارتفاع وموضع التمرير أثناء استبدال المحتوى */
    function paint(html, toTop) {
      const el = document.scrollingElement || document.documentElement, y = el.scrollTop;
      pg.style.minHeight = pg.offsetHeight + "px";
      pg.innerHTML = html;
      el.scrollTop = y;
      if (toTop) { const r = pg.getBoundingClientRect(); if (r.top < 0) el.scrollTop = y + r.top - 8; }
      requestAnimationFrame(() => { pg.style.minHeight = ""; });
    }

    function stepper() {
      return `<div class="tf-steps" role="list">${STEPS.map((s, i) => `
        <button type="button" role="listitem" class="tf-st${i === step && !results ? " on" : ""}${i < step || results ? " done" : ""}" data-go="${i}" aria-label="${s.label}">
          <i>${i < step || results ? "✓" : s.icon}</i><span>${s.label}</span>
        </button>`).join("")}<b class="tf-line"><s style="width:${results ? 100 : step / (STEPS.length - 1) * 100}%"></s></b></div>`;
    }

    function body() {
      const s = STEPS[step];
      if (s.k === "country") {
        const cnt = {}; teachers.forEach(t => { if (t.country) cnt[t.country] = (cnt[t.country] || 0) + 1; });
        const list = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
        return `<div class="tf-grid">
          <button type="button" class="tf-opt${!crit.country ? " on" : ""}" data-country=""><em>🌐</em><b>أي دولة</b><small>${teachers.length} معلم</small></button>
          ${list.map(x => `<button type="button" class="tf-opt${crit.country === x ? " on" : ""}" data-country="${esc(x)}"><em>${FLAGS[x] || "🌍"}</em><b>${esc(x)}</b><small>${cnt[x]} معلم</small></button>`).join("")}
        </div>`;
      }
      if (s.k === "days") {
        return `<div class="tf-days">${T.DAYS.map(([k, n]) => `<button type="button" class="tf-day${crit.days.includes(k) ? " on" : ""}" data-day="${k}"><b>${n}</b><i>${crit.days.includes(k) ? "✓" : ""}</i></button>`).join("")}</div>
          <div class="tf-quick"><button type="button" data-q="all">كل الأيام</button><button type="button" data-q="wk">أيام الأسبوع</button><button type="button" data-q="we">الإجازة (الجمعة والسبت)</button><button type="button" data-q="none">مسح</button></div>`;
      }
      if (s.k === "time") {
        return `<div class="tf-grid two">${PERIODS.map(p => `<button type="button" class="tf-opt${crit.period === p.id && !crit.at ? " on" : ""}" data-period="${p.id}"><em>${p.icon}</em><b>${p.name}</b><small>${p.hint}</small></button>`).join("")}</div>
          <div class="tf-or"><span>أو حدّد ساعة بعينها</span></div>
          <input type="time" id="tfAt" value="${esc(crit.at)}" aria-label="ساعة محددة">`;
      }
      return `<div class="tf-budget">
          <div class="tf-bud-row"><input type="number" id="tfMax" inputmode="numeric" min="1" placeholder="مثال: 100" value="${esc(crit.max)}"><select id="tfCur">${T.CUR.map(([k, n]) => `<option value="${k}"${k === crit.cur ? " selected" : ""}>${n}</option>`).join("")}</select></div>
          <div class="tf-quick">${[30, 50, 80, 100, 150, 200].map(v => `<button type="button" data-max="${v}" class="${String(crit.max) === String(v) ? "on" : ""}">حتى ${v}</button>`).join("")}<button type="button" data-max="">أي سعر</button></div>
        </div>`;
    }

    function chipsHtml() {
      const out = [];
      if (crit.country) out.push(["0", `${FLAGS[crit.country] || "🌍"} ${esc(crit.country)}`]);
      if (crit.days.length) out.push(["1", "📅 " + esc(T.dayNames(crit.days))]);
      if (crit.at) out.push(["2", "🕒 " + esc(T.t12(crit.at))]); else if (crit.period) { const p = PERIODS.find(z => z.id === crit.period); out.push(["2", `${p.icon} ${p.name}`]); }
      if (Number(crit.max) > 0) out.push(["3", `💰 حتى ${esc(crit.max)} ${esc(crit.cur)}`]);
      return out.length ? `<div class="tf-chips">${out.map(([i, t]) => `<button type="button" data-go="${i}">${t} <u>تعديل</u></button>`).join("")}</div>` : "";
    }

    function drawWizard() {
      const s = STEPS[step], last = step === STEPS.length - 1, n = matchCount(), any = Object.values(active()).some(Boolean);
      paint(`<section class="tf">
        <div class="tf-hero"><span>✨ رحلتك مع القرآن تبدأ بمعلم يناسبك</span><b>اختر معلمك في ${STEPS.length} خطوات</b></div>
        ${stepper()}
        <div class="tf-card" key="${step}">
          <div class="tf-num">الخطوة ${step + 1} من ${STEPS.length}</div>
          <h2>${s.q}</h2><p class="tf-h">${s.h}</p>
          ${body()}
          <div class="tf-live" id="tfLive">${any ? `👥 <b>${n}</b> معلم يطابق اختياراتك تمامًا` : `👥 <b>${teachers.length}</b> معلم معتمد بانتظارك`}</div>
          <div class="tf-nav">
            <button type="button" class="btn line" id="tfBack"${step ? "" : " disabled"}>رجوع</button>
            <button type="button" class="tf-skip" id="tfSkip">تخطي</button>
            <button type="button" class="btn gold" id="tfNext">${last ? "✨ اعرض أفضل المعلمين" : "التالي ‹"}</button>
          </div>
        </div></section>`, true);
      bindWizard();
    }

    function refreshLive() {
      const el = pg.querySelector("#tfLive"); if (!el) return;
      const any = Object.values(active()).some(Boolean), n = matchCount();
      el.innerHTML = any ? `👥 <b>${n}</b> معلم يطابق اختياراتك تمامًا` : `👥 <b>${teachers.length}</b> معلم معتمد بانتظارك`;
    }

    function bindWizard() {
      const s = STEPS[step], root = pg;
      root.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { step = +b.dataset.go; results = false; drawWizard(); });
      const mark = (sel, fn) => root.querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
      if (s.k === "country") mark("[data-country]", b => { crit.country = b.dataset.country; root.querySelectorAll("[data-country]").forEach(x => x.classList.toggle("on", x === b)); refreshLive(); });
      if (s.k === "days") {
        const sync = () => { root.querySelectorAll("[data-day]").forEach(x => { const on = crit.days.includes(x.dataset.day); x.classList.toggle("on", on); x.querySelector("i").textContent = on ? "✓" : ""; }); refreshLive(); };
        mark("[data-day]", b => { const k = b.dataset.day, i = crit.days.indexOf(k); i < 0 ? crit.days.push(k) : crit.days.splice(i, 1); sync(); });
        mark("[data-q]", b => { const m = b.dataset.q; crit.days = m === "all" ? T.DAYS.map(d => d[0]) : m === "wk" ? ["sun", "mon", "tue", "wed", "thu"] : m === "we" ? ["fri", "sat"] : []; sync(); });
      }
      if (s.k === "time") {
        mark("[data-period]", b => { crit.period = crit.period === b.dataset.period ? "" : b.dataset.period; crit.at = ""; root.querySelector("#tfAt").value = ""; root.querySelectorAll("[data-period]").forEach(x => x.classList.toggle("on", x.dataset.period === crit.period)); refreshLive(); });
        root.querySelector("#tfAt").oninput = e => { crit.at = e.target.value; if (crit.at) { crit.period = ""; root.querySelectorAll("[data-period]").forEach(x => x.classList.remove("on")); } refreshLive(); };
      }
      if (s.k === "budget") {
        const mx = root.querySelector("#tfMax"), cu = root.querySelector("#tfCur");
        let tm; mx.oninput = () => { crit.max = mx.value; root.querySelectorAll("[data-max]").forEach(x => x.classList.toggle("on", x.dataset.max === String(crit.max))); clearTimeout(tm); tm = setTimeout(refreshLive, 150); };
        cu.onchange = () => { crit.cur = cu.value; refreshLive(); };
        mark("[data-max]", b => { crit.max = b.dataset.max; mx.value = crit.max; root.querySelectorAll("[data-max]").forEach(x => x.classList.toggle("on", x === b)); refreshLive(); });
      }
      root.querySelector("#tfBack").onclick = () => { if (step) { step--; drawWizard(); } };
      const next = () => { if (step < STEPS.length - 1) { step++; drawWizard(); } else { results = true; drawResults(); } };
      root.querySelector("#tfNext").onclick = next;
      root.querySelector("#tfSkip").onclick = () => {
        if (s.k === "country") crit.country = ""; if (s.k === "days") crit.days = []; if (s.k === "time") { crit.period = ""; crit.at = ""; } if (s.k === "budget") crit.max = "";
        next();
      };
    }

    function cardHtml({ t, why, miss, pct }) {
      const st = lk[t.user_id];
      const tier = pct >= 90 ? ["ممتاز", "gold"] : pct >= 60 ? ["مناسب جدًا", "ok"] : ["قريب", "mid"];
      const ic = {
        cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
        clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12.2V4.8C3 4 3.6 3.4 4.4 3.4h7.4c.4 0 .8.2 1.1.5l7.6 7.6c.6.6.6 1.5 0 2.1l-6.2 6.2c-.6.6-1.5.6-2.1 0L3.5 13.3c-.3-.3-.5-.7-.5-1.1Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/></svg>',
        chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5C4 4.7 4.7 4 5.5 4h13c.8 0 1.5.7 1.5 1.5v9c0 .8-.7 1.5-1.5 1.5H10l-4.2 3.6c-.4.3-.8.1-.8-.4V16h-.5C3.7 16 4 15.3 4 14.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9h8M8 12.2h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
        ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.5 12.3 3 3 6-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      };
      const action = st
        ? `<div class="tf-act${st === "active" ? " two" : ""}"><span class="tf-state ${st}">${st === "active" ? `<i>${ic.ok}</i>` : ""}${{ pending: "⏳ بانتظار قبول المعلم", active: "معلمي – ابدأ الدردشة", rejected: "✕ لم يقبل الطلب" }[st]}</span>${st === "active" ? `<button type="button" class="tf-btn gold" data-chat="${esc(t.user_id)}"><i>${ic.chat}</i>دردشة<s>‹</s></button>` : ""}</div>`
        : `<div class="tf-act"><button type="button" class="tf-btn gold wide" data-join="${esc(t.user_id)}"><i>${ic.chat}</i>اطلب الانضمام لهذا المعلم</button></div>`;
      const row = (icon, text) => `<div class="tf-row"><i>${icon}</i><span>${text}</span></div>`;
      return `<article class="tf-t">
        <header class="tf-th${t.cover ? " has-cover" : ""}"${t.cover ? ` style="--cov:url('${esc(t.cover)}')"` : ""}>
          <div class="tf-brandbar"><div class="tf-logo"><img src="assets/logo.png" alt=""></div><b>تلاوة</b><small>تعليم .. تربية .. بناء مستقبل أفضل</small></div>
          <div class="tf-hrow">
            <div class="tf-av">${t.photo ? `<img src="${esc(t.photo)}" alt="">` : esc(T.initials(t.full_name))}</div>
            <div class="tf-mid">
              <h3>${esc(t.full_name)}</h3>
              <div class="tf-div"><u></u><s></s><u></u></div>
              <div class="tf-stars" title="تقييم المعلم"><small>${Number(t.rating || 0).toFixed(2)}</small> ${stars(t.rating)}</div>
            </div>
          </div>
          <svg class="tf-wave" viewBox="0 0 400 36" preserveAspectRatio="none" aria-hidden="true"><path d="M0 36V16C60 30 120 30 200 20S340 4 400 14V36Z" fill="#fbfcff"/><path d="M0 16C60 30 120 30 200 20S340 4 400 14" fill="none" stroke="#e9b949" stroke-width="3.5"/></svg>
        </header>
        <div class="tf-body">
          <div class="tf-top">
            ${t.country ? `<span class="tf-country"><em>${FLAGS[t.country] || "🌍"}</em>${esc(t.country)}</span>` : "<span></span>"}
            <div class="tf-match ${tier[1]}" style="--p:${pct}" title="نسبة التطابق مع اختياراتك"><span class="tf-mring"><b>${pct}%</b></span><small>${tier[0]}</small></div>
          </div>
          ${row(ic.cal, esc(T.dayNames(t.work_days) || "مرن"))}
          ${row(ic.clock, `${esc(T.t12(t.hour_from))} - ${esc(T.t12(t.hour_to))}`)}
          ${row(ic.tag, `${esc(t.price)} ${esc(T.curName(t.currency))}`)}
          ${why.length || miss.length ? `<div class="tf-why">${why.map(x => `<span class="y">✔ ${x}</span>`).join("")}${miss.map(x => `<span class="n">✕ ${x}</span>`).join("")}</div>` : ""}
          ${action}
        </div>
      </article>`;
    }

    function drawResults() {
      const L = ranked().slice(0, 30), any = Object.values(active()).some(Boolean);
      paint(`<section class="tf">
        <div class="tf-hero done"><span>🎉 انتهينا!</span><b>${L.length ? `وجدنا لك ${L.length} ${L.length > 10 ? "معلمًا" : L.length === 1 ? "معلمًا" : "معلمين"} مناسبين` : "لم نجد تطابقًا مباشرًا"}</b></div>
        ${stepper()}
        ${any ? chipsHtml() : ""}
        <div class="tf-list">${L.length ? L.map(cardHtml).join("") : `<div class="tf-empty"><em>🔎</em><b>لا يوجد معلم يطابق هذه الشروط حاليًا</b><p>جرّب تخفيف بعض الاختيارات أو تخطي خطوة، وسنعرض لك الأقرب.</p></div>`}</div>
        <div class="tf-redo"><button type="button" class="btn line" id="tfAgain">↺ ابدأ البحث من جديد</button></div>
      </section>`, true);
      pg.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { step = +b.dataset.go; results = false; drawWizard(); });
      pg.querySelector("#tfAgain").onclick = () => { Object.assign(crit, { country: "", days: [], period: "", at: "", max: "", cur: "EGP" }); step = 0; results = false; drawWizard(); };
      pg.querySelectorAll("[data-chat]").forEach(b => b.onclick = () => openChat(b.dataset.chat));
      pg.querySelectorAll("[data-join]").forEach(b => b.onclick = async () => {
        b.disabled = true; b.textContent = "جارٍ إرسال الطلب…";
        try { await q(c.sb.from("tl_links").insert({ teacher_id: b.dataset.join, student_id: c.uid, status: "pending" })); lk[b.dataset.join] = "pending"; }
        catch (x) { TLUI.alert({ tone: "warn", title: "تعذّر إرسال الطلب", text: /duplicate/i.test(x.message) ? "أرسلت طلبًا لهذا المعلم من قبل." : T.authErr(x.message) }); }
        drawResults();
      });
    }

    drawWizard();
  }

  window.TeacherFinder = { mount };
})();
