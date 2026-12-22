/* تشغيل: node tests/nfcstatus.test.mjs
   رسالة حالة القارئ على شاشة الباب — كل حالة بكلامها، من غير أي كلام تقني. */
import assert from "node:assert/strict";
import { scanMessage, CARD_HINT } from "../assets/js/nfcstatus.js";

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("ok -", name); };

ok("شغال", () => {
  const m = scanMessage("on");
  assert.equal(m.title, "القارئ شغال");
  assert.equal(m.retry, false);
});

ok("محتاج إذن: بيقول اسمح للموقع من إعدادات المتصفح", () => {
  const m = scanMessage("denied");
  assert.match(m.sub, /اسمح/);
  assert.equal(m.retry, true);
});

ok("الـ NFC مقفول في الموبايل", () => {
  const m = scanMessage("nfcoff");
  assert.match(m.title, /NFC/);
  assert.match(m.sub, /إعدادات الموبايل/);
  assert.equal(m.retry, true);
});

ok("المتصفح مش بيدعم: بيقول افتح الموقع في كروم", () => {
  const m = scanMessage("unsupported");
  assert.match(m.sub, /افتح الموقع في كروم/);
  assert.equal(m.retry, false);
});

ok("خطأ عام: فيه زرار محاولة تانية", () => {
  assert.equal(scanMessage("error").retry, true);
  assert.equal(scanMessage("off").retry, true);
});

ok("مفيش ولا رسالة فيها كلام تقني", () => {
  const all = ["on", "starting", "denied", "nfcoff", "unsupported", "error", "off"];
  for (const st of all) {
    const m = scanMessage(st);
    const text = m.title + " " + m.sub;
    assert.ok(m.title && m.sub, st);
    assert.doesNotMatch(text, /NDEFReader|undefined|null|Error|NotAllowed|NotSupported|Web NFC|API/i);
  }
});

ok("تلميح الكارت اللي مش NDEF", () => {
  assert.match(CARD_HINT, /NDEF/);
  assert.match(CARD_HINT, /اكتب رقمه/);
});

console.log(`\n${pass} اختبار عدّى`);
