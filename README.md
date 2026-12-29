# Logo to world

**A free Claude skill that puts any logo inside a cinematic 3D world, in your browser.**

![One logo in six worlds: neon street, ice peak, desert, planet orbit, coral reef and product studio](media/six-worlds.webp)

Give Claude a logo. You get a live 3D web page in one file, still pictures, and an 8-second video that loops without a jump. No 3D software, no paid image tools, no stock models.

### [▶ Open the neon world](https://aiuniqreate.github.io/logo-to-world/example/neon.html) · [▶ Open the orbit world](https://aiuniqreate.github.io/logo-to-world/example/orbit.html)

⭐ **Star this repo** to keep it, and [**follow @aiuniqreate**](https://github.com/aiuniqreate) to get the next one.

## Install

**Claude Code, one line:**

```bash
npx skills add aiuniqreate/logo-to-world
```

**By hand:** [download the zip](https://github.com/aiuniqreate/logo-to-world/raw/main/logo-to-world.zip), unzip it, and put the `logo-to-world` folder in `~/.claude/skills/`.

**You also need** [Node 20+](https://nodejs.org) and Google Chrome. Video export needs [ffmpeg](https://ffmpeg.org).

## Use it

```
Use logo-to-world on logo.svg. Show me all six worlds, then make the best one a website hero and a vertical video.
```

No logo file? Say "use the name Moonbakery" and it builds the letters.

| World | Feels like | Good for |
|---|---|---|
| `neon` | Rainy city night | Tech, music, food, events |
| `peak` | Ice monument at sunrise | Outdoor, sport, launches |
| `desert` | Lost monument in the dunes | Fashion, travel, film |
| `orbit` | Metal above a planet | AI, software, finance |
| `reef` | Sunken wreck with fish | Travel, wellness, ocean |
| `studio` | Glossy product set | Beauty, retail, corporate |

## What you get

- **A web page:** one file, about 660 KB, no outside requests. It follows the pointer and holds still for people who prefer less motion.
- **A video loop:** any size, such as 1920 × 1080 or 1080 × 1920
- **Stills:** for posters, thumbnails and pitch decks

## What is inside

- [`SKILL.md`](skills/logo-to-world/SKILL.md): how Claude chooses a world and checks the result
- [`worlds.md`](skills/logo-to-world/references/worlds.md): what each world suits and how to change it
- [`scripts/`](skills/logo-to-world/scripts): the six worlds, the builder and the camera, all readable

## Good to know

- SVG logos work best. A flat PNG is traced. Photos and gradients will not work.
- Tested with Chrome on an M1 Mac: 50 to 60 fps in a 1280 × 720 window. It also ran on Linux. Phones and Windows were not tested yet.
- Use logos you own or have permission to use.
- It is an independent skill, not made or endorsed by Anthropic.

## Show us yours

Made one? Tag [@aiuniqreate](https://instagram.com/aiuniqreate) or open an issue with a picture. We feature the best ones here.

## Used it? Give credit

Post what you made and tag [@aiuniqreate](https://instagram.com/aiuniqreate). I love seeing them. Please add this line to your post or project:

```
Made with Logo to world by AIUNIQreate: https://github.com/aiuniqreate/logo-to-world
```

If you copy the code, the licence says you must keep the AIUNIQreate copyright notice. The AIUNIQreate name and logo are not free to use as your own.

## Licence

[MIT](LICENSE). Free for personal and paid projects. Parts by others are listed in [THIRD-PARTY.md](THIRD-PARTY.md).

## Made by AIUNIQreate

More free kits: [@aiuniqreate on Instagram](https://instagram.com/aiuniqreate) · [all our skills](https://github.com/aiuniqreate/skills)

Want this done for your brand, or a custom Claude skill for your team? [Start a project](https://aiuniqreate.apps.grok.bot/#brief).
