<script setup>
defineProps({ name: String, size: { type: [Number, String], default: 20 } });
const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  surveys: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 12h8 M8 16h5",
  history: "M3 11a9 9 0 1 1 2.6 7 M3 4v7h7 M12 7v5l3 2",
  layers: "m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5",
  bolt: "m13 2-9 12h7l-1 8 10-12h-7z",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 2-1 4-4 3-3-1-3-1-3-4 1-3 1-3z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  search: "M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5",
  chevron: "m9 5 7 7-7 7",
  down: "m6 9 6 6 6-6",
  wallet:
    "M20 7H5a2 2 0 0 1 0-4h13v4 M3 5v14a2 2 0 0 0 2 2h15V7 M20 11h-6v6h6 M16 14h.01",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  trend: "m3 17 6-6 4 4 8-11 M15 4h6v6",
  refresh:
    "M20 7a9 9 0 0 0-15-2L2 8 M2 2v6h6 M4 17a9 9 0 0 0 15 2l3-3 M22 22v-6h-6",
  check: "m5 12 4 4L19 6",
  external: "M14 3h7v7 M21 3 11 13 M10 3H3v18h18v-7",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7h.01",
  close: "m6 6 12 12 M18 6 6 18",
  play: "m8 4 13 8-13 8z",
  pause: "M8 5v14 M16 5v14",
  shield: "m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z m-4 10 3 3 5-6",
  filter: "M4 6h16 M7 12h10 M10 18h4",
  mail: "M3 5h18v14H3z m0 0 9 8 9-8",
  coins:
    "M12 3c5 0 9 2 9 4s-4 4-9 4-9-2-9-4 4-4 9-4 M3 7v10c0 2 4 4 9 4s9-2 9-4V7 M3 12c0 2 4 4 9 4s9-2 9-4",
};
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name] || paths.grid" />
  </svg>
</template>
