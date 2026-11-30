<script setup lang="ts">
import TheLogo from "@/components/TheLogo.vue";
import { useAppStore } from "@/store/app";
import { useRoute, useRouter } from "vue-router";
import { useCurrentUserStore } from "@/store/currentUser";
import { useDisplay } from "vuetify";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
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

// Every section stays open (decision D3): the whole menu is one glance.
// The group of the page you are on is highlighted in the header.
const groupOf = (name: unknown) => groups.value.find(g => g.title && g.items.some(i => i.key === name))?.key
const activeGroup = computed(() => groupOf(route.name))
const allGroups = computed(() => groups.value.filter(g => g.title).map(g => g.key))
const opened = ref<string[]>(allGroups.value)
watch(allGroups, keys => { opened.value = keys })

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
    <div class="px-5 pt-5 pb-6">
      <the-logo />
    </div>

    <nav class="menu" aria-label="Secciones">
      <v-list v-model:opened="opened" nav density="compact" class="px-3" open-strategy="multiple">
        <template v-for="g in groups" :key="g.key">
          <!-- A group without a title (Inicio) is just an item. -->
          <v-list-item
            v-for="item in g.title ? [] : g.items"
            :key="item.key"
            :prepend-icon="item.icon"
            :title="item.title"
            :to="item.to"
            exact
            color="primary"
            rounded="lg"
          />

          <v-list-group v-if="g.title" :value="g.key">
            <template #activator="{ props }">
              <v-list-item v-bind="props" :prepend-icon="g.icon" :title="g.title" rounded="lg" class="group-head" :class="{ 'group-head--active': g.key === activeGroup }" />
            </template>
            <v-list-item
              v-for="item in g.items"
              :key="item.key"
              :prepend-icon="item.icon"
              :to="item.to"
              color="primary"
              rounded="lg"
            >
              <v-list-item-title>{{ item.title }}</v-list-item-title>
              <template v-if="hasAppend(item)" #append>
                <span v-if="showSoon(item)" class="soon-tag" title="En construcción">Pronto</span>
                <span v-else-if="item.key === 'Support'" class="nav-badge"><span aria-hidden="true">{{ pending.supportNew }}</span><span class="sr-only">{{ pending.supportNew === 1 ? '1 solicitud sin responder' : `${pending.supportNew} solicitudes sin responder` }}</span></span>
                <span v-else class="nav-dot" :class="`nav-dot--${healthDot}`" role="img" :aria-label="HEALTH_DOT[healthDot]" :title="HEALTH_DOT[healthDot]" />
              </template>
            </v-list-item>
          </v-list-group>
        </template>
      </v-list>
    </nav>

    <template #append>
      <div class="px-5 pb-4 text-caption text-medium-emphasis">{{ store.appVersion }}</div>
    </template>
  </v-navigation-drawer>

  <v-app-bar>
    <v-app-bar-nav-icon v-if="!mdAndUp" aria-label="Abrir el menú" @click="store.navigationDrawer = !store.navigationDrawer" />
    <nav class="crumbs" aria-label="Ruta"><span class="crumbs__root" aria-hidden="true">Admin /</span><h1 class="page-title">{{ route.meta?.pageTitle ?? '' }}</h1></nav>
    <v-spacer />
    <global-search />
    <v-menu>
      <template #activator="{ props }">
        <v-btn v-bind="props" variant="text" append-icon="mdi-chevron-down" class="mr-2">
          <v-avatar color="rose-lighten-4" size="32" class="mr-2">
            <span class="text-caption font-weight-bold">{{ (currentUser.user.email ?? '?').slice(0, 1).toUpperCase() }}</span>
          </v-avatar>
          <span class="d-none d-sm-inline">{{ currentUser.user.email }}</span>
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
.menu { padding-bottom: 16px; }
.group-head { font-weight: 600; }
/* Sub-items: a small step in, so long names and the "Pronto" tag still fit. */
:deep(.v-list-group) { --list-indent-size: 8px; }
:deep(.v-list-group__items .v-list-item) { padding-inline-start: 16px !important; }
:deep(.v-list-item__spacer) { width: 12px; }
.group-head--active :deep(.v-list-item-title), .group-head--active :deep(.v-icon) { color: var(--rose-700); }
.soon-tag { font-size: 0.6875rem; font-weight: 700; color: #7a5c1e; background: #f6ecd4; border-radius: 6px; padding: 1px 6px; }
.crumbs { display: flex; align-items: baseline; gap: 6px; margin-left: 16px; min-width: 0; font-size: 0.875rem; color: var(--ink-500); }
.crumbs__root { display: none; }
.page-title { font-family: var(--font-body); font-size: 0.875rem; font-weight: 600; letter-spacing: 0; color: var(--ink-900); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (min-width: 600px) { .crumbs__root { display: inline; } }
.nav-badge { min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--rose-600); color: #fff; font-size: 0.75rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.nav-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.nav-dot--ok { background: #2f7d4f; }
.nav-dot--warning { background: #b7791f; }
.nav-dot--error { background: #b3362e; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.content { max-width: 1200px; margin: 0 auto; padding: 24px 16px 48px; }
@media (min-width: 960px) { .content { padding: 32px 32px 64px; } }
</style>
