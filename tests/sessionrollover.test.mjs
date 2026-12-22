/* تشغيل: node tests/sessionrollover.test.mjs
   حصة من يوم تاني لازم تتقفل، وحصة النهاردة تفضل زي ما هي. */
import assert from "node:assert/strict";
import { openSessionFor } from "../assets/js/sessionrollover.js";

let pass = 0;
const ok = async (name, fn) => { await fn(); pass++; console.log("ok -", name); };

const fakeStore = (opens, opts = {}) => {
  const calls = { closed: [] };
  return {
    calls,
    async getOpenSessions() {
      if (opts.fail) throw new Error("network");
      return opens;
    },
    async closeSession(gid, id) {
      if (opts.closeFails) throw new Error("rules");
      calls.closed.push([gid, id]);
    },
  };
};

const today = "2026-12-22";

await ok("حصة من امبارح: بتتقفل والشاشة تبدأ حصة جديدة", async () => {
  const st = fakeStore([{ id: "s1", groupId: "g1", date: "2026-12-21", status: "open" }]);
  const open = await openSessionFor(st, "g1", today);
  assert.equal(open, null);
  assert.deepEqual(st.calls.closed, [["g1", "s1"]]);
});

await ok("حصة النهاردة: بتفضل مفتوحة ومفيش قفل", async () => {
  const st = fakeStore([{ id: "s2", groupId: "g1", date: today, status: "open" }]);
  const open = await openSessionFor(st, "g1", today);
  assert.equal(open.id, "s2");
  assert.deepEqual(st.calls.closed, []);
});

await ok("حصة من غير تاريخ: بتتقفل (مش بنثق فيها)", async () => {
  const st = fakeStore([{ id: "s3", groupId: "g1", status: "open" }]);
  const open = await openSessionFor(st, "g1", today);
  assert.equal(open, null);
  assert.deepEqual(st.calls.closed, [["g1", "s3"]]);
});

await ok("مفيش حصة مفتوحة", async () => {
  const st = fakeStore([]);
  assert.equal(await openSessionFor(st, "g1", today), null);
});

await ok("حصة مجموعة تانية مايتلمسش", async () => {
  const st = fakeStore([{ id: "s4", groupId: "g2", date: "2026-12-21", status: "open" }]);
  assert.equal(await openSessionFor(st, "g1", today), null);
  assert.deepEqual(st.calls.closed, []);
});

await ok("لو القراية فشلت: مفيش انهيار", async () => {
  const st = fakeStore([], { fail: true });
  assert.equal(await openSessionFor(st, "g1", today), null);
});

await ok("لو القفل فشل: الشاشة تكمل عادي", async () => {
  const st = fakeStore([{ id: "s5", groupId: "g1", date: "2026-12-21" }], { closeFails: true });
  assert.equal(await openSessionFor(st, "g1", today), null);
});

console.log(`\n${pass} اختبار عدّى`);
