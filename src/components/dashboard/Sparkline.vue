<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ values: number[]; muted?: boolean }>()

const W = 120
const H = 28
const PAD = 3

/** Points of the line; a series that does not move (or is all zeros) is a flat line in the middle. */
const points = computed(() => {
  const v = props.values
  if (v.length < 2) return ''
  const lo = Math.min(...v)
  const hi = Math.max(...v)
  return v.map((n, i) => {
    const x = (i / (v.length - 1)) * W
    const y = hi === lo ? H / 2 : H - PAD - ((n - lo) / (hi - lo)) * (H - PAD * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})
const flat = computed(() => props.values.length < 2 || Math.max(...props.values) === Math.min(...props.values))
</script>

<template>
  <svg class="spark" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <polyline v-if="points" :points="points" class="spark__line" :class="{ 'spark__line--muted': muted, 'spark__line--flat': flat }" />
    <line v-else x1="0" :y1="H / 2" :x2="W" :y2="H / 2" class="spark__line spark__line--flat" />
  </svg>
</template>

<style scoped>
.spark { display: block; width: 100%; height: 28px; overflow: visible; }
.spark__line { fill: none; stroke: var(--rose-600); stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.spark__line--muted { stroke: #8c807a; }
.spark__line--flat { stroke: #cfc5bd; stroke-dasharray: 3 3; }
</style>
