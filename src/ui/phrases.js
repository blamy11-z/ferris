// Everything Ferris says that is known beforehand. scripts/clips.mjs records each sentence once, so help is spoken at once and on every device.
export const WORDS = { look: "Hold the bottle inside the frame and turn it slowly.", turn: "Keep turning.", lost: "I lost the print for a moment. Turn more slowly.", fast: "Too fast. Turn more slowly.", still: "Keep turning.", dark: "It is too dark to see the label. Move closer to a lamp.", closed: "That is one full turn. You can stop." };
// The first words when the label is not whole, and the first words of an answer.
export const PART = "This is only part of the label. Turn the bottle all the way around to get the rest.", TORN = "I could not find where the label starts again. A part may be missing or said twice.";
export const YES = "Yes, it is on this label.", NO = "I did not find it. Look at the label too, because I can misread.", UNSURE = "I did not find it. Some words are marked as not sure, so look at the label too.", MISSING = "I did not find it, but part of the label may be missing. Turn the bottle all the way around and ask again.", APART = "Not word for word. This is what the label says.";
export const NOTURN = "I do not see a bottle turning yet. Hold it inside the frame and turn it slowly in one place.";
export const SEEK = "Looking for the bottle.", GOT = "Got it. Laying the label flat.", FLAT = "Laying the label flat.";
export const TROUBLE = {
  none: ["This browser gives no camera.", "Film one slow turn with your phone and choose the video here."],
  denied: ["The camera is switched off for this page.", "Allow the camera in your browser settings, or film one slow turn with your phone and choose the video here."],
  broken: ["I could not open a camera.", "Allow the camera in your browser settings, or film one slow turn with your phone and choose the video here."],
  film: ["This video will not open.", "Try an MP4 or MOV file straight from your phone."],
  load: ["Ferris did not load completely.", "Check your connection, reload the page and try again."],
  short: ["That was too short.", "Turn the bottle all the way around, about ten seconds for one full turn."],
  nothing: ["I could not follow the label.", "Hold the bottle upright, fill about half the picture with it, and turn it slowly in one place. Clear glass with print on the inside does not work yet."],
};
// What the sample bottle says. It is recorded too, so that it starts at once. If the reading ever differs from this, the words are spoken live.
export const SAMPLE = [
  "Alder Street Pharmacy",
  "joan whitaker",
  "take 2 tablets by mouth twice daily with food",
  "sorvelin 10 milligrams tablet",
  "quantity 120, Refills 2, Filled December 2, 2026, Discard after December 2, 2027",
  "This medicine is a white, oblong tablet with a line across the middle. Store at room temperature and away from light.",
  "may cause drowsiness.",
  "use care when driving.",
  "do not take with aspirin.",
  "do not crush or chew.",
  "214 Alder street, Dayton, Ohio 4 5 4 0 2, phone 9 3 7, 5 5 5, 0 1 4 2, prescription number 4 4 7 1 9 0 2, doctor R. Pruitt",
  "0 4 4 7 1 9 0 2 6",
];
export const ALL = [...new Set([...SAMPLE, ...Object.values(WORDS), SEEK, GOT, FLAT, PART, TORN, YES, NO, UNSURE, MISSING, APART, NOTURN, ...Object.values(TROUBLE).flat()])];
