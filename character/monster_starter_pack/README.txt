================================================================
  TINY QUESTERS  —  Monster Starter Pack  (4 monsters)
  Top-down pixel-art monsters from
  "Tiny Questers — Complete Pixel RPG Asset Pack" by Bobddadoo
================================================================

Thank you for your purchase! This Starter Pack brings the first
enemies into your dungeons and overworld — four fully-animated
top-down pixel monsters with idle, walk, attack, hit and death
animations. Use them in your personal and commercial games.

      MONSTERS IN THIS PACK
        Goblin (15 clips) · Skeleton (13 clips)
        Slime  (17 clips) · Bat       (16 clips)

These monsters share the same 64 x 64 size and feet-center pivot
as the Tiny Questers hero classes and NPCs, so heroes, townsfolk
and enemies drop into the same animator setup and line up on the
same tile grid.  (One exception: the Skeleton's wind-up death
clip is 94 x 64 — see notes below.)

A free Warrior sample is also available on GameDev Market — grab
it to test the import workflow before building out the set.
Follow Bobddadoo on GameDev Market to be notified when more
monsters, NPCs and hero classes drop, and to get launch-week
discounts.


----------------------------------------------------------------
  WHAT'S INSIDE  (4 monsters — 61 animation clips, 377 frames)
----------------------------------------------------------------

  GOBLIN  (15 clips, 64 x 64, feet-center pivot)
    idle    — down / up (back view)
    walk    — down / up (back view) / left / right
    attack  — down / up / left / right   (full 4-direction!)
    hit     — down / up / left / right
    die     — down

  SKELETON  (13 clips, 64 x 64 — die_down is 94 x 64)
    idle    — down (8f) / up
    walk    — down / up / left / right
    attack  — down / up / left / right   (full 4-direction, 8f each)
    hit     — down / up
    die     — down (13f, 94 x 64 wide wind-up swing)

  SLIME  (17 clips, 64 x 64, feet-center pivot)
    idle    — down / up
    walk    — down / up / left / right
    walk    — down_move  (alt. squashier hop variant)
    attack  — down / up / left / right   (right = left mirrored)
    attack  — down_stay  (wind-up / hold pose)
    hit     — down / up / right
    die     — die_a (long splat, 17f) / die_b (quick pop, 7f)

  BAT  (16 clips, 64 x 64 — attack clips are larger, see note)
    idle    — down / up (back view)
    walk    — down / up / left / right
                              (down / up reuse the idle wing-flap —
                              the bat hovers, so idle and walk are
                              the same loop; left is the side flap,
                              right is left mirrored)
    attack  — down / up / left / right   (full 4-direction, 12f;
                              larger canvas — see note)
    effect  — down / up / left / right   (attack projectile FX,
                              64 x 64 — pair with each attack dir)
    hit     — down
    die     — down

  Each clip is provided as: individual PNG frames (single/),
  a horizontal sprite sheet (atlas/), POT-padded copies of both
  (single_pot/, atlas_pot/), and preview GIFs at 1x and 5x.


----------------------------------------------------------------
  FOLDER STRUCTURE
----------------------------------------------------------------

monster_starter_pack/
  README.txt              ... this file

  png/
    single/               ... individual PNG frames
      <monster>/          ... goblin, skeleton, slime, bat
        <clip>/           ...   <clip>1.png ~ <clip>N.png
    atlas/                ... horizontal sprite sheets, 64 px/frame
                              one PNG per clip, <monster>_<clip>.png
                              (e.g. goblin_attack_left.png  448 x 64)
    single_pot/           ... power-of-two padded versions of single/
                              (original art at top-left (0,0),
                              transparent padding right/bottom —
                              pivot & per-frame coords unchanged)
    atlas_pot/            ... power-of-two padded versions of atlas/
                              (slice with the SAME 64 px/frame)

  gif/                    ... preview GIFs, transparent background
    1x/                   ... original size           (61 GIFs)
    5x/                   ... 5x upscaled, nearest     (61 GIFs)


----------------------------------------------------------------
  ANIMATION FRAMES
----------------------------------------------------------------

  GOBLIN
    idle    down 4 / up 4
    walk    down 4 / up 4 / left 4 / right 4
    attack  down 7 / up 7 / left 7 / right 7
    hit     down 2 / up 2 / left 2 / right 2
    die     down 7

  SKELETON
    idle    down 8 / up 4
    walk    down 4 / up 4 / left 4 / right 4
    attack  down 8 / up 8 / left 8 / right 8
    hit     down 3 / up 3
    die     down 13   (94 x 64 — wider cell, see note below)

  SLIME
    idle    down 5 / up 5
    walk    down 6 / up 5 / left 5 / right 5 / down_move 6
    attack  down 8 / up 7 / left 9 / right 9 / down_stay 7
            (right = left mirrored)
    hit     down 4 / up 3 / right 3
    die     die_a 17 / die_b 7

  BAT
    idle    down 6 / up 6
    walk    down 6 / up 6 / left 6 / right 6
            (down/up same loop as idle; right = left mirrored — see note)
    attack  down 12 / up 12 / left 12 / right 12
            (down 64x137, up 64x145, left & right 128x128;
             right = left mirrored)
    effect  down 6 / up 6 / left 5 / right 5
            (attack projectile FX, 64x64 — pair with attack dir)
    hit     down 6
    die     down 8

  Almost all frames use a consistent 64 x 64 size and a shared
  pivot (feet center), so monsters stand on the same ground line
  and you can swap clips at runtime without the sprite shifting.
  Left and Right are hand-drawn per facing (not mirrored).

  ONE EXCEPTION: the Skeleton's die_down clip is 94 x 64 — the
  big two-handed wind-up swing reaches past the body. It keeps
  the same feet-center pivot; slice it at 94 px/frame (its atlas
  is 94 px/frame, not 64). Every other clip stays 64 x 64.

  BAT NOTE: the bat is an airborne enemy with a continuous
  wing-flap, so its down / up walk uses the same wing-flap loop
  as its idle — bat_walk_down / _up are identical to
  bat_idle_down / _up on purpose. walk_left is the side flap and
  walk_right is walk_left mirrored. The bat ships with idle
  (down / up), walk (4-direction), attack (4-direction), hit_down
  and die_down. The attack clips use a taller / wider canvas than
  64 x 64 (down 64 x 137, up 64 x 145, left & right 128 x 128)
  because the lunge reaches well past the body; they keep the same
  feet-center pivot, and attack_right is attack_left mirrored.
  The effect_* clips are the bat's attack projectile (a spit /
  sonic bolt) on a 64 x 64 canvas — play effect_<dir> alongside
  the matching attack_<dir> for the ranged hit.

  Up (idle_up / walk_up) is the back view — the monster seen
  from behind, moving away from the camera.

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
        Slice -> Grid By Cell Size, 64 x 64 (use 94 px/frame for
        the Skeleton's die_down). For atlas_pot/ use the SAME
        px/frame — extra empty cells at the right/bottom edge are
        transparent and can be left unused or deleted.

  Godot:
    1. Import png/single/ (or atlas/) into your project.
    2. In the Import dock set Filter = Off and Mipmaps = Off.
    3. Use AnimatedSprite2D / AnimationPlayer.

  General:
    - Loop idle_* and walk_*; play attack_* / hit_* / die once.
    - 4-direction movement: drive walk_down / up / left / right
      from the move vector, fall back to the matching idle_* when
      the monster stops. (For the bat, idle and walk are the same
      loop, so a floating enemy can just play it continuously.)
    - Spawn the bat's effect_<dir> alongside the matching
      attack_<dir> if you want the projectile to live on its own
      object.
    - Timing: ~6.67 fps matches the preview GIFs.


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
