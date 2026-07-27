import { useState, useEffect, useRef, useCallback } from 'react'

// 전역 검색 팔레트 (Ctrl+K) — 할일 · 메모 노트 · 회고를 한 번에 찾는다.
// 뷰가 8개를 넘어가면서 "그거 어디 적었더라"를 해결할 진입점이 필요해졌다.
// 결과는 그룹(할일/메모/회고)으로 묶이지만 ↑↓ 이동은 전체를 하나의 평평한 목록처럼 훑는다.

const DEBOUNCE_MS = 150

function formatDateLabel(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return dateStr
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((d - today) / 86400000)
  if (diff === 0) return '오늘'
  if (diff === -1) return '어제'
  if (diff === 1) return '내일'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const SEE_FIELD_KO = { good: '잘된 점', bad: '아쉬운 점', next: '내일 개선' }

export default function CommandPalette({ onClose, onOpenTask, onGoDate, onOpenNote }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ tasks: [], notes: [], memos: [] })
  const [cursor, setCursor] = useState(0)
  const [loading, setLoading] = useState(false)
  const listRef = useRef(null)
  const reqId = useRef(0)

  // 그룹을 평평한 배열로 — ↑↓ 이동과 Enter 선택의 기준
  const flat = [
    ...results.tasks.map((t) => ({ kind: 'task', item: t })),
    ...results.notes.map((n) => ({ kind: 'note', item: n })),
    ...results.memos.map((m) => ({ kind: 'memo', item: m }))
  ]

  useEffect(() => {
    const q = query.trim()
    if (!q) { setResults({ tasks: [], notes: [], memos: [] }); setLoading(false); return }
    setLoading(true)
    const my = ++reqId.current
    const timer = setTimeout(async () => {
      try {
        const r = await window.api.search.all(q)
        // 늦게 도착한 이전 요청이 최신 결과를 덮어쓰지 않게
        if (my !== reqId.current) return
        setResults(r || { tasks: [], notes: [], memos: [] })
        setCursor(0)
      } finally {
        if (my === reqId.current) setLoading(false)
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query])

  const choose = useCallback((entry) => {
    if (!entry) return
    if (entry.kind === 'task') onOpenTask(entry.item)
    else if (entry.kind === 'note') onOpenNote(entry.item.id)
    else if (entry.kind === 'memo') onGoDate(entry.item.date)
    onClose()
  }, [onOpenTask, onOpenNote, onGoDate, onClose])

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => (flat.length === 0 ? 0 : (c + 1) % flat.length))
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => (flat.length === 0 ? 0 : (c - 1 + flat.length) % flat.length))
    }
    if (e.key === 'Enter') { e.preventDefault(); choose(flat[cursor]) }
  }

  // 선택된 항목이 화면 밖으로 나가지 않게
  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="true"]')
    el?.scrollIntoView({ block: 'nearest' })
  }, [cursor, results])

  const total = flat.length
  let running = -1 // flat 인덱스 카운터 (그룹을 렌더하면서 증가)

  const Row = ({ entry, idx, children }) => (
    <button
      data-active={idx === cursor}
      onMouseEnter={() => setCursor(idx)}
      onClick={() => choose(entry)}
      className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
        idx === cursor ? 'bg-indigo-50 dark:bg-indigo-500/20' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
      }`}
    >
      {children}
    </button>
  )

  return (
    <div className="fixed inset-0 bg-black/40 flex items-start justify-center pt-24 z-50" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-xl mx-4 flex flex-col max-h-[65vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700">
          <span className="text-slate-400 dark:text-slate-500 text-sm">🔍</span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="할일 · 메모 · 회고 검색"
            className="flex-1 min-w-0 bg-transparent outline-none text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
          />
          {loading && <span className="text-[11px] text-slate-400 dark:text-slate-500 flex-shrink-0">검색 중…</span>}
          <kbd className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-400 px-1.5 py-0.5 rounded flex-shrink-0">Esc</kbd>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto px-2 py-2">
          {!query.trim() && (
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-8 leading-relaxed">
              할일 제목·메모, 메모 노트, 회고 내용을 검색합니다.<br />
              <span className="text-slate-300 dark:text-slate-600">↑↓ 이동 · Enter 열기</span>
            </p>
          )}

          {query.trim() && !loading && total === 0 && (
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-8">
              "{query.trim()}" 결과가 없어요
            </p>
          )}

          {results.tasks.length > 0 && (
            <>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-3 pt-1 pb-1">할일</p>
              {results.tasks.map((t) => {
                const idx = ++running
                return (
                  <Row key={t.id} entry={{ kind: 'task', item: t }} idx={idx}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-xs flex-shrink-0 ${t.is_completed ? 'text-green-500' : 'text-slate-300 dark:text-slate-600'}`}>
                        {t.is_completed ? '✓' : '○'}
                      </span>
                      <span className={`text-sm truncate ${t.is_completed ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-800 dark:text-slate-100'}`}>
                        {t.title}
                      </span>
                      {t.is_held && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 flex-shrink-0">보류</span>
                      )}
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-auto flex-shrink-0">{formatDateLabel(t.date)}</span>
                    </div>
                    {t.snippet && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 pl-6">{t.snippet}</p>
                    )}
                  </Row>
                )
              })}
            </>
          )}

          {results.notes.length > 0 && (
            <>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-3 pt-2 pb-1">메모</p>
              {results.notes.map((n) => {
                const idx = ++running
                return (
                  <Row key={n.id} entry={{ kind: 'note', item: n }} idx={idx}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs flex-shrink-0">📝</span>
                      <span className="text-sm truncate text-slate-800 dark:text-slate-100">{n.title}</span>
                    </div>
                    {n.snippet && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 pl-6">{n.snippet}</p>
                    )}
                  </Row>
                )
              })}
            </>
          )}

          {results.memos.length > 0 && (
            <>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-3 pt-2 pb-1">회고</p>
              {results.memos.map((m) => {
                const idx = ++running
                return (
                  <Row key={`${m.date}-${m.field}`} entry={{ kind: 'memo', item: m }} idx={idx}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs flex-shrink-0">🗒</span>
                      <span className="text-sm text-slate-800 dark:text-slate-100 flex-shrink-0">{m.date}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 flex-shrink-0">
                        {SEE_FIELD_KO[m.field]}
                      </span>
                    </div>
                    {m.snippet && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 pl-6">{m.snippet}</p>
                    )}
                  </Row>
                )
              })}
            </>
          )}
        </div>

        {total > 0 && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-700 flex gap-3">
            <span className="text-[11px] text-slate-400 dark:text-slate-500"><kbd className="bg-slate-100 dark:bg-slate-700 dark:text-slate-300 px-1 rounded">↑↓</kbd> 이동</span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500"><kbd className="bg-slate-100 dark:bg-slate-700 dark:text-slate-300 px-1 rounded">Enter</kbd> 열기</span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-auto">{total}건</span>
          </div>
        )}
      </div>
    </div>
  )
}
