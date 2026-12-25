---
name: logo-to-world
description: Turn any logo (SVG, PNG) or brand name into a cinematic 3D world that runs in the browser - a neon street in the rain, a snowy peak, desert dunes, planet orbit, a coral reef or a product studio. Gives a one-file interactive web page, stills and a seamless 8 second video loop in any size. Use when the user wants a 3D logo, a logo animation or reveal, a website hero from their logo, a brand intro, a client pitch visual, or says "put my logo in a world", "make our logo 3D", "logo in neon / snow / space / desert / underwater". Not for designing a new logo, and not for files to 3D print.
license: MIT
---

# Logo to world

The scripts do the 3D. Your job is to get a clean logo in, choose the right world, look at the result, and hand over files that work.

## 1. Set up once

```bash
cd <this skill>/scripts && npm install
```

Needs Node 20+ and Google Chrome. `ffmpeg` is needed only for video.

## 2. Get the logo in

- **SVG is best.** Shapes keep their exact colours. Line-only logos become glowing tubes.
- **PNG works** when it is flat, at least 1000 px wide, with a clear or plain background. It is traced, so photos and gradients will not work.
- **No file?** `--text "Brand Name"` builds it from letters (Latin letters, one built-in font).
- Read every `NOTE` line the script prints and fix the cause. Live text in an SVG must be turned into outlines.
- Use logos the user owns or has permission to use. If it is a famous brand that is clearly not theirs, make it only as a private concept and say that publishing it needs the brand's permission.

## 3. See all six, then choose

```bash
node capture.mjs --logo logo.svg --all out/worlds --size 960x540
```

Look at every picture yourself. Recommend one and say why in a sentence. [references/worlds.md](references/worlds.md) says what each world suits and how to change it.

| World | Feels like | Good for |
|---|---|---|
| `neon` | Rainy city night | Tech, music, food, events |
| `peak` | Ice monument at sunrise | Outdoor, sport, big launches |
| `desert` | Lost monument in the dunes | Fashion, travel, film |
| `orbit` | Metal above a planet | AI, software, finance |
| `reef` | Sunken wreck with fish | Travel, wellness, ocean, kids |
| `studio` | Glossy product set | Beauty, retail, anything corporate |

## 4. Check before you show it

Open the still and answer all five. Fix, then render again.

1. Can you read the logo in one second at phone size?
2. Is it the right way round, with every hole and every piece there?
3. Do its colours still look like the brand? Compare with the original file, side by side.
4. Is the whole logo inside the frame?
5. Does it stand out from the background? If not, choose another world before you change the logo.

Colours off? Pass `--brand "#ff6a3d"` to set the light and accent colour. A tile behind the mark is removed by default; `--keep-background` keeps it.

## 5. Deliver

```bash
node build.mjs   --logo logo.svg --world neon --out out/index.html                      # web page
node capture.mjs --logo logo.svg --world neon --video out/wide.mp4 --size 1920x1080     # loop
node capture.mjs --logo logo.svg --world neon --video out/tall.mp4 --size 1080x1920     # Reels, Shorts, Stories
node capture.mjs --logo logo.svg --world neon --still out/poster.jpg --size 1920x1080
```

- The page is one file. It works offline, sends nothing anywhere, follows the pointer, pauses off screen, lowers its resolution on slow devices, and holds still for people who prefer less motion.
- To use it as a website hero, put it in an `<iframe>` with the poster as the fallback picture. Put headlines in normal HTML on top, never inside the 3D.
- Render one still first. A full video takes about a minute or more, so do not render it until the user likes the still.
- Tell the user what you made, where it is, and anything you could not check (for example, a real phone).

## 6. Make it theirs

When the user wants something the six worlds do not have, edit `src/worlds.js`. Each world is one short function with its light, ground, props and camera. Copy the closest one, give it a new name, and add the name to `WORLD_NAMES` in `build.mjs`. Every movement must use `wave(t, n)` or `t / LOOP` with whole numbers, or the loop will jump.
