// ============================================================
//  EDIT THIS FILE — all the personal stuff lives here.
// ============================================================
window.BIRTHDAY = {
  herName: "My Love",          // shown on the intro + finale
  fromName: "Me",              // your name / nickname
  playerColor: "#ff5fa2",      // her robot's accent color

  // The two robots in the story: she plays HER robot and has to reach YOUR robot.
  herRobotName: "Luna",
  myRobotName: "Bolt",

  // "easy"   = no drones, no lasers, no timers, simple tasks
  // "normal" = fewer drones, more light, relaxed timers
  // "hard"   = up to 3 drones per deck that hunt even mid-task, darkness, lasers, strict timers
  difficulty: "hard",

  // Navigation task: she must type this code on a keypad.
  // Use something only she knows (e.g. the date you met as DDMM).
  keypadCode: "1402",
  keypadHint: "Hint: the day we first met (DDMM) 💫",

  // Optional background music: drop a file in static/ and put its name here,
  // e.g. "music.mp3". Leave "" for none.
  music: "",

  // One memory unlocks per finished task, in this order (so the story stays
  // chronological no matter which task she does first). Put photos in
  // static/photos/ and reference them like "photos/1.jpg" (or leave photo "").
  memories: [
    {
      title: "The Day We Met",
      date: "14 Feb 2023",
      photo: "photos/1.jpg",
      text: "[Edit me] Write about the first time you saw her — what she wore, what you thought, the first thing she said."
    },
    {
      title: "Our First Date",
      date: "",
      photo: "photos/2.jpg",
      text: "[Edit me] Where did you go? What made you nervous? What made you laugh?"
    },
    {
      title: "That Trip",
      date: "",
      photo: "photos/3.jpg",
      text: "[Edit me] A favourite trip or adventure together."
    },
    {
      title: "Inside Joke #1",
      date: "",
      photo: "",
      text: "[Edit me] The silly thing only the two of you understand."
    },
    {
      title: "When You Had My Back",
      date: "",
      photo: "photos/5.jpg",
      text: "[Edit me] A moment she supported you and what it meant."
    },
    {
      title: "What I Love About You",
      date: "",
      photo: "photos/6.jpg",
      text: "[Edit me] A short list of things you love about her."
    }
  ],

  // Shown after all tasks are complete.
  finalTitle: "Mission Complete: Happy Birthday! 🎂",
  finalMessage:
    "[Edit me] Your birthday letter goes here. Every task you finished unlocked a piece of us — " +
    "but the best memories are the ones we haven't made yet. I love you.",
  finalPhoto: "photos/final.jpg"
};
