<script setup lang="ts" generic="T extends string | number">
defineProps<{ options: { value: T; label: string }[]; label: string; size?: 'md' | 'sm' }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="seg" :class="`seg--${size ?? 'md'}`" role="group" :aria-label="label">
    <button v-for="o in options" :key="String(o.value)" type="button" class="seg__btn" :class="{ 'seg__btn--on': model === o.value }" :aria-pressed="model === o.value" @click="model = o.value">{{ o.label }}</button>
  </div>
</template>

<style scoped>
.seg { display: inline-flex; padding: 3px; background: var(--cream-200); border-radius: 10px; }
.seg__btn { min-height: 34px; padding: 0 14px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-700); font: inherit; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: background-color 0.12s ease-out, color 0.12s ease-out; }
.seg__btn:hover { color: var(--ink-900); }
.seg__btn:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 1px; }
.seg__btn--on { background: #fff; color: var(--ink-900); font-weight: 600; box-shadow: 0 1px 2px rgba(43, 36, 32, 0.12); }
.seg--sm { padding: 2px; border-radius: 8px; }
.seg--sm .seg__btn { min-height: 28px; padding: 0 10px; font-size: 0.75rem; border-radius: 6px; }
/* On touch screens the targets reach 44 px. */
@media (pointer: coarse) { .seg__btn { min-height: 44px; } .seg--sm .seg__btn { min-height: 36px; } }
</style>
