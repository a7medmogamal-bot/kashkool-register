/* ============================================================
   موقع الحضور — تسجيل الحضور بالكارت أو بالاسم
   ============================================================ */
import { APP_NAME, APP_TAGLINE } from "./config.js";
import { store, saveErrorInfo, describeAuthError } from "./store.js";
import { h, icon, toast, sound, fmtTime, dayKey, fmtDayFull, initials, confirmBox, sheet, applyPrefs, cachedPrefs, mountFallbackBar, latinDigits } from "./ui.js";
import { searchStudents, learnedMapFor, rememberPick, toLatinDigits } from "./arabic.js";
import { scanMessage, CARD_HINT } from "./nfcstatus.js";
import { openSessionFor } from "./sessionrollover.js";

const root = document.getElementById("root");
const S = { settings: null, profile: null, groups: [], gid: null, group: null, students: [], session: null, query: "", last: null, loadError: null };

/* ==================== الدخول ==================== */
function renderLogin() {
  root.innerHTML = "";
  const btn = h("button", { class: "gbtn", type: "button" },
    h("span", { class: "ic", html: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.06-1.4-.18-2.1H12v3.9h5.4a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3-4.3 3-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 4.9-.9 6.6-2.3l-3.2-2.6c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-3.9V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"/><path fill="#EA4335" d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.8-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.4l3.3 2.7A5.9 5.9 0 0 1 12 6Z"/></svg>' }),
    "الدخول بحساب جوجل"
  );
  const errBox = h("div", { class: "login-err" });
  const showErr = (info) => {
    if (!info) { errBox.style.display = "none"; errBox.innerHTML = ""; return; }
    errBox.innerHTML = "";
    errBox.append(h("b", {}, info.title), h("span", {}, info.sub));
    errBox.style.display = "block";
  };
  if (store.authError) showErr(describeAuthError(store.authError));

  btn.addEventListener("click", async () => {
    store.clearAuthError();
    showErr(null);
    btn.disabled = true;
    btn.textContent = "بيدخل…";
    try {
      await store.signIn();
      if (store.user) { await start(); showProfileError(); return; }
      btn.disabled = false;
      btn.textContent = "الدخول بحساب جوجل";
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "الدخول بحساب جوجل";
      const info = describeAuthError(e);
      showErr(info);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
  });

  root.append(h("div", { class: "login-wrap" },
    h("div", { class: "login-card" },
      h("div", { class: "login-mark" },
      h("img", { class: "lg-light", src: "assets/kashkool-mark-on-light.svg", alt: APP_NAME }),
      h("img", { class: "lg-dark", src: "assets/kashkool-mark-on-dark.svg", alt: "" })
    ),
      h("h1", {}, APP_NAME),
      h("p", { class: "tag" }, "شاشة الحضور — بالكارت أو بالاسم"),
      btn,
      errBox,
      h("div", { class: "login-feats" },
        h("div", { class: "login-feat" }, icon("grid"), "اختار المجموعة من القايمة"),
        h("div", { class: "login-feat" }, icon("search"), "دوّر على الطالب واضغط «حضر»"),
        h("div", { class: "login-feat" }, icon("card"), "أو حط الكارت على الموبايل")
      ),
      h("p", { class: "login-note" }, "سجّل دخول المستر مرة واحدة، وبعدها الشاشة تفضل شغالة."),
      store.mode === "demo" ? h("p", { class: "login-note", style: { color: "#b7791f" } }, "نسخة تجريبية للعرض — البيانات وهمية.") : null
    )
  ));
}

/* ==================== الهيكل ==================== */
let refs = null;

function buildShell() {
  root.innerHTML = "";
  const sideList = h("div", { class: "side-scroll" });
  const foot = h("div", { class: "side-foot" });
  const sidebar = h("aside", { class: "sidebar" },
    h("div", { class: "brand" },
      h("div", { class: "brand-logo" },
        h("img", { class: "lg-light", src: "assets/kashkool-lockup.svg", alt: APP_NAME }),
        h("img", { class: "lg-dark", src: "assets/kashkool-lockup-on-dark.svg", alt: "" })
      ),
      h("div", { class: "brand-sub" }, (S.profile && S.profile.centerName) || "شاشة الحضور")
    ),
    sideList,
    foot
  );
  const hamb = h("button", { class: "hamb", type: "button", "aria-label": "القايمة", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' });
  hamb.addEventListener("click", () => document.body.classList.toggle("nav-open"));
  const titleEl = h("div", { class: "page-title" }, "المجاميع");
  const subEl = h("div", { class: "page-sub" }, "");
  const actions = h("div", { class: "row gap8" });
  const main = h("div", { class: "content reg-content" });
  root.append(h("div", { class: "app" }, sidebar, h("div", { class: "main" }, h("div", { class: "topbar" }, hamb, h("div", { class: "grow" }, titleEl, subEl), actions), main)));
  refs = { sideList, foot, titleEl, subEl, actions, main };
  paintSide();
  paintFoot();
}

function paintSide() {
  if (!refs) return;
  const { sideList } = refs;
  sideList.innerHTML = "";
  sideList.append(h("div", { class: "side-title" }, h("span", {}, "المجاميع"), h("span", { class: "tiny", style: { color: "#b9c6c1" } }, String(S.groups.length))));
  if (!S.groups.length) {
    sideList.append(h("div", { class: "empty", style: { padding: "20px 12px" } }, h("b", {}, "مفيش مجاميع"), h("p", {}, "اعمل مجموعة من لوحة المستر الأول")));
  }
  S.groups.forEach((g) => {
    const on = S.gid === g.id;
    sideList.append(h("div", { class: `nav-item ${on ? "on" : ""}`, on: { click: () => { document.body.classList.remove("nav-open"); selectGroup(g.id); } } },
      g.openSession ? h("span", { class: "dot" }) : icon("users"),
      h("span", { class: "grow", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, g.name),
      h("span", { class: "count" }, String(g.studentCount || 0))
    ));
  });
  sideList.append(h("div", { class: "side-title" }, h("span", {}, "أدوات")));
  sideList.append(h("div", { class: "nav-item", on: { click: () => { loadGroups().then(() => { paintSide(); render(); }); toast("اتحدّث"); } } }, icon("clock"), h("span", { class: "grow" }, "تحديث المجاميع")));
}

function paintFoot() {
  if (!refs) return;
  const p = S.profile || {};
  refs.foot.innerHTML = "";
  refs.foot.append(
    h("div", { class: "avatar" }, initials(p.name || "؟")),
    h("div", { class: "side-user grow" }, h("b", {}, p.name || "المستر"), h("span", {}, p.centerName || p.email || "")),
    h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "الإعدادات", on: { click: openSettings } }, icon("gear")),
    h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "خروج", on: { click: async () => { await store.signOut(); location.reload(); } } }, icon("logout"))
  );
}

/* ==================== الإعدادات ==================== */
async function patchSettings(p) {
  S.settings = { ...(S.settings || {}), ...p };
  applyPrefs(S.settings);
  try { await store.saveSettings(p); } catch (e) { const info = saveErrorInfo(e); toast(info.title, { type: "err", sub: info.sub, ms: 7000 }); }
}

function segBox(options, value, onChange) {
  const box = h("div", { class: "seg" });
  options.forEach(([v, label]) => {
    const b = h("button", { class: v === value ? "on" : "", type: "button", dataset: { v } }, label);
    b.addEventListener("click", () => {
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
      onChange(v);
    });
    box.append(b);
  });
  return box;
}

function openSettings() {
  const p = S.settings || {};
  const themePick = h("div", { class: "theme-pick" });
  [["light", "نهاري"], ["dark", "ليلي"]].forEach(([v, label]) => {
    const opt = h("button", { class: `theme-opt ${v} ${(p.theme || "light") === v ? "on" : ""}`, type: "button" },
      h("div", { class: "pv" }), label);
    opt.addEventListener("click", () => {
      themePick.querySelectorAll(".theme-opt").forEach((x) => x.classList.toggle("on", x === opt));
      patchSettings({ theme: v });
    });
    themePick.append(opt);
  });
  const soundSw = h("button", { class: `switch ${p.soundOn !== false ? "on" : ""}`, type: "button" });
  soundSw.addEventListener("click", () => {
    const next = !soundSw.classList.contains("on");
    soundSw.classList.toggle("on", next);
    patchSettings({ soundOn: next });
    if (next) sound.test();
  });
  const body = h("div", {},
    h("div", { class: "field-label" }, "المظهر"),
    themePick,
    h("div", { class: "sep" }),
    h("div", { class: "set-row", style: { padding: "10px 0" } },
      h("div", { class: "st" }, h("b", {}, "الصوت"), h("span", {}, "صوت تأكيد التسجيل")),
      soundSw
    ),
    h("div", { class: "set-row", style: { padding: "10px 0" } },
      h("div", { class: "st" }, h("b", {}, "نغمة التسجيل")),
      segBox([["chime", "نغمة"], ["bell", "جرس"], ["beep", "بيب"]], p.tone || "chime", (v) => { patchSettings({ tone: v }); sound.test(); })
    ),
    h("div", { class: "set-row", style: { padding: "10px 0" } },
      h("div", { class: "st" }, h("b", {}, "حجم الخط")),
      segBox([["small", "صغير"], ["normal", "عادي"], ["large", "كبير"]], p.fontSize || "normal", (v) => patchSettings({ fontSize: v }))
    ),
    h("p", { class: "tiny muted mt14" }, "باقي الإعدادات (اسم السنتر، رسالة الغياب، وقت قفل الحصة) في لوحة المستر.")
  );
  sheet(body, { title: "الإعدادات", size: "md" });
}

/* ==================== البيانات ==================== */
async function loadGroups() {
  try { S.groups = await store.listGroups(); S.loadError = null; }
  catch (e) { S.groups = []; S.loadError = saveErrorInfo(e); }
}

async function selectGroup(gid, opts = {}) {
  const { autoOpen = true } = opts;
  const g = S.groups.find((x) => x.id === gid);
  if (!g) return;
  S.gid = gid;
  S.group = g;
  S.query = "";
  try { S.students = await store.listStudents(gid); } catch (e) { S.students = []; }
  let open = await openSessionFor(store, gid, dayKey());
  if (!open && autoOpen) {
    try {
      open = await store.openSession(gid, g.name);
      toast("الحصة بدأت", { sub: g.name });
      await loadGroups();
    } catch (e) { const info = saveErrorInfo(e); toast(info.title, { type: "err", sub: info.sub, ms: 7000 }); }
  }
  S.session = open;
  if (open) {
    try { S.session = (await store.getSession(gid, open.id)) || open; } catch (e) {}
  }
  location.hash = "#/g/" + gid;
  render();
}

function presentMap() { return (S.session && S.session.present) || {}; }
function isPresent(sid) { return !!presentMap()[sid]; }
function presentList() {
  const p = presentMap();
  return S.students.filter((s) => p[s.id]).map((s) => ({ ...s, at: p[s.id] && p[s.id].at }));
}

async function reloadSession() {
  if (!S.session) return;
  try { S.session = await store.getSession(S.gid, S.session.id) || S.session; } catch (e) {}
}

async function markPresent(st) {
  if (!S.session) {
    await selectGroup(S.gid, { autoOpen: true });
    if (!S.session) { toast("مفيش حصة مفتوحة", { type: "err" }); return; }
  }
  if (isPresent(st.id)) { toast("مسجل قبل كده", { type: "warn", sub: st.name }); sound.dup(); return; }
  try {
    const mins = Number((S.settings && S.settings.lateMinutes) || 0);
    const late = S.session.openedAt && (Date.now() - S.session.openedAt) > mins * 60000;
    await store.setAttendance(S.gid, S.session.id, st.id, "present", late);
    sound.ok();
    await reloadSession();
    render();
    notify("ok", st.name, "اتسجل بالاسم · " + fmtTime(Date.now()));
  } catch (e) {
    const info = saveErrorInfo(e);
    toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
  }
}

/* ==================== قراية الكارت ==================== */
function cardIdFrom(e) {
  if (e.serialNumber) return String(e.serialNumber).replace(/[^0-9a-fA-F]/g, "").toUpperCase();
  if (e.message) {
    for (const r of e.message.records) {
      try {
        if (r.recordType === "text") return new TextDecoder(r.encoding || "utf-8").decode(r.data).trim().toUpperCase();
        if (r.recordType === "url") return new TextDecoder().decode(r.data).split("/").filter(Boolean).pop().toUpperCase();
      } catch {}
    }
  }
  return "";
}

let busy = false, lastCardId = "", lastCardAt = 0;
async function handleCard(rawId) {
  const cardId = String(rawId || "").trim().toUpperCase();
  if (!cardId || busy) return;
  const now = Date.now();
  if (cardId === lastCardId && now - lastCardAt < 1300) return;
  lastCardId = cardId;
  lastCardAt = now;
  busy = true;
  try {
    const card = await store.getCard(cardId);
    if (!card) { sound.err(); notify("err", "الكارت مش متسجل", "راجع تسجيل الكارت من لوحة المستر"); return; }
    if (!S.gid) { sound.dup(); notify("warn", "اختار المجموعة الأول", card.name); return; }
    if (card.groupId !== S.gid) {
      const other = (S.groups.find((g) => g.id === card.groupId) || {}).name || "";
      sound.dup();
      notify("warn", card.name, "الكارت ده على مجموعة " + (other || "تانية"));
      return;
    }
    if (isPresent(card.studentId)) { sound.dup(); notify("warn", card.name, "مسجل قبل كده"); return; }
    if (!S.session) { sound.dup(); notify("warn", "مفيش حصة مفتوحة", "ابدأ الحصة الأول"); return; }
    const mins = Number((S.settings && S.settings.lateMinutes) || 0);
    const late = S.session.openedAt && (Date.now() - S.session.openedAt) > mins * 60000;
    await store.setAttendance(S.gid, S.session.id, card.studentId, "present", late);
    sound.ok();
    await reloadSession();
    render();
    notify("ok", card.name, "تم الحضور · " + fmtTime(Date.now()));
  } catch (e) {
    sound.err();
    const info = saveErrorInfo(e);
    notify("err", info.title, info.sub);
  } finally {
    busy = false;
  }
}

let notifHost = null, notifEl = null, notifTimer = null, notifPlaced = false;

/* مكان الإشعار: تحت صف أدوات الحصة على طول، ومايغطيش أي زرار */
function notifTop() {
  const head = document.querySelector(".reg-head");
  let v = 72;
  if (head) {
    const r = head.getBoundingClientRect();
    if (r.height > 0 && r.bottom > 0) v = r.bottom + 12;
  }
  const max = Math.round(window.innerHeight * 0.45);
  return Math.max(72, Math.min(Math.round(v), Math.max(72, max)));
}
function placeNotif() { if (notifHost) notifHost.style.top = notifTop() + "px"; }

function notify(kind, name, sub) {
  if (!notifHost) {
    notifHost = h("div", { class: "notif-host" });
    document.body.append(notifHost);
  }
  placeNotif();
  if (!notifPlaced) {
    notifPlaced = true;
    const follow = () => { if (notifEl && notifEl.isConnected) placeNotif(); };
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
  }
  clearTimeout(notifTimer);
  notifHost.innerHTML = "";
  notifEl = h("div", { class: `notif ${kind}` },
    h("div", { class: "n-ic" }, kind === "ok" ? "✓" : kind === "warn" ? "!" : "×"),
    h("div", { class: "grow", style: { minWidth: 0 } },
      h("div", { class: "n-name" }, name),
      sub ? h("div", { class: "n-sub" }, sub) : null
    )
  );
  notifHost.append(notifEl);
  requestAnimationFrame(() => notifEl.classList.add("in"));
  notifTimer = setTimeout(() => {
    notifEl.classList.remove("in");
    setTimeout(() => { if (notifEl && notifEl.parentElement) notifEl.remove(); }, 240);
  }, 3200);
}

/* ==================== الرسم ==================== */
function render() {
  if (!refs) return;
  if (store.mode === "live" && !store.user) { refs = null; root.innerHTML = ""; renderLogin(); return; }
  paintSide();
  const { main, titleEl, subEl, actions } = refs;
  main.innerHTML = "";
  actions.innerHTML = "";

  if (!S.gid) {
    titleEl.textContent = "المجاميع";
    subEl.textContent = "اختار المجموعة اللي عليها الحصة";
    main.append(groupsView());
    return;
  }

  titleEl.textContent = S.group ? S.group.name : "المجموعة";
  subEl.textContent = S.session ? "الحصة مفتوحة" : "مفيش حصة مفتوحة";
  actions.append(h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => { S.gid = null; S.session = null; location.hash = "#/"; render(); } } }, icon("back"), "المجاميع"));
  main.append(sessionView());
}

function groupsView() {
  const wrap = h("div", {});
  wrap.append(h("div", { class: "reg-hello" },
    h("h2", {}, `أهلاً ${(S.profile && S.profile.name) ? S.profile.name : "يا مستر"}`),
    h("p", { class: "muted small mt6" }, fmtDayFull(dayKey()) + " · اضغط على المجموعة تفتح حصتها وتسجل الحضور")
  ));
  if (reader.status === "unsupported") {
    const msg = scanMessage("unsupported");
    wrap.append(h("div", { class: "card card-pad" },
      h("div", { class: "empty" },
        h("b", {}, msg.title),
        h("p", {}, msg.sub)
      )));
  }
  if (S.loadError) {
    wrap.append(h("div", { class: "card card-pad" },
      h("div", { class: "empty" },
        h("b", {}, S.loadError.title),
        h("p", {}, S.loadError.sub),
        h("button", { class: "btn btn-soft mt14", type: "button", on: { click: async () => { await loadGroups(); render(); } } }, "جرّب تاني")
      )));
    return wrap;
  }
  if (!S.groups.length) {
    wrap.append(h("div", { class: "card card-pad" }, h("div", { class: "empty" }, h("b", {}, "مفيش مجاميع"), h("p", {}, "اعمل مجموعة من لوحة المستر الأول"))));
    return wrap;
  }
  const grid = h("div", { class: "reg-groups" });
  S.groups.forEach((g) => {
    grid.append(h("button", { class: "reg-group", type: "button", on: { click: () => selectGroup(g.id) } },
      h("div", { class: "row gap10" },
        h("div", { class: "grp-ic sm" }, icon("users")),
        h("div", { class: "grow", style: { minWidth: 0, textAlign: "start" } },
          h("div", { class: "rg-name" }, g.name),
          h("div", { class: "rg-meta" }, [g.days, g.time].filter(Boolean).join(" · ") || "—")
        ),
        g.openSession ? h("span", { class: "badge badge-live" }, "شغال") : null
      ),
      h("div", { class: "rg-foot" },
        h("span", {}, `${g.studentCount || 0} طالب`),
        h("span", { class: "rg-go" }, "افتح الحصة", icon("chevron"))
      )
    ));
  });
  wrap.append(grid);
  return wrap;
}

function sessionView() {
  const wrap = h("div", {});
  const present = presentList();
  const total = S.students.length;

  wrap.append(h("div", { class: "reg-head" },
    h("div", { class: "grow" },
      h("div", { class: "row gap8 wrap" },
        h("h2", {}, (S.group && S.group.name) || "المجموعة"),
        S.session ? h("span", { class: "badge badge-live" }, "شغال دلوقتي") : h("span", { class: "badge badge-off" }, "مقفولة")
      ),
      h("div", { class: "muted small mt6" }, S.session ? "بدأت " + fmtTime(S.session.openedAt) : "اضغط ابدأ الحصة عشان تسجل الحضور")
    ),
    h("div", { class: "reg-count" }, h("b", {}, String(present.length)), h("span", {}, "حاضر من " + total)),
    S.session
      ? h("button", { class: "btn btn-ghost", type: "button", on: { click: async () => {
          const ok = await confirmBox("تقفل حصة " + S.group.name + "؟", { ok: "انتهى", sub: "الغياب هيتحسب على اللي مش مسجل" });
          if (!ok) return;
          try {
            await store.closeSession(S.gid, S.session.id);
            S.session = null;
            await loadGroups();
            toast("الحصة قفلت", { sub: S.group.name });
            render();
          } catch (e) {
            const info = saveErrorInfo(e);
            toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
          }
        } } }, "قفل الحصة")
      : h("button", { class: "btn btn-primary", type: "button", on: { click: () => selectGroup(S.gid, { autoOpen: true }) } }, "ابدأ الحصة")
  ));

  const scan = h("div", { class: "reg-scan", id: "scanPanel" });
  const search = h("div", { class: "card card-pad" });
  const list = h("div", { class: "card" });
  wrap.append(h("div", { class: "reg-grid" }, scan, h("div", { class: "reg-col" }, search, list)));
  paintScan(scan);
  paintSearch(search);
  paintPresent(list);
  return wrap;
}

function paintScan(el) {
  const panel = el || document.getElementById("scanPanel");
  if (!panel) return;
  panel.innerHTML = "";
  const ready = !!S.session;
  const msg = scanMessage(reader.status);
  const canRetry = msg.retry && reader.status !== "starting";
  panel.append(h("div", { class: `door-rings ${ready ? "on" : ""}` },
    h("div", { class: "ring" }), h("div", { class: "ring" }), h("div", { class: "ring" }),
    h("div", { class: "door-core" }, icon("cardTap"))
  ));
  panel.append(
    h("div", { class: "scan-title" }, ready ? msg.title : "مفيش حصة مفتوحة"),
    h("div", { class: "scan-sub" }, ready ? msg.sub : "ابدأ الحصة الأول")
  );
  if (canRetry) {
    panel.append(h("button", { class: "btn btn-soft mt10", type: "button", on: { click: () => startScan() } },
      reader.status === "off" ? "شغّل القارئ" : "جرّب تاني"));
  }
  panel.append(h("button", { class: "scan-manual", type: "button", on: { click: manualCard } }, "مفيش قراية؟ اكتب رقم الكارت"));
  if (ready && reader.status === "on") panel.append(h("div", { class: "tiny muted mt10" }, CARD_HINT));
}

function manualCard() {
  const v = window.prompt("رقم الكارت");
  if (v) handleCard(toLatinDigits(v));
}

function paintSearch(box) {
  box.innerHTML = "";
  const input = latinDigits(h("input", { class: "input reg-search-input", placeholder: "اكتب اسم الطالب أو الكود…", value: S.query }));
  const results = h("div", { class: "reg-results" });

  const paintResults = () => {
    results.innerHTML = "";
    const q = S.query.trim();
    if (!q) {
      results.append(h("div", { class: "reg-hint" }, "اكتب أول حرفين من الاسم، أو كود الطالب."));
      return;
    }
    const found = searchStudents(q, S.students, learnedMapFor(q));
    if (!found.length) {
      results.append(h("div", { class: "reg-hint" }, "مفيش طالب بالاسم ده في المجموعة."));
      return;
    }
    found.slice(0, 6).forEach(({ student }) => {
      const on = isPresent(student.id);
      results.append(h("div", { class: "reg-row" },
        h("div", { class: "avatar sm" }, initials(student.name)),
        h("div", { class: "grow", style: { minWidth: 0 } },
          h("b", {}, student.name),
          h("div", { class: "tiny muted" }, "كود " + (student.code || "—"))
        ),
        on
          ? h("span", { class: "badge badge-ok" }, "مسجل")
          : h("button", { class: "btn btn-primary btn-sm reg-hdr-btn", type: "button", on: { click: () => { rememberPick(q, student.id); markPresent(student); } } }, "حضر")
      ));
    });
  };

  input.addEventListener("input", () => { S.query = input.value; paintResults(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const q = S.query.trim();
      const found = searchStudents(q, S.students, learnedMapFor(q));
      const first = found.find((f) => !isPresent(f.student.id));
      if (first) { rememberPick(q, first.student.id); markPresent(first.student); }
      else toast("مفيش حد مستحق للتسجيل", { type: "warn" });
    }
  });

  box.append(h("div", { class: "field-label" }, "حضّر بالاسم"), input, results);
  paintResults();
}

function paintPresent(box) {
  box.innerHTML = "";
  const rows = presentList();
  box.append(h("div", { class: "card-head" },
    h("div", { class: "grow" }, h("h3", {}, "اللي حضروا"), h("div", { class: "sub" }, `${rows.length} من ${S.students.length}`))
  ));
  if (!rows.length) {
    box.append(h("div", { class: "empty", style: { padding: "28px 16px" } }, h("b", {}, "لسه محدش اتسجل"), h("p", {}, "حط الكارت أو اكتب الاسم")));
    return;
  }
  const list = h("div", { class: "list" });
  rows.forEach((st) => {
    list.append(h("div", { class: "reg-row" },
      h("div", { class: "avatar sm" }, initials(st.name)),
      h("div", { class: "grow", style: { minWidth: 0 } }, h("b", {}, st.name),
        h("div", { class: "tiny muted" }, "كود " + (st.code || ""), st.late ? h("span", { class: "badge badge-warn", style: { marginInlineStart: "6px" } }, "متأخر") : null)),
      h("span", { class: "badge badge-ok" }, fmtTime(st.at))
    ));
  });
  box.append(list);
}

/* ==================== البداية ==================== */
let scanner = null;
let scanning = false;
const reader = { status: "off", error: "" };

function setScan(status, error) {
  reader.status = status;
  reader.error = error || "";
  try { paintScan(); } catch (e) {}
}

async function startScan() {
  if (scanning || reader.status === "on") return;
  if (!("NDEFReader" in window)) { setScan("unsupported"); return; }
  setScan("starting");
  scanning = true;
  try {
    scanner = new NDEFReader();
    scanner.addEventListener("reading", (e) => {
      try { handleCard(cardIdFrom(e)); } catch (err) { console.warn("card read", err); }
    });
    await scanner.scan();
    setScan("on");
  } catch (e) {
    const name = String((e && e.name) || "");
    if (/NotAllowed|Security/i.test(name)) setScan("denied", name);
    else if (/NotSupported/i.test(name)) setScan("nfcoff", name);
    else setScan("error", name || String((e && e.message) || ""));
  } finally {
    scanning = false;
  }
}

/* الشاشة لازم تفضل صاحية، وإلا الكارت مايتقريش وهي مقفولة */
let wakeLock = null;
async function keepAwake() {
  try {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    if (wakeLock) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (e) {
    wakeLock = null;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  keepAwake();
  if (reader.status !== "on" && reader.status !== "unsupported") startScan();
});

function parseHash() {
  const p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return { gid: p[0] === "g" ? p[1] : null };
}

async function start() {
  try { S.profile = await store.getProfile(); } catch (e) { S.profile = { name: (store.user && store.user.name) || "" }; }
  try { S.settings = await store.getSettings(); } catch (e) { S.settings = {}; }
  applyPrefs(S.settings);
  await loadGroups();
  const r = parseHash();
  if (r.gid && S.groups.some((g) => g.id === r.gid)) {
    S.gid = r.gid; S.group = S.groups.find((g) => g.id === r.gid);
    try { S.students = await store.listStudents(S.gid); } catch (e) {}
    try { S.session = await openSessionFor(store, S.gid, dayKey()); } catch (e) { S.session = null; }
    if (S.session) { try { S.session = (await store.getSession(S.gid, S.session.id)) || S.session; } catch (e) {} }
  }
  if (!("NDEFReader" in window)) reader.status = "unsupported";
  buildShell();
  render();
  keepAwake();
  startScan();
  if (!r.gid && S.settings && S.settings.defaultGroupId && S.groups.some((g) => g.id === S.settings.defaultGroupId)) {
    selectGroup(S.settings.defaultGroupId, { autoOpen: true });
  }
}

// لو أول كتابة بعد الدخول فشلت، السبب لازم يتقال (غالبًا القواعد مش منشورة)
function showProfileError() {
  const info = store.profileError;
  if (!info) return;
  store.clearProfileError();
  toast(info.title, { type: "err", sub: info.sub, ms: 9000 });
}

async function boot() {
  applyPrefs(cachedPrefs());
  try { await store.init(); } catch (e) {}
  if (store.fallback) mountFallbackBar();
  let user = null;
  try { user = await store.restore(); } catch (e) {}
  if (!user && store.mode === "live") {
    await new Promise((r) => setTimeout(r, 1400));
    user = store.user;
  }
  if (!user) { renderLogin(); return; }
  await start();
  showProfileError();
}

window.addEventListener("hashchange", () => { if (refs) render(); });

boot();
