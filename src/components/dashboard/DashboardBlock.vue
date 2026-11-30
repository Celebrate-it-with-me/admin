<script setup lang="ts">
import { computed, useId } from 'vue'

export type BlockState = 'ready' | 'loading' | 'error' | 'empty'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  state?: BlockState
  /** Empty state: what is missing and what happens next. */
  emptyTitle?: string
  emptyText?: string
  emptyIcon?: string
  /** The empty state is good news ("Todo en orden"): a green icon. */
  emptyOk?: boolean
  /** The dark block (Uso real). */
  dark?: boolean
  /** No visible header and no padding when ready: the content is the card (the KPI strip). The title stays for screen readers. */
  bare?: boolean
}>(), { state: 'ready', emptyIcon: 'mdi-chart-box-outline' })

defineEmits<{ retry: [] }>()

const id = useId()
const busy = computed(() => props.state === 'loading')
</script>

<template>
  <section class="block" :class="{ 'block--dark': dark, 'block--bare': bare && state === 'ready' }" :aria-labelledby="id" :aria-busy="busy">
    <header class="block__head" :class="{ 'sr-only': bare && state === 'ready' }">
      <div class="block__titles">
        <h2 :id="id" class="block__title">{{ title }}</h2>
        <p v-if="subtitle && state !== 'error'" class="block__sub">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions && state === 'ready'" class="block__actions"><slot name="actions" /></div>
    </header>

    <div v-if="state === 'loading'" class="skeleton" role="status">
      <span class="sr-only">Cargando…</span>
      <span class="skeleton__bar skeleton__bar--wide" />
      <span class="skeleton__bar" />
      <span class="skeleton__bar skeleton__bar--short" />
    </div>

    <div v-else-if="state === 'error'" class="notice" role="alert">
      <v-icon icon="mdi-alert-circle-outline" size="28" class="notice__icon notice__icon--error" aria-hidden="true" />
      <p class="notice__title">No pudimos cargar esto</p>
      <p class="notice__text">Puede ser un fallo pasajero. Inténtalo de nuevo.</p>
      <v-btn :variant="dark ? 'outlined' : 'tonal'" size="small" class="notice__btn" @click="$emit('retry')">Reintentar</v-btn>
    </div>

    <div v-else-if="state === 'empty'" class="notice">
      <v-icon :icon="emptyIcon" size="28" class="notice__icon" :class="{ 'notice__icon--ok': emptyOk }" aria-hidden="true" />
      <p class="notice__title">{{ emptyTitle }}</p>
      <p v-if="emptyText" class="notice__text">{{ emptyText }}</p>
      <slot name="empty" />
    </div>

    <div v-else class="block__body"><slot /></div>

    <footer v-if="$slots.foot && (state === 'ready' || state === 'empty')" class="block__foot"><slot name="foot" /></footer>
  </section>
</template>

<style scoped>
.block { display: flex; flex-direction: column; gap: 14px; min-width: 0; box-sizing: border-box; background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 20px 22px; color: var(--ink-900); }
.block--bare { padding: 0; gap: 0; overflow: hidden; }
.block--dark { background: #2b2420; border-color: #2b2420; color: #fbf7f2; }
.block__head { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px 12px; }
.block__titles { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1 1 auto; }
.block__title { margin: 0; font-family: var(--font-heading); font-size: 1.25rem; font-weight: 500; line-height: 1.25; }
.block__sub { margin: 0; font-size: 0.8125rem; line-height: 1.45; color: var(--ink-500); }
.block--dark .block__sub { color: #d6ccc4; }
.block__actions { margin-left: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.block__body { display: flex; flex-direction: column; gap: 14px; flex: 1 1 auto; min-width: 0; }
.block--bare .block__body { gap: 0; }
.block__foot { margin-top: auto; }

.notice { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 4px; padding: 20px 8px 8px; min-height: 140px; }
.notice__icon { color: var(--ink-500); margin-bottom: 6px; }
.block--dark .notice__icon { color: #d6ccc4; }
.notice__icon--error { color: #b3362e; }
.notice__icon--ok { color: #2f7d4f; }
.notice__title { margin: 0; font-size: 0.9375rem; font-weight: 600; }
.notice__text { margin: 0; max-width: 34ch; font-size: 0.8125rem; line-height: 1.5; color: var(--ink-500); }
.block--dark .notice__text { color: #d6ccc4; }
.notice__btn { margin-top: 10px; min-height: 44px; color: var(--rose-700); }
.block--dark .notice__btn { color: #fbf7f2; }

.skeleton { display: flex; flex-direction: column; gap: 12px; flex: 1 1 auto; padding-top: 4px; }
.skeleton__bar { display: block; height: 14px; width: 70%; border-radius: 7px; background: #efe6dc; animation: pulse 1.4s ease-out infinite alternate; }
.skeleton__bar--wide { height: 72px; width: 100%; border-radius: 12px; }
.skeleton__bar--short { width: 45%; }
.block--dark .skeleton__bar { background: #4a403c; }
@keyframes pulse { from { opacity: 1; } to { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .skeleton__bar { animation: none; } }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
</style>
