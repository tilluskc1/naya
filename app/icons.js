/* Naya icons: the one sprite for the library, Storybook and the app. Use <svg class="ic"><use href="#ni-NAME"/></svg>.
   24px grid, 1.75 stroke (set in base.css). Add new icons here only. */
(function () {
  var S = '<svg xmlns="http://www.w3.org/2000/svg" id="naya-sprite" width="0" height="0" style="position:absolute" aria-hidden="true">' +
    '<symbol id="ni-alert" viewBox="0 0 24 24"><path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17h.01"/></symbol>' +
    '<symbol id="ni-back" viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></symbol>' +
    '<symbol id="ni-bell" viewBox="0 0 24 24"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14zM10 20.5a2.2 2.2 0 0 0 4 0"/></symbol>' +
    '<symbol id="ni-calendar" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></symbol>' +
    '<symbol id="ni-card" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13.5" rx="3"/><path d="M3 10.5h18M7 15h3"/></symbol>' +
    '<symbol id="ni-chat" viewBox="0 0 24 24"><path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5z"/></symbol>' +
    '<symbol id="ni-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></symbol>' +
    '<symbol id="ni-chev" viewBox="0 0 24 24"><path d="m7 14 5-5 5 5"/></symbol>' +
    '<symbol id="ni-chev-d" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></symbol>' +
    '<symbol id="ni-chev-l" viewBox="0 0 24 24"><path d="m14 7-5 5 5 5"/></symbol>' +
    '<symbol id="ni-chev-r" viewBox="0 0 24 24"><path d="m10 7 5 5-5 5"/></symbol>' +
    '<symbol id="ni-columns" viewBox="0 0 24 24"><rect x="4" y="4.5" width="16" height="15" rx="2.5"/><path d="M9.5 4.5v15M14.5 4.5v15"/></symbol>' +
    '<symbol id="ni-down" viewBox="0 0 24 24"><path d="m6 9.5 6 6 6-6"/></symbol>' +
    '<symbol id="ni-download" viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></symbol>' +
    '<symbol id="ni-edit" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></symbol>' +
    '<symbol id="ni-file" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></symbol>' +
    '<symbol id="ni-filter" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></symbol>' +
    '<symbol id="ni-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></symbol>' +
    '<symbol id="ni-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></symbol>' +
    '<symbol id="ni-leave" viewBox="0 0 24 24"><path d="M12 3a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8zM12 11v9M9 20h6"/></symbol>' +
    '<symbol id="ni-list" viewBox="0 0 24 24"><path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/></symbol>' +
    '<symbol id="ni-lock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></symbol>' +
    '<symbol id="ni-mail" viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/></symbol>' +
    '<symbol id="ni-mic" viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></symbol>' +
    '<symbol id="ni-more" viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/></symbol>' +
    '<symbol id="ni-next" viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></symbol>' +
    '<symbol id="ni-ok" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-4.8"/></symbol>' +
    '<symbol id="ni-pay" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13.5" rx="3"/><path d="M3 10.5h18M7 15h3"/></symbol>' +
    '<symbol id="ni-people" viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M16 5a3.5 3.5 0 0 1 0 7M18 15c1.8.8 3 2.4 3.5 5"/></symbol>' +
    '<symbol id="ni-phone" viewBox="0 0 24 24"><path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/></symbol>' +
    '<symbol id="ni-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>' +
    '<symbol id="ni-report" viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8.5 16.5v-3M12 16.5v-6M15.5 16.5v-4.5"/></symbol>' +
    '<symbol id="ni-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></symbol>' +
    '<symbol id="ni-send" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></symbol>' +
    '<symbol id="ni-settings" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/></symbol>' +
    '<symbol id="ni-tasks" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.3 2.4 2.4 4.6-4.8"/></symbol>' +
    '<symbol id="ni-today" viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z"/></symbol>' +
    '<symbol id="ni-up" viewBox="0 0 24 24"><path d="m6 14.5 6-6 6 6"/></symbol>' +
    '<symbol id="ni-upload" viewBox="0 0 24 24"><path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/></symbol>' +
    '<symbol id="ni-user" viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.8 7-5.8s6.2 2.2 7 5.8"/></symbol>' +
    '<symbol id="ni-x" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></symbol>' +
    '<symbol id="ni-pause" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></symbol>' +
    '<symbol id="ni-play" viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></symbol>' +
    '<symbol id="ni-stop" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></symbol>' +
    '<symbol id="ni-grip" viewBox="0 0 24 24"><circle cx="9" cy="6.5" r="1.1"/><circle cx="15" cy="6.5" r="1.1"/><circle cx="9" cy="12" r="1.1"/><circle cx="15" cy="12" r="1.1"/><circle cx="9" cy="17.5" r="1.1"/><circle cx="15" cy="17.5" r="1.1"/></symbol>' +
    '<symbol id="ni-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>' +
    '<symbol id="ni-bold" viewBox="0 0 24 24"><path d="M7.5 5h5.25a3.5 3.5 0 0 1 0 7H7.5zM7.5 12h6.25a3.5 3.5 0 0 1 0 7H7.5z"/></symbol>' +
    '<symbol id="ni-italic" viewBox="0 0 24 24"><path d="M10.5 5H18M6 19h7.5M14.25 5l-4.5 14"/></symbol>' +
    '<symbol id="ni-link" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.66 0l3-3A4 4 0 0 0 13 5.34l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3A4 4 0 0 0 11 18.66l1-1"/></symbol>' +
    '<symbol id="ni-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></symbol>' +
    '<symbol id="ni-briefcase" viewBox="0 0 24 24"><rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 13h17"/></symbol>' +
    '<symbol id="ni-clipboard" viewBox="0 0 24 24"><rect x="5.5" y="5" width="13" height="16" rx="2.5"/><path d="M9.5 5v-.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V5M9 11.5l1.8 1.8 3.7-3.8M9 17h6"/></symbol>' +
    '<symbol id="ni-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></symbol>' +
    '<symbol id="ni-star" viewBox="0 0 24 24"><path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.100 2.700 1-5.700-4.100-4 5.700-.800z"/></symbol>' +
    '<symbol id="ni-sign" viewBox="0 0 24 24"><path d="M3.5 17c2.500-6 4.500-9 6-9 2 0-1.500 8.500.500 8.500 1.500 0 2-3 3.500-3s1 2.500 2.500 2.500c1 0 2-.700 4.500-1.500M3.500 20.500h17"/></symbol>' +
    '<symbol id="ni-exit" viewBox="0 0 24 24"><path d="M10 4.500H6.500a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10M15 8l4 4-4 4M19 12H9.500"/></symbol>' +
    '<symbol id="ni-video" viewBox="0 0 24 24"><rect x="3.5" y="6.5" width="12" height="11" rx="2.5"/><path d="m15.500 10.500 5-2.500v8l-5-2.500"/></symbol>' +
    '<symbol id="ni-pin" viewBox="0 0 24 24"><path d="M12 21s6.500-5.600 6.500-10.500a6.500 6.500 0 0 0-13 0C5.500 15.400 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/></symbol>' +
    '<symbol id="ni-eye" viewBox="0 0 24 24"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.8"/></symbol>' +
    '<symbol id="ni-trash" viewBox="0 0 24 24"><path d="M4.500 7h15M9.500 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M6.500 7l.800 11.200a2 2 0 0 0 2 1.800h5.400a2 2 0 0 0 2-1.800L17.500 7M10 11v5M14 11v5"/></symbol>' +
    '<symbol id="ni-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="12" rx="2.5"/><path d="M15.500 8.500V6A2.500 2.500 0 0 0 13 3.500H7A2.500 2.500 0 0 0 4.500 6v7A2.500 2.500 0 0 0 7 15.500h1.500"/></symbol>' +
    '<symbol id="ni-refresh" viewBox="0 0 24 24"><path d="M19.500 12a7.500 7.500 0 0 1-13.200 4.900M4.500 12a7.500 7.500 0 0 1 13.200-4.900M17.700 3.500v3.600h-3.600M6.300 20.500v-3.600h3.600"/></symbol>' +
    '<symbol id="ni-flag" viewBox="0 0 24 24"><path d="M5.500 21V4.500M5.500 5h11l-2 4 2 4h-11"/></symbol>' +
    '<symbol id="ni-shield" viewBox="0 0 24 24"><path d="M12 3.500 5 6v5.500c0 4.200 2.900 7.400 7 9 4.100-1.600 7-4.800 7-9V6z"/></symbol>' +
    '<symbol id="ni-laptop" viewBox="0 0 24 24"><rect x="5" y="5.5" width="14" height="10" rx="2"/><path d="M3 19h18"/></symbol>' +
    '<symbol id="ni-key" viewBox="0 0 24 24"><circle cx="8" cy="15.5" r="3.5"/><path d="m10.500 13 8.500-8.500M16 7.500l2.500 2.500M13.500 10l2 2"/></symbol>' +
    '<symbol id="ni-home" viewBox="0 0 24 24"><path d="M4 11 12 4.500 20 11v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zM9.500 20.500v-6h5v6"/></symbol>' +
    '<symbol id="ni-list-ol" viewBox="0 0 24 24"><path d="M10 6.5h10M10 12h10M10 17.5h10M4 5l1.5-.75V9M3.75 14.25a1.35 1.35 0 0 1 2.5.6c0 1.1-2.5 2-2.5 3.4h2.75"/></symbol>' +
    '</svg>';
  window.NayaIcons = { names: ["alert", "back", "bell", "bold", "calendar", "card", "chat", "check", "chev", "chev-d", "chev-l", "chev-r", "columns", "down", "download", "edit", "file", "filter", "grid", "grip", "info", "italic", "leave", "link", "list", "list-ol", "lock", "mail", "mic", "minus", "more", "next", "ok", "pause", "pay", "people", "phone", "play", "plus", "search", "send", "settings", "stop", "tasks", "today", "up", "upload", "user", "x"], mount: function () { if (!document.getElementById('naya-sprite')) document.body.insertAdjacentHTML('afterbegin', S); } };
  if (document.body) window.NayaIcons.mount(); else document.addEventListener('DOMContentLoaded', window.NayaIcons.mount);
})();
