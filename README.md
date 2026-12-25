# Ferris

Turn a pill bottle once in front of a camera. Ferris lays the whole label out flat, in large print, and reads it aloud.

A pharmacy label goes around the bottle, so no single photo shows all of it, and the warnings get some of the smallest print. In a
[study of 156 people aged 65 and over with low vision](https://pmc.ncbi.nlm.nih.gov/articles/PMC3404330/), 97% had difficulty reading
their medication labels, even though 80% used an optical aid.

![The first screen: a pill bottle whose label has come off in one long flat strip](media/first-screen.jpg)

## Try it

[Watch the two-minute demo](https://youtu.be/hiUBp_IRzjQ), or do it yourself:

Open **[ferris-label.pages.dev](https://ferris-label.pages.dev/)**, press **Scan a bottle**, then **Try the sample bottle**. No camera is
needed. The sample is a drawn film of an invented prescription. I drew several and kept one that reads without a doubt, so it is not part
of the test below. With a real bottle: stand it upright, fill about half the picture with it and turn it slowly in one place.

Everything runs in the browser. No picture, word or number leaves the device, and there is no account and no server. On a computer,
reading your own bottle aloud downloads a voice of about 120 MB once, from this same site. A phone uses its own voice.

```
npm install
npm run dev      # the page (the first run fetches the voice model and checks its SHA-256)
npm test         # the tests
npm run build    # the finished site in dist/
```

## How it works

1. **Find the bottle.** Whatever changes from picture to picture is the label. The room is not (`src/core/unroll.js`).
2. **Measure it.** The width of the bottle and its distance from the camera decide how print slides across the picture as it
   turns. Ferris tries values until the slide it predicts is the slide it sees.
3. **Follow the turn.** Every picture is matched against the strip so far, which gives its angle, its height and its lean
   (`src/core/follow.js`).
4. **Lay it flat.** Each spot of the label is taken from the pictures that saw it from straight ahead. Glare stays still while
   the label moves, so another picture has the same spot without it (`src/core/strip.js`).
5. **Check the circle.** When the first print comes around again, the turn must measure 360 degrees. If it does not, the bottle
   was measured wrong and the last two steps run again.
6. **Cut it** where the paper ends (`src/core/cut.js`).
7. **Read it twice.** Tesseract reads the strip and then every part of it on its own. A word is trusted when both readings
   agree. A number has to pass a stricter test. Everything else is marked "not sure", on the screen and in the voice. Rows of
   letters that no word has covered are read once more, because Tesseract can drop half of a warning. A digit that was passed
   over is read alone, because it can be the dose, and it always counts as "not sure" (`src/core/read.js`).
8. **Say it.** "10 MG" is said as "10 milligrams" and "Rx 4471902" digit by digit. The names and how to take the medicine
   come first, the address and the numbers last, and a warning printed on two lines is said in one breath (`src/core/spoken.js`). The
   sentences Ferris knows beforehand are recordings, so help comes at once (`src/ui/voice.js`).

Steps 1 to 6 and all of the logic around the reader were written for this project, in plain JavaScript without a vision library.

## Tests

<!-- numbers -->
| 24 drawn bottles Ferris had never seen | Words read correctly | |
|---|---|---|
| The best single still of each film | 572 of 1,404 | 40.7% |
| 12 stills all the way around, read one by one | 1,170 of 1,404 | 83.3% |
| **One turn, laid flat by Ferris** | 1,393 of 1,404 | 99.2% |

Ferris spoke 1,400 words from these labels and marked 28 of them as unsure. 6 were wrong: 5 of those were marked, 1 was not. Of the 270 numbers, 5 came out wrong or not at all.
On 24 earlier bottles with print half that size, which I had also used for tuning, it read 1,426 of 1,572 words (90.7%).
<!-- /numbers -->

The films are drawn by `eval/make_vials.py`, with shake, glare, noise and an unknown distance to the camera, and print in the
[average sizes measured on 85 real pharmacy labels](https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/412983).
The stills come from the same films and go through the same text reader, so a sharper photo could do better than they do here.
For the last row, and for the small print, every film was given to the finished page in Chrome, the way a person would do it (`eval/page.mjs`).

Ferris first met the 8 labels in this table after the last change to how it reads a full turn, 3 films of each. Five sets of 24 before them were meant to be this
test. I fixed what each set showed me, so none of the five counts any more:

- The third came out at 1,368 of 1,389 words, and where the typeface draws a 1 as a plain stroke, "take 1 tablet" was read as
  "take tablet" without a warning (`results/vials-earlier-set.json`).
- The fourth came out at 1,408 of 1,410 when a script took the films from the disk (`results/vials-earlier-direct.json`), and at 1,379 on the page
  (`results/vials-earlier-page.json`). The page had stopped filming one bottle too early, before the label had come all the way around.
- The fifth came out at 1,361 of 1,395 on the page (`results/vials-earlier-fifth.json`). Chrome shows these films in slightly different colors than
  my script did, so Ferris took yellow and red stickers for amber plastic and cut them short, and six wrong words had no warning. Now it
  measures every color against the white of the paper.

Before the sixth set I also changed how words are counted: a line with wide gaps that comes out in two or three pieces now counts as read.
The older sets are counted again that way here. Before, the third, fourth and fifth stood at 1,361, 1,405 and 1,337. The run of the fourth
set on the page kept no text, so its 1,379 is still the older count.

After the sixth set I changed one thing in how the page takes pictures from a film. When the browser is late with a picture of the film, the page now waits for the new one and no longer
takes the last one twice. The numbers above are from before that change. I then gave the same 24 films to
the changed page as a check, and every count came out the same. Everything else that changed since then is on the page around it: the search, the
sample, the messages, the drawings and what you see when you stop early. The code that unrolls and reads a label (`src/core`) has not changed.

Some films were not mine. I tried 11 from YouTube, ten of drink cans and an animated one of a jar of capsules. 10 labels came out whole. On
one can Ferris said that part of the label was missing (`results/youtube.json` has the video ids). These films also showed me several faults, which I fixed,
so they are a check and not a blind test. Nobody has typed out what is printed on those cans, so there is no score for the words.

`node eval/numbers.mjs` adds the table up again from `results/`. The raw answer for every bottle is in there.
`read.json`, `fresh.json`, `words.json` and `vials.json` in the same folder are from older versions of Ferris, mostly on drawn cans. Nothing here uses them.
The script also counts the printed numbers that came out wrong or not at all, because a lost "1" is worse than a lost "room". The count is strict:
when a line comes out in two pieces and one of them has a mistake, the right words of the shorter piece count as lost too.

## What it cannot do

- Clear glass with the print on the inside. It failed on all 14 museum films I tried, from the
  [ReVILE](https://doi.org/10.5281/zenodo.3727644) collection, because the far side shows through and moves the other way.
  Each time the page said "I could not follow the label" (`results/museum.json`).
- Boxes, tubes, blister packs and handwriting.
- Languages other than English.
- Medical advice. It is not a medical device, and it can misread. Check every number
  against the picture of the label, and ask a pharmacist before changing anything.

## Others who worked on this

Flattening a label from a turning object is not a new idea. I found these while working and did not use their code:
[spin-scan](https://github.com/adamplabarge/spin-scan), [ProofRead](https://github.com/shoyu-ramen/ProofRead),
[Bottle-OCR](https://github.com/12buntu/Bottle-OCR), [cylinder-camera](https://github.com/tylevnovik/cylinder-camera),
[LabelUnwrapper](https://github.com/marurup/LabelUnwrapper). [ScripTalk](https://www.envisionamerica.com/scriptalk) puts a
talking tag on the bottle, but the pharmacy has to do it. What I have not found elsewhere is the whole thing in one web page,
on the device, that says which words it is not sure of.

## Built with

- [Tesseract.js](https://github.com/naptha/tesseract.js) and its English data (Apache-2.0), served from this site
- [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) (Apache-2.0), the voice, an AI speech model, run with
  [kokoro-js](https://github.com/hexgrad/kokoro), [Transformers.js](https://github.com/huggingface/transformers.js) (both
  Apache-2.0) and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT)
- [phonemizer](https://github.com/xenova/phonemizer.js) (Apache-2.0), which contains [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0)
- [Vite](https://vite.dev) (MIT)
- Atkinson Hyperlegible Next, a typeface the Braille Institute made for people with low vision, and Arimo (both SIL OFL 1.1)
- [three.js](https://threejs.org), three-gpu-pathtracer and three-mesh-bvh (MIT), to draw the bottle on the page once, in advance
- Claude, an AI assistant, was used to write code, copy and tests

The patient, the medicine and the pharmacy on the sample label are invented.

## License

MIT
