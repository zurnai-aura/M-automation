<script setup>
import { computed } from "vue";
const props = defineProps({ payments: Array, days: Number });
const money = (cents) =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
const series = computed(() => {
  const now = new Date();
  return Array.from({ length: props.days }, (_, i) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - props.days + i + 1);
    const next = new Date(date);
    next.setDate(date.getDate() + 1);
    const value = props.payments
      .filter(
        (p) =>
          p.status === "paid" &&
          new Date(p.paidAt) >= date &&
          new Date(p.paidAt) < next,
      )
      .reduce((sum, p) => sum + p.amountCents, 0);
    return { date, value };
  });
});
const max = computed(() =>
  Math.max(
    1000,
    Math.ceil(Math.max(...series.value.map((s) => s.value)) / 500) * 500,
  ),
);
const point = (entry, i) => [
  48 + (i * 644) / (props.days - 1),
  171 - (entry.value / max.value) * 140,
];
const path = computed(() =>
  series.value
    .map((s, i) => `${i ? "L" : "M"}${point(s, i).join(",")}`)
    .join(" "),
);
const total = computed(() => series.value.reduce((sum, s) => sum + s.value, 0));
const ticks = computed(() => [
  0,
  Math.round((props.days - 1) / 3),
  Math.round(((props.days - 1) * 2) / 3),
  props.days - 1,
]);
</script>
<template>
  <div class="chart-summary">
    <strong>{{ money(total) }}</strong
    ><span>received in the last {{ days }} days</span
    ><span class="soft-badge">Sample earnings</span>
  </div>
  <svg
    class="earnings-chart"
    viewBox="0 0 720 218"
    role="img"
    :aria-label="`Daily sample payments for the last ${days} days, total ${money(total)}`"
  >
    <defs>
      <linearGradient id="income-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d5e8d5" stop-opacity=".85" />
        <stop offset="100%" stop-color="#f3f8f2" stop-opacity=".15" />
      </linearGradient>
    </defs>
    <g v-for="n in 4" :key="n">
      <line
        x1="48"
        x2="692"
        :y1="31 + (n - 1) * 46.67"
        :y2="31 + (n - 1) * 46.67"
        stroke="#e9eeeb"
        stroke-dasharray="3 5"
      />
      <text x="1" :y="36 + (n - 1) * 46.67" fill="#8c9791" font-size="12">
        {{ money((max * (4 - n)) / 3) }}
      </text>
    </g>
    <path :d="`${path} L692,171 L48,171 Z`" fill="url(#income-fill)" />
    <path
      :d="path"
      fill="none"
      stroke="#338467"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle
      v-for="(entry, i) in series"
      :key="i"
      :cx="point(entry, i)[0]"
      :cy="point(entry, i)[1]"
      r="3"
      fill="#338467"
    >
      <title>
        {{ entry.date.toLocaleDateString("en-GB") }}: {{ money(entry.value) }}
      </title>
    </circle>
    <text
      v-for="i in ticks"
      :key="i"
      :x="point(series[i], i)[0]"
      y="207"
      :text-anchor="i === 0 ? 'start' : i === days - 1 ? 'end' : 'middle'"
      fill="#8c9791"
      font-size="12"
    >
      {{
        series[i].date.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
        })
      }}
    </text>
  </svg>
</template>
