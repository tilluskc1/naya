/* Naya module data: chat. Extends window.NayaData under D.talk; loads after app/data.js.
   Chat is people talking to people: direct messages and group conversations. (Naya, the assistant, is D.chat and lives in
   the side panel.) A person sees only the conversations they are in; HR has no way to read anyone else's messages.
   Everything is seeded lazily at the first call, never at load time. Every function that can refuse returns { error }. */
(function () {
  'use strict';
  var D = window.NayaData;
  if (!D) return;

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var utc = function (day) { var p = String(day).slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };
  var first = function (n) { return String(n || '').split(' ')[0]; };
  var MAX = 2000;

  var X = D.talk = {};
  var S = null;

  function seed() {
    var n = 0, m = function (by, at, text) { n += 1; return { id: 'm' + n, by: by, at: at, text: text }; };
    var convs = [
      { id: 'c1', kind: 'dm', members: ['aarav', 'rohit'], msgs: [
        m('rohit', '2026-11-20T16:10', 'Aarav, are we on track to lock November by Tuesday?'),
        m('aarav', '2026-11-20T16:14', 'Yes. Four people still need a decision. Kavya’s bank name is the one that blocks pay.'),
        m('rohit', '2026-11-23T09:05', 'Send me the variance summary once you lock. I will approve the same evening.')], seen: { aarav: '2026-11-20T16:14', rohit: '2026-11-23T09:05' } },
      { id: 'c2', kind: 'dm', members: ['aarav', 'kavya'], msgs: [
        m('aarav', '2026-11-19T11:02', 'Hi Kavya, your bank account is in the name K MENON and your PAN says KAVYA R MENON. Can you send a bank letter or a cancelled cheque with the full name?'),
        m('kavya', '2026-11-19T11:40', 'Sure. The branch said they can update it this week.'),
        m('kavya', '2026-11-23T08:48', 'I uploaded the bank proof on the 17th and asked the bank to correct the name. Will I still be paid on the 25th?')], seen: { aarav: '2026-11-19T11:40', kavya: '2026-11-23T08:48' } },
      { id: 'c3', kind: 'group', name: 'November payroll', about: 'Run cut-offs and open questions', members: ['aarav', 'rohit', 'neha'], msgs: [
        m('neha', '2026-11-20T14:22', 'Sneha was on approved casual leave on Friday but there is a check-in at 9:40. Which one should payroll use?'),
        m('aarav', '2026-11-20T14:31', 'Leave it with me. It is on my list for the run.'),
        m('rohit', '2026-11-20T17:02', 'Bank file cut-off is Wednesday 10 am. Nothing goes in after that.')], seen: { aarav: '2026-11-20T17:02', rohit: '2026-11-20T17:02', neha: '2026-11-20T14:31' } },
      { id: 'c4', kind: 'group', name: 'Managers', about: 'Leela’s direct reports and HR', members: ['leela', 'rohit', 'neha', 'rahul', 'aman', 'aarav'], msgs: [
        m('rahul', '2026-11-19T10:05', 'H2 reviews: mine are due Friday. Can the form stay open over the weekend?'),
        m('aarav', '2026-11-19T10:19', 'Manager reviews close Fri 27 Nov. Calibration starts Tue 1 Dec, so I cannot move it.'),
        m('aman', '2026-11-19T10:30', 'Noted. Sales reviews will be in by Thursday.')], seen: { aarav: '2026-11-19T10:30', rahul: '2026-11-19T10:19', aman: '2026-11-19T10:30', leela: '2026-11-19T10:30', rohit: '2026-11-19T10:30', neha: '2026-11-19T10:30' } },
      { id: 'c5', kind: 'dm', members: ['rahul', 'pooja'], msgs: [
        m('pooja', '2026-11-20T11:15', 'Rahul, my travel claim EXP-221 is still waiting. Could you take a look?'),
        m('rahul', '2026-11-20T11:48', 'Approved my part. It is with Rohit now.'),
        m('pooja', '2026-11-23T09:20', 'Thanks. Also, can we move our 1:1 to Thursday?')], seen: { rahul: '2026-11-20T11:48', pooja: '2026-11-23T09:20' } },
      { id: 'c6', kind: 'dm', members: ['aarav', 'rahul'], msgs: [
        m('aarav', '2026-11-20T15:40', 'Rahul, Riya’s manager review is the last one open in Engineering.'),
        m('rahul', '2026-11-23T08:30', 'On it. Done by Thursday.')], seen: { aarav: '2026-11-23T08:30', rahul: '2026-11-23T08:30' } },
      { id: 'c7', kind: 'dm', members: ['pooja', 'aarav'], msgs: [
        m('pooja', '2026-11-18T12:05', 'Hi Aarav, where can I find my tax statement?'),
        m('aarav', '2026-11-18T12:20', 'My space, Pay. Form 16 comes after the year ends; the provisional statement is there now.')], seen: { aarav: '2026-11-18T12:20', pooja: '2026-11-18T12:20' } },
      { id: 'c8', kind: 'group', name: 'Engineering', about: 'Rahul’s team', members: ['rahul', 'pooja', 'riya-bhat', 'ananya-shah', 'yash-menon'], msgs: [
        m('riya-bhat', '2026-11-20T16:45', 'Release notes are in the shared drive.'),
        m('yash-menon', '2026-11-20T17:10', 'Regression run is green.'),
        m('rahul', '2026-11-23T09:10', 'Thanks both. Demo is Thursday 3 pm.')], seen: { rahul: '2026-11-23T09:10', pooja: '2026-11-20T17:10', 'riya-bhat': '2026-11-20T17:10', 'ananya-shah': '2026-11-20T17:10', 'yash-menon': '2026-11-20T17:10' } }
    ];
    /* a seed never names someone who is not on the people list */
    convs.forEach(function (c) { c.members = c.members.filter(function (id) { return D.person[id]; }); c.msgs = c.msgs.filter(function (x) { return D.person[x.by]; }); });
    return { convs: convs.filter(function (c) { return c.members.length > 1; }), seq: n };
  }
  function ensure() { if (!S) S = seed(); return S; }
  var me = function (pid) { return pid || D.me.id; };
  var lastOf = function (c) { return c.msgs[c.msgs.length - 1] || null; };
  var isIn = function (c, pid) { return c.members.indexOf(pid) > -1; };

  /* the demo's clock: today's date with the real time of day */
  X.now = function (d) { d = d || new Date(); return D.today + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  X.time = function (at) { var h = +String(at).slice(11, 13), mi = String(at).slice(14, 16); return (h % 12 || 12) + ':' + mi + (h < 12 ? ' am' : ' pm'); };
  X.day = function (at) { var k = String(at).slice(0, 10); if (k === D.today) return 'Today'; var d = utc(k); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (k.slice(0, 4) !== D.today.slice(0, 4) ? ' ' + k.slice(0, 4) : ''); };
  /* in a list: the time for today, the day for anything older */
  X.when = function (at) { return String(at).slice(0, 10) === D.today ? X.time(at) : X.day(at); };

  X.all = function () { return ensure().convs; };
  X.byId = function (id) { return X.all().filter(function (c) { return c.id === id; })[0] || null; };
  /* a conversation as this person sees it; null when they are not in it */
  X.open = function (id, pid) { var c = X.byId(id); return c && isIn(c, me(pid)) ? c : null; };
  X.other = function (c, pid) { return c.kind === 'dm' ? D.person[c.members.filter(function (m) { return m !== me(pid); })[0]] || null : null; };
  X.titleOf = function (c, pid) { var o = X.other(c, pid); return c.kind === 'group' ? c.name : o ? o.name : 'Conversation'; };
  X.subOf = function (c, pid) {
    var o = X.other(c, pid);
    if (c.kind === 'dm') return o ? [o.position, o.location].filter(Boolean).join(' · ') : '';
    return c.members.length + ' people' + (c.about ? ' · ' + c.about : '');
  };
  X.unreadOf = function (c, pid) { var p = me(pid), seen = (c.seen || {})[p] || ''; return c.msgs.filter(function (x) { return x.by !== p && x.at > seen; }).length; };
  X.unread = function (pid) { var p = me(pid); return X.all().reduce(function (n, c) { return n + (isIn(c, p) ? X.unreadOf(c, p) : 0); }, 0); };
  X.lastLine = function (c, pid) {
    var l = lastOf(c); if (!l) return 'No messages yet';
    return (l.by === me(pid) ? 'You: ' : c.kind === 'group' ? first((D.person[l.by] || {}).name) + ': ' : '') + l.text;
  };
  /* the person's conversations, newest message first; q filters by name, member or message text */
  X.listFor = function (pid, q) {
    var p = me(pid), k = String(q || '').trim().toLowerCase();
    return X.all().filter(function (c) {
      if (!isIn(c, p)) return false; if (!k) return true;
      var names = c.members.map(function (id) { return (D.person[id] || {}).name || ''; }).join(' ');
      return (X.titleOf(c, p) + ' ' + names + ' ' + c.msgs.map(function (x) { return x.text; }).join(' ')).toLowerCase().indexOf(k) > -1;
    }).sort(function (a, b) { var la = lastOf(a), lb = lastOf(b); return (lb ? lb.at : '').localeCompare(la ? la.at : '') || a.id.localeCompare(b.id); });
  };
  X.read = function (id, pid) { var c = X.open(id, pid), l = c && lastOf(c); if (!c) return { error: 'This conversation is not yours to open.' }; if (l) { c.seen = c.seen || {}; c.seen[me(pid)] = l.at; } return { ok: true }; };
  X.send = function (id, text, pid, at) {
    var p = me(pid), c = X.byId(id), t = String(text == null ? '' : text).trim();
    if (!c) return { error: 'This conversation no longer exists.' };
    if (!isIn(c, p)) return { error: 'You are not in this conversation.' };
    if (!t) return { error: 'Write a message first.' };
    if (t.length > MAX) return { error: 'Keep a message under 2,000 characters. This one has ' + t.length + '.' };
    var st = ensure(), l = lastOf(c), when = at || X.now(); if (l && when < l.at) when = l.at; /* never earlier than the message before it */
    st.seq += 1; var msg = { id: 'm' + st.seq, by: p, at: when, text: t };
    c.msgs.push(msg); c.seen = c.seen || {}; c.seen[p] = when;
    return { ok: true, msg: msg };
  };
  /* the direct conversation between two people: the one that exists, or a new empty one */
  X.dm = function (withId, pid) {
    var p = me(pid);
    if (!D.person[withId]) return { error: 'That person is not on the people list.' };
    if (withId === p) return { error: 'You cannot message yourself.' };
    var c = X.all().filter(function (x) { return x.kind === 'dm' && isIn(x, p) && isIn(x, withId); })[0];
    if (!c) { var st = ensure(); st.seq += 1; c = { id: 'c' + st.seq + 'n', kind: 'dm', members: [p, withId], msgs: [], seen: {} }; st.convs.push(c); }
    return { ok: true, id: c.id };
  };
  X.group = function (name, members, pid) {
    var p = me(pid), nm = String(name || '').trim(), ids = (members || []).filter(function (id, i, a) { return D.person[id] && id !== p && a.indexOf(id) === i; });
    if (!nm) return { error: 'Give the group a name.' };
    if (nm.length > 40) return { error: 'Keep the name under 40 characters.' };
    if (ids.length < 2) return { error: 'A group needs at least two other people. For one person, send a direct message.' };
    if (X.all().some(function (c) { return c.kind === 'group' && c.name.toLowerCase() === nm.toLowerCase() && isIn(c, p); })) return { error: 'You already have a group called ' + nm + '.' };
    var st = ensure(); st.seq += 1; var c = { id: 'c' + st.seq + 'n', kind: 'group', name: nm, about: '', members: [p].concat(ids), msgs: [], seen: {} }; st.convs.push(c);
    return { ok: true, id: c.id };
  };
  /* who you can start a conversation with: everyone but you; q filters by name, department or position */
  X.people = function (pid, q) {
    var p = me(pid), k = String(q || '').trim().toLowerCase();
    return D.people.filter(function (x) { return x.id !== p && (!k || [x.name, x.department, x.position].join(' ').toLowerCase().indexOf(k) > -1); });
  };
  X.MAX = MAX;

  if (D.persist) D.persist.register('talk', { get: function () { return ensure(); }, set: function (v) { S = v; } });
})();
