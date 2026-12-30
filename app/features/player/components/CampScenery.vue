<script setup lang="ts">
import { DECORATIONS, gateSprite, itemSprite } from "~/features/dungeon/tiles/sprites";
import { BANNERS, SHEETS, type SpriteRect } from "~/features/dungeon/tiles/tileset";

type View = "room" | "welcome" | "portrait" | "passage";
type Sheet = "props" | "objects" | "fire";

interface Piece {
  sheet: Sheet;
  sprite: SpriteRect;
  left: number;
  ground: number;
  flame?: { frames: number; pitch: number; duration: number };
}

defineProps<{ view: View }>();

const campfire = DECORATIONS.campfire;
const openGate = gateSprite("violet");
const torch = { x: 128, y: 64, w: 32, h: 32 };
const torchFlame = { frames: 5, pitch: 32, duration: 0.7 };
const supplyTable = { x: 40, y: 129, w: 49, h: 31 };
const barrel = { x: 169, y: 37, w: 16, h: 22 };
const passage = { ...openGate, x: (openGate.frames - 1) * openGate.pitch };
const sheetSizes = {
  props: SHEETS.props,
  objects: SHEETS.objects,
  fire: { width: 200, height: 64 },
};

const scenery: Record<View, Piece[]> = {
  room: [
    { sheet: "props", sprite: BANNERS[3]!, left: 4, ground: 29 },
    { sheet: "props", sprite: BANNERS[0]!, left: 96, ground: 28 },
    { sheet: "objects", sprite: torch, left: 22, ground: 20, flame: torchFlame },
    { sheet: "objects", sprite: torch, left: 82, ground: 20, flame: torchFlame },
    { sheet: "props", sprite: supplyTable, left: 6, ground: 78 },
    { sheet: "props", sprite: barrel, left: 92, ground: 80 },
    { sheet: "objects", sprite: itemSprite(1), left: 12, ground: 94 },
    { sheet: "fire", sprite: campfire, left: 96, ground: 96, flame: campfire },
  ],
  welcome: [
    { sheet: "props", sprite: BANNERS[3]!, left: 8, ground: 33 },
    { sheet: "props", sprite: BANNERS[0]!, left: 92, ground: 32 },
    { sheet: "objects", sprite: torch, left: 36, ground: 25, flame: torchFlame },
    { sheet: "objects", sprite: torch, left: 72, ground: 25, flame: torchFlame },
    { sheet: "props", sprite: supplyTable, left: 8, ground: 83 },
    { sheet: "props", sprite: barrel, left: 93, ground: 77 },
    { sheet: "fire", sprite: campfire, left: 69, ground: 76, flame: campfire },
  ],
  portrait: [
    { sheet: "props", sprite: BANNERS[3]!, left: 29, ground: 50 },
    { sheet: "objects", sprite: torch, left: 76, ground: 57, flame: torchFlame },
    { sheet: "props", sprite: barrel, left: 87, ground: 85 },
    { sheet: "objects", sprite: itemSprite(0), left: 74, ground: 92 },
    { sheet: "fire", sprite: campfire, left: 19, ground: 93, flame: campfire },
  ],
  passage: [
    { sheet: "objects", sprite: passage, left: 51, ground: 94 },
    { sheet: "objects", sprite: torch, left: 12, ground: 70, flame: torchFlame },
    { sheet: "objects", sprite: torch, left: 88, ground: 70, flame: torchFlame },
  ],
};

function pieceStyle({ sheet, sprite, left, ground, flame }: Piece) {
  const { width, height } = sheetSizes[sheet];
  return {
    "--piece-left": `${left}%`,
    "--piece-ground": `${ground}%`,
    "--piece-x": sprite.x,
    "--piece-y": sprite.y,
    "--piece-width": sprite.w,
    "--piece-height": sprite.h,
    "--sheet-width": width,
    "--sheet-height": height,
    "--flame-frames": flame?.frames,
    "--flame-travel": flame ? flame.frames * flame.pitch : undefined,
    "--flame-duration": flame ? `${flame.duration}s` : undefined,
  };
}
</script>

<template>
  <div class="camp-scenery" :class="`camp-scenery--${view}`" aria-hidden="true">
    <span
      v-for="(piece, index) in scenery[view]"
      :key="index"
      class="camp-scenery__piece"
      :class="[
        `camp-scenery__piece--${piece.sheet}`,
        { 'camp-scenery__piece--flame': piece.flame },
      ]"
      :style="pieceStyle(piece)"
    />
  </div>
</template>

<style scoped lang="scss">
.camp-scenery {
  --scenery-pixel: 3px;
  --scenery-floor: 28%;
  --scenery-light: 24% 84%;

  position: absolute;
  inset: 0;
  overflow: clip;
  isolation: isolate;
  pointer-events: none;
  image-rendering: pixelated;
  background:
    linear-gradient(rgb(20 14 22 / 24%), rgb(20 14 22 / 58%)),
    url("~/assets/dongeon/wall.png") center top / calc(96 * var(--scenery-pixel));

  &::before,
  &::after {
    position: absolute;
    content: "";
  }

  &::before {
    inset: auto 0 0;
    block-size: var(--scenery-floor);
    border-block-start: var(--scenery-pixel) solid rgb(14 10 16 / 85%);
    background:
      linear-gradient(
        rgb(18 13 22 / 45%),
        rgb(18 13 22 / 20%) 28%,
        rgb(18 13 22 / 58%)
      ),
      url("~/assets/dongeon/floor.png") center top / calc(64 * var(--scenery-pixel));
  }

  &::after {
    inset: 0;
    z-index: 1;
    background:
      radial-gradient(
        ellipse at var(--scenery-light),
        rgb(255 148 76 / 18%),
        transparent 55%
      ),
      radial-gradient(ellipse at 50% 63%, transparent 32%, rgb(13 10 16 / 54%));
  }

  &__piece {
    --frame-x: calc(-1 * var(--piece-x) * var(--scenery-pixel));

    position: absolute;
    inset-block-start: var(--piece-ground);
    inset-inline-start: var(--piece-left);
    inline-size: calc(var(--piece-width) * var(--scenery-pixel));
    block-size: calc(var(--piece-height) * var(--scenery-pixel));
    background-position: var(--frame-x) calc(-1 * var(--piece-y) * var(--scenery-pixel));
    background-size: calc(var(--sheet-width) * var(--scenery-pixel))
      calc(var(--sheet-height) * var(--scenery-pixel));
    translate: -50% -100%;
    image-rendering: pixelated;
  }

  &__piece--props {
    background-image: url("~/assets/dongeon/props.png");
  }

  &__piece--objects {
    background-image: url("~/assets/dongeon/objects.png");
  }

  &__piece--fire {
    background-image: url("~/assets/dongeon/easter-eggs.png");
  }

  &__piece--flame {
    filter: drop-shadow(0 0 calc(4 * var(--scenery-pixel)) rgb(255 147 74 / 40%));

    @include bp.motion-safe {
      animation: camp-flame var(--flame-duration) steps(var(--flame-frames)) infinite;
    }

    &:nth-child(even) {
      animation-delay: -0.18s;
    }
  }

  &--portrait {
    --scenery-floor: 31%;
    --scenery-light: 22% 78%;
  }

  &--welcome {
    --scenery-floor: 54%;
    --scenery-light: 69% 71%;

    &::after {
      background:
        radial-gradient(
          ellipse at var(--scenery-light),
          rgb(255 148 76 / 28%),
          transparent 50%
        ),
        radial-gradient(
          ellipse at var(--scenery-light),
          transparent 18%,
          rgb(13 10 16 / 62%) 78%
        );
    }

    @media (min-width: 48rem) {
      .camp-scenery__piece--fire {
        --scenery-pixel: 4px;
      }
    }

    @media (max-width: 47.99rem) {
      --scenery-pixel: 2px;
      --scenery-floor: 43%;
      --scenery-light: 50% 80%;

      .camp-scenery__piece--fire {
        inset-inline-start: 50%;
        inset-block-start: 93%;
      }
    }
  }

  &--passage {
    --scenery-pixel: 1px;
    --scenery-floor: 26%;
    --scenery-light: 48% 64%;
  }

  @media (max-width: 41rem) {
    &--room,
    &--portrait {
      --scenery-pixel: 2px;
    }

    &--room &__piece--props,
    &--room &__piece--objects {
      opacity: 0.65;
    }
  }

  @container (width < 13rem) {
    &--portrait {
      --scenery-pixel: 1px;
    }

    &--portrait &__piece--props {
      display: none;
    }
  }
}

@keyframes camp-flame {
  to {
    background-position-x: calc(
      var(--frame-x) - var(--flame-travel) * var(--scenery-pixel)
    );
  }
}
</style>
