/* ============================================================
   حصة اليوم على شاشة الباب
   الحصة المفتوحة اللي من يوم تاني بتتقفل الأول، وإلا حضور
   النهاردة بيتحسب على تاريخ امبارح والغياب كله يطلع غلط.
   ============================================================ */

export async function openSessionFor(store, gid, today) {
  let open = null;
  try {
    open = (await store.getOpenSessions()).find((s) => s.groupId === gid) || null;
  } catch (e) {
    return null;
  }
  if (!open) return null;
  if (open.date !== today) {
    try { await store.closeSession(gid, open.id); } catch (e) {}
    return null;
  }
  return open;
}
