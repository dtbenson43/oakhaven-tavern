================================================================
  TINY QUESTERS  —  Monster Second Pack  (4 monsters)
  Top-down pixel-art monsters from
  "Tiny Questers — Complete Pixel RPG Asset Pack" by Bobddadoo
================================================================

Thank you for your purchase! The Second Pack brings a new wave of
enemies into your dungeons and overworld — four fully-animated
top-down pixel monsters (Golem in two skins) with idle, walk,
attack, hit and death animations (plus a few bonus clips). Use
them in your personal and commercial games.

      MONSTERS IN THIS PACK
        Orc (17 clips) · Lizard (22 clips) · Mushroom (18 clips)
        Golem — mossy (13 clips) & clean (13 clips) variants
                (idle / walk / attack 4-direction + death; hit coming)

These monsters share the same 64 x 64 size and feet-center pivot
as the Tiny Questers hero classes, NPCs and the Monster Starter
Pack, so heroes, townsfolk and enemies drop into the same
animator setup and line up on the same tile grid.  (Attack and
death clips use a larger canvas — see the size notes below.)

Everything ships in TWO timing versions — a smooth/ folder (full
frame rate) and a classic/ folder (half the frames, double the
delay, same total speed). Same art, same layout — just pick the
frame rate your project prefers. See FOLDER STRUCTURE below.

The free Warrior sample is also available on GameDev Market — grab
it to test the import workflow before building out the set. Follow
Bobddadoo on GameDev Market to be notified when more monsters, NPCs
and hero classes drop, and to get launch-week discounts.


----------------------------------------------------------------
  WHAT'S INSIDE  (5 sets — 83 animation clips, 1136 frames)
----------------------------------------------------------------

  ORC  (17 clips — 64 x 64, attack/die on a larger canvas)
    idle    — down / up (back view)
    walk    — down / up / left / right   (full 4-direction)
    attack  — down / up / left / right   (full 4-direction,
                                          128 x 128 canvas)
    hit     — down / up / left / right
    die     — down
    die     — typeb        (alt. death, 128 x 128)
    die     — typec_ginkgo (BONUS showcase death, 256 x 256, 91f —
                            single frames + GIF only, no atlas;
                            see note)

  LIZARD  (22 clips — 64 x 64, attack/die on a larger canvas)
    idle    — down / up / left / right
    idle    — left_eye_blink / right_eye_blink  (21f blink loops)
    walk    — down / up / left / right   (full 4-direction)
    attack  — down / up / left / right   (full 4-direction;
                                          left/right 128 x 80,
                                          down/up 128 x 128)
    hit     — down / up / left / right
    die     — left / right               (128 x 128)
    bonus   — teleport (34f, 128 x 64)
    bonus   — idle_powerup_final_upgrade (38f, 101 x 256
                                          transformation sequence)

  MUSHROOM  (18 clips — 64 x 64, attack/die on a larger canvas)
    idle    — down / up / left / right
    walk    — down / up / left / right   (full 4-direction)
    attack  — down / up / left / right   (full 4-direction,
                                          128 x 128 canvas)
    hit     — down / up / left / right
    die     — left / right               (128 x 128)

  GOLEM  (13 clips — mossy variant)
    idle    — down / up / left / right
    walk    — down / up / left / right   (full 4-direction)
    attack  — down / up / left / right   (full 4-direction, 128 x 128)
    die     — down                       (128 x 64)

  GOLEM (CLEAN)  (13 clips — moss-free skin)
    idle    — down / up / left / right
    walk    — down / up / left / right   (full 4-direction)
    attack  — down / up / left / right   (full 4-direction, 128 x 128)
    die     — down                       (128 x 64)
    (The Golem ships as two skins: mossy (golem/) and moss-free
     (golem_clean/), with identical idle / walk / attack / die
     sets. Hit animations are still being drawn and will arrive as
     a free update.)

  BONUS — Extras
    Included free in extras/: front & back dust / impact effects
    (dust_front 10f, dust_back 6f), the Lizard's teleport FX in
    body & floor layers (lizard_teleport_fx_body / _floor, 14f each)
    — all 128 x 64 — and a golden ginkgo tree prop (gecko_tree.png,
    128 x 128). Everything on transparent backgrounds. Kick up the
    dust under footsteps, landings or attack impacts (front + back
    layers), play the teleport FX around a warping Lizard (floor
    glow under the body flash), and drop the ginkgo tree into your
    scene as set dressing (it's the same tree from the Orc's ginkgo
    death).

  Each clip is provided as: individual PNG frames (single/),
  a horizontal sprite sheet (atlas/), POT-padded copies of both
  (single_pot/, atlas_pot/), and preview GIFs at 1x and 5x.
  (Exception: orc die_typec_ginkgo ships as single frames + GIF
  only — see the size note below.)


----------------------------------------------------------------
  FOLDER STRUCTURE
----------------------------------------------------------------

monster_second_pack/
  README.txt              ... this file

  smooth/                   ... FULL frame rate  (75 ms per frame)
  classic/                  ... HALF frame rate  (150 ms per frame)
  extras/                   ... BONUS: dust_front / dust_back effects,
                                lizard_teleport_fx_body / _floor
                                (PNG+GIF) + gecko_tree.png ginkgo prop

  Both folders contain the SAME animations and the SAME folder
  layout (below) — they differ only in frame timing. Pick one:

    smooth/   = every frame, smooth playback  (75 ms / frame)
    classic/  = every OTHER frame kept (even frames dropped) and
              played at 150 ms / frame, so each animation has the
              same total duration with half the frames / file size.

  Inside EACH of smooth/ and classic/:

    png/
      single/             ... individual PNG frames
        <monster>/        ... orc, lizard, mushroom,
                              golem, golem_clean
          <clip>/         ...   <clip>1.png ~ <clip>N.png
      atlas/              ... horizontal sprite sheets
                              one PNG per clip, <monster>_<clip>.png
                              (cell = the clip's own frame size,
                              e.g. orc_attack_left.png at 128 px/frame,
                              mushroom_idle_down.png at 64 px/frame)
      single_pot/         ... power-of-two padded versions of single/
                              (original art bottom-center aligned,
                              transparent padding — pivot unchanged)
      atlas_pot/          ... power-of-two padded versions of atlas/
                              (slice with the SAME px/frame as atlas/)

    gif/                  ... preview GIFs, transparent background
      1x/                 ... original size        (83 GIFs)
      5x/                 ... 5x upscaled, nearest  (83 GIFs)

  (Frame counts below refer to the smooth/ full-rate version; the
  classic/ version has half as many frames per clip — every other
  frame — at double the per-frame delay.)


----------------------------------------------------------------
  ANIMATION FRAMES
----------------------------------------------------------------

  ORC
    idle    down 8 / up 8
    walk    down 8 / up 8 / left 8 / right 8
    attack  down 11 / up 11 / left 13 / right 13   (128 x 128)
    hit     down 4 / up 2 / left 2 / right 2
    die     down 13
    die     typeb 11            (128 x 128)
    die     typec_ginkgo 91     (256 x 256, BONUS — see note)

  LIZARD
    idle    down 21 / up 8 / left 7 / right 7
    idle    left_eye_blink 21 / right_eye_blink 21
    walk    down 32 / up 8 / left 8 / right 8
    attack  down 9 / up 9 / left 11 / right 11
            (left/right 128 x 80, down/up 128 x 128)
    hit     down 2 / up 2 / left 2 / right 2
    die     left 12 / right 12  (128 x 128)
    teleport 34                 (128 x 64, BONUS)
    idle_powerup_final_upgrade 38  (101 x 256, BONUS)

  MUSHROOM
    idle    down 23 / up 12 / left 8 / right 8
    walk    down 8 / up 8 / left 8 / right 8
    attack  down 16 / up 16 / left 16 / right 16   (128 x 128)
    hit     down 3 / up 2 / left 2 / right 2
    die     left 10 / right 10  (128 x 128)

  GOLEM  (mossy)
    idle    down 8 / up 8 / left 8 / right 8
    walk    down 20 / up 19 / left 20 / right 19
    attack  down 19 / up 19 / left 19 / right 19   (128 x 128)
    die     down 42                                (128 x 64)

  GOLEM (CLEAN)
    idle    down 8 / up 8 / left 8 / right 8
    walk    down 19 / up 19 / left 19 / right 19
    attack  down 19 / up 19 / left 19 / right 19   (128 x 128)
    die     down 42                                (128 x 64)

  Base clips (idle / walk / hit) use a consistent 64 x 64 size
  and a shared pivot (feet center), so monsters stand on the same
  ground line and you can swap clips at runtime without the sprite
  shifting. Left and Right are hand-drawn per facing (not mirrored).

  LARGER ATTACK / DEATH CANVAS: the attack and die clips are drawn
  on a bigger canvas (mostly 128 x 128; lizard attack_left/right
  is 128 x 80) because the weapon swing and death reach well past
  the body. They keep the same feet-center pivot — slice each
  atlas at its own cell size (the atlas width is always
  frames x cell, e.g. 128 px/frame for a 128-wide clip).

  ORC die_typec_ginkgo (BONUS): a flashy 256 x 256, 91-frame death
  showcase (ginkgo-leaf scatter). At 91 frames x 256 px a single
  horizontal atlas would be 23296 px wide (32768 px POT), past most
  GPU texture limits, so this clip ships as individual PNG frames
  (single/, single_pot/) plus 1x / 5x preview GIFs only — no atlas.
  Use it from the single frames, or split it into your own grid
  sheet if you need one.

  LIZARD bonus clips: teleport (a blink-out / blink-in effect) and
  idle_powerup_final_upgrade (a multi-stage transformation, taller
  101 x 256 canvas) are extra showcase animations beyond the
  standard move set. The eye_blink variants are longer idle loops
  with an occasional blink.

  Up (idle_up / walk_up) is the back view — the monster seen from
  behind, moving away from the camera.

  Both individual frames (png/single/) and horizontal sprite
  sheets (png/atlas/) are included — pick whichever your engine
  prefers. Power-of-two padded copies are in png/single_pot/ and
  png/atlas_pot/ for engines / GPUs that require POT textures.

  Engine-agnostic — works in Unity, Godot, GameMaker, Construct,
  RPG Maker, and more.


----------------------------------------------------------------
  HOW TO USE
----------------------------------------------------------------

  Unity:
    1. Drop png/single/ or png/atlas/ into Assets/.
    2. Set Texture Type = Sprite (2D and UI).
    3. Set Filter Mode = Point (no filter) and Compression = None
       to keep the pixel-art look crisp.
    4a. Single frames: select all PNGs of one clip (e.g. one
        monster's walk_down/) and drag into the scene to
        auto-create an Animation clip.
    4b. Atlas: Sprite Mode = Multiple, Sprite Editor,
        Slice -> Grid By Cell Size, using that clip's cell size
        (64 x 64 for base clips, 128 x 128 for most attack/die).

  Godot:
    1. Import png/single/ (or atlas/) into your project.
    2. In the Import dock set Filter = Off and Mipmaps = Off.
    3. Use AnimatedSprite2D / AnimationPlayer.

  General:
    - Loop idle_* and walk_*; play attack_* / hit_* / die once.
    - 4-direction movement: drive walk_down / up / left / right
      from the move vector, fall back to the matching idle_* when
      the monster stops.
    - Timing: use the smooth/ set at ~13.3 fps (75 ms/frame), or the
      classic/ set at ~6.67 fps (150 ms/frame). Both play back at the
      same speed — the classic/ set just uses half the frames. The
      preview GIFs in each folder are already baked at that timing.


----------------------------------------------------------------
  TINY QUESTERS — THE HERO CLASSES
----------------------------------------------------------------

  These monsters are built to share a world with the Tiny
  Questers hero classes and NPCs — same pivot, same 64 x 64 grid,
  same art style.

    Warrior      — sword fighter (free sample available now)
    Mage         — staff-wielding spellcaster (out now)
    Knight       — heavy-armored sword & shield, the tank
    Priestess    — holy support, healing & buffs
    Bard         — lute-armed traveler, party utility
    Dark Mage    — forbidden magic, shadow & curse attacks
    Rogue        — hooded daggerman, fast and lethal
    Elf Archer   — bow-wielding ranger, long-range DPS

  Grab the free Warrior sample on GameDev Market to test the
  import workflow, and follow Bobddadoo to be notified the moment
  new monsters, classes and NPCs drop — followers get launch-week
  discounts.


----------------------------------------------------------------
  FEEDBACK
----------------------------------------------------------------

  Which monster should be added next? Spotted a misaligned frame?
  Leave a comment on the GameDev Market page — feedback directly
  shapes "Tiny Questers — Complete Pixel RPG Asset Pack".

  Thanks for your support — happy dev!  :)


================================================================
  (c) Bobddadoo
================================================================
