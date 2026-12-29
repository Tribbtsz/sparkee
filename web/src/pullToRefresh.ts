import { useEffect, useRef } from 'preact/hooks'

/** 松手触发刷新所需的最小拉动距离（px）。 */
const THRESHOLD = 56
/** 刷新期间指示器保持张开的高度（px）。 */
const HOLD = 52
/** 手指位移 → 实际拉动距离的阻尼，越拉越沉。 */
const DAMPING = 0.5
/** 单次最多拉这么远，免得拽出半个屏幕。 */
const MAX_PULL = 88
/** 松手后的回弹曲线与时长，与 style.css 的动效节奏保持一致。 */
const RELEASE_TRANSITION = 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)'

/**
 * 移动端下拉刷新。
 *
 * 只在「列表已经滚到顶部 + 单指向下拖」时才接管手势，其余情况原样交给原生滚动；
 * 松手时超过阈值就调用 onRefresh，并让指示器保持张开到请求结束。
 *
 * 性能：拉动过程直接写 DOM 的 transform / height / opacity，不经过 React state，
 * 避免每帧重渲染整张卡片列表。列表和指示器元素分别通过 ref 传入。
 *
 * 监听必须用原生 addEventListener：touchmove 在被动（passive）监听里
 * preventDefault 无效，会导致下拉时页面和指示器一起动。
 */
export function usePullToRefresh(
  scrollerRef: { current: HTMLElement | null },
  indicatorRef: { current: HTMLElement | null },
  onRefresh: () => Promise<unknown>,
): void {
  // 回调放 ref 里：onRefresh 每次渲染都是新函数，直接进依赖会反复解绑/重绑监听。
  const refreshRef = useRef(onRefresh)
  refreshRef.current = onRefresh
  const busyRef = useRef(false)

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    return bindPullToRefresh(el, indicatorRef.current, {
      isBusy: () => busyRef.current,
      setBusy: (busy) => {
        busyRef.current = busy
      },
      onRefresh: () => refreshRef.current(),
    })
  }, [scrollerRef, indicatorRef])
}

interface Handlers {
  isBusy: () => boolean
  setBusy: (busy: boolean) => void
  onRefresh: () => Promise<unknown>
}

/** 把触摸监听绑到滚动容器上，返回解绑函数。el 已确保非空。 */
function bindPullToRefresh(
  el: HTMLElement,
  indicator: HTMLElement | null,
  h: Handlers,
): () => void {
  let startY = 0
  let tracking = false
  let distance = 0

  function paint(px: number, dragging: boolean) {
    el.style.transform = px > 0 ? `translateY(${px}px)` : ''
    // 手指还在拖时不能有过渡，否则跟不上手；松手后再补一段回弹动画
    el.style.transition = dragging ? 'none' : RELEASE_TRANSITION
    if (indicator) {
      indicator.style.height = `${px}px`
      indicator.style.opacity = px > 0 ? '1' : '0'
      // 0 → 1 的拉动进度：指示器里的转圈跟着放大并旋转半圈
      indicator.style.setProperty('--pull-progress', String(Math.min(px / THRESHOLD, 1)))
      // 拖动时高度必须实时跟手；松手后的回弹/收起则走过渡
      indicator.style.transition = dragging
        ? 'none'
        : 'height 240ms var(--ease-out-expo), opacity 160ms ease-out'
    }
  }

  function start(e: TouchEvent) {
    if (h.isBusy() || e.touches.length !== 1 || el.scrollTop > 0) return
    startY = e.touches[0].clientY
    tracking = true
    distance = 0
  }

  function move(e: TouchEvent) {
    if (!tracking || h.isBusy()) return
    const dy = e.touches[0].clientY - startY
    // 往上滑，或者列表已经滚起来了 → 放弃接管，交回原生滚动
    if (dy <= 0 || el.scrollTop > 0) {
      if (distance !== 0) {
        distance = 0
        paint(0, false)
      }
      tracking = false
      return
    }
    distance = Math.min(dy * DAMPING, MAX_PULL)
    paint(distance, true)
    e.preventDefault()
  }

  function end() {
    if (!tracking) return
    tracking = false

    if (distance >= THRESHOLD) {
      h.setBusy(true)
      paint(HOLD, false)
      void Promise.resolve(h.onRefresh())
        .catch(() => undefined)
        .finally(() => {
          h.setBusy(false)
          paint(0, false)
        })
      return
    }
    distance = 0
    paint(0, false)
  }

  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', end)
  el.addEventListener('touchcancel', end)
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', end)
    el.removeEventListener('touchcancel', end)
  }
}
