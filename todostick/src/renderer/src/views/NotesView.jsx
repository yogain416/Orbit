import { useState, useEffect, useCallback, useRef } from 'react'
import RichMemoEditor from '../components/RichMemoEditor'

// 메모 노트 뷰 — 스티커 창에만 있던 notes를 메인 창에서 넓게 편집한다.
// 백엔드(window.api.notes.*)는 스티커 창과 동일한 것을 공유하므로 두 창의 내용이 같다.
// 저장은 자동(타이핑 멈춘 뒤 600ms 디바운스 + 노트 전환/언마운트 시 즉시 flush).

const SAVE_DEBOUNCE_MS = 600

function formatWhen(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  if (sameDay) return `오늘 ${hh}:${mm}`
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`
}

// 마크다운 기호를 걷어낸 한 줄 미리보기
function preview(content) {
  return (content || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`>~-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export default function NotesView({ selectedId, onSelectedConsumed }) {
  const [notes, setNotes] = useState([])
  const [currentId, setCurrentId] = useState(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [savedAt, setSavedAt] = useState(null)

  // 저장 대기중인 값 — 노트 전환/언마운트 시 이 값으로 즉시 flush한다.
  const pending = useRef({ id: null, title: null, content: null })
  const timer = useRef(null)

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const { id, title: t, content: c } = pending.current
    if (!id) return
    const patch = {}
    if (t !== null) patch.title = t
    if (c !== null) patch.content = c
    pending.current = { id: null, title: null, content: null }
    if (Object.keys(patch).length === 0) return
    await window.api.notes.update(id, patch)
    setSavedAt(new Date().toISOString())
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch, updated_at: new Date().toISOString() } : n)))
  }, [])

  const queueSave = useCallback((patch) => {
    pending.current = { ...pending.current, id: currentId, ...patch }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { flush() }, SAVE_DEBOUNCE_MS)
  }, [currentId, flush])

  const load = useCallback(async (preferId) => {
    const list = await window.api.notes.list()
    setNotes(list)
    const target = list.find((n) => n.id === preferId) || list[0] || null
    if (target) {
      setCurrentId(target.id)
      setTitle(target.title || '')
      setContent(target.content || '')
    } else {
      setCurrentId(null); setTitle(''); setContent('')
    }
    return list
  }, [])

  useEffect(() => { load() }, [load])

  // 언마운트(뷰 전환) 시 저장 누락 방지
  useEffect(() => () => { flush() }, [flush])

  // 검색 팔레트에서 넘어온 노트를 선택
  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    flush().then(() => {
      if (cancelled) return
      load(selectedId).then(() => onSelectedConsumed?.())
    })
    return () => { cancelled = true }
  }, [selectedId, flush, load, onSelectedConsumed])

  const selectNote = async (id) => {
    if (id === currentId) return
    await flush()
    const note = notes.find((n) => n.id === id)
    if (!note) return
    setCurrentId(id)
    setTitle(note.title || '')
    setContent(note.content || '')
  }

  const handleCreate = async () => {
    await flush()
    const created = await window.api.notes.create({ title: '새 메모', content: '' })
    await load(created.id)
  }

  const handleDelete = async () => {
    if (!currentId) return
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    pending.current = { id: null, title: null, content: null }
    await window.api.notes.delete(currentId)
    setDeleteConfirm(false)
    await load()
  }

  const current = notes.find((n) => n.id === currentId) || null

  return (
    <div className="flex h-full">
      {/* 노트 목록 */}
      <aside className="w-60 flex-shrink-0 border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-100 dark:border-slate-700">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">📝 메모 {notes.length > 0 && <span className="text-xs font-normal text-slate-400 dark:text-slate-500">{notes.length}</span>}</span>
          <button
            onClick={handleCreate}
            title="새 메모"
            className="w-6 h-6 flex items-center justify-center rounded-md text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors text-base leading-none"
          >
            +
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {notes.length === 0 && (
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center px-3 py-6 leading-relaxed">
              메모가 없어요.<br />+ 를 눌러 시작하세요.
            </p>
          )}
          {notes.map((n) => {
            const active = n.id === currentId
            return (
              <button
                key={n.id}
                onClick={() => selectNote(n.id)}
                className={`w-full text-left px-3 py-2 border-l-2 transition-colors ${
                  active
                    ? 'border-l-indigo-500 bg-indigo-50 dark:bg-indigo-500/15'
                    : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <p className={`text-xs font-semibold truncate ${active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-700 dark:text-slate-200'}`}>
                  {n.title || '제목 없음'}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                  {preview(n.content) || '내용 없음'}
                </p>
                <p className="text-[10px] text-slate-300 dark:text-slate-600 mt-0.5">{formatWhen(n.updated_at)}</p>
              </button>
            )
          })}
        </div>
      </aside>

      {/* 편집 영역 */}
      <section className="flex-1 min-w-0 flex flex-col bg-slate-50 dark:bg-slate-900">
        {!current ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-6">
            <span className="text-4xl">📝</span>
            <p className="text-sm text-slate-500 dark:text-slate-400">메모를 만들어 아이디어를 모아보세요</p>
            <button
              onClick={handleCreate}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition-colors"
            >
              + 첫 메모 만들기
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 px-5 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <input
                value={title}
                onChange={(e) => { setTitle(e.target.value); queueSave({ title: e.target.value }) }}
                onBlur={flush}
                placeholder="제목"
                maxLength={80}
                className="flex-1 min-w-0 text-base font-bold bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder-slate-300 dark:placeholder-slate-600"
              />
              <span className="text-[11px] text-slate-400 dark:text-slate-500 flex-shrink-0">
                {savedAt ? `저장됨 ${formatWhen(savedAt)}` : formatWhen(current.updated_at)}
              </span>
              <button
                onClick={() => setDeleteConfirm(true)}
                title="메모 삭제"
                className="text-xs text-slate-400 dark:text-slate-500 hover:text-red-500 px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors flex-shrink-0"
              >
                삭제
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <RichMemoEditor
                key={currentId}
                value={content}
                onChange={(md) => { setContent(md); queueSave({ content: md }) }}
                onBlur={flush}
                containerClassName="rich-memo-shell max-w-3xl mx-auto"
              />
            </div>
          </>
        )}
      </section>

      {deleteConfirm && current && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setDeleteConfirm(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-6 mx-4 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-1">메모 삭제</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
              <span className="font-medium text-slate-700 dark:text-slate-200">"{current.title || '제목 없음'}"</span>을 삭제할까요? 되돌릴 수 없습니다.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteConfirm(false)}
                className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
