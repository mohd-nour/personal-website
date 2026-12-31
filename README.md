# Personal website

My personal site: career, skills, software and engineering projects on one page, drawn in about 7,400 dots that rearrange themselves from one scene to the next.

**Live:** [mohd-nour.github.io/personal-website](https://mohd-nour.github.io/personal-website/)

## How it works

Plain HTML, CSS and JavaScript. No framework and no build step.

- Each picture is a list of dots with a position and a size. Some pictures also have a function that moves their dots over time.
- The page is a row of scenes. Next, a swipe, the wheel or an arrow key goes from one to another, and every dot travels from its place in one picture to its place in the next.
- JavaScript works out where the dots are, and WebGL draws them in a single call. When nothing is moving, nothing is drawn.
- The loader is the same dots in an even grid. CSS draws it first; once the scripts are ready, they pick up the grid and send its dots to the first picture.
- RSA Encoder & Decoder is a chat between two people. Every message is locked and opened with real 2,048-bit RSA while you watch: 17 jumps to lock it, about 3,000 to open it. BigInt does the sums and WebGL draws them.
- Strataform is a laptop and a phone, live in 3D with three.js. The manager sends the invoices, and the owner's phone shows what is due. The manager records the payment, and nothing is owed. Both screens follow the app itself, down to its colours and type sizes. Both devices are built in code from their real measurements, so there are no model or video files.
- QR Classroom is a class photo that fills up: students walk in, vote, cheer and smile for the picture. The hall and the people are the app's own, in 3D with three.js. The 3D parts are fetched only when their scene is near, so the page opens without them. The code in the corner is real, and scanning it opens the app.
- Network Cell Analyzer is a phone lying on a table. Once the dots have formed it, a second canvas draws the running app exactly over them: vector shapes for the phone and its screen, and WebGL for the signal that rises out of the glass.
- The solar canopy is drawn from the real post schedule, and the blower wheel from its top view.
- The portrait is a photo reduced to 100 by 106 brightness values.

The text is ordinary HTML. Without JavaScript or WebGL, and on screens too small for a picture beside the text, the page is a plain document with the same content. Visitors who ask their system for less motion get still pictures, and everyone else has a pause button.

## Files

```
index.html                   the text
assets/css/site.css          layout and type
assets/js/portrait.js        brightness values for the portrait
assets/js/drawings.js        the ten pictures
assets/js/desk.js            the laptop and the phone of Strataform
assets/js/desk/              the studio, the two devices, the story, the pages of the app and its icons
assets/js/hall.js            the class photo of QR Classroom
assets/js/classroom/         the 3D hall and people from the app, and three.js
assets/js/phone.js           the phone running Network Cell Analyzer
assets/js/key.js             the chat, and the RSA that locks it
assets/js/site.js            scenes, layout and drawing
assets/network-cell-analyzer.webp   the same phone, for the plain document
assets/strataform.webp              the same laptop and phone, for the plain document
assets/qr-classroom.webp            the same class photo, for the plain document
assets/rsa-encoder-decoder.svg      the figure of one key, for the plain document
assets/fonts/                Host Grotesk, and Geist for Strataform's screens, SIL Open Font License 1.1
Mohamad_Nour_El_Arab_CV.pdf
```

## Run it locally

Serve the folder:

```bash
npx serve
```

## Deployment

GitHub Pages publishes the `main` branch.

## License

The code is released under the [MIT License](LICENSE). [three.js](https://threejs.org) is under the MIT License too. The icons on the laptop are from [Lucide](https://lucide.dev), under the ISC License. The typefaces are [Host Grotesk](https://github.com/Element-Type/HostGrotesk) and [Geist](https://github.com/vercel/geist-font), under the SIL Open Font License 1.1.
