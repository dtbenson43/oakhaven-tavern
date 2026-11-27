================================================================
  TINY QUESTERS  —  Warrior (Free Sample)
  A free sample from "Tiny Questers — Complete Pixel RPG
  Asset Pack" by Bobddadoo
================================================================

Thanks for downloading! This is a fully-animated top-down warrior
character — free for personal and commercial projects.

This package ships the Warrior in TWO builds. Pick whichever fits
your workflow (or use both — they share the same pivot and grid):

  full/       ALL-IN-ONE build. The sword & shield are baked into
              every frame, so you just drop it in and animate — no
              compositing needed. Also includes the "_stay" attack
              variants (the warrior plants on the spot, so you can
              drive the forward step in code: root motion, dash,
              lunge, etc.).

  bodyonly/   MODULAR build. The body is animated WITHOUT any
              weapon or shield baked in, and the sword / shield /
              hand pieces ship SEPARATELY in bodyonly/items/ so you
              can layer, swap, recolor, or remove gear at runtime.

Both builds use the same feet-center pivot and 64-px grid, so they
drop straight into the same animator setup.

This Warrior is a free sample from the upcoming full pack:

      TINY QUESTERS  —  Complete Pixel RPG Asset Pack
      8 RPG classes, each with the same complete animation set:
        Knight  ·  Priestess  ·  Bard       ·  Dark Mage
        Warrior ·  Mage       ·  Rogue      ·  Elf Archer
      (+ VFX)

Follow Bobddadoo on GameDev Market to be notified the moment the
full pack drops — and to get launch-week discounts.


----------------------------------------------------------------
  PACKAGE STRUCTURE
----------------------------------------------------------------

warrior_free/
  README.txt              ... this file

  full/                   ... ALL-IN-ONE build
                              (sword & shield baked in,
                               + "_stay" attack variants)
    png/
      single/             ... individual PNG frames
      atlas/              ... horizontal sprite sheets (1 PNG / anim)
      single_pot/         ... power-of-two padded copies of single/
      atlas_pot/          ... power-of-two padded copies of atlas/
    gif/
      1x/                 ... preview GIFs, original size, transp. bg
      5x/                 ... 5x upscaled, nearest-neighbor

  bodyonly/               ... MODULAR build (no gear baked in)
    items/                ... separate gear pieces to layer on the
                              body (64 x 64, SAME pivot as the body —
                              drop them straight on top, no offset)
      hand1.png, hand2.png        ... bare hand / fist pieces
      shield1.png ~ shield4.png   ... shield, 4 facings
      sword1.png  ~ sword4.png    ... sword, 4 rotations (up/left/down/right)
    png/
      single/  atlas/  single_pot/  atlas_pot/
    gif/
      1x/  5x/            ... incl. shield.gif / sword.gif item previews


----------------------------------------------------------------
  ANIMATION FRAMES
----------------------------------------------------------------

  Idle Down ....... 5 frames
  Idle Up ......... 5 frames
  Walk Down ....... 4 frames
  Walk Up ......... 4 frames
  Walk Left ....... 4 frames
  Walk Right ...... 4 frames
  Hit ............. 2 frames (full)  /  3 frames (bodyonly)
  Die ............. 10 frames  (+ no-shadow variant)
  Win Right ....... 10 frames  (victory pose, 64 x 64; full/ only)
  Win Left ........ 10 frames  (mirrored from Win Right)
  Attack Down ..... 20 frames  (full: + "_stay" variant)
  Attack Up ....... 20 frames  (full: + "_stay" variant)
  Attack Left ..... 18 frames  (full: + "_stay" variant)
  Attack Right .... 18 frames  (mirrored from Left; full: + "_stay")

  Sizes (both builds): idle / walk / hit use a consistent
  64 x 49 canvas and pivot. Die / die_no_shadow use 73 x 49 (a
  slightly wider canvas for the fall). Attack animations use
  128 x 128 so the full swing arc fits inside the frame. Win
  (full/ only) uses 64 x 64 for the raised sword, but stands on
  the same ground line as idle / walk / hit. Items (bodyonly)
  are 64 x 64 on the same pivot. The pivot (feet center) is
  consistent across every animation AND every item, so swapping
  clips or gear at runtime won't shift the character.

  ATTACK — the two builds differ:
    full/      Sword & shield are drawn into every attack frame.
               Two variants per direction:
                 attack_<dir>/        warrior steps forward inside
                                      the frame (art carries the motion)
                 attack_<dir>_stay/   warrior stays planted (drive the
                                      step in code)
               Pick ONE variant per direction; don't blend them.
    bodyonly/  Body only, moving (forward-step) attacks, one per
               direction, with NO weapon baked in. Add your chosen
               sword from items/ on top to arm the swing.

  Both individual frames (png/single/) and horizontal sprite
  sheets (png/atlas/) are included — pick whichever your engine
  prefers. Power-of-two padded copies are in png/single_pot/ and
  png/atlas_pot/ for engines / GPUs that require POT textures
  (mobile, older OpenGL ES, some compressed formats). The original
  art sits at top-left (0,0) with transparent padding on the
  right/bottom, so per-frame pixel sizes and the pivot are
  identical to the non-POT versions. Attack art is already POT
  (128 x 128, and 2048 x 256 sheets) so those _pot copies are
  byte-identical to the non-POT ones.

  Engine-agnostic — works in Unity, Godot, GameMaker, Construct,
  RPG Maker, and more. GIF previews of every animation are in
  gif/ (1x and 5x), transparent background, for quick visual
  reference and for store page screenshots.


----------------------------------------------------------------
  ITEMS — HOW THE MODULAR PIECES WORK  (bodyonly/)
----------------------------------------------------------------

  The bodyonly/ animations contain NO weapon and NO shield. The
  gear lives in bodyonly/items/ as standalone 64 x 64 sprites that
  share the body's pivot, so you composite them as a second sprite
  layer:

      [ shadow / ground ]
      [ body animation  ]   <- bodyonly/png/single or /atlas
      [ shield / sword  ]   <- bodyonly/items/  (drawn above or
                              below the body depending on facing)

  Because every item sits on the same 64 x 64 canvas and pivot as
  the body, you can parent the item sprite directly to the
  character with a zero offset and it lines up with the hand.

    hand1 / hand2       Bare hand / fist — use when unarmed, or to
                        redraw a hand on top of a held item.
    shield1 ~ shield4   The shield from 4 facings — pick the one
                        matching the body's current direction.
    sword1 ~ sword4     The sword in 4 rotations (up / left / down /
                        right) — pick the one matching the facing.

  Tip: choose the item frame from your character's current facing
  state. Sort the item layer in front of the body for "down/side"
  facings and behind it for "up". (Prefer no compositing? Use the
  full/ build, which already has the sword & shield baked in.)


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
        Slice -> Grid By Cell Size.
          Idle / walk / hit  ->  Pixel Size 64  x 49
          Die / die_no_shadow -> Pixel Size 73  x 49
          Attack_*           ->  Pixel Size 128 x 128
            (2048 x 256 sheet, 16 frames in row 0, remaining
             frames in row 1 — Unity picks them up in order)
        For atlas_pot/ use the SAME pixel sizes — extra empty
        cells at the right edge are transparent and can be left
        unused or deleted in the Sprite Editor.
    5. MODULAR GEAR (bodyonly): add a child SpriteRenderer for the
       held item, import items/ as Sprites, and set its sprite to
       the sword/shield frame matching the body's facing. Same
       pivot = zero local offset. Use Sorting Order to put the item
       in front of (down/side) or behind (up) the body.

  Godot:
    1. Import png/single/ (or atlas/), and bodyonly/items/, into
       your project.
    2. In the Import dock set Filter = Off and Mipmaps = Off.
    3. Use AnimatedSprite2D / AnimationPlayer for the body. For the
       modular build, add a second Sprite2D as a child for the
       equipped item; swap its texture per facing and set z_index
       to sort it.

  General:
    - Loop: idle, walk_*.   One-shot: hit, die, attack_*.
    - For "left", use the included left frames or flip the right
      frames horizontally — both work (same for attack_left /
      attack_right, and for the item pieces).
    - Attack timing: ~6.67 fps (matches all other animations).
      20-frame attacks run ~3.0s, 18-frame attacks run ~2.7s.


----------------------------------------------------------------
  COMING SOON  —  THE OTHER 7 CLASSES
----------------------------------------------------------------

  Warrior is 1 of 8 classes in "Tiny Questers — Complete Pixel
  RPG Asset Pack". The other 7 are on the way — each with the
  same complete animation set (idle, 4-way walk, hit, die,
  attacks) and the same pivot, so they drop straight into the
  same animator setup you build with this Warrior.

    Knight       — heavy-armored sword & shield, the tank
    Priestess    — holy support, healing & buffs
    Bard         — lute-armed traveler, party utility
    Dark Mage    — forbidden magic, shadow & curse attacks
    Mage         — staff-wielding spellcaster, ranged elemental
    Rogue        — hooded daggerman, fast and lethal
    Elf Archer   — bow-wielding ranger, long-range DPS

  The full bundle (+ VFX add-ons: slashes, sparks, magic bursts,
  death poofs) is coming soon. Follow Bobddadoo on GameDev Market to be notified
  the moment it drops — followers get launch-week discounts.


----------------------------------------------------------------
  FEEDBACK & THE FULL PACK
----------------------------------------------------------------

  Spotted a misaligned frame or want a specific animation in the
  full set? Leave a comment on the GameDev Market page — early
  feedback directly shapes "Tiny Questers — Complete Pixel RPG
  Asset Pack".

  Thanks for checking it out — happy dev!  :)


================================================================
  (c) Bobddadoo
================================================================
