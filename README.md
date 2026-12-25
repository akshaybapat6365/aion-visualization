# Aion

C. G. Jung’s *Aion: Researches into the Phenomenology of the Self* as a picture book you can touch. Each of its fourteen chapters opens with an engraving that moves when you take hold of it. The steps beside it say in plain words what Jung means and name the numbered paragraphs of the book they rest on.

**[Open the site](https://aion-jung.vercel.app)**

![The lion-headed god Aion, wound about by a snake, inside the wheel of the zodiac](public/share.jpg)

## Pages

| Page | What is there |
| --- | --- |
| Chapters | Fourteen moving pictures with their steps, `/journey/chapter/ch1` to `ch14` |
| Ideas | 44 ideas of the book as stars, and the lines between them |
| Timeline | 46 events along the two Fishes |
| Symbols | 15 medals to turn, each with two sides |
| About | How the texts were checked, and where other scholars disagree |

Every step also has a page with the picture alone, for a slide or a lesson: `/plate/ch6/3` is step 3 of chapter 6.

## Run it

```bash
npm ci
npm run dev        # http://localhost:3000
npm run test:app
npm run build      # the finished site, in dist/
```

## Where things are

| Folder | What is there |
| --- | --- |
| `src/data/aion-core/` | Every text: chapters, ideas, timeline, symbols, About |
| `src/app/guided/scenes/` | The moving pictures, one folder each |
| `src/app/pages/` | The pages |
| `public/plates/` | Still pictures of the chapters, made by `scripts/plates/export.mjs` |
| `tests/app/` | The tests |

The `chapters/`, `assets/`, `js/`, `styles/` and `components/` folders belong to an earlier version. Old links to chapters lead to the new pages.

## License

The code is under the [MIT license](LICENSE). The texts explain the book in new words; they do not replace it.
