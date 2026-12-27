<script setup lang="ts">
/** The drawing of a board without any card: three cards, with a magnifier when filters hid them all. */
defineProps<{ filtered: boolean }>()
</script>

<template>
  <svg
    class="nut-dl-empty__art nut-dl-board-art mb-4 overflow-visible"
    width="104"
    height="70"
    viewBox="0 0 104 70"
    fill="none"
    aria-hidden="true"
  >
    <g class="nut-dl-board-art__back">
      <rect x="5" y="14" width="50" height="38" rx="7" transform="rotate(-9 30 33)" />
      <rect x="49" y="14" width="50" height="38" rx="7" transform="rotate(9 74 33)" />
    </g>
    <rect
      class="nut-dl-board-art__card"
      x="23.5"
      y="8.5"
      width="57"
      height="43"
      rx="7.5"
      stroke="var(--ui-border)"
    />
    <circle cx="34" cy="20" r="3" fill="var(--ui-primary)" />
    <rect class="nut-dl-board-art__title" x="41" y="18" width="24" height="4" rx="2" />
    <rect class="nut-dl-board-art__text" x="31" y="29" width="38" height="3.5" rx="1.75" />
    <rect class="nut-dl-board-art__text" x="31" y="37" width="25" height="3.5" rx="1.75" />
    <template v-if="filtered">
      <path
        d="M86 59l7 7"
        stroke="var(--ui-text-highlighted)"
        stroke-width="3.5"
        stroke-linecap="round"
      />
      <circle
        cx="78"
        cy="51"
        r="11.5"
        fill="var(--ui-bg)"
        stroke="var(--ui-text-highlighted)"
        stroke-width="2.25"
      />
      <path d="M73.5 51h9" stroke="var(--ui-primary)" stroke-width="2.25" stroke-linecap="round" />
    </template>
  </svg>
</template>

<style>
.nut-dl-board-art__back {
  fill: color-mix(in srgb, var(--ui-text) 9%, transparent);
}
.nut-dl-board-art__card {
  fill: var(--ui-bg);
  filter: drop-shadow(0 3px 5px rgb(31 29 26 / 0.09));
}
.nut-dl-board-art__title {
  fill: color-mix(in srgb, var(--ui-text) 26%, transparent);
}
.nut-dl-board-art__text {
  fill: color-mix(in srgb, var(--ui-text) 12%, transparent);
}
</style>
