<script setup>
import Icon from "./Icon.vue";
import PlatformMark from "./PlatformMark.vue";
defineProps({ opportunities: Array, platforms: Array, threshold: Number });
defineEmits(["select"]);
const money = (cents) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
</script>
<template>
  <div class="table-scroll">
    <table class="opportunity-table">
      <thead>
        <tr>
          <th>Survey / platform</th>
          <th>Reward</th>
          <th>Duration</th>
          <th>Est. / hour</th>
          <th><span class="sr-only">Action</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="survey in opportunities" :key="survey.id">
          <td>
            <div class="survey-name">
              <PlatformMark
                :platform="platforms.find((p) => p.id === survey.platformId)"
                small
              />
              <div>
                <button
                  class="text-button survey-title"
                  @click="$emit('select', survey)"
                >
                  {{ survey.title }}</button
                ><span class="subline"
                  >{{ platforms.find((p) => p.id === survey.platformId)?.name
                  }}<span class="separator">·</span>{{ survey.category }}</span
                >
              </div>
            </div>
          </td>
          <td class="money">{{ money(survey.rewardCents) }}</td>
          <td>
            <span class="duration"
              ><Icon name="clock" :size="14" />{{
                survey.durationMinutes
              }}
              min</span
            >
          </td>
          <td>
            <span
              class="rate-badge"
              :class="{ qualified: survey.hourlyCents >= threshold }"
              >{{
                survey.hourlyCents === null
                  ? "Unknown"
                  : money(survey.hourlyCents)
              }}</span
            >
          </td>
          <td>
            <button
              class="icon-button row-open"
              :aria-label="`Review ${survey.title}`"
              @click="$emit('select', survey)"
            >
              <Icon name="chevron" :size="18" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="!opportunities.length" class="empty-state">
      <Icon name="surveys" :size="32" /><strong
        >No opportunities match your filters</strong
      ><span>Try another platform or a lower hourly target.</span>
    </div>
  </div>
</template>
