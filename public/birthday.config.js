// =====================================================================
//  ECHOES OF US — your personal settings
//  This is the ONLY file you need to edit. No rebuild needed: it is loaded at
//  runtime, so you can also edit it inside the built `dist/` folder.
//
//  PHOTOS: put your image files in the `memories/` folder next to this file
//  (public/memories/ in the project, dist/memories/ after building) and write
//  their names below, e.g. image: "memories/first-date.jpg".
//  JPG / PNG / WebP / SVG, portrait or landscape — aspect ratios are preserved.
//  The files called memory-01.svg … are labelled placeholders: replace or delete them.
// =====================================================================
window.BIRTHDAY = {
  // ---- who it's for -------------------------------------------------
  herName: "[Her name]",
  fromName: "[Your name]",
  birthdayDate: "[e.g. 14 March]",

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

  // ---- memories: one per mission (9 missions → 9 memories), in order -----
  // image   = the main photograph (shown in the reveal)
  // gallery = extra photographs for the same memory (optional, any number)
  // mission = leave "" to use the mission's own name automatically
  memories: [
    { // Mission 0 · FIRST CONTACT
      title: "The Beginning", mission: "", date: "[ADD DATE]",
      image: "memories/memory-01.svg",
      gallery: ["memories/memory-01-extra-01.svg", "memories/memory-01-extra-02.svg"],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 1 · THE LAST SPARK
      title: "Little Adventures", mission: "", date: "[ADD DATE]",
      image: "memories/memory-02.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 2 · FRAGMENTS OF YESTERDAY
      title: "[Memory 3 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-03.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 3 · THE SILENT CODE
      title: "[Memory 4 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-04.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 4 · DANCE THROUGH THE STARS
      title: "[Memory 5 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-05.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 5 · LOST IN TRANSMISSION
      title: "[Memory 6 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-06.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 6 · THE GHOST IN THE MACHINE
      title: "[Memory 7 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-07.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 7 · THE HEART OF EVERYTHING
      title: "[Memory 8 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-08.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
    { // Mission 8 · FOREVER STARTS HERE
      title: "[Memory 9 title]", mission: "", date: "[ADD DATE]",
      image: "memories/memory-09.svg", gallery: [],
      caption: "[ADD PERSONAL CAPTION]",
      message: "[ADD PERSONAL MESSAGE]",
    },
  ],

  // ---- the ending -------------------------------------------------------
  birthdayLine: "Across all the galaxies, all the stars, and all the possible universes... I'm glad I found you.",
  endingLine: "Every universe has its own story.\nThis one is my favourite.",
  finalLetter: {
    title: "Happy Birthday",
    // Use \n\n for a new paragraph.
    message: "[Write your birthday letter here.]\n\n[Second paragraph.]",
    signature: "— [Your name]",
    image: "memories/letter.svg",   // optional photo inside the letter ("" for none)
  },

  credits: "Made with love for [Her name].",
};
