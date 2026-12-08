<script setup>
defineProps({ platform: Object, small: Boolean });
</script>
<template>
  <span
    class="platform-mark"
    :class="{ small }"
    :style="{ background: platform?.color || '#416956' }"
    aria-hidden="true"
    >{{ platform?.initials || "?" }}</span
  >
</template>
