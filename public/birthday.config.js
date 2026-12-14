// =====================================================================
//  OPERATION: FOREVER — your personal settings
//  This is the ONLY file you need to edit. No rebuild needed: it is loaded
//  at runtime, so you can even edit it inside the built `dist/` folder.
//
//  Photos: put image files in the `photos/` folder next to this file
//  (public/photos/ in the project, dist/photos/ after building) and write
//  their file names below, e.g. photo: "photos/first-date.jpg".
//  Leave photo: "" for a text-only memory.
// =====================================================================
window.BIRTHDAY = {
  // ---- who it's for ------------------------------------------------
  herName: "[Her name]",
  fromName: "[Your name]",
  birthdayDate: "[e.g. 14 March]",

  // ---- titles --------------------------------------------------------
  gameTitle: "OPERATION: FOREVER",
  gameSubtitle: "Some memories are worth travelling across the universe for.",
  shipName: "THE LITTLE UNIVERSE",

  // ---- the two robots ------------------------------------------------
  // She plays the first one; the second one is her companion (you!).
  playerRobotName: "Luna",
  companionRobotName: "Bolt",
  playerAccentColor: "#ff6fb5",

  // ---- music (optional) ---------------------------------------------
  // The game has its own original soundtrack. To use your own songs, drop
  // audio files in the `audio/` folder and name them here, e.g. "audio/our-song.mp3".
  music: {
    menu: "",
    explore: "",
    mission: "",
    final: "",   // plays during the birthday ending — a great place for "your song"
  },

  // ---- memories ------------------------------------------------------
  // One memory unlocks per completed level (8 levels → 8 memories), in order.
  // Every field is optional except title and message.
  memories: [
    {
      title: "The Beginning",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert your first personal memory]",
    },
    {
      title: "Little Adventures",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert another special memory]",
    },
    {
      title: "[Memory 3 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 3]",
    },
    {
      title: "[Memory 4 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 4]",
    },
    {
      title: "[Memory 5 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 5]",
    },
    {
      title: "[Memory 6 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 6]",
    },
    {
      title: "[Memory 7 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 7]",
    },
    {
      title: "[Memory 8 title]",
      date: "",
      photo: "",
      caption: "",
      message: "[Insert memory 8 — the one that unlocks the Memory Core]",
    },
  ],

  // ---- the ending ----------------------------------------------------
  finalLetter: {
    title: "Happy Birthday",
    // Use \n\n for a new paragraph.
    message: "[Write your birthday letter here.]\n\n[Second paragraph.]",
    signature: "— [Your name]",
    photo: "",       // e.g. "photos/us.jpg"
  },

  // Extra photos shown in the final interactive memory collection.
  gallery: [
    // { photo: "photos/1.jpg", caption: "[caption]" },
  ],

  // Shown under the credits.
  credits: "Made with love for [Her name].",
};
