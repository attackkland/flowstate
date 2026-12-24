/* Reads training from Google Calendar through the person's own connector. Only events whose title holds [Training] are kept. */
const CAL = (() => {
  const SRV = 'Google Calendar', TAG = /\[\s*training\s*\]/i, pad = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  let busy = false;
  function toItems(events) {
    const out = []; for (const e of events || []) {
      if (!e || e.status === 'cancelled' || !TAG.test(e.summary || '')) continue; const s = e.start || {}; let date = '', tm = '';
      if (s.dateTime) { const d = new Date(s.dateTime); if (isNaN(d)) continue; date = ymd(d); tm = pad(d.getHours()) + ':' + pad(d.getMinutes()); } else if (/^\d{4}-\d\d-\d\d$/.test(s.date || '')) date = s.date; else continue;
      const p = ENGINE.parse(e.summary); out.push({ date, t: tm, k: p.k, l: p.l, x: e.summary.replace(TAG, '').replace(/^[\s_:|-]+/, '').trim().slice(0, 80) });
    } return out.sort((a, b) => (a.date + a.t < b.date + b.t ? -1 : 1));
  }
  async function pull() {
    if (busy) return { code: 'busy' }; busy = true;
    try {
      const m = window.claude && claude.use ? await claude.use('mcp') : null; if (!m) return { code: 'none' };
      const n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7)), b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 14); let tok, ev = [];
      for (let i = 0; i < 4; i++) { const q = { fullText: 'Training', startTime: ymd(a) + 'T00:00:00', endTime: ymd(b) + 'T00:00:00', pageSize: 100, orderBy: 'startTime' }; if (tok) q.pageToken = tok; const r = await m.callTool(SRV, 'list_events', q); let p = r && r.payload; if (typeof p === 'string') try { p = JSON.parse(p); } catch (e) { } ev = ev.concat((p && p.events) || []); tok = p && p.nextPageToken; if (!tok) break; }
      const items = toItems(ev); STORE.main({ cal: { on: true, at: Date.now(), from: ymd(a), items } }); return { code: 'ok', n: items.length };
    } catch (e) { return { code: (e && e.code) || 'error' }; } finally { busy = false; }
  }
  /* the same event as a pre-filled Google Calendar page, for use outside Claude */
  function link(T, n) { const d = new Date(n), a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +T.slice(0, 2), +T.slice(3)), b = new Date(+a + LAST * 6e4), z = x => ymd(x).replace(/-/g, '') + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00'; return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(t('Còn một hiệp. 12 phút là buông.', 'One set left. Twelve minutes, then let go.')) + '&details=' + encodeURIComponent(location.origin + location.pathname) + '&dates=' + z(a) + '/' + z(b) + '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY'); }
  /* one repeating event, created only when the person presses the button */
  async function nightly(T, n) {
    try {
      const f = window.claude && claude.use ? await claude.use('mcp') : null; if (!f) return { code: 'none' }; const d = new Date(n); if (pad(d.getHours()) + ':' + pad(d.getMinutes()) >= T) d.setDate(d.getDate() + 1); const e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +T.slice(0, 2), +T.slice(3) + LAST), z = x => ymd(x) + 'T' + pad(x.getHours()) + ':' + pad(x.getMinutes()) + ':00';
      await f.callTool(SRV, 'create_event', { summary: t('Còn một hiệp. 12 phút là buông.', 'One set left. Twelve minutes, then let go.'), description: t('Mở Flowstate và bắt đầu. Xong thì ngủ.', 'Open Flowstate and start. Then sleep.') + ' https://claude.ai/artifact/UNb7G8MwiR7sLR1WCKPxBj', startTime: ymd(d) + 'T' + T + ':00', endTime: z(e), recurrenceData: ['RRULE:FREQ=DAILY'], availability: 'AVAILABILITY_FREE', overrideReminders: [{ method: 'popup', minutes: 0 }], notificationLevel: 'NONE' }); return { code: 'ok' };
    } catch (e) { return { code: (e && e.code) || 'error', w: 1 }; }
  }
  const say = r => ({ ok: r.n ? t('Đã đọc ' + r.n + ' buổi tập từ lịch.', 'Read ' + r.n + ' training sessions from your calendar.') : t('Đã nối lịch, nhưng hai tuần này chưa có mục nào ghi [Training] ở tên.', 'Calendar connected, but no event in these two weeks has [Training] in its title.'), none: t('Chỉ nối được lịch khi mở Flowstate trong Claude.', 'Calendar works only when Flowstate is opened in Claude.'), server_not_connected: t('Google Calendar chưa được kết nối trong Claude. Vào Cài đặt của Claude, mục Trình kết nối, để thêm.', 'Google Calendar is not connected in Claude. Add it under Connectors in Claude settings.'), needs_reauth: t('Kết nối Google Calendar đã hết hạn. Đăng nhập lại trong cài đặt Claude.', 'The Google Calendar connection has expired. Sign in again in Claude settings.'), consent_required: t('Bạn chưa cho phép đọc lịch. Bấm lại khi sẵn sàng.', 'You have not allowed calendar access. Try again when ready.'), not_granted: t('Bạn chưa cho phép đọc lịch. Bấm lại khi sẵn sàng.', 'You have not allowed calendar access. Try again when ready.'), busy: '' }[r.code] || (r.code === 'busy' ? '' : t('Chưa đọc được lịch. Thử lại sau nhé.', 'Could not read the calendar. Try again later.')));
  return { pull, nightly, link, say, toItems, ymd };
})();
