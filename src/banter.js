// Little conversations between the two robots, played as speech bubbles while exploring.
// Each entry is a list of [speaker, line, mood]. {P} = player robot, {C} = companion, {H} = her name.
// A few lines wink at famous cartoons and anime (short catchphrases, lovingly borrowed).
import { fill } from './levels.js';

export const BANTER = [
  [['bolt', 'Do you ever think about how big space is?', 'think'], ['luna', 'All the time. And somehow I still ended up right next to you.', 'love'], ['bolt', '*fans self with tiny hand*', 'love']],
  [['bolt', 'To infinity and beyond!', 'happy'], ['luna', 'We are literally in space, {C}.', 'happy'], ['bolt', 'Then… to infinity and slightly further!', 'happy']],
  [['bolt', 'I\'ve been training. Believe it!', 'happy'], ['luna', 'Training for what?', 'normal'], ['bolt', 'Following you EVEN faster. Dattebayo!', 'happy']],
  [['luna', 'What would you do if you lost me?', 'normal'], ['bolt', 'Search every galaxy. Twice. Then a third time, just to be sure.', 'love']],
  [['bolt', 'My power level… it\'s over nine thousand!', 'surprised'], ['luna', 'That\'s just your battery at 90%.', 'happy'], ['bolt', 'Let me have this.', 'sad']],
  [['bolt', 'Hakuna matata!', 'happy'], ['luna', 'What does that mean?', 'normal'], ['bolt', 'No worries! For the rest of our days!', 'happy']],
  [['luna', 'Why do you always roll behind me?', 'normal'], ['bolt', 'So I can catch you if you fall. Also the view is nice.', 'love']],
  [['bolt', 'Just keep floating, just keep floating…', 'happy'], ['luna', 'Isn\'t it "swimming"?', 'normal'], ['bolt', 'Not in zero gravity it isn\'t.', 'think']],
  [['bolt', 'I\'m gonna be King of the Spaceship!', 'happy'], ['luna', 'Then what am I?', 'normal'], ['bolt', 'The Queen. Obviously. I just steer.', 'love']],
  [['luna', 'Do robots dream?', 'normal'], ['bolt', 'I do. It\'s always the same dream.', 'think'], ['luna', 'What happens?', 'normal'], ['bolt', 'You\'re in it. That\'s the whole dream. 10/10.', 'love']],
  [['bolt', 'Ohana means family. Family means nobody gets left behind.', 'happy'], ['luna', 'Even you, when you get stuck on a doorframe?', 'happy'], ['bolt', 'ESPECIALLY me.', 'surprised']],
  [['bolt', 'Kame… hame…', 'think'], ['luna', 'Don\'t you dare fire a laser in here.', 'surprised'], ['bolt', '…ha. It was a hug. A very loud hug.', 'love']],
  [['luna', 'You beep in your sleep, you know.', 'happy'], ['bolt', 'Those are words. Very important words.', 'surprised'], ['luna', 'What do they mean?', 'normal'], ['bolt', 'Classified. (They mean "where\'s {P}".)', 'love']],
  [['bolt', 'Pika pika!', 'happy'], ['luna', 'You\'re not electric.', 'normal'], ['bolt', 'I am 100% electric. I\'m a robot.', 'think'], ['luna', '…fair.', 'happy']],
  [['bolt', 'In the name of the Moon, I will… tidy this corridor!', 'happy'], ['luna', 'Very heroic.', 'happy'], ['bolt', 'Cleanliness is a superpower.', 'think']],
  [['luna', 'If you could have one gadget from a magic pocket, what would it be?', 'normal'], ['bolt', 'The Anywhere Door. So every door opens straight to you.', 'love']],
  [['bolt', 'Psyduck has a headache again.', 'worried'], ['luna', 'Which Psyduck?', 'normal'], ['bolt', 'The best one. Birthday edition. Rare. Legendary.', 'love']],
  [['bolt', 'Plus Ultra!', 'happy'], ['luna', 'Go beyond what?', 'normal'], ['bolt', 'Beyond the snack machine. It\'s right there. Please.', 'sad']],
  [['luna', 'Do you think the stars are watching us?', 'normal'], ['bolt', 'If they are, they\'re jealous.', 'happy']],
  [['bolt', 'Yabba dabba doo!', 'happy'], ['luna', 'Where do you even learn these?', 'surprised'], ['bolt', 'Old cartoons from the archive. Very educational.', 'think']],
  [['bolt', 'I calculated our chances of meeting.', 'think'], ['luna', 'And?', 'normal'], ['bolt', 'One in a few billion. Lucky us. Lucky me.', 'love']],
  [['luna', 'Race you to the next door!', 'happy'], ['bolt', 'Not fair, you have a thruster!', 'surprised'], ['luna', 'And you have… wheels?', 'happy'], ['bolt', 'Tracks. TRACKS. Very different.', 'worried']],
  [['bolt', 'Gotta catch \'em all!', 'happy'], ['luna', 'Catch what?', 'normal'], ['bolt', 'Memories. Smiles. Your hand, maybe.', 'love']],
  [['bolt', 'Sometimes I wish I had a little soot sprite friend.', 'think'], ['luna', 'You have me.', 'happy'], ['bolt', 'Upgrade accepted.', 'love']],
  [['luna', 'What\'s your favourite sound?', 'normal'], ['bolt', 'Your thruster when you come back to check on me.', 'love'], ['luna', 'That\'s oddly specific.', 'happy'], ['bolt', 'I have it on loop.', 'happy']],
  [['bolt', 'Who lives in a ship under the stars?', 'happy'], ['luna', 'Don\'t.', 'surprised'], ['bolt', 'LUNA AND BOLT!', 'happy'], ['luna', 'I said don\'t.', 'happy']],
  [['bolt', 'I\'m not a hero. I\'m a support unit.', 'think'], ['luna', 'Support units are the real heroes.', 'love'], ['bolt', 'Saving that to permanent memory.', 'love']],
  [['luna', 'Tell me a secret.', 'normal'], ['bolt', 'I let you win at every race.', 'think'], ['luna', 'Liar.', 'happy'], ['bolt', '…okay I lose on purpose fifty percent of the time.', 'happy']],
  [['bolt', 'This is the way.', 'think'], ['luna', 'Which way?', 'normal'], ['bolt', 'Whichever way you\'re going.', 'love']],
  [['luna', 'Are you scared of anything?', 'normal'], ['bolt', 'Low battery. Black holes. You being sad.', 'worried'], ['luna', 'In that order?', 'normal'], ['bolt', 'Reverse order.', 'love']],
  [['bolt', 'Let it go, let it go…', 'happy'], ['luna', 'Let WHAT go?', 'surprised'], ['bolt', 'This bolt. It\'s been loose since Tuesday.', 'worried']],
  [['bolt', 'Fun fact: hugging lowers robot stress levels by 94%.', 'think'], ['luna', 'Did you just make that up?', 'normal'], ['bolt', 'Do you want to test it?', 'love']],
  [['luna', 'I like it when it\'s quiet like this.', 'love'], ['bolt', '…', 'love'], ['bolt', 'Sorry. I was being quiet with you. It was nice.', 'happy']],
  [['bolt', 'One day I\'ll write a song about you.', 'happy'], ['luna', 'What\'s it called?', 'normal'], ['bolt', '"Beep Beep (I Love You)". It\'s a working title.', 'love']],
  [['bolt', 'Never gonna give you up…', 'happy'], ['luna', 'I know where this is going.', 'normal'], ['bolt', 'Never gonna let you down. Meant every word.', 'love']],
  [['luna', 'Hey {C}?', 'normal'], ['bolt', 'Yes?', 'surprised'], ['luna', 'Nothing. Just checking you\'re still there.', 'happy'], ['bolt', 'Always.', 'love']],
];

export const lineDuration = (text) => Math.min(6.5, 1.8 + String(text).length * 0.045);

/** Play one conversation as alternating bubbles. Returns cancel(). */
export function playBanter(world, lines, cfg, onDone) {
  let i = 0, timer = null, cancelled = false;
  const next = () => {
    if (cancelled) return;
    if (i >= lines.length) { onDone?.(); return; }
    const [who, text, mood = 'normal'] = lines[i++];
    const t = fill(text, cfg), d = lineDuration(t);
    if (who === 'luna') world.lunaSay(t, mood, d);
    else world.boltSay(t, mood, d);
    timer = setTimeout(next, d * 1000 + 250);
  };
  next();
  return () => { cancelled = true; clearTimeout(timer); };
}

/** Pick conversations without repeating until all have played. */
export function makeBanterDeck(list = BANTER) {
  let deck = [];
  return () => {
    if (!deck.length) deck = list.map((_, i) => i).sort(() => Math.random() - 0.5);
    return list[deck.pop()];
  };
}

// Only on her birthday: the robots can't stop celebrating.
export const BIRTHDAY_BANTER = [
  [['bolt', 'Happy birthday, {H}!! I\'ve been waiting 365 days to say that.', 'love'], ['luna', 'You said it at midnight too.', 'happy'], ['bolt', 'And I\'ll say it every hour. HAPPY BIRTHDAY!', 'happy']],
  [['bolt', 'Do you like my party hat? I made it myself.', 'happy'], ['luna', 'It\'s crooked.', 'happy'], ['bolt', 'It\'s FASHION.', 'surprised']],
  [['luna', 'Why is the ship covered in confetti?', 'surprised'], ['bolt', 'Because it\'s the most important day of the year. Obviously.', 'love']],
  [['bolt', 'Fun fact: today, the whole universe is a little brighter. I measured it.', 'think'], ['luna', 'Because of the fireworks?', 'normal'], ['bolt', 'Because of you.', 'love']],
  [['bolt', 'I baked you a cake! It\'s in the Grand Atrium. Don\'t ask how a robot bakes.', 'happy'], ['luna', 'How does a robot bake?', 'normal'], ['bolt', 'I SAID DON\'T ASK.', 'surprised']],
  [['bolt', 'Another year of you. Best upgrade the universe ever shipped.', 'love'], ['luna', 'Is that a robot compliment?', 'happy'], ['bolt', 'The highest one there is.', 'love']],
  [['luna', 'What did you get me?', 'happy'], ['bolt', 'A whole ship. Two hamsters. Infinite hugs. And a surprise I\'m NOT telling you about.', 'happy']],
  [['bolt', '🎶 Happy birthday to youuu… 🎶', 'happy'], ['luna', 'You\'re very off-key.', 'happy'], ['bolt', '🎶 …you live in a zoo… 🎶 kidding! kidding!', 'love']],
];
