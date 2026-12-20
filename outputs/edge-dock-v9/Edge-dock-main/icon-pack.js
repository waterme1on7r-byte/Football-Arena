const ICON_PACK = [
  ["Writing and files", [
    ["note", "Note", "M6 3h9l3 3v15H6z M15 3v4h3 M9 11h6m-6 4h6"],
    ["checklist", "Checklist", "m4 7 2 2 3-4m-5 9 2 2 3-4m3-5h8m-8 7h8"],
    ["folder", "Folder", "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],
    ["pencil", "Pencil", "m4 16 11-11a2.1 2.1 0 0 1 3 3L7 19l-4 1z M13 7l4 4"],
    ["book", "Book", "M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14"],
    ["bookmark", "Bookmark", "M6 4h12v16l-6-4-6 4z"],
    ["pin", "Pin", "M9 4h6l-1 6 4 4H6l4-4z M12 14v7"],
    ["inbox", "Inbox", "m3 13 3-8h12l3 8v6H3z M3 13h5l2 3h4l2-3h5"],
    ["archive", "Archive", "M4 9h16v11H4z M3 4h18v5H3z M9 13h6"],
    ["link", "Link", "m9 15 6-6m-9 4-1 1a4 4 0 0 0 6 6l2-2m5-7 1-1a4 4 0 0 0-6-6l-2 2"]
  ]],
  ["Planning and work", [
    ["calendar", "Calendar", "M4 6h16v14H4z M4 10h16M8 3v5m8-5v5m-7 6h2m3 0h2"],
    ["clock", "Clock", "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zm-8-4v4l3 2"],
    ["flag", "Flag", "M5 21V4m0 1c5-4 9 3 14 0v9c-5 3-9-4-14 0"],
    ["target", "Target", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0zm-5 0h.01"],
    ["briefcase", "Briefcase", "M3 7h18v12H3z M8 7V4h8v3 M3 12h18m-11 0v2h4v-2"],
    ["chart", "Chart", "M4 4v16h16M8 16v-4m4 4V8m4 8v-6m4 6V5"],
    ["wallet", "Wallet", "M4 7V5l13-2v4m-13 0h16v13H4z m16 5h-5v4h5m-3-2h.01"],
    ["receipt", "Receipt", "M6 3l2 2 2-2 2 2 2-2 2 2 2-2v18l-2-2-2 2-2-2-2 2-2-2-2 2z M9 9h6m-6 4h6"],
    ["bell", "Reminder", "M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zm5 3h4"],
    ["lock", "Lock", "M6 10h12v11H6z M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"]
  ]],
  ["People and places", [
    ["person", "Person", "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm-12 14v-2a8 5 0 0 1 16 0v2"],
    ["people", "People", "M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm-9 13v-2a6 4 0 0 1 12 0v2m0-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2"],
    ["chat", "Conversation", "M4 5h16v11H9l-5 4zm4 4h8m-8 3h5"],
    ["mail", "Mail", "M3 5h18v14H3z m0 1 9 7 9-7"],
    ["phone", "Phone", "m5 3 4 2-1 4a12 12 0 0 0 7 7l4-1 2 4-3 2A17 17 0 0 1 3 6z"],
    ["home", "Home", "m3 11 9-8 9 8m-16-1v11h14V10m-9 11v-6h4v6"],
    ["location", "Place", "M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 0 1 14 0zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"],
    ["map", "Map", "m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zm6-2v14m6-12v14"],
    ["plane", "Travel", "m12 3 2 2v6l7 4v2l-7-2v4l2 2h-8l2-2v-4l-7 2v-2l7-4V5z"],
    ["car", "Car", "m5 10 2-5h10l2 5m-15 0h16l1 3v5H3v-5zm2 8v2m12-2v2M7 14h.01M17 14h.01"]
  ]],
  ["Everyday", [
    ["bag", "Shopping", "M5 8h14l2 13H3z M9 9V6a3 3 0 1 1 6 0v3"],
    ["cart", "Groceries", "M2 4h3l3 11h10l3-8H6m3 12h.01m8 0h.01"],
    ["coffee", "Coffee", "M4 8h13v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm13 1h2a2 2 0 0 1 0 4h-2M3 21h16M8 3v2m4-2v2"],
    ["food", "Food", "M5 3v6a3 3 0 0 0 6 0V3M8 3v18m11-18c-2 3-3 6-3 9h3m0-9v18"],
    ["heart", "Heart", "M12 20 4 12a5 5 0 0 1 7-7l1 1 1-1a5 5 0 0 1 7 7z"],
    ["leaf", "Garden", "M20 4C11 3 5 6 5 13a6 6 0 0 0 6 6c7 0 10-6 9-15ZM4 21 15 10"],
    ["paw", "Pet", "M5 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm4-3a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm4 3a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM12 11c-2 0-3 2-5 4-2 2-1 5 2 5 1 0 2-1 3-1s2 1 3 1c3 0 4-3 2-5-2-2-3-4-5-4z"],
    ["gift", "Gift", "M4 11h16v10H4z M3 7h18v4H3zm9 0v14m0-14c-5 0-6-3-4-4 2-1 4 2 4 4zm0 0c5 0 6-3 4-4-2-1-4 2-4 4z"],
    ["fitness", "Fitness", "M3 8h3v8H3zm15 0h3v8h-3z M6 12h12m-8-6v12m4-12v12"],
    ["health", "Health", "M5 5h14v14H5z m7 3v8m-4-4h8"]
  ]],
  ["Creative and tech", [
    ["idea", "Idea", "M9 18v-2c0-2-3-2-3-6a6 6 0 0 1 12 0c0 4-3 4-3 6v2zm1 3h4"],
    ["star", "Star", "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9z"],
    ["palette", "Art", "M20 15a9 9 0 1 0-6 6 2 2 0 0 0 1-3c-1-1 0-3 2-3zm-13-3h.01M9 8h.01m4-1h.01m4 3h.01"],
    ["camera", "Camera", "M3 7h5l2-3h4l2 3h5v13H3zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"],
    ["image", "Image", "M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6M16 8h.01"],
    ["music", "Music", "M9 17V6l11-3v11m-11 3c0 3-6 4-6 1s6-4 6-1zm11-3c0 3-6 4-6 1s6-4 6-1z"],
    ["headphones", "Audio", "M4 15v-3a8 8 0 1 1 16 0v3M4 13h4v7H6a2 2 0 0 1-2-2zm12 0h4v5a2 2 0 0 1-2 2h-2z"],
    ["screen", "Computer", "M3 4h18v13H3z m9 13v4m-4 0h8"],
    ["code", "Code", "m8 6-5 6 5 6m8-12 5 6-5 6m-3-14-2 16"],
    ["game", "Gaming", "M7 7h10c3 0 4 2 4 5l1 4c0 3-3 3-5 1l-2-2H9l-2 2c-2 2-5 2-5-1l1-4c0-3 1-5 4-5zm0 3v4m-2-2h4m6 0h.01m3-2h.01"]
  ]],
  ["Letters", [
    ["letter-a", "Letter A", "M6 19 12 5l6 14M8.5 14h7"],
    ["letter-b", "Letter B", "M7 5v14h6a3.5 3.5 0 0 0 0-7H7m0 0h5a3.5 3.5 0 0 0 0-7H7"],
    ["letter-c", "Letter C", "M18 8a6 6 0 1 0 0 8"],
    ["letter-d", "Letter D", "M7 5v14h4a7 7 0 0 0 0-14z"],
    ["letter-e", "Letter E", "M17 5H7v14h10M7 12h7"],
    ["letter-f", "Letter F", "M17 5H7v14M7 12h7"],
    ["letter-g", "Letter G", "M18 8a6 6 0 1 0 0 8v-3h-4"],
    ["letter-h", "Letter H", "M7 5v14M17 5v14M7 12h10"],
    ["letter-i", "Letter I", "M9 5h6M9 19h6M12 5v14"],
    ["letter-j", "Letter J", "M16 5v9a4 4 0 0 1-8 0"],
    ["letter-k", "Letter K", "M7 5v14M17 5 7 13.5M10.5 10.5 17 19"],
    ["letter-l", "Letter L", "M7 5v14h10"],
    ["letter-m", "Letter M", "M6 19V5l6 8 6-8v14"],
    ["letter-n", "Letter N", "M7 19V5l10 14V5"],
    ["letter-o", "Letter O", "M6 12a6 7 0 0 0 12 0 6 7 0 0 0-12 0z"],
    ["letter-p", "Letter P", "M7 19V5h5.5a3.5 3.5 0 0 1 0 7H7"],
    ["letter-q", "Letter Q", "M6 12a6 7 0 0 0 12 0 6 7 0 0 0-12 0zM14 16l4 4"],
    ["letter-r", "Letter R", "M7 19V5h5.5a3.5 3.5 0 0 1 0 7H7m5 0 5 7"],
    ["letter-s", "Letter S", "M16.5 7.5C15.5 5 7.5 5 7.5 9c0 3.5 9 2.5 9 6.5 0 4-8.5 4-9.5 1.5"],
    ["letter-t", "Letter T", "M6 5h12M12 5v14"],
    ["letter-u", "Letter U", "M7 5v8a5 5 0 0 0 10 0V5"],
    ["letter-v", "Letter V", "M6 5l6 14 6-14"],
    ["letter-w", "Letter W", "M4.5 5l3.5 14 4-10 4 10 3.5-14"],
    ["letter-x", "Letter X", "M6 5l12 14M18 5 6 19"],
    ["letter-y", "Letter Y", "M6 5l6 7 6-7M12 12v7"],
    ["letter-z", "Letter Z", "M6 5h12L6 19h12"]
  ]],
  ["Numbers", [
    ["digit-0", "Number 0", "M12 5c-3 0-4.5 3-4.5 7s1.5 7 4.5 7 4.5-3 4.5-7-1.5-7-4.5-7z"],
    ["digit-1", "Number 1", "M9 8l3-3v14M9 19h6"],
    ["digit-2", "Number 2", "M7.5 8.5a4.5 3.5 0 0 1 9 0c0 3-9 7-9 10.5h9"],
    ["digit-3", "Number 3", "M7 6h10l-5 5.5c3 0 5 1.5 5 3.5s-2 4-5 4-4-1-5-2"],
    ["digit-4", "Number 4", "M15 19V5L6 15h12"],
    ["digit-5", "Number 5", "M16.5 5H8.5l-.5 6.5c1-1 2.5-1.5 4-1.5 2.5 0 4.5 1.5 4.5 4s-2 4.5-4.5 4.5c-2 0-3.5-1-4-2"],
    ["digit-6", "Number 6", "M16 6c-5-2-8 2-8 8 0 3 1.5 5 4 5s4.5-1.5 4.5-4-1.5-4-4-4c-2 0-3.5 1-4.3 2.5"],
    ["digit-7", "Number 7", "M7 5h10l-6 14"],
    ["digit-8", "Number 8", "M12 11.5c-2 0-3.5-1.2-3.5-3s1.5-3.5 3.5-3.5 3.5 1.7 3.5 3.5-1.5 3-3.5 3zm0 0c-2.5 0-4.5 1.5-4.5 4 0 2.2 2 3.5 4.5 3.5s4.5-1.3 4.5-3.5c0-2.5-2-4-4.5-4z"],
    ["digit-9", "Number 9", "M8 18c5 2 8-2 8-8 0-3-1.5-5-4-5s-4.5 1.5-4.5 4 1.5 4 4 4c2 0 3.5-1 4.3-2.5"]
  ]]
];

const ICON_NAMES = new Map(ICON_PACK.flatMap(([, icons]) =>
  icons.map(([id, name]) => [id, name])
));

function installIconPack(definitions) {
  const markup = ICON_PACK.flatMap(([, icons]) =>
    icons.map(([id, , path]) => (
      '<symbol id="pack-' + id + '" viewBox="0 0 24 24"><path d="' + path + '"/></symbol>'
    ))
  );
  definitions.insertAdjacentHTML("beforeend", markup.join(""));
}
