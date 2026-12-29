import { useEffect, useRef, useState } from 'preact/hooks'
import { CalendarMonth, Close, Menu, Search } from '../icons'
import { DatePicker } from './DatePicker'
import { Spinner } from './Spinner'

interface Props {
  query: string
  searchBusy: boolean
  selectedDate: string | null
  onQueryChange: (value: string) => void
  onSubmitSearch: (value: string) => void
  onClearQuery: () => void
  onPickDate: (date: string | null) => void
  onOpenSidebar: () => void
}

/** 顶栏：搜索框 + 日期筛选（窄屏另有汉堡菜单）。 */
export function TopBar({
  query,
  searchBusy,
  selectedDate,
  onQueryChange,
  onSubmitSearch,
  onClearQuery,
  onPickDate,
  onOpenSidebar,
}: Props) {
  const [dateOpen, setDateOpen] = useState(false)
  const dateBtnRef = useRef<HTMLButtonElement | null>(null)
  // 输入文字只留在本组件内，避免每敲一个字就重渲染整张闪念列表；
  // 外部筛选变化（提交、清除、切换服务器）时再同步回来。
  const [text, setText] = useState(query)
  useEffect(() => {
    setText(query)
  }, [query])

  return (
    <header class="flex h-16 shrink-0 items-center gap-1 bg-scaffold px-3 md:gap-2 md:px-7">
      <button
        type="button"
        title="菜单"
        aria-label="打开侧栏"
        class="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-[background-color,color,scale] duration-150 hover:bg-black/[0.06] active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100 md:hidden dark:hover:bg-white/[0.08]"
        onClick={onOpenSidebar}
      >
        <Menu size={24} />
      </button>

      {/* ---- 搜索框 ---- */}
      <div class="search-shell relative flex h-[46px] min-w-0 max-w-[480px] flex-1 items-center rounded-full bg-surface-2 pr-1.5 pl-4">
        <span class="mr-2.5 flex shrink-0 items-center text-ink-2">
          {searchBusy ? (
            <Spinner key="busy" size={18} width={2.2} class="fade-in" />
          ) : (
            <Search key="idle" size={22} class="fade-in" />
          )}
        </span>
        <input
          type="text"
          value={text}
          placeholder="搜索闪念内容..."
          enterkeyhint="search"
          class="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
          onInput={(e) => {
            const value = e.currentTarget.value
            setText(value)
            onQueryChange(value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (e.isComposing || e.keyCode === 229) return
              e.preventDefault()
              onSubmitSearch(text)
            }
          }}
        />
        {text.length > 0 && (
          <button
            type="button"
            title="清除搜索"
            aria-label="清除搜索"
            class="pop-in grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-2 transition-[background-color,color,scale] duration-150 hover:bg-black/[0.06] active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:bg-white/[0.08]"
            onClick={() => {
              setText('')
              onClearQuery()
            }}
          >
            <Close size={18} />
          </button>
        )}
      </div>

      {/* 宽屏才要这段占位把右侧图标顶到最右；窄屏必须隐藏，
          否则它会和搜索框抢 flex-1，把搜索框挤窄到文字显示不全。 */}
      <div class="hidden flex-1 md:block" />

      {/* ---- 日期筛选：自己画的日历浮层，不用原生 date 选择器 ---- */}
      <button
        ref={dateBtnRef}
        type="button"
        title={selectedDate === null ? '按日期筛选' : `当前筛选: ${selectedDate} · 点击修改`}
        aria-label="按日期筛选"
        aria-haspopup="dialog"
        aria-expanded={dateOpen}
        class="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-[background-color,color,scale] duration-150 hover:bg-black/[0.06] active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:bg-white/[0.08]"
        onClick={() => setDateOpen((v) => !v)}
      >
        <span class={selectedDate ? 'text-lime' : undefined}>
          <CalendarMonth size={24} />
        </span>
      </button>

      <span class="hidden w-1 md:block" />

      {dateOpen && (
        <DatePicker
          value={selectedDate}
          anchorRef={dateBtnRef}
          onPick={(date) => {
            onPickDate(date)
            setDateOpen(false)
          }}
          onClear={() => onPickDate(null)}
          onClose={() => setDateOpen(false)}
        />
      )}
    </header>
  )
}
