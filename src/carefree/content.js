// Words for the Carefree Ship: Bolt's tour-guide facts, photo-wall commentary, snacks, books, riddles.

export const SHIP_FACTS = [
  'Fun fact: this ship has eleven rooms and zero objectives. My kind of ship.',
  'The Greenhouse plants are named after your moods. That one is "Hungry".',
  'The Reactor runs on good vibes and one very tired hamster wheel. Don\'t tell Rio and Riri.',
  'The Grand Atrium is big enough for a dance-off. Just saying.',
  'Every corridor has a Hall of Fame. Guess who\'s in all of them?',
  'The vending machine accepts hugs as payment. I\'ve tested it. Extensively.',
  'This ship was built for exactly two passengers. And one stray space kitten, apparently.',
  'The Stargazer Dome has the best view in the galaxy. Second best, if you\'re in it.',
  'The Library has 4,000 books. 3,999 of them are about you. One is a cookbook.',
  'Every door on this ship is open. No locks, no puzzles — just us.',
  'I polished every photo frame on this ship. Twice. Okay, five times.',
  'The Music Deck floor lights up. Somebody (me) may have installed it for a dance emergency.',
  'There are four arcade cabinets — one in each corner. Collect all the high scores!',
  'The Cozy Quarters beds are extra soft. For naps. Important naps.',
  'Sometimes the ship does random things. Don\'t worry — it\'s a feel-good ship. Nothing bad happens here.',
  'Captain\'s log: today was a good day. (Every day with you is.)',
];

export const HER_LINES = [
  'This one? Pure main-character energy.',
  'He clicked this one. I can tell — it\'s the photo of someone who was smiling behind the camera.',
  'Look at that face. The camera is lucky.',
  'I\'d put this one in a museum. Oh wait — I just did.',
  'If this photo had a soundtrack, it would be very, very good.',
  'Certified Psyduck. Approved. Framed. Treasured.',
  'Some people take photos. Some people ARE the photo.',
  'I zoomed in at 400%. Still perfect. My sensors are not broken, it\'s just you.',
];

export const US_LINES = [
  'One of your favourites. I can see why — look how happy you two are.',
  'The two of you, again. My favourite plot twist.',
  'This one lives on the main screen of my heart-drive.',
  'Proof that the best things come in pairs. Like us. Like you two.',
  'Some photos are worth a thousand words. This one is worth a thousand "aww"s.',
];

export const MEMORY_INTRO = ['Ooh, this one\'s from a memory!', 'I remember this one.', 'From the Memory Archive:', 'A memory, framed:'];

export const SNACKS = [
  ['a cosmic cookie', 'Crumbs in zero gravity. Bold choice.'],
  ['a bag of star-shaped chips', 'Crunchy. Salty. Slightly radioactive. Kidding!'],
  ['a strawberry milkshake', 'Extra strawberries. The machine knows you.'],
  ['a moon cheese cube', 'The moon IS made of cheese. I\'ve been lied to by science.'],
  ['a Psyduck-shaped jelly', 'It looks confused. It\'s perfect.'],
  ['a cup of hot chocolate', 'With marshmallows. I counted: 27. For the 27th.'],
  ['a slice of birthday cake', 'Wait — why does the machine have birthday cake? …Suspicious.'],
  ['a cup of chai', 'Ginger, a little sugar, a lot of love.'],
];

export const BOOKS = [
  ['"The Hitchhiker\'s Guide to Being Adorable"', 'Chapter one is just a photo of you.'],
  ['"Psychology of Robots, Volume 1"', 'Robots get attached easily. Especially to one specific person.'],
  ['"How to Win at Ludo Against a Robot"', 'Step 1: be you. Step 2: there is no step 2.'],
  ['"Space Recipes for Beginners"', 'Everything is either floating or on fire.'],
  ['"A Brief History of Us"', 'It isn\'t brief. It\'s still being written.'],
  ['"Hamster Care in Zero Gravity"', 'Rio and Riri recommend more snacks.'],
  ['"1001 Ways to Say I Love You (in Beeps)"', 'Beep. Beep-beep. Bwoop. (Page 1 of 1001.)'],
];

export const RIDDLES = [
  { q: 'What has keys but can\'t open locks?', a: ['A piano', 'A map', 'A robot', 'A door'], ok: 0 },
  { q: 'What gets wetter the more it dries?', a: ['A towel', 'A cloud', 'The ocean', 'Bolt'], ok: 0 },
  { q: 'What has a heart that doesn\'t beat?', a: ['An artichoke', 'A robot', 'A star', 'A clock'], ok: 0 },
  { q: 'I follow you all day but vanish in the dark. What am I?', a: ['Your shadow', 'Bolt', 'A cat', 'The moon'], ok: 0 },
  { q: 'What can travel around the world while staying in a corner?', a: ['A stamp', 'A spaceship', 'A rumour', 'A spider'], ok: 0 },
  { q: 'The more you take, the more you leave behind. What are they?', a: ['Footsteps', 'Photos', 'Cookies', 'Breaths'], ok: 0 },
  { q: 'What belongs to you but others use it more than you?', a: ['Your name', 'Your phone', 'Your charger', 'Your snacks'], ok: 0 },
];

export const NAP_LINES = ['Zzz… *Bolt hums a tiny lullaby*', 'Zzz… you\'re dreaming about stars. Or snacks. Probably snacks.', 'Zzz… *Bolt guards the door with great seriousness*'];
export const PIANO_TUNES = [[60, 64, 67, 72, 67, 64, 60], [67, 65, 64, 62, 60, 62, 64], [60, 60, 67, 67, 69, 69, 67]];

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** every photo with a line Bolt can say about it */
export function photoPool(cfg) {
  const pool = [];
  cfg.memories.forEach((m) => m.photos.forEach((src) => pool.push({ src, kind: 'memory', title: m.title, line: `${pick(MEMORY_INTRO)} "${m.title}". ${m.caption || ''}`.trim() })));
  (cfg.herGallery || []).forEach((p) => pool.push({ src: p.src, kind: 'her', title: 'Through My Eyes', caption: p.caption, line: p.caption || pick(HER_LINES) }));
  (cfg.ourFavourites || []).forEach((p) => pool.push({ src: p.src, kind: 'us', title: 'Our favourites', caption: p.caption, line: p.caption || pick(US_LINES) }));
  return pool;
}

/** hang 1-3 random photos on each wall, no photo twice */
export function hangPhotos(exhibits, pool) {
  const deck = shuffle(pool.slice());
  return exhibits.map((e) => {
    const max = e.span < 150 ? 1 : e.span < 240 ? 2 : 3;
    const n = Math.min(deck.length, 1 + Math.floor(Math.random() * max));
    return { ...e, photos: deck.splice(0, n) };
  });
}

export { shuffle, pick };

// ---- more things to do on the Carefree Ship
export const CONSTELLATIONS = [
  ['The Psyduck', 'Seven stars in a confused little cluster. Holding its head. Adorable.'],
  ['The Two Robots', 'One bright star, one smaller one right next to it. Always next to it.'],
  ['The Hamster Wheel', 'A perfect ring of stars. Rio would approve.'],
  ['The Cup of Chai', 'You can even see the steam if you squint.'],
  ['The Diwali Lamp', 'It flickers. Or maybe that\'s just my eyes going heart-shaped.'],
  ['The Long Walk', 'A trail of stars that never seems to end. Just like that walk.'],
  ['The Big Hug', 'Two clusters leaning into each other. Very scientific.'],
  ['The Stolen Glasses', 'Two round stars, perfectly placed. Looks good on you.'],
];
export const WISHES = [
  'The coin sparkles as it sinks. Bolt says: "Wish granted. Probably. I put in a good word."',
  'Plink! A tiny rainbow appears over the water.',
  'The fountain hums a little birthday tune. Suspicious.',
  'The coin lands heads-up. That means it comes true twice.',
  'Bolt tosses one too. He won\'t say what he wished for. (It was you.)',
];
export const DISH_PARTS = [
  ['Galaxy', 'Moon-dust', 'Spicy', 'Cheesy', 'Birthday', 'Midnight', 'Zero-gravity', 'Extra-crispy'],
  ['Maggi', 'momos', 'pancakes', 'pasta', 'biryani', 'pani puri', 'grilled cheese', 'noodles'],
  ['with a heart-shaped egg', 'with extra cheese', 'with a side of stardust', 'that floated away', 'with way too much chilli', 'shaped like Bolt', 'with sprinkles (why?)', 'with love (secret ingredient)'],
];
export const FORTUNES = [
  'You will laugh so hard today that you snort. Bolt will pretend not to hear.',
  'A small robot thinks you are the best thing in the universe. He is correct.',
  'Good things are coming. One of them is cake.',
  'Your next adventure is closer than you think. Probably a café.',
  'Someone is thinking about you right now. (Hint: he made this game.)',
  'Lucky numbers: 8, 9, 27, 12.',
  'Today you will steal someone\'s glasses. Destiny.',
  'You are the plot twist that made the story good.',
];
export const PLUSHIES = ['a Psyduck plushie', 'a tiny Bolt plushie', 'a Rio hamster plushie', 'a Riri hamster plushie', 'a star-shaped pillow', 'a fluffy space kitten', 'a little Luna keychain', 'a heart balloon'];
export const PILLOW_LINES = ['Pillow fight! Bolt is losing very badly.', 'FEATHERS EVERYWHERE. Totally worth it.', 'Bolt surrenders! (He was never going to win.)'];
export const HAMSTER_LINES = ['Rio and Riri are stuffing their cheeks. Chubby little astronauts.', 'Riri says thank you. Rio is too busy eating to say anything.', 'Nom nom nom. Best hamster parents ever.'];
