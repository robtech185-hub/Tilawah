/* تقييم المعلم — للطالب وولي الأمر، للمعلمين المرتبطين فقط (التحقق النهائي في قاعدة البيانات tl_rate_teacher) */
(function () {
  const T = window.TLA, esc = T.esc;
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6 6.2 20.7l1.1-6.5L2.6 9.6l6.5-.9z"/></svg>';
  const LABEL = ["", "ضعيف", "مقبول", "جيد", "جيد جدًا", "ممتاز"];

  const card = (t, my) => `<div class="rt-card" data-t="${esc(t.user_id)}" data-v="${my ? my.rating : 0}">
    <div class="rt-head"><div class="rt-av">${t.photo ? `<img src="${esc(t.photo)}" alt="">` : esc(T.initials(t.full_name))}</div>
      <div><b>${esc(t.full_name)}</b><small class="rt-lbl">${my ? "تقييمك الحالي: " + LABEL[my.rating] : "لم تقيّمه بعد"}</small></div></div>
    <div class="rt-stars" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-s="${v}" aria-label="${v} من 5" class="${my && v <= my.rating ? "on" : ""}">${STAR}</button>`).join("")}</div>
    <textarea rows="2" maxlength="300" placeholder="رأيك في المعلم (اختياري)">${my && my.comment ? esc(my.comment) : ""}</textarea>
    <button type="button" class="rt-go">${my ? "تحديث تقييمي" : "إرسال التقييم"}</button>
    <div class="rt-msg" role="status"></div></div>`;

  async function mount(el, c, teachers) {
    if (!el) return;
    if (!teachers || !teachers.length) { el.innerHTML = ""; return; }
    const mine = {};
    try { const r = await c.sb.from("tl_teacher_ratings").select("teacher_id,rating,comment").eq("rater_id", c.uid); (r.data || []).forEach(x => mine[x.teacher_id] = x); } catch (e) {}
    el.innerHTML = `<section class="rt"><h3>⭐ قيّم معلمك</h3><p class="mut">يمكنك تقييم المعلمين الذين تتعامل معهم فقط.</p>${teachers.map(t => card(t, mine[t.user_id])).join("")}</section>`;
    el.querySelectorAll(".rt-card").forEach(cd => {
      const stars = [...cd.querySelectorAll(".rt-stars button")], msg = cd.querySelector(".rt-msg"), lbl = cd.querySelector(".rt-lbl");
      const paint = v => { stars.forEach((b, i) => b.classList.toggle("on", i < v)); lbl.textContent = v ? LABEL[v] : "اختر عدد النجوم"; };
      stars.forEach(b => b.onclick = () => { cd.dataset.v = b.dataset.s; paint(+b.dataset.s); msg.textContent = ""; msg.className = "rt-msg"; });
      cd.querySelector(".rt-go").onclick = async e => {
        const v = +cd.dataset.v, btn = e.currentTarget;
        if (!v) { msg.className = "rt-msg bad"; msg.textContent = "اختر عدد النجوم أولًا"; return; }
        btn.disabled = true; msg.className = "rt-msg"; msg.textContent = "جارٍ الحفظ…";
        try {
          const r = await c.sb.rpc("tl_rate_teacher", { p_teacher: cd.dataset.t, p_rating: v, p_comment: cd.querySelector("textarea").value.trim() });
          if (r.error) throw r.error;
          msg.className = "rt-msg ok"; msg.textContent = "شكرًا لك، تم حفظ تقييمك ✅"; btn.textContent = "تحديث تقييمي";
        } catch (x) {
          msg.className = "rt-msg bad";
          const em = String((x && x.message) || ""), code = String((x && x.code) || "");
          console.error("tl_rate_teacher failed:", x);
          msg.textContent = /not linked/i.test(em) ? "يمكنك تقييم المعلمين المرتبطين بحسابك فقط"
            : (code === "PGRST202" || code === "42883" || /could not find the function|schema cache/i.test(em)) ? "ميزة التقييم غير مفعّلة في قاعدة البيانات بعد (شغّل ملف supabase-fixes.sql)"
            : /permission denied|row-level security|42501/i.test(em + code) ? "لا تملك صلاحية حفظ التقييم (سياسات قاعدة البيانات) — شغّل ملف supabase-fixes.sql"
            : /network|fetch/i.test(em) ? "تعذّر الاتصال بالإنترنت، حاول مجددًا"
            : "تعذّر حفظ التقييم: " + (em || code || "خطأ غير معروف");
        }
        btn.disabled = false;
      };
    });
  }
  window.TeacherRating = { mount };
})();
