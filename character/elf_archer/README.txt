================================================================
  TINY QUESTERS  —  Elf Archer
  A top-down pixel-art ranged hero from
  "Tiny Questers — Complete Pixel RPG Asset Pack" by Bobddadoo
================================================================

Thank you for your purchase! The Elf Archer is a fully-animated
top-down pixel hero built around the bow — idle, walk and a 4-way
dodge roll, attack in four directions, a dedicated bow draw /
shoot / finish combo, a fast-fire attack, a 4-direction hit
reaction and four death animations.
Use it in your personal and commercial games.

The Elf Archer shares the same feet-center pivot and animation
workflow as the Tiny Questers hero classes, NPCs and monster
packs, so heroes, townsfolk and enemies drop into the same
animator setup and line up on the same tile grid. (Idle / walk
use an 80 x 80 body; the bow-attack clips use a 64 x 64 canvas —
see the size notes below.)

Everything ships in TWO timing versions — a smooth/ folder (full
frame rate) and a classic/ folder (half the frames, double the
delay, same total speed). Same art, same layout — just pick the
frame rate your project prefers. See FOLDER STRUCTURE below.

A free Warrior sample is also available on GameDev Market — grab
it to test the import workflow before building out the set.
Follow Bobddadoo on GameDev Market to be notified when the other
classes drop, and to get launch-week discounts.


----------------------------------------------------------------
  WHAT'S INSIDE  (32 animation clips, 382 frames at full rate)
----------------------------------------------------------------

  ELF ARCHER  (32 clips)
    idle    — down / down_left / down_right /
              up / left / right                  (80 x 80)
    walk    — down / up / left / right           (80 x 80)
    rolling — down / up / left / right    (dodge roll, 64 x 64)
    attack  — down / up / left / right           (bow shot,
                                                  4-direction)
    attack  — fast          (rapid-fire loose,   64 x 64)
    bow     — loading / shot / finish   (draw → release → recover;
                                     clips: attack_right_bow_*, 64x64)
    hit     — down / up / left / right   (4-direction hit react,
                                          white-flash frame, 64 x 64)
    die     — down / reflect       (death fall; reflect = mirror,
                                     falls the other way, 80 x 80)
    die     — flying_left / flying_right   (knockback death,
                                                  124 x 80)
    win     — right / left   (victory pose, bow raised;
                              left is mirrored,     80 x 80)

    (Down and Up are drawn on their own — Up is a true back view.
     For Left/Right, walk, attack, hit and the knockback deaths are
     horizontal mirrors of each other, while idle and rolling carry
     their own per-side art.
     idle_down_left / idle_down_right are hand-drawn 3/4 views —
     the archer facing diagonally toward the camera — so idle
     covers six facings and you can drive a full 8-direction idle
     together with idle_left / idle_right.)

  BONUS — Extras (extras/)
    arrow_down / up / left / right.png — the loosed arrow
                projectile, one sprite per facing (32 x 32), on a
                transparent background. Spawn the matching
                direction on attack_right_bow_shot / attack release
                and fly it in the facing direction.

  Each clip is provided as: individual PNG frames (single/),
  a horizontal sprite sheet (atlas/), POT-padded copies of both
  (single_pot/, atlas_pot/), and preview GIFs at 1x and 5x — in
  BOTH the smooth/ and classic/ timing folders.


----------------------------------------------------------------
  FOLDER STRUCTURE
----------------------------------------------------------------

elf_archer/
  README.txt              ... this file

  smooth/                   ... FULL frame rate  (75 ms per frame)
  classic/                  ... HALF frame rate  (150 ms per frame)
  extras/                   ... BONUS: arrow.png projectile

  Both smooth/ and classic/ contain the SAME animations and the
  SAME folder layout (below) — they differ only in frame timing:

    smooth/   = every frame, smooth playback  (75 ms / frame)
    classic/  = every OTHER frame kept (even frames dropped) and
              played at 150 ms / frame, so each animation has the
              same total duration with half the frames / file size.

  Inside EACH of smooth/ and classic/:

    png/
      single/             ... individual PNG frames
        elf_archer/       ...   <clip>/<clip>1.png ~ <clip>N.png
      atlas/              ... horizontal sprite sheets
                              one PNG per clip, <clip>.png
                              (cell = the clip's own frame size,
                              e.g. 80 px/frame for idle_down,
                              64 px/frame for attack_right)
      single_pot/         ... power-of-two padded versions of single/
                              (original art bottom-center aligned,
                              transparent padding — pivot unchanged)
      atlas_pot/          ... power-of-two padded versions of atlas/
                              (slice with the SAME px/frame as atlas/)

    gif/                  ... preview GIFs, transparent background
      1x/elf_archer/      ... original size        (32 GIFs)
      5x/elf_archer/      ... 5x upscaled, nearest  (32 GIFs)
      (GIF delays step in 1/100 s, so smooth/ previews are baked
       at 70 ms — the nearest value to 75 ms. Previews only.)

  (Frame counts below refer to the smooth/ full-rate version; the
  classic/ version has half as many frames per clip — every other
  frame — at double the per-frame delay.)


----------------------------------------------------------------
  ANIMATION FRAMES  (smooth/ full-rate)
----------------------------------------------------------------

  ELF ARCHER
    idle    down 8 / up 8 / left 8 / right 8      (80 x 80)
    idle    down_left 8 / down_right 8   (3/4 view, 80 x 80)
    walk    down 8 / up 8 / left 8 / right 8      (80 x 80)
    rolling down 9 / up 9 / left 9 / right 9      (64 x 64)
    attack  down 20 / up 21 / left 31 / right 31   (all 64 x 64)
    attack  fast 14                               (64 x 64)
    attack_right_bow  loading 24 / shot 7 / finish 6  (64 x 64)
    hit     down 6 / up 6 / left 6 / right 6      (64 x 64)
    die     down 14 / reflect 14                  (80 x 80)
    die     flying_left 14 / flying_right 14      (124 x 80)
    win     right 16 / left 16                   (80 x 80)

  The classic/ set keeps frames 1, 3, 5, … (half as many) at
  150 ms each, so it plays back over the same total time.

  Up (idle_up / walk_up / attack_up) is the back view — the archer
  seen from behind, moving/aiming away from the camera. For the
  Left/Right pairs: walk, attack, hit and die_flying are horizontal
  mirrors of one another, while idle and rolling have their own
  per-side art.

  idle_down_left / idle_down_right are the diagonal 3/4 idles —
  the archer turned toward the lower-left / lower-right while still
  facing the camera. Combined with idle_down / idle_up / idle_left /
  idle_right they give idle six distinct facings, enough to cover a
  full 8-direction idle (reuse idle_left / idle_right for the two
  upper diagonals, or hold the nearest facing).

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
    4a. Single frames: select all PNGs of one clip (e.g.
        walk_down/) and drag into the scene to auto-create an
        Animation clip.
    4b. Atlas: Sprite Mode = Multiple, Sprite Editor,
        Slice -> Grid By Cell Size, using that clip's cell size
        (80 x 80 for idle/walk/die, 64 x 64 for all attacks and
        bow clips).

  Godot:
    1. Import png/single/ (or atlas/) into your project.
    2. In the Import dock set Filter = Off and Mipmaps = Off.
    3. Use AnimatedSprite2D / AnimationPlayer.

  General:
    - Loop idle_* and walk_*; play rolling_* / attack_* / hit_* /
      die once (the bow combo clips are attack_right_bow_*).
    - 4-direction movement: drive walk_down / up / left / right
      from the move vector, fall back to the matching idle_* when
      the archer stops.
    - 8-direction idle: when the archer stops on a diagonal, use
      idle_down_left / idle_down_right for the two lower diagonals
      instead of snapping back to idle_down — the 3/4 pose reads
      the facing much better on a diagonal stance.
    - Bow combo: chain attack_right_bow_loading (hold while aiming)
      -> attack_right_bow_shot (release) -> attack_right_bow_finish
      (recover), or just use attack_<dir> for a one-shot. Spawn the
      matching extras/arrow_<dir>.png on the release frame and move
      it in the facing direction.
    - Timing: use the smooth/ set at ~13.3 fps (75 ms/frame), or the
      classic/ set at ~6.67 fps (150 ms/frame). Both cover the same
      total time — the classic/ set just uses half the frames.
      Note: the GIF format stores delays in 1/100 s steps, so the
      smooth/ preview GIFs are baked at 70 ms (the nearest value)
      instead of exactly 75 ms. That applies to the preview GIFs
      only — the PNG frames carry no timing of their own, so set
      75 ms in your engine.


----------------------------------------------------------------
  THE OTHER 7 CLASSES
----------------------------------------------------------------

  Elf Archer is 1 of 8 classes in "Tiny Questers — Complete Pixel
  RPG Asset Pack". The others share the same pivot and a matching
  animation set, so they drop straight into the same animator
  setup you build with this Elf Archer.

    Warrior      — sword fighter (free sample available now)
    Mage         — staff-wielding spellcaster (out now)
    Knight       — heavy-armored sword & shield, the tank
    Priestess    — holy support, healing & buffs
    Bard         — lute-armed traveler, party utility
    Dark Mage    — forbidden magic, shadow & curse attacks
    Rogue        — hooded daggerman, fast and lethal

  Monster packs and an 8-character NPC pack are also available —
  same pivot, same 64 x 64 grid, same art style, so heroes,
  townsfolk and enemies all share one world.

  Grab the free Warrior sample on GameDev Market to test the
  import workflow, and follow Bobddadoo to be notified the moment
  new classes, monsters and NPCs drop — followers get launch-week
  discounts.


----------------------------------------------------------------
  FEEDBACK
----------------------------------------------------------------

  Which hero class should be added next? Spotted a misaligned
  frame? Leave a comment on the GameDev Market page — feedback
  directly shapes "Tiny Questers — Complete Pixel RPG Asset Pack".

  Thanks for your support — happy dev!  :)


================================================================
  (c) Bobddadoo
================================================================
