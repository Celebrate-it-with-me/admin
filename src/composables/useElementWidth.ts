import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** The width of an element, kept up to date; it starts watching when the element appears (blocks render after loading). */
export function useElementWidth(el: Ref<HTMLElement | null>, fallback: number) {
  const width = ref(fallback)
  let observer: ResizeObserver | undefined

  watch(el, element => {
    observer?.disconnect()
    if (!element) return
    width.value = element.clientWidth || width.value
    observer = new ResizeObserver(entries => { width.value = Math.floor(entries[0].contentRect.width) || width.value })
    observer.observe(element)
  }, { flush: 'post', immediate: true })

  onBeforeUnmount(() => observer?.disconnect())
  return width
}
