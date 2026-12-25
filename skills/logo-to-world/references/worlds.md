# The six worlds, and how to change them

All of this is in `scripts/src/worlds.js`. Change one thing, render one still, look, repeat.

| World | What the logo becomes | What takes the brand colour | Easy changes |
|---|---|---|---|
| `neon` | A lit sign hanging over the street | Sign, street light, umbrella, some shop signs | `puddle` 0 to 1 for how wet, rain `count`, `emissiveIntensity` for brightness |
| `peak` | A coloured ice block with snow on it | The logo and the climber's coat | Sun position `s`, snow `count`, `frost` for how icy |
| `desert` | A half-buried monument. Grey and black logos turn gold | The logo | `logo.position.y` for how buried, `sun` height for time of day |
| `orbit` | Brushed metal, turning slowly | Rim light and city lights | Turn amount in `piv.rotation`, asteroid count `N` |
| `reef` | A wreck with moss at its base | The logo, some coral, half the fish | Fish `nF`, coral `nC`, fog density for how clear the water is |
| `studio` | Glossy plastic on a podium | The whole set | `wall` lightness, `depth` for a thicker logo |

## Common problems

| You see | Do this |
|---|---|
| Logo too dark | It is near black. Dark worlds lighten it on purpose; for true black use `studio` |
| Colours look faded | Lower `bloom` in that world's `finish`, or lower `exposure` by 0.1 |
| Thin lines flicker | Render at a higher size, or raise `depth` |
| A long name looks tiny in tall video | Use the short mark or initials for 9:16 |
| Logo is a solid block | The holes were lost. Export the SVG again with "compound path" kept |
| The loop jumps | Something moves by a fraction of a turn per loop. Use whole numbers |
| Slow on a laptop | Lower the reflection `res` (neon), particle `count`, or terrain segments |

## Light, in one line each

- One strong light with a colour, one soft fill from the camera side, and an `environment` with two or three bright panels. More lights make it flatter.
- Fog sets the distance. Its colour should match the bottom of the sky.
- Something small and known (a person, a fish, a window) tells the eye how big the logo is.
