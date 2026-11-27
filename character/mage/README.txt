================================================================
  TINY QUESTERS  —  Mage
  A top-down pixel-art spellcaster from
  "Tiny Questers — Complete Pixel RPG Asset Pack" by Bobddadoo
================================================================

Thank you for your purchase! This is a fully-animated top-down
Mage character — staff-wielding spellcaster with melee, magic,
and fireball attacks plus matching 4-direction VFX. Use it in
your personal and commercial games.

This Mage is one of 8 classes in the full pack:

      TINY QUESTERS  —  Complete Pixel RPG Asset Pack
      8 RPG classes, each with a complete animation set:
        Knight  ·  Priestess  ·  Bard       ·  Dark Mage
        Warrior ·  Mage       ·  Rogue      ·  Elf Archer
      (+ VFX)

A free Warrior sample is also available on GameDev Market — grab
it to test the import workflow before building out the set.
Follow Bobddadoo on GameDev Market to be notified when the other
classes drop, and to get launch-week discounts.


----------------------------------------------------------------
  WHAT'S INSIDE  (34 animation clips)
----------------------------------------------------------------

  Body (64 x 64, shared feet-center pivot):
    idle      — down / up
    walk      — down / up / left / right
    hit, die (+ no-shadow variant), 360 turnaround (bonus)
    win       — victory pose, staff raised — win_right and
                win_left (mirrored)          (NEW)

  Attacks (original canvas per direction — see sizes below):
    attack_stick            — melee staff swing   (R / L / Down / Up)
    attack_magic            — basic ranged cast   (R / L / Down / Up)
    attack_fireball         — fireball cast        (R / L / Down / Up)
    attack_fireball_nolight — same, no glow        (R / L)

  VFX (effect/, 128 x 128, standalone, 4-direction):
    base_magic              — projectile + impact (R / Down / L / Up)
    fireball                — charge, travel, blast (R / Down / L / Up)

  Each animation ships as: individual PNG frames (single/),
  a horizontal sprite sheet (atlas/), POT-padded copies of both
  (single_pot/, atlas_pot/), and preview GIFs at 1x and 5x.


----------------------------------------------------------------
  FOLDER STRUCTURE
----------------------------------------------------------------

mage/
  README.txt              ... this file

  png/
    single/               ... individual PNG frames
      idle/
        down/             ...   down1.png   ~ down4.png
        up/               ...   up1.png     ~ up4.png    (back view)
      walk/
        down/             ...   down1.png   ~ down4.png
        up/               ...   up1.png     ~ up4.png    (back view)
        left/             ...   left1.png   ~ left4.png
        right/            ...   right1.png  ~ right4.png (mirrored from left)
      hit/                ...   hit1.png    ~ hit3.png
      die/                ...   die1.png    ~ die10.png
      die_no_shadow/      ...   die1.png    ~ die10.png  (shadow removed)
      turn360/            ...   turn1.png   ~ turn22.png (360 turnaround, bonus)
      win_right/          ...   win_right1.png ~ win_right8.png
      win_left/           ...   win_left1.png  ~ win_left8.png
                                (victory pose; left is mirrored)
      attack_stick/       ... melee staff swing
        right/            ...   right1.png  ~ right5.png  (128 x 128)
        left/             ...   left1.png   ~ left5.png   (mirrored from right)
        down/             ...   down1.png   ~ down5.png   (64  x 64)
        up/               ...   up1.png     ~ up5.png     (64  x 83)
      attack_magic/       ... basic magic cast
        right/            ...   right1.png  ~ right11.png (128 x 81)
        left/             ...   left1.png   ~ left11.png  (mirrored from right)
        down/             ...   down1.png   ~ down7.png   (128 x 128)
        up/               ...   up1.png     ~ up8.png     (128 x 128)
      attack_fireball/    ... fireball cast, with light
        right/            ...   right1.png  ~ right11.png (128 x 128)
        left/             ...   left1.png   ~ left11.png  (mirrored from right)
        down/             ...   down1.png   ~ down12.png  (69  x 129)
        up/               ...   up1.png     ~ up12.png    (128 x 128)
      attack_fireball_nolight/  ... fireball cast, no light glow
        right/            ...   right1.png  ~ right11.png (128 x 81)
        left/             ...   left1.png   ~ left11.png  (mirrored from right)
      effect/             ... standalone VFX (128 x 128, no character)
        base_magic/
          right/          ...   fx1.png     ~ fx13.png    (original facing)
          down/ left/ up/ ...   fx1.png     ~ fx13.png    (rotated 90 deg)
        fireball/
          right/          ...   fx1.png     ~ fx15.png    (original facing)
          down/ left/ up/ ...   fx1.png     ~ fx15.png    (rotated 90 deg)

    atlas/                ... horizontal sprite sheets (one PNG per clip)
                              [px/frame in brackets]
      idle_down.png                     ...  4 frames  (256  x 64)
      idle_up.png                       ...  4 frames  (256  x 64)
      walk_down.png                     ...  4 frames  (256  x 64)
      walk_up.png                       ...  4 frames  (256  x 64)
      walk_left.png                     ...  4 frames  (256  x 64)
      walk_right.png                    ...  4 frames  (256  x 64)
      hit.png                           ...  3 frames  (192  x 64)
      die.png                           ... 10 frames  (640  x 64)
      die_no_shadow.png                 ... 10 frames  (640  x 64)
      turn360.png                       ... 22 frames  (1408 x 64)
      win_right.png                     ...  8 frames  (512  x 64)
      win_left.png                      ...  8 frames  (512  x 64)
      attack_stick_right.png            ...  5 frames  (640  x 128) [128]
      attack_stick_left.png             ...  5 frames  (640  x 128) [128]
      attack_stick_down.png             ...  5 frames  (320  x 64)  [64]
      attack_stick_up.png               ...  5 frames  (320  x 83)  [64]
      attack_magic_right.png            ... 11 frames  (1408 x 81)  [128]
      attack_magic_left.png             ... 11 frames  (1408 x 81)  [128]
      attack_magic_down.png             ...  7 frames  (896  x 128) [128]
      attack_magic_up.png               ...  8 frames  (1024 x 128) [128]
      attack_fireball_right.png         ... 11 frames  (1408 x 128) [128]
      attack_fireball_left.png          ... 11 frames  (1408 x 128) [128]
      attack_fireball_down.png          ... 12 frames  (828  x 129) [69]
      attack_fireball_up.png            ... 12 frames  (1536 x 128) [128]
      attack_fireball_nolight_right.png ... 11 frames  (1408 x 81)  [128]
      attack_fireball_nolight_left.png  ... 11 frames  (1408 x 81)  [128]
      effect_base_magic_right.png       ... 13 frames  (1664 x 128) [128]
      effect_base_magic_down.png        ... 13 frames  (1664 x 128) [128]
      effect_base_magic_left.png        ... 13 frames  (1664 x 128) [128]
      effect_base_magic_up.png          ... 13 frames  (1664 x 128) [128]
      effect_fireball_right.png         ... 15 frames  (1920 x 128) [128]
      effect_fireball_down.png          ... 15 frames  (1920 x 128) [128]
      effect_fireball_left.png          ... 15 frames  (1920 x 128) [128]
      effect_fireball_up.png            ... 15 frames  (1920 x 128) [128]

    single_pot/           ... power-of-two padded versions of single/
                              (original art at top-left (0,0),
                              transparent padding on the right/bottom —
                              pivot and per-frame coordinates unchanged)
      (same folder layout and filenames as single/)
    atlas_pot/            ... power-of-two padded versions of atlas/
                              (original sheet at top-left (0,0),
                              transparent padding on the right/bottom —
                              slice with the SAME px/frame as atlas/)

  gif/                    ... preview GIFs, transparent background
    1x/                   ... original size
    5x/                   ... 5x upscaled, nearest-neighbor
                              one GIF per clip (34 total each) — for
                              quick visual reference and for store page screenshots.


----------------------------------------------------------------
  ANIMATION FRAMES
----------------------------------------------------------------

  Idle Down ................ 4 frames
  Idle Up (back) ........... 4 frames
  Walk Down ................ 4 frames
  Walk Up (back) ........... 4 frames
  Walk Left ................ 4 frames
  Walk Right ............... 4 frames  (mirrored from Left)
  Hit ...................... 3 frames
  Die ...................... 10 frames  (+ no-shadow variant)
  360 Turnaround ........... 22 frames  (bonus)
  Win Right / Left ......... 8 frames   (victory pose; Left mirrored)
  Attack — Staff (melee) ... 5 / 5 / 5 / 5    (R / L / Down / Up)
  Attack — Magic ........... 11 / 11 / 7 / 8  (R / L / Down / Up)
  Attack — Fireball ........ 11 / 11 / 12 / 12 (R / L / Down / Up)
  Attack — Fireball NoLight  11 / 11          (R / L)
  VFX — Base Magic ......... 13 frames x 4 dir (standalone effect)
  VFX — Fireball ........... 15 frames x 4 dir (standalone effect)

  All body frames (idle / walk / hit / die / turnaround) use a
  consistent 64 x 64 size and a shared pivot (feet center), so
  swapping clips at runtime won't shift the character. Attacks
  and VFX keep their original per-direction canvas (64–128 px)
  so the staff swing, spell cast, and effects fit fully inside
  the frame — see the atlas table above for exact sizes.

  ATTACK VARIANTS:
    attack_stick     — close-range staff swing (melee).
    attack_magic     — basic ranged spell cast.
    attack_fireball  — fireball cast, with light glow on the orb.
    attack_fireball_nolight — same cast, glow removed, so you
                       can add your own light / bloom in-engine.
  Right is the original art and Left is pre-mirrored (drop-in
  pair). Down and Up are hand-drawn originals where included:
  attack_stick / attack_magic / attack_fireball ship all four
  facings; attack_fireball_nolight is Right / Left only.

  VFX (effect/):
    Standalone spell effects with no character, for spawning as
    separate projectiles / impacts. Each effect comes in 4
    directions: Right is the original; Down / Left / Up are the
    moving projectile rotated 90 degrees (the spawn and impact
    frames are kept as-is). base_magic and fireball match the
    corresponding cast animations.

  Both individual frames (png/single/) and horizontal sprite
  sheets (png/atlas/) are included — pick whichever your engine
  prefers. Power-of-two padded copies are in png/single_pot/
  and png/atlas_pot/ for engines / GPUs that require POT
  textures. The original art sits at top-left (0,0) with
  transparent padding on the right/bottom, so per-frame pixel
  sizes and the pivot are identical to the non-POT versions.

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
    4a. Single frames: select all PNGs of one animation and drag
        into the scene to auto-create an Animation clip.
    4b. Atlas: set Sprite Mode = Multiple, open Sprite Editor,
        Slice -> Grid By Cell Size, using the px/frame value in
        brackets in the atlas table above (64 or 128 wide,
        depending on the clip). For atlas_pot/ use the SAME
        px/frame — extra empty cells at the right/bottom edge
        are transparent and can be left unused or deleted.

  Godot:
    1. Import png/single/ (or atlas/) into your project.
    2. In the Import dock set Filter = Off and Mipmaps = Off.
    3. Use AnimatedSprite2D / AnimationPlayer — single frames as
       separate textures, or atlas via AtlasTexture / Region.

  General:
    - Loop: idle, walk_*, turn360.
      One-shot: hit, die, attack_*, effect_*.
    - For "left", you can either use the included left frames
      or flip the right frames horizontally — both work.
    - Spawn effect/ VFX separately from the cast animation if you
      want the projectile / impact to live on its own object;
      pick the direction (right/down/left/up) to match facing.
    - Timing: ~6.67 fps matches the preview GIFs.


----------------------------------------------------------------
  THE OTHER 7 CLASSES
----------------------------------------------------------------

  Mage is 1 of 8 classes in "Tiny Questers — Complete Pixel
  RPG Asset Pack". The others share the same pivot and a
  matching animation set, so they drop straight into the same
  animator setup you build with this Mage.

    Warrior      — sword fighter (free sample available now)
    Knight       — heavy-armored sword & shield, the tank
    Priestess    — holy support, healing & buffs
    Bard         — lute-armed traveler, party utility
    Dark Mage    — forbidden magic, shadow & curse attacks
    Rogue        — hooded daggerman, fast and lethal
    Elf Archer   — bow-wielding ranger, long-range DPS

  The full bundle (+ more VFX add-ons) is coming soon. Follow Bobddadoo on GameDev Market to
  be notified the moment it drops — followers get launch-week
  discounts.


----------------------------------------------------------------
  FEEDBACK
----------------------------------------------------------------

  Spotted a misaligned frame or want a specific animation added?
  Leave a comment on the GameDev Market page — feedback directly shapes
  "Tiny Questers — Complete Pixel RPG Asset Pack".

  Thanks for your support — happy dev!  :)


================================================================
  (c) Bobddadoo
================================================================
