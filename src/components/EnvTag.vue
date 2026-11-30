<script setup lang="ts">
import { computed } from 'vue'
import { useCurrentUserStore } from '@/store/currentUser'

const LABELS: Record<string, string> = { local: 'LOCAL', staging: 'STAGING', testing: 'TEST' }

const user = useCurrentUserStore()
/** Anything that is not production says so; no data (or production) shows nothing. */
const label = computed(() => {
  const env = user.user?.environment
  if (!env || env === 'production') return ''
  return LABELS[env] ?? env.toUpperCase()
})
</script>

<template>
  <span v-if="label" class="env" :title="`Entorno: ${label.toLowerCase()}`">{{ label }}</span>
</template>

<style scoped>
.env { font-size: 0.625rem; font-weight: 700; letter-spacing: 0.08em; color: #7a4e12; background: #f7e6c6; border-radius: 5px; padding: 3px 6px; line-height: 1.2; }
</style>
