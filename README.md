# Personal website

My personal site: career, skills, software and engineering projects on one page, drawn in about 7,400 dots that rearrange themselves as you scroll.

**Live:** [mohd-nour.github.io/personal-website](https://mohd-nour.github.io/personal-website/)

## How it works

Plain HTML, CSS and JavaScript. No framework, no dependencies, no build step.

- Each picture is a list of dots with a position and a size. Some pictures also have a function that moves their dots over time.
- Scrolling sets a position along the list of pictures. Between two pictures, every dot travels from its place in one to its place in the next.
- JavaScript works out where the dots are, and WebGL draws them in a single call. When nothing is moving, nothing is drawn.
- The loader is the same dots in an even grid. CSS draws it first; once the scripts are ready, they pick up the grid and send its dots to the first picture.
- RSA Encoder & Decoder is a chat between two people. Every message is locked and opened with real 2,048-bit RSA while you watch: 17 jumps to lock it, about 3,000 to open it. BigInt does the sums and WebGL draws them.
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
assets/js/phone.js           the phone running Network Cell Analyzer
assets/js/key.js             the chat, and the RSA that locks it
assets/js/site.js            scrolling, layout and drawing
assets/network-cell-analyzer.webp   the same phone, for the plain document
assets/rsa-encoder-decoder.svg      the figure of one key, for the plain document
assets/fonts/                Host Grotesk, SIL Open Font License 1.1
Mohamad_Nour_El_Arab_CV.pdf
```

## Run it locally

Open `index.html` in a browser, or serve the folder:

```bash
npx serve
```

## Deployment

GitHub Pages publishes the `main` branch.

## License

The code is released under the [MIT License](LICENSE). The typeface is [Host Grotesk](https://github.com/Element-Type/HostGrotesk), under the SIL Open Font License 1.1.
