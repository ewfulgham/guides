// The guide list, used by Home (one block each) and the admin page (one checkbox each).
// To add a guide, add one entry here. href is where the guide lives.
const GUIDES = [
  {
    title: "The Legend of Zelda: Ocarina of Time Switch 2 Edition",
    blurb: "100% checklist and walkthrough for the Nintendo Switch 2 Edition. Works offline.",
    href: "/oot-guide/",
    icon: "oot-guide/icon-192.png",
    summaryKey: "oot-remake-100-summary", // where the guide saves { done, total, pct }
    saveKey: "oot-remake-100-v1", // where the guide saves its ticks on this device
    syncKey: "oot", // its name in the database: users/<account id>/<syncKey>/items (also its name in the saved card order)
    color: "#e2bd4f"
  },
  {
    title: "Echoes of Wisdom",
    blurb: "100% checklist and walkthrough for The Legend of Zelda: Echoes of Wisdom (Switch and Switch 2). Works offline.",
    href: "/eow-guide/",
    icon: "eow-guide/icon-192.png",
    summaryKey: "eow-100-summary",
    saveKey: "eow-100-v1",
    syncKey: "eow",
    color: "#5fd8c6"
  },
  {
    title: "Pokemon FireRed",
    blurb: "100% checklist and walkthrough for Pokemon FireRed on Nintendo Switch (runs on Switch 2 too). Works offline.",
    href: "/firered-guide/",
    icon: "firered-guide/icon-192.png",
    summaryKey: "firered-100-summary",
    saveKey: "firered-100-v1",
    syncKey: "firered",
    color: "#ff8a5c"
  },
  {
    title: "Breath of the Wild",
    blurb: "100% checklist and walkthrough for The Legend of Zelda: Breath of the Wild with the Expansion Pass. Works offline.",
    href: "/botw-guide/",
    icon: "botw-guide/icon-192.png",
    summaryKey: "botw-100-summary",
    saveKey: "botw-100-v1",
    syncKey: "botw",
    color: "#4fd1ff"
  },
  {
    title: "Tears of the Kingdom",
    blurb: "100% checklist and walkthrough for The Legend of Zelda: Tears of the Kingdom (Switch and Switch 2). Works offline.",
    href: "/totk-guide/",
    icon: "totk-guide/icon-192.png",
    summaryKey: "totk-100-summary",
    saveKey: "totk-100-v1",
    syncKey: "totk",
    color: "#93e667"
  },
  {
    title: "Pokemon LeafGreen",
    blurb: "100% checklist and walkthrough for Pokemon LeafGreen on Nintendo Switch (runs on Switch 2 too). Works offline.",
    href: "/leafgreen-guide/",
    icon: "leafgreen-guide/icon-192.png",
    summaryKey: "leafgreen-100-summary",
    saveKey: "leafgreen-100-v1",
    syncKey: "leafgreen",
    color: "#4cd98a"
  }
];
