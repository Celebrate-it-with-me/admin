<script setup lang="ts">
import TheLogo from "@/components/TheLogo.vue";
import { useAppStore } from "@/store/app";
import { useRoute, useRouter } from "vue-router";
import { useCurrentUserStore } from "@/store/currentUser";
import { useDisplay } from "vuetify";
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { visibleNav } from "@/config/navigation";
import { builtKeys } from "@/modules";
import { usePendingStore } from "@/store/pending";
import GlobalSearch from "@/components/GlobalSearch.vue";

const store = useAppStore()
const route = useRoute()
const router = useRouter()
const currentUser = useCurrentUserStore()
const { mdAndUp } = useDisplay()
const pending = usePendingStore()

// Counters for the menu (badge on Soporte, dot on Salud del sistema): asked on entering, when the tab comes back and every 2 minutes.
onMounted(() => pending.start())
onBeforeUnmount(() => pending.stop())

// Open on desktop, closed on a phone (and closes after choosing a section there).
store.navigationDrawer = mdAndUp.value
watch(() => route.path, () => { if (!mdAndUp.value) store.navigationDrawer = false })

// Menu groups; items not built yet are marked and open the "en construcción" page.
const groups = computed(() => visibleNav(currentUser.can).map(g => ({ ...g, items: g.items.map(i => ({ ...i, to: { name: i.key } })) })))

const isHome = computed(() => route.name === 'MainDashboard')

const HEALTH_DOT: Record<string, string> = { ok: 'Servicios operativos', warning: 'Algún servicio con aviso', error: 'Algún servicio con error' }
const healthDot = computed(() => (pending.health && HEALTH_DOT[pending.health.status] ? pending.health.status : ''))
const showSoon = (item: { key: string; soon?: boolean }) => item.soon && !builtKeys.has(item.key)
const hasAppend = (item: { key: string; soon?: boolean }) => showSoon(item) || (item.key === 'Support' && pending.supportNew > 0) || (item.key === 'Health' && !!healthDot.value)

const logout = () => {
  currentUser.logout()
  router.push({ name: 'Home' })
}
</script>

<template>
  <v-navigation-drawer v-model="store.navigationDrawer" color="surface" border="e" :permanent="mdAndUp">
    <div class="logo-row">
      <the-logo />
    </div>

    <nav class="menu" aria-label="Secciones">
      <div v-for="g in groups" :key="g.key" class="section">
        <!-- Sections are plain headings (no folding): the whole menu is visible at once. A group without a title (Inicio) has none. -->
        <p v-if="g.title" class="section__title">{{ g.title }}</p>
        <ul class="section__list" :aria-label="g.title || undefined">
          <li v-for="item in g.items" :key="item.key">
            <v-list-item
              :prepend-icon="item.icon"
              :to="item.to"
              :exact="!g.title"
              color="primary"
              rounded="lg"
              class="item"
            >
              <v-list-item-title>{{ item.title }}</v-list-item-title>
              <template v-if="hasAppend(item)" #append>
                <span v-if="showSoon(item)" class="soon-tag" title="En construcción">Pronto</span>
                <span v-else-if="item.key === 'Support'" class="nav-badge"><span aria-hidden="true">{{ pending.supportNew }}</span><span class="sr-only">{{ pending.supportNew === 1 ? '1 solicitud sin responder' : `${pending.supportNew} solicitudes sin responder` }}</span></span>
                <span v-else class="nav-dot" :class="`nav-dot--${healthDot}`" role="img" :aria-label="HEALTH_DOT[healthDot]" :title="HEALTH_DOT[healthDot]" />
              </template>
            </v-list-item>
          </li>
        </ul>
      </div>
    </nav>

    <template #append>
      <div class="px-5 pb-3 text-caption text-medium-emphasis">{{ store.appVersion }}</div>
    </template>
  </v-navigation-drawer>

  <v-app-bar>
    <v-app-bar-nav-icon v-if="!mdAndUp" aria-label="Abrir el menú" @click="store.navigationDrawer = !store.navigationDrawer" />
    <!-- Inicio has its own h1 (the greeting), so there the last crumb is plain text; every other page keeps its title as the h1. -->
    <nav class="crumbs" :class="{ 'crumbs--home': isHome }" aria-label="Ruta">
      <span class="crumbs__root" aria-hidden="true">Admin /</span>
      <span v-if="isHome" class="crumbs__current" aria-current="page">{{ route.meta?.pageTitle ?? '' }}</span>
      <h1 v-else class="page-title">{{ route.meta?.pageTitle ?? '' }}</h1>
    </nav>
    <v-spacer />
    <global-search />
    <v-menu>
      <template #activator="{ props }">
        <v-btn v-bind="props" variant="text" append-icon="mdi-chevron-down" class="mr-2">
          <v-avatar color="rose-lighten-4" size="32" class="mr-2">
            <span class="text-caption font-weight-bold">{{ (currentUser.user.email ?? '?').slice(0, 1).toUpperCase() }}</span>
          </v-avatar>
          <span class="d-none d-md-inline">{{ currentUser.user.email }}</span>
        </v-btn>
      </template>
      <v-list min-width="220">
        <v-list-item class="text-medium-emphasis" :title="currentUser.user.email" />
        <v-divider />
        <v-list-item prepend-icon="mdi-account-circle-outline" title="Mi cuenta" :to="{ name: 'Account', query: { tab: 'profile' } }" />
        <v-list-item prepend-icon="mdi-shield-lock-outline" title="Seguridad" :to="{ name: 'Account', query: { tab: 'security' } }" />
        <v-divider />
        <v-list-item prepend-icon="mdi-logout" title="Cerrar sesión" @click="logout()" />
      </v-list>
    </v-menu>
  </v-app-bar>

  <v-main>
    <div class="content">
      <router-view />
    </div>
  </v-main>
</template>

<style scoped>
.logo-row { padding: 16px 20px 8px; }
.menu { padding: 0 12px 12px; overflow-y: auto; }
.section + .section { margin-top: 2px; }
.section__title { margin: 0; padding: 8px 12px 2px; font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-500); }
.section__list { list-style: none; margin: 0; padding: 0; }
.item { min-height: 34px !important; padding-block: 0 !important; }
.item :deep(.v-list-item__prepend > .v-icon) { font-size: 20px; margin-inline-end: 12px; opacity: 0.85; }
.item :deep(.v-list-item-title) { font-size: 0.875rem; }
.item :deep(.v-list-item__spacer) { width: 0; }
/* Touch: the targets reach 44 px. */
@media (pointer: coarse), (max-width: 959px) { .item { min-height: 44px !important; } }
.soon-tag { font-size: 0.6875rem; font-weight: 700; color: #7a5c1e; background: #f6ecd4; border-radius: 6px; padding: 1px 6px; }
.crumbs { display: flex; align-items: baseline; gap: 8px; margin-left: 16px; min-width: 0; flex: 0 1 auto; white-space: nowrap; font-size: 0.875rem; color: var(--ink-500); }
.crumbs__root { display: none; }
/* Every page keeps its title as it was (Fraunces, 24 px); only Inicio turns it into a small crumb. */
.page-title { font-family: var(--font-heading); font-size: 1.5rem; font-weight: 500; line-height: 1.2; margin: 0; color: var(--ink-900); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.crumbs__current { font-size: 0.875rem; font-weight: 600; color: var(--ink-900); }
@media (min-width: 600px) { .crumbs__root { display: inline; } }
/* On a phone the long titles (Salud del sistema) are shown whole: smaller, and they may take a second line before being cut. */
@media (max-width: 599px) {
  .crumbs { margin-left: 4px; white-space: normal; }
  .page-title { font-size: 1.25rem; line-height: 1.15; white-space: normal; overflow: visible; }
}
.nav-badge { min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--rose-600); color: #fff; font-size: 0.75rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.nav-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.nav-dot--ok { background: #2f7d4f; }
.nav-dot--warning { background: #b7791f; }
.nav-dot--error { background: #b3362e; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.content { max-width: 1200px; margin: 0 auto; padding: 24px 16px 48px; }
@media (min-width: 960px) { .content { padding: 32px 32px 64px; } }
</style>
