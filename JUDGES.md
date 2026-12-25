# Check Ferris in five minutes

People with low vision often cannot read a pharmacy label, and the label goes around the bottle, so one photo is not enough.
Ferris takes one slow turn in front of a camera and gives the whole label back, flat, large and spoken.

**1. Hear it (1 min).** Open [ferris-label.pages.dev](https://ferris-label.pages.dev/) with the sound on, press *Scan a bottle*, then *Try the sample bottle*. There is no sign-in. The
strip grows while the bottle turns, then the words appear and are read aloud. You should hear "take 2 tablets by mouth twice
daily with food" before the pharmacy's address, although the address is printed first.

**2. Ask it (30 s).** Type `aspirin` under *Find a word*. You should hear the whole warning: "do not take with aspirin". It is printed on the far
side of the bottle, so no picture of the front shows it.

**3. Break it (1 min).** Start the sample again and press *Stop here* halfway. Ferris should say that this is only part of the label, and mark
the words that are cut off at the edges. Or press *Use my camera* and turn nothing: after 12 seconds it says it sees no bottle turning, and
after 45 it stops and tells you what to do. It should never make up a label.

**4. Try your own (1 min).** Anything round with a paper label works: a spice jar, a vitamin bottle. Turn it slowly in one place. The words Ferris
doubts are marked and shown next to a cut-out of that line, so you can decide.

**5. Check the numbers (1 min).** `node eval/numbers.mjs` adds up the saved answers for 24 test bottles that Ferris first met after the last change to how it reads a full turn, and `npm test` fails
if the README, the page or this file says anything else. No key and no network are needed for either.

## Where it falls short

- The test films are computer-drawn. Ferris has not been measured on bottles from a real pharmacy, or by people with low vision.
- Clear glass with the print on the inside failed on 14 of 14 museum films.
- One wrong word in the test was spoken without a warning: "stopif" for "stop if". That is why the picture of the label
  stays next to the words.
