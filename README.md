# Hatipikal, version 2

The site is one day in the life of a Hatipikal client. You enter through the *h* of the wordmark at 06:50,
and scrolling moves the sun: every room is a later hour, with its own light and its own object.

| Hour | Room | What moves |
| --- | --- | --- |
| 06:50 | The door | Sunrise through a 5.6 m *h*; water ripples under the pointer |
| 07:30 | Smart scale | The weight counts down as you scroll |
| 09:10 | Coaching tablet | The plan lifts off the screen in layers |
| 12:45 | Avocado | It opens and the stone floats free |
| 18:00 | Dumbbell and kettlebell | The plates slide apart; a golden *h* crosses the wall |
| 20:15 | AI coach | Its eyes follow the pointer |
| 22:00 | Heart | 25 slices, beating; each beat lights the room |

After the day: a night façade where every window is a client, the six platform modules (original pictures and wording, each with a working demo), and the contact form.

## Put it online

No build step. Upload this folder to Vercel, Netlify or Cloudflare Pages.
To preview on a computer, open the folder in VS Code and press **Go Live** (a double-click on `index.html` won't work, browsers block 3D files that way).

## Before launch

1. `js/config.js`: add `formEndpoint` (Formspree, Basin or your own). Until then the form opens the visitor's email app.
2. `js/config.js`: add `logo` (the official wordmark file) and the real `socials` links.
3. `index.html`: change `img/share.jpg` to its full address (`https://your-domain/img/share.jpg`) so link previews show it.

## Change things

- Wording, English and Spanish: `js/i18n.js`
- Paint and light of every hour: `js/world/hours.js`
- Colours and layout of the page: `css/style.css`
- The objects: `js/world/objects.js`
- The six module pictures: `js/visuals.js`, and their demos: `js/tools.js`

## Good to know

- Everything is served from this folder: no outside scripts, fonts or trackers.
- Quality adapts to the visitor's computer. Without 3D support, each hour keeps its colour and all text stays readable.
- Visitors who ask their system for less motion get the same page without the animation.
- Libraries: three.js 0.180 (MIT), Lenis 1.3 (MIT). Typeface: Archivo (SIL Open Font License).
