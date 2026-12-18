// =====================================================================
//  ECHOES OF US — your personal settings
//  This is the ONLY file you need to edit. No rebuild needed: it is loaded at
//  runtime, so you can also edit it inside the built `dist/` folder.
//
//  PHOTOS: put your image files in the `memories/` folder next to this file
//  (public/memories/ in the project, dist/memories/ after building) and write
//  their names below, e.g. image: "memories/first-date.jpg".
//  JPG / PNG / WebP, portrait or landscape — aspect ratios are preserved.
//  Gallery captions live in a separate file: gallery.config.js
// =====================================================================
window.BIRTHDAY = {
  // ---- who it's for -------------------------------------------------
  herName: "Tsunami",
  fromName: "Ritabrata",
  birthdayDate: "27th December",

  // ---- titles ---------------------------------------------------------
  gameTitle: "ECHOES OF US",
  gameSubtitle: "A JOURNEY THROUGH OUR UNIVERSE",
  tagline: "Somewhere among the stars, every memory finds its way home.",
  shipName: "THE LITTLE UNIVERSE",

  // ---- the two robots -------------------------------------------------
  // She plays the first one; the second one is her companion.
  playerRobotName: "Luna",
  companionRobotName: "Bolt",
  playerAccentColor: "#ff6fb5",

  // ---- music (optional) ----------------------------------------------
  // The game has its own original soundtrack. To use your own songs, put audio
  // files in the `audio/` folder and name them here, e.g. "audio/our-song.mp3".
  music: { menu: "", explore: "", mission: "", final: "" },

  // ---- memories: 13 of them, in order (0 … 12) -------------------------
  // Each mission restores one or more memories:
  //   Mission 0 → 0 · 1 → 1 · 2 → 2 · 3 → 3 · 4 → 4, 5 · 5 → 6 · 6 → 7 · 7 → 8, 9, 10 · 8 → 11, 12
  // photos  = the photographs for that memory (first one is the main photo;
  //           the rest appear in its carousel). Files live in memories/.
  // date    = small line under the title ("" = hide)
  // caption = one-line description · message = a longer note ("" = hide)
  // mission = leave "" to use the mission's own name automatically
  memories: [
    { // 0 · Mission 0 · FIRST CONTACT
      title: "Where It All Began", mission: "", date: "Diwali 2025",
      photos: ["memories/0.1.jpg", "memories/0.2.jpg"],
      caption: "Diwali 2025 — the night we first met.",
      message: "",
    },
    { // 1 · Mission 1 · THE LAST SPARK
      title: "Our First Holi", mission: "", date: "Holi 2026",
      photos: ["memories/1.2.jpg"],
      caption: "Our first Holi together.",
      message: "",
    },
    { // 2 · Mission 2 · FRAGMENTS OF YESTERDAY
      title: "The First Date", mission: "", date: "",
      photos: ["memories/2.jpg"],
      caption: "Our first official date.",
      message: "",
    },
    { // 3 · Mission 3 · THE SILENT CODE
      title: "Our First Trip", mission: "", date: "",
      photos: ["memories/3.1.jpg", "memories/3.2.jpg"],
      caption: "Our first trip together.",
      message: "",
    },
    { // 4 · Mission 4 · DANCE THROUGH THE STARS
      title: "Home, Together", mission: "", date: "",
      photos: ["memories/4.jpg"],
      caption: "Having fun while living together — the start of our little home.",
      message: "",
    },
    { // 5 · Mission 4 · DANCE THROUGH THE STARS
      title: "Midnight Drives", mission: "", date: "",
      photos: ["memories/5.1.jpg", "memories/5.2.jpg"],
      caption: "Random evenings and late-night drives.",
      message: "",
    },
    { // 6 · Mission 5 · LOST IN TRANSMISSION
      title: "Durga Pujo", mission: "", date: "Durga Pujo 2026",
      photos: ["memories/6.jpg"],
      caption: "Durga Pujo 2026.",
      message: "",
    },
    { // 7 · Mission 6 · THE GHOST IN THE MACHINE
      title: "Your Favourite Festival", mission: "", date: "Diwali 2026",
      photos: ["memories/7.1.jpg", "memories/7.2.jpg"],
      caption: "Diwali 2026 — your favourite festival.",
      message: "",
    },
    { // 8 · Mission 7 · THE HEART OF EVERYTHING
      title: "A New City", mission: "", date: "",
      photos: ["memories/8.1.jpg", "memories/8.2.jpg", "memories/8.3.jpg", "memories/8.4.jpg", "memories/8.5.jpg"],
      caption: "Our first time in a different city, exploring it together.",
      message: "",
    },
    { // 9 · Mission 7 · THE HEART OF EVERYTHING
      title: "A Date Far From Home", mission: "", date: "",
      photos: ["memories/9.1.jpg", "memories/9.2.jpg", "memories/9.3.jpg"],
      caption: "A date in a different city.",
      message: "",
    },
    { // 10 · Mission 7 · THE HEART OF EVERYTHING
      title: "Charminar", mission: "", date: "",
      photos: ["memories/10.1.jpg", "memories/10.2.jpg", "memories/10.3.jpg"],
      caption: "Visiting Charminar.",
      message: "",
    },
    { // 11 · Mission 8 · FOREVER STARTS HERE
      title: "Your World, My World", mission: "", date: "",
      photos: ["memories/11.1.jpg"],
      caption: "You took me to a psychology event — your world — and the tech guy loved every minute.",
      message: "",
    },
    { // 12 · Mission 8 · FOREVER STARTS HERE
      title: "Rio & Riri", mission: "", date: "",
      photos: ["memories/12.1.jpg", "memories/12.2.jpg", "memories/12.3.jpg"],
      caption: "Our first pets: Rio and Riri, our hamsters.",
      message: "",
    },
  ],

  // ---- the ending -------------------------------------------------------
  birthdayLine: "Across all the galaxies, all the stars, and all the possible universes... I'm glad I found you.",
  endingLine: "Every universe has its own story.\nThis one is my favourite.",
  finalLetter: {
    title: "Happy Birthday, my Psyduck",
    // Use \n\n for a new paragraph.
    message: "[Write your birthday letter here.]\n\n[Second paragraph.]",
    signature: "— Ritabrata",
    image: "memories/F-0.jpg",   // optional photo inside the letter ("" for none)
  },

  credits: "Made by Ritabrata, for Tsunami — my Psyduck.",

  // ---- THE CAREFREE SHIP (main menu) ----------------------------------------
  // A bigger ship with no missions: games, photo walls, random fun. Its only lock is a
  // 4x4 photo puzzle (made from one of the "ours" photos in gallery.config.js), every visit.
  // Set askDate to true to also ask this date question first.
  carefree: {
    askDate: false,
    question: "The date we can consider the start of our romantic relationship?",
    hint: "The day we first got intimate",
    answer: "08/09/2026",          // DD/MM/YYYY
  },
};
