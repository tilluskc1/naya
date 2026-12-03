/* Naya module: Chat. People talking to people: direct messages and group conversations, on D.talk (chat.data.js).
   Naya, the assistant, is not here: it is the side panel (Ctrl/Cmd+J), on every page.
   Routes: #chat (the list; on web the newest conversation opens beside it), #chat-<conversation>, #chat-with-<person>
   (the direct conversation with that person, made on the spot when there is none yet).
   A person sees only the conversations they are in. Every refusal from the data file is shown next to the control. */
(function () {
  'use strict';
  if (!window.NayaApp || !window.NayaData || !window.NayaData.talk) return;
  var D = window.NayaData, X = D.talk;

  var mins = function (at) { return (+String(at).slice(11, 13)) * 60 + (+String(at).slice(14, 16)); };
  var firstName = function (n) { return String(n || '').split(' ')[0]; };
  function groupFace(api, cls) { return '<span class="n-avatar ' + (cls || '') + '" data-tint="2" aria-hidden="true">' + api.icon('people', 'ic--sm') + '</span>'; }
  function face(api, c, cls) { var o = X.other(c); return o ? api.avatar(o, cls) : groupFace(api, cls); }
  var newBtn = function (api, small) {
    return '<button type="button" class="n-btn ' + (small ? 'n-btn--icon n-btn--glass' : 'n-btn--primary') + '" id="talk-new" data-mact="new" aria-haspopup="dialog"' + (small ? ' aria-label="New message"' : '') + '>' + api.icon(small ? 'edit' : 'plus', small ? '' : 'ic--sm') + (small ? '' : 'New message') + '</button>';
  };

  /* the conversations of the signed-in person, newest first */
  function list(api, cur) {
    var ms = api.ms, e = api.esc, all = X.listFor(), rows = ms.q ? X.listFor(null, ms.q) : all;
    var items = rows.map(function (c) {
      var n = cur && cur.id === c.id ? 0 : X.unreadOf(c), l = c.msgs[c.msgs.length - 1];
      return '<li><button type="button" class="n-conv' + (n ? ' is-unread' : '') + '" data-mact="open" data-v="' + e(c.id) + '"' + (cur && cur.id === c.id ? ' aria-current="true"' : '') + '>' + face(api, c, 'n-avatar--lg') +
        '<span class="n-conv__t">' + e(X.titleOf(c)) + '<span class="n-conv__s">' + e(X.lastLine(c)) + '</span></span>' +
        '<span class="n-conv__m">' + (l ? '<span>' + e(X.when(l.at)) + '</span>' : '') + (n ? '<span class="n-unread">' + n + '<span class="sr"> unread</span></span>' : '') + '</span></button></li>';
    }).join('');
    var empty = !all.length ? '<div class="n-empty"><h3>No conversations yet</h3><p>Start one with anyone at ' + e(D.company.name) + '.</p></div>'
      : '<div class="n-empty"><h3>Nothing matches “' + e(ms.q) + '”</h3><p>Search looks at names and at what was said.</p></div>';
    return '<section class="talk__list" aria-label="Conversations">' +
      (all.length ? '<label class="n-tb__q">' + api.icon('search', 'ic--sm') + '<span class="sr">Search conversations</span><input type="search" id="talk-q" data-minput="q" value="' + e(ms.q || '') + '" placeholder="Search" autocomplete="off"></label>' : '') +
      (rows.length ? '<ul class="n-convs">' + items + '</ul>' : empty) + '</section>';
  }

  /* one conversation: day rules, a New rule above what you have not read, bubbles, the composer */
  function messages(api, c, seen) {
    var e = api.esc, meId = D.me.id, o = X.other(c), day = null, prev = null, newShown = false, out = '';
    var lastMine = null; c.msgs.forEach(function (m) { if (m.by === meId) lastMine = m; });
    c.msgs.forEach(function (m) {
      var k = m.at.slice(0, 10), p = D.person[m.by] || { name: 'Former colleague' };
      if (k !== day) { out += '<li class="n-daysep">' + e(X.day(m.at)) + '</li>'; day = k; prev = null; }
      if (!newShown && m.by !== meId && m.at > seen) { out += '<li class="n-daysep n-daysep--new">New</li>'; newShown = true; prev = null; }
      var same = prev && prev.by === m.by && mins(m.at) - mins(prev.at) <= 5;
      if (m.by === meId) {
        var read = m === lastMine && o && ((c.seen || {})[o.id] || '') >= m.at;
        out += '<li class="talk__me"><p class="n-msg n-msg--me"><span class="sr">You: </span>' + e(m.text) + '</p><span class="n-msg__at">' + e(X.time(m.at)) + (read ? ' · Seen' : '') + '</span></li>';
      } else if (same) {
        out += '<li class="n-msg n-msg--them"><p class="n-bubble"><span class="sr">' + e(firstName(p.name)) + ': </span>' + e(m.text) + '</p></li>';
      } else {
        out += '<li class="n-msg n-msg--them">' + (p.id ? api.avatar(p) : groupFace(api)) + '<p class="n-msg__by"><b>' + e(p.name) + '</b><span>' + e(X.time(m.at)) + '</span></p><p class="n-bubble">' + e(m.text) + '</p></li>';
      }
      prev = m;
    });
    return out;
  }
  function thread(api, c, seen) {
    var ms = api.ms, e = api.esc, o = X.other(c), web = api.WEB(), title = X.titleOf(c), sub = X.subOf(c);
    var side = o ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-go="person-' + e(o.id) + '">View profile</button>'
      : '<button type="button" class="n-btn n-btn--secondary n-btn--sm" id="talk-members" data-mact="members" aria-haspopup="dialog">' + api.icon('people', 'ic--sm') + c.members.length + ' people</button>';
    var head = web ? '<header class="talk__head">' + face(api, c, 'n-avatar--lg') + '<div class="talk__who"><h2 id="talk-t">' + e(title) + '</h2>' + (sub ? '<p>' + e(sub) + '</p>' : '') + '</div>' + side + '</header>' : '';
    var first = o ? firstName(o.name) : title;
    var body = c.msgs.length ? '<ol class="n-thread">' + messages(api, c, seen) + '</ol>'
      : '<div class="n-empty"><h3>No messages yet</h3><p>' + (o ? 'Say hello to ' + e(first) + '. Only the two of you can read this.' : 'Only the ' + c.members.length + ' people in this group can read it.') + '</p></div>';
    return '<section class="talk__thread"' + (web ? ' aria-labelledby="talk-t"' : ' aria-label="' + e(title) + '"') + '>' + head +
      '<div class="talk__scroll" role="log" aria-label="Messages" tabindex="0">' + body + '</div>' +
      '<form class="talk__send" data-mform="send" novalidate>' + (ms.err ? '<p class="n-error" id="talk-e" role="alert">' + e(ms.err) + '</p>' : '') +
      '<div class="n-composer"><label class="sr" for="talk-in">Message ' + e(first) + '</label><input id="talk-in" name="text" data-minput="draft" value="' + e((ms.draft || {})[c.id] || '') + '" placeholder="Message ' + e(first) + '" autocomplete="off"' + (ms.err ? ' aria-invalid="true" aria-describedby="talk-e"' : '') + '>' +
      '<button type="submit" class="n-btn n-btn--icon n-btn--primary" aria-label="Send">' + api.icon('send', 'ic--sm') + '</button></div></form></section>';
  }

  /* New message: one person starts (or reopens) a direct conversation, two or more make a group that needs a name */
  function newDialog(api) {
    var ms = api.ms, e = api.esc, pick = ms.pick || [], q = String(ms.nq || '').toLowerCase();
    var rows = X.people().map(function (p) {
      var on = pick.indexOf(p.id) > -1, key = [p.name, p.department, p.position].join(' ').toLowerCase();
      return '<li data-pn="' + e(key) + '"' + (q && key.indexOf(q) < 0 ? ' hidden' : '') + '><label class="n-check"><input type="checkbox" data-mchange="pick" value="' + e(p.id) + '"' + (on ? ' checked' : '') + '>' + api.avatar(p) + '<span>' + e(p.name) + '<small>' + e([p.position, p.department].filter(Boolean).join(' · ')) + '</small></span></label></li>';
    }).join('');
    var body = '<div class="n-dialog__body">' +
      '<fieldset class="talk__people"' + (ms.nerr ? ' aria-describedby="talk-ne"' : '') + '><legend class="n-label">To</legend>' +
      '<label class="n-tb__q">' + api.icon('search', 'ic--sm') + '<span class="sr">Find a person</span><input type="search" id="talk-nq" data-minput="nq" value="' + e(ms.nq || '') + '" placeholder="Name, team or job" autocomplete="off"></label>' +
      '<ul class="talk__pick">' + rows + '</ul></fieldset>' +
      '<p class="n-muted" id="talk-count" role="status">' + pickWords(pick) + '</p>' +
      '<div class="n-field" id="talk-gname"' + (pick.length > 1 ? '' : ' hidden') + '><label class="n-label" for="talk-gn">Group name</label><input class="n-input" id="talk-gn" name="name" maxlength="40" data-minput="gname" value="' + e(ms.gname || '') + '" autocomplete="off"></div>' +
      (ms.nerr ? '<p class="n-error" id="talk-ne" role="alert">' + e(ms.nerr) + '</p>' : '') + '</div>';
    return '<form data-mform="new" novalidate>' + api.dialog('New message', body, api.formFoot('Start chat')) + '</form>';
  }
  function pickWords(pick) {
    if (!pick.length) return 'Pick one person for a direct message, or more for a group.';
    var names = pick.map(function (id) { return (D.person[id] || {}).name; }).filter(Boolean);
    return pick.length === 1 ? 'Direct message to ' + names[0] + '.' : 'Group with ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ' and ' + (names.length - 3) + ' more' : '') + '.';
  }
  function membersDialog(api, c) {
    var e = api.esc;
    var body = '<div class="n-dialog__body"><ul class="n-entries">' + c.members.map(function (id) {
      var p = D.person[id]; if (!p) return '';
      return '<li><button type="button" class="n-entry" data-go="person-' + e(p.id) + '">' + api.avatar(p) + '<span class="n-entry__t">' + e(p.name) + (p.id === D.me.id ? ' (you)' : '') + '<span class="n-entry__s">' + e([p.position, p.department].filter(Boolean).join(' · ')) + '</span></span><span class="n-entry__d">Profile</span></button></li>';
    }).join('') + '</ul></div>';
    return api.dialog(X.titleOf(c) + ' · ' + c.members.length + ' people', body);
  }

  /* the conversation an address names, as this person may see it */
  function resolve(api, arg) {
    if (/^with-/.test(arg)) { var r = X.dm(arg.slice(5)); if (r.error) return { error: r.error }; return { conv: X.open(r.id), fix: 'chat-' + r.id }; }
    if (!arg) return { conv: null };
    var c = X.open(arg);
    return c ? { conv: c } : { conv: null, fix: 'chat', note: X.byId(arg) ? 'That conversation is not yours to open.' : 'That conversation no longer exists.' };
  }

  window.NayaApp.register({
    id: 'chat', label: 'Chat', icon: 'chat', nav: false, keywords: 'chat messages message direct dm group conversation talk colleague',
    state: function () { return { q: '', draft: {}, err: null, dialog: null, from: null, pick: [], nq: '', gname: '', nerr: null, note: null, bottom: false, shown: null }; },
    title: function (api, arg) { var c = arg && !/^with-/.test(arg) ? X.open(arg) : null; return c ? 'Chat · ' + X.titleOf(c) : 'Chat'; },
    render: function (api, arg) {
      var ms = api.ms, web = api.WEB(), r = resolve(api, arg), c = r.conv, note = r.error || r.note || null;
      if (r.fix) api.route(r.fix);
      if (!c && web && !note) { c = X.listFor()[0] || null; if (c) api.route('chat-' + c.id); } /* web: the list never sits beside an empty pane */
      if (c && ms.shown !== c.id + '|' + D.me.id) { ms.shown = c.id + '|' + D.me.id; ms.err = null; ms.bottom = true; }
      if (!c) ms.shown = null;
      var seen = c ? (c.seen || {})[D.me.id] || '' : '';
      if (c) X.read(c.id);
      var warn = note ? '<p class="n-error talk__note" role="alert">' + api.esc(note) + '</p>' : '';
      if (!web) {
        if (c) { var o = X.other(c); return '<section class="screen talk talk--open">' + api.head(X.titleOf(c), o ? o.position : c.members.length + ' people', { back: true, end: o ? '<button type="button" class="n-btn n-btn--icon n-btn--glass" data-go="person-' + api.esc(o.id) + '" aria-label="View ' + api.esc(firstName(o.name)) + '’s profile">' + api.icon('user') + '</button>' : '<button type="button" class="n-btn n-btn--icon n-btn--glass" id="talk-members" data-mact="members" aria-haspopup="dialog" aria-label="' + c.members.length + ' people in this group">' + api.icon('people') + '</button>' }) + thread(api, c, seen) + '</section>'; }
        return '<section class="screen talk">' + api.head('Chat', null, { end: newBtn(api, true) }) + warn + list(api, null) + '</section>';
      }
      return '<section class="screen talk">' + api.head('Chat', null, { end: newBtn(api) }) + warn +
        '<div class="talk__grid">' + list(api, c) + (c ? thread(api, c, seen) : '<section class="talk__thread talk__thread--none"><div class="n-empty"><h3>No conversation open</h3><p>Pick one from the list, or start a new message.</p></div></section>') + '</div></section>';
    },
    overlay: function (api, arg) {
      var ms = api.ms;
      if (ms.dialog === 'new') return newDialog(api);
      if (ms.dialog === 'members') { var c = X.open(arg); return c ? membersDialog(api, c) : ''; }
      return '';
    },
    after: function (api) {
      var ms = api.ms, box = api.root.querySelector('.talk__scroll');
      if (box && ms.bottom) { box.scrollTop = box.scrollHeight; var nw = box.querySelector('.n-daysep--new'); if (nw && nw.offsetTop < box.scrollTop) box.scrollTop = Math.max(0, nw.offsetTop - 16); } /* open at the newest message, or at the first unread one */
      ms.bottom = false;
    },
    act: function (api, name, v) {
      var ms = api.ms;
      if (name === 'open') {
        ms.err = null;
        if (api.WEB()) { api.route('chat-' + v); ms.bottom = true; api.render(); api.refocus('#talk-in'); } else api.go('chat-' + v);
      } else if (name === 'new') { ms.pick = []; ms.nq = ''; ms.gname = ''; ms.nerr = null; ms.dialog = 'new'; ms.from = '#talk-new'; api.focusNext(); api.render(); }
      else if (name === 'members') { ms.dialog = 'members'; ms.from = '#talk-members'; api.focusNext(); api.render(); }
    },
    change: function (api, name, el) {
      var ms = api.ms;
      if (name !== 'pick') return;
      var i = ms.pick.indexOf(el.value);
      if (el.checked && i < 0) ms.pick.push(el.value); else if (!el.checked && i > -1) ms.pick.splice(i, 1);
      /* no re-render: the list keeps its scroll position and the checkbox its focus */
      var g = api.root.querySelector('#talk-gname'), n = api.root.querySelector('#talk-count');
      if (g) g.hidden = ms.pick.length < 2;
      if (n) n.textContent = pickWords(ms.pick);
    },
    input: function (api, name, el) {
      var ms = api.ms;
      if (name === 'q') { ms.q = el.value; api.rerender('#talk-q'); }
      else if (name === 'draft') { var c = X.open(String(api.st.route).split('-').slice(1).join('-')); if (c) ms.draft[c.id] = el.value; }
      else if (name === 'gname') ms.gname = el.value;
      else if (name === 'nq') { var q = el.value.toLowerCase(); ms.nq = el.value; api.root.querySelectorAll('.talk__pick [data-pn]').forEach(function (li) { li.hidden = !!q && li.getAttribute('data-pn').indexOf(q) < 0; }); }
    },
    submit: function (api, name, form, e) {
      var ms = api.ms; if (e && e.preventDefault) e.preventDefault();
      if (name === 'send') {
        var id = String(api.st.route).split('-').slice(1).join('-'), inp = form.querySelector('input[name="text"]'), r = X.send(id, inp ? inp.value : '');
        if (r.error) { ms.err = r.error; if (inp) ms.draft[id] = inp.value; api.rerender('#talk-in'); return; }
        ms.err = null; ms.draft[id] = ''; ms.bottom = true; api.rerender('#talk-in');
      } else if (name === 'new') {
        var pick = ms.pick || [], res = !pick.length ? { error: 'Pick at least one person.' } : pick.length === 1 ? X.dm(pick[0]) : X.group(ms.gname, pick);
        if (res.error) { ms.nerr = res.error; api.rerender(pick.length > 1 && /name|group called/i.test(res.error) ? '#talk-gn' : '#talk-nq'); return; }
        ms.dialog = null; ms.nerr = null; ms.q = '';
        if (api.WEB()) { api.route('chat-' + res.id); ms.bottom = true; api.render(); api.refocus('#talk-in'); } else api.go('chat-' + res.id);
      }
    },
    /* the palette finds your own conversations, never anyone else's */
    palette: function () { return X.listFor().map(function (c) { return { label: X.titleOf(c), kind: c.kind === 'group' ? 'Group chat' : 'Chat', icon: 'chat', group: 'Chat', keywords: 'chat message ' + c.members.map(function (id) { return (D.person[id] || {}).name || ''; }).join(' '), go: 'chat-' + c.id }; }); }
  });
})();
