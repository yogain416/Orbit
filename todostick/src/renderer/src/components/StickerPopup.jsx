import { useState, useEffect, useCallback, useRef } from 'react'
import { getTodayStr } from '../utils/date'
import RichMemoEditor from './RichMemoEditor'
import { PriorityMeter } from './PriorityBadge'
import { taskPriority, nextPriority, priorityLabel, PRIORITY_NONE, PRIORITY_HIGH } from '../utils/priority'
import { colorTagTitle } from '../utils/colorTags'

const STICKER_W = 280
const STICKER_H_FULL = 360
const STICKER_H_COLLAPSED = 46
const STICKER_MIN_W = 240
const STICKER_MIN_H = 200

const STICKER_COLOR_DOT = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
}

const TABS = [
  { id: 'today', label: '오늘' },
  { id: 'see', label: '회고' },
  { id: 'memo', label: '메모' },
]

const TAB_TITLES = {
  today: '오늘 할 일',
  see: '오늘의 회고',
  memo: '메모장',
}

export default function StickerPopup() {
  const [tasks, setTasks] = useState([])
  const [colorLabels, setColorLabels] = useState({})
  const [collapsed, setCollapsed] = useState(false)
  const [toast, setToast] = useState(null)
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const [quickTitle, setQuickTitle] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  const [completionNoteTask, setCompletionNoteTask] = useState(null)
  const [activeTab, setActiveTab] = useState('today')
  const [memoText, setMemoText] = useState('')
  // 메모 노트 목록 + 현재 선택된 노트 id. notes[].id가 currentNoteId가 됨.
  const [notes, setNotes] = useState([])
  const [currentNoteId, setCurrentNoteId] = useState(null)
  const [showNotesList, setShowNotesList] = useState(false)
  const [seeGood, setSeeGood] = useState('')
  const [seeBad, setSeeBad] = useState('')
  const [seeNext, setSeeNext] = useState('')
  const seeRef = useRef({ good: '', bad: '', next: '' })
  // 펼친 상태의 현재 크기(접기/펼치기·리사이즈가 공유). 마운트 시 실제 창 크기로 초기화.
  const sizeRef = useRef({ w: STICKER_W, h: STICKER_H_FULL })
  const resizingRef = useRef(false)
  const today = getTodayStr()

  useEffect(() => {
    sizeRef.current = { w: window.innerWidth, h: window.innerHeight }
  }, [])

  const load = useCallback(async () => {
    const data = await window.api.tasks.getByDate(today)
    setTasks(data)
  }, [today])

  // 노트 목록 로드. 비어있으면 '새 메모' 빈 노트 1개 자동 생성 → 메모 탭이 항상 사용 가능한 상태로.
  const loadMemo = useCallback(async () => {
    let list = await window.api.notes.list()
    if (!list || list.length === 0) {
      const created = await window.api.notes.create({ title: '새 메모', content: '' })
      list = [created]
    }
    setNotes(list)
    // 현재 선택 노트 유지 (목록에 있으면) — 아니면 첫 노트
    setCurrentNoteId((prev) => {
      if (prev && list.some((n) => n.id === prev)) return prev
      return list[0].id
    })
    const sel = list.find((n) => n.id === currentNoteId) || list[0]
    setMemoText(sel.content || '')
  }, [currentNoteId])

  const switchNote = useCallback((id) => {
    const found = notes.find((n) => n.id === id)
    if (!found) return
    setCurrentNoteId(id)
    setMemoText(found.content || '')
    setShowNotesList(false)
  }, [notes])

  const createNewNote = useCallback(async () => {
    const created = await window.api.notes.create({ title: '새 메모', content: '' })
    const list = await window.api.notes.list()
    setNotes(list)
    setCurrentNoteId(created.id)
    setMemoText('')
    setShowNotesList(false)
  }, [])

  const deleteCurrentNote = useCallback(async () => {
    if (!currentNoteId) return
    if (!window.confirm('이 메모를 삭제할까요?')) return
    await window.api.notes.delete(currentNoteId)
    const list = await window.api.notes.list()
    if (list.length === 0) {
      // 마지막 노트 삭제 후 빈 새 노트 1개 자동 생성
      const created = await window.api.notes.create({ title: '새 메모', content: '' })
      setNotes([created])
      setCurrentNoteId(created.id)
      setMemoText('')
    } else {
      setNotes(list)
      setCurrentNoteId(list[0].id)
      setMemoText(list[0].content || '')
    }
  }, [currentNoteId])

  const renameCurrentNote = useCallback(async () => {
    if (!currentNoteId) return
    const current = notes.find((n) => n.id === currentNoteId)
    const newTitle = window.prompt('메모 제목', current?.title || '새 메모')
    if (newTitle === null) return
    await window.api.notes.update(currentNoteId, { title: newTitle })
    const list = await window.api.notes.list()
    setNotes(list)
  }, [currentNoteId, notes])

  const loadSee = useCallback(async () => {
    const obj = await window.api.see.get(today)
    const g = obj?.good || '', b = obj?.bad || '', n = obj?.next || ''
    setSeeGood(g); setSeeBad(b); setSeeNext(n)
    seeRef.current = { good: g, bad: b, next: n }
  }, [today])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    window.api.colorLabels.get().then((map) => setColorLabels(map || {}))
  }, [])

  useEffect(() => {
    if (activeTab === 'memo') loadMemo()
    if (activeTab === 'see') loadSee()
  }, [activeTab, loadMemo, loadSee])

  useEffect(() => {
    const handler = () => load()
    window.api.tasks.onRefresh(handler)
    return () => window.api.tasks.offRefresh(handler)
  }, [load])

  useEffect(() => {
    const now = new Date()
    const msToMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now
    const timer = setTimeout(() => load(), msToMidnight + 100)
    return () => clearTimeout(timer)
  }, [load])

  // 스티커 영역 밖 클릭이 다른 앱으로 통과되도록 처리
  // mouseenter/mouseleave는 Alt+Tab 전환 시 mouseleave가 누락되어 클릭 차단 버그 발생
  // mousemove + elementFromPoint 방식으로 실시간 판별
  useEffect(() => {
    const onMouseMove = (e) => {
      if (resizingRef.current) return // 리사이즈 중에는 클릭-통과 토글 보류
      const el = document.elementFromPoint(e.clientX, e.clientY)
      const isInteractive = !!el?.closest('button, input, textarea, a, [role="button"], [data-drag], [data-scroll], [data-resize]')
      window.api.window.setIgnoreMouseEvents(!isInteractive)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.api.window.setIgnoreMouseEvents(true)
    return () => window.removeEventListener('mousemove', onMouseMove)
  }, [])

  const toggleCollapse = () => {
    const next = !collapsed
    setCollapsed(next)
    window.api.window.setSize(sizeRef.current.w, next ? STICKER_H_COLLAPSED : sizeRef.current.h)
    if (next) setShowQuickAdd(false)
  }

  // 코너 핸들 드래그 → 폭/높이 조절. 화면 좌표 기준이라 창이 줄어드는 동안에도 안정적.
  const handleResizeStart = (e) => {
    e.preventDefault()
    e.stopPropagation()
    resizingRef.current = true
    window.api.window.setIgnoreMouseEvents(false)
    const startX = e.screenX
    const startY = e.screenY
    const startW = window.innerWidth
    const startH = window.innerHeight
    const onMove = (ev) => {
      const w = Math.max(STICKER_MIN_W, Math.round(startW + (ev.screenX - startX)))
      const h = Math.max(STICKER_MIN_H, Math.round(startH + (ev.screenY - startY)))
      sizeRef.current = { w, h }
      window.api.window.setSize(w, h)
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      resizingRef.current = false
      window.api.window.setStickerSize(sizeRef.current.w, sizeRef.current.h) // 저장
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const handlePlusClick = () => {
    if (collapsed) {
      setCollapsed(false)
      setActiveTab('today')
      window.api.window.setSize(sizeRef.current.w, sizeRef.current.h)
      setShowQuickAdd(true)
      setQuickTitle('')
    } else if (activeTab !== 'today') {
      setActiveTab('today')
      setShowQuickAdd(true)
      setQuickTitle('')
    } else {
      setShowQuickAdd((v) => !v)
      setQuickTitle('')
    }
  }

  const handleTabChange = (tabId) => {
    setActiveTab(tabId)
    setShowQuickAdd(false)
    setQuickTitle('')
  }

  const handleToggle = (task) => {
    if (!task.is_completed) {
      setCompletionNoteTask(task)
    } else {
      doToggle(task.id, null)
    }
  }

  const doToggle = async (id, note) => {
    await window.api.tasks.toggle(id, note)
    window.api.tasks.notifyChanged()
    load()
  }

  const handleToggleInProgress = async (task) => {
    await window.api.tasks.setInProgress(task.id, !task.is_in_progress)
    window.api.tasks.notifyChanged()
    load()
  }

  const handleCyclePriority = async (task) => {
    await window.api.tasks.setPriority(task.id, nextPriority(taskPriority(task)))
    window.api.tasks.notifyChanged()
    load()
  }

  const handleDelete = async (task) => {
    const snapshot = { ...task }
    await window.api.tasks.delete(task.id)
    window.api.tasks.notifyChanged()
    load()
    setToast({
      msg: `"${task.title.slice(0, 12)}${task.title.length > 12 ? '...' : ''}" 삭제됨`,
      undo: async () => {
        await window.api.tasks.create({
          title: snapshot.title, memo: snapshot.memo,
          date: snapshot.date, repeat_type: snapshot.repeat_type, order_index: snapshot.order_index
        })
        window.api.tasks.notifyChanged()
        load()
        setToast(null)
      }
    })
    setTimeout(() => setToast(null), 5000)
  }

  const handleQuickAdd = async () => {
    if (!quickTitle.trim()) return
    await window.api.tasks.create({ title: quickTitle.trim(), date: today, repeat_type: 'none', order_index: tasks.length })
    window.api.tasks.notifyChanged()
    setQuickTitle('')
    setShowQuickAdd(false)
    load()
  }

  const handleQuickKeyDown = (e) => {
    if (e.key === 'Enter') handleQuickAdd()
    if (e.key === 'Escape') { setShowQuickAdd(false); setQuickTitle('') }
  }

  const handleMemoBlur = async () => {
    if (!currentNoteId) return
    await window.api.notes.update(currentNoteId, { content: memoText })
    // 목록의 updated_at 갱신 위해 다시 fetch (가벼움 — N개 + 짧음)
    const list = await window.api.notes.list()
    setNotes(list)
  }

  const handleSeeSave = async () => {
    await window.api.see.set(today, seeRef.current)
  }

  const completed = tasks.filter((t) => t.is_completed).length
  const total = tasks.length
  const allDone = total > 0 && completed === total
  const displayTasks = showCompleted ? tasks : tasks.filter((t) => !t.is_completed)

  return (
    <div className={`relative flex flex-col h-screen select-none overflow-hidden rounded-xl ${collapsed ? 'bg-transparent' : 'bg-yellow-50 dark:bg-slate-800'}`}>
      {/* 헤더 (드래그 영역) */}
      <div
        data-drag
        style={{ WebkitAppRegion: 'drag' }}
        className={`flex items-center justify-between px-3 py-2 bg-yellow-400 dark:bg-amber-700 cursor-grab flex-shrink-0 ${collapsed ? 'rounded-xl' : 'rounded-t-xl'}`}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-sm">📌</span>
          <span className="text-xs font-bold text-yellow-900 dark:text-amber-50">{TAB_TITLES[activeTab]}</span>
          {activeTab === 'today' && total > 0 && (
            <span className="text-xs text-yellow-800 dark:text-amber-100 font-medium">{completed}/{total}</span>
          )}
        </div>
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' }}>
          <button
            onClick={handlePlusClick}
            className="text-yellow-800 dark:text-amber-100 hover:text-yellow-900 dark:hover:text-amber-50 text-xs px-1.5 py-0.5 rounded hover:bg-yellow-300 dark:hover:bg-amber-600 font-bold"
            title="할일 추가"
          >
            +
          </button>
          {!collapsed && activeTab === 'today' && total > 0 && (
            <button
              onClick={() => setShowCompleted((v) => !v)}
              className="text-yellow-800 dark:text-amber-100 hover:text-yellow-900 dark:hover:text-amber-50 text-xs px-1.5 py-0.5 rounded hover:bg-yellow-300 dark:hover:bg-amber-600"
              title={showCompleted ? '완료 숨기기' : '완료 보이기'}
            >
              {showCompleted ? '👁' : '🙈'}
            </button>
          )}
          <button
            onClick={toggleCollapse}
            className="text-yellow-800 dark:text-amber-100 hover:text-yellow-900 dark:hover:text-amber-50 text-xs px-1.5 py-0.5 rounded hover:bg-yellow-300 dark:hover:bg-amber-600"
            title={collapsed ? '펼치기' : '접기'}
          >
            {collapsed ? '▼' : '▲'}
          </button>
          <button
            onClick={() => window.api.window.openMain()}
            className="text-yellow-800 dark:text-amber-100 hover:text-yellow-900 dark:hover:text-amber-50 text-xs px-1.5 py-0.5 rounded hover:bg-yellow-300 dark:hover:bg-amber-600"
            title="메인 창 열기"
          >
            ↗
          </button>
          <button
            onClick={() => window.api.window.close()}
            className="text-yellow-800 dark:text-amber-100 hover:text-yellow-900 dark:hover:text-amber-50 text-xs px-1.5 py-0.5 rounded hover:bg-yellow-300 dark:hover:bg-amber-600"
            title="닫기 (트레이 우클릭으로 다시 열기)"
          >
            ✕
          </button>
        </div>
      </div>

      {/* 탭 바 */}
      {!collapsed && (
        <div className="flex bg-yellow-300 dark:bg-slate-700 flex-shrink-0">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex-1 text-xs py-1 font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-yellow-50 text-yellow-900 dark:bg-slate-800 dark:text-amber-200'
                  : 'text-yellow-800 hover:bg-yellow-200 dark:text-slate-400 dark:hover:bg-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* 빠른 추가 입력 */}
      {!collapsed && showQuickAdd && (
        <div className="bg-yellow-100 dark:bg-slate-700 px-2 py-1.5 flex gap-1.5 flex-shrink-0">
          <input
            autoFocus
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            onKeyDown={handleQuickKeyDown}
            placeholder="할 일 입력 후 Enter"
            className="flex-1 text-xs border border-yellow-300 dark:border-slate-600 rounded px-2 py-1 bg-white dark:bg-slate-800 dark:text-slate-100 outline-none focus:border-yellow-500"
          />
          <button
            onClick={handleQuickAdd}
            className="text-xs bg-yellow-500 text-white px-2 py-1 rounded hover:bg-yellow-600"
          >
            추가
          </button>
        </div>
      )}

      {/* 컨텐츠 영역 */}
      {!collapsed && (
        <>
          {/* 오늘 탭 */}
          {activeTab === 'today' && (
            <>
              <div data-scroll className="flex-1 overflow-y-auto bg-yellow-50 dark:bg-slate-800 px-2 py-2 flex flex-col gap-1.5">
                {total === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-slate-500 gap-2">
                    <span className="text-2xl">🎉</span>
                    <p className="text-xs">오늘은 할 일이 없어요!</p>
                    <button
                      onClick={() => setShowQuickAdd(true)}
                      className="text-xs text-yellow-700 bg-yellow-200 hover:bg-yellow-300 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-amber-200 px-3 py-1 rounded-full"
                    >
                      + 할일 추가
                    </button>
                  </div>
                ) : allDone ? (
                  <div className="flex flex-col items-center justify-center h-full gap-1">
                    <span className="text-2xl">✅</span>
                    <p className="text-xs text-green-600 dark:text-green-400 font-medium">모두 완료!</p>
                  </div>
                ) : (
                  displayTasks.map((task) => (
                    <StickerTask
                      key={task.id}
                      task={task}
                      onToggle={handleToggle}
                      onToggleInProgress={handleToggleInProgress}
                      colorLabels={colorLabels}
                      onCyclePriority={handleCyclePriority}
                      onDelete={handleDelete}
                    />
                  ))
                )}
              </div>
              {total > 0 && !allDone && (
                <div className="bg-yellow-50 dark:bg-slate-800 px-2 pb-2 flex-shrink-0">
                  <div className="h-1.5 bg-yellow-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-yellow-500 transition-all duration-300"
                      style={{ width: `${(completed / total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* 회고 탭 (See) */}
          {activeTab === 'see' && (
            <div data-scroll className="flex-1 bg-yellow-50 dark:bg-slate-800 px-2 pt-2 pb-1 flex flex-col gap-1.5 overflow-y-auto">
              <p className="text-xs text-yellow-700 dark:text-amber-300 font-semibold flex-shrink-0">📝 Plan → Do → See</p>
              <div className="flex flex-col gap-0.5">
                <label className="text-xs text-yellow-800 dark:text-amber-200 font-medium">✅ 잘된 점</label>
                <RichMemoEditor
                  value={seeGood}
                  onChange={(v) => { setSeeGood(v); seeRef.current.good = v }}
                  onBlur={handleSeeSave}
                  showToolbar={false}
                  containerClassName="bg-white dark:bg-slate-800 border border-yellow-200 dark:border-slate-600 rounded px-2 py-1 text-xs text-gray-700 dark:text-slate-300 leading-relaxed min-h-[3rem]"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className="text-xs text-amber-700 dark:text-amber-300 font-medium">😅 아쉬운 점</label>
                <RichMemoEditor
                  value={seeBad}
                  onChange={(v) => { setSeeBad(v); seeRef.current.bad = v }}
                  onBlur={handleSeeSave}
                  showToolbar={false}
                  containerClassName="bg-white dark:bg-slate-800 border border-yellow-200 dark:border-slate-600 rounded px-2 py-1 text-xs text-gray-700 dark:text-slate-300 leading-relaxed min-h-[3rem]"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className="text-xs text-indigo-700 dark:text-indigo-300 font-medium">🔜 내일 개선할 것</label>
                <RichMemoEditor
                  value={seeNext}
                  onChange={(v) => { setSeeNext(v); seeRef.current.next = v }}
                  onBlur={handleSeeSave}
                  showToolbar={false}
                  containerClassName="bg-white dark:bg-slate-800 border border-yellow-200 dark:border-slate-600 rounded px-2 py-1 text-xs text-gray-700 dark:text-slate-300 leading-relaxed min-h-[3rem]"
                />
              </div>
            </div>
          )}

          {/* 메모 탭 — 노션 스타일 라이브 마크다운 + 노트 N개 관리 */}
          {activeTab === 'memo' && (
            <div className="flex-1 bg-yellow-50 dark:bg-slate-800 px-2 pt-1.5 pb-1 flex flex-col overflow-hidden">
              {/* 노트 선택 헤더 — 드롭다운 + 새로/삭제 */}
              <div className="flex items-center gap-1 mb-1 flex-shrink-0">
                <button
                  onClick={() => setShowNotesList((v) => !v)}
                  title="다른 메모로 전환"
                  className="flex-1 flex items-center gap-1 text-xs text-gray-700 dark:text-slate-300 hover:bg-yellow-100 dark:hover:bg-slate-700 px-1.5 py-0.5 rounded truncate"
                >
                  <span className="opacity-60 flex-shrink-0">📒</span>
                  <span className="truncate font-medium">
                    {notes.find((n) => n.id === currentNoteId)?.title || '새 메모'}
                  </span>
                  <span className="opacity-40 text-[10px] flex-shrink-0 ml-auto">{notes.length}</span>
                  <span className="opacity-40 flex-shrink-0">▾</span>
                </button>
                <button
                  onClick={renameCurrentNote}
                  title="제목 바꾸기"
                  className="text-xs text-gray-500 dark:text-slate-400 hover:bg-yellow-100 dark:hover:bg-slate-700 px-1.5 py-0.5 rounded"
                >
                  ✎
                </button>
                <button
                  onClick={createNewNote}
                  title="새 메모"
                  className="text-xs text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 px-1.5 py-0.5 rounded font-bold"
                >
                  +
                </button>
                <button
                  onClick={deleteCurrentNote}
                  title="이 메모 삭제"
                  className="text-xs text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 px-1.5 py-0.5 rounded"
                >
                  🗑
                </button>
              </div>

              {/* 노트 목록 드롭다운 */}
              {showNotesList && (
                <div data-scroll className="flex-shrink-0 mb-1 max-h-32 overflow-y-auto bg-white dark:bg-slate-800 border border-yellow-200 dark:border-slate-600 rounded text-xs">
                  {notes.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => switchNote(n.id)}
                      className={`w-full text-left px-2 py-1 truncate hover:bg-yellow-50 dark:hover:bg-slate-700 ${
                        n.id === currentNoteId ? 'bg-yellow-100 dark:bg-slate-700 font-medium' : ''
                      }`}
                    >
                      {n.title || '제목 없음'}
                      <span className="ml-1 opacity-40 text-[10px]">
                        {(n.updated_at || '').slice(5, 10)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* 본문 — RichMemoEditor (메모 탭: 툴바 포함) */}
              <div data-scroll className="flex-1 overflow-y-auto">
                <RichMemoEditor
                  key={currentNoteId /* 노트 전환 시 에디터 재초기화 */}
                  value={memoText}
                  onChange={setMemoText}
                  onBlur={handleMemoBlur}
                  containerClassName="bg-yellow-50 dark:bg-slate-800 text-xs text-gray-700 dark:text-slate-300 leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Undo 토스트 */}
          {toast && (
            <div className="bg-gray-800 text-white text-xs px-2 py-1.5 flex items-center justify-between gap-2 flex-shrink-0">
              <span className="truncate">{toast.msg}</span>
              <button onClick={toast.undo} className="text-yellow-300 hover:text-yellow-200 flex-shrink-0">취소</button>
            </div>
          )}
        </>
      )}

      {/* 코너 리사이즈 핸들 (우측 하단) — 펼친 상태에서만 */}
      {!collapsed && (
        <div
          data-resize
          onMouseDown={handleResizeStart}
          title="드래그하여 크기 조절"
          style={{ WebkitAppRegion: 'no-drag' }}
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-40 flex items-end justify-end p-0.5 text-yellow-700/60 dark:text-amber-300/50 hover:text-yellow-800 dark:hover:text-amber-200"
        >
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
            <path d="M8 0v8H0L8 0z" fill="currentColor" opacity="0.5" />
            <path d="M7 7L7 7M4 7L7 4M1 7L7 1" stroke="currentColor" strokeWidth="0.8" />
          </svg>
        </div>
      )}

      {/* 완료 메모 팝업 */}
      {completionNoteTask && (
        <StickerCompletionNote
          task={completionNoteTask}
          onConfirm={(note) => { doToggle(completionNoteTask.id, note); setCompletionNoteTask(null) }}
          onClose={() => setCompletionNoteTask(null)}
        />
      )}
    </div>
  )
}

function StickerCompletionNote({ task, onConfirm, onClose }) {
  const [note, setNote] = useState('')

  return (
    <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-50 rounded-xl">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl mx-2 w-full" onClick={(e) => e.stopPropagation()}>
        <div className="px-3 pt-3 pb-2">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-0.5">🎉 완료!</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mb-2">"{task.title}"</p>
          <textarea
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onConfirm(note.trim() || null) }
            }}
            placeholder="완료 메모 (선택, Enter로 저장)"
            rows={2}
            className="w-full border border-gray-200 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-indigo-400 resize-none"
          />
        </div>
        <div className="flex gap-1.5 px-3 pb-3">
          <button onClick={() => onConfirm(null)} className="flex-1 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 py-1.5 rounded-lg">
            메모 없이
          </button>
          <button onClick={() => onConfirm(note.trim() || null)} className="flex-1 text-xs bg-indigo-600 text-white py-1.5 rounded-lg hover:bg-indigo-700">
            저장
          </button>
        </div>
      </div>
    </div>
  )
}

function StickerTask({ task, colorLabels, onToggle, onToggleInProgress, onCyclePriority, onDelete }) {
  const isOverdue = !task.is_completed && task.date < new Date().toISOString().slice(0, 10)
  const colorDot = task.color ? STICKER_COLOR_DOT[task.color] : null
  const isInProgress = !!task.is_in_progress && !task.is_completed
  const priority = task.is_completed ? PRIORITY_NONE : taskPriority(task)
  const isStarred = priority === PRIORITY_HIGH

  return (
    <div className={`flex items-center gap-1 px-2 py-1.5 rounded-lg group ${
      task.is_completed
        ? 'opacity-60'
        : isInProgress
        ? 'bg-blue-50 ring-1 ring-blue-200 dark:bg-blue-500/15 dark:ring-blue-500/40'
        : isStarred
        ? 'bg-yellow-100 ring-1 ring-yellow-400 dark:bg-amber-500/15 dark:ring-amber-500/50'
        : isOverdue
        ? 'bg-red-100 dark:bg-red-500/20'
        : 'bg-white shadow-sm dark:bg-slate-700'
    }`}>
      {/* 스티커는 폭이 좁아 이름을 pill로 못 붙인다 — 점에 툴팁으로만 단다. */}
      {colorDot && (
        <span
          title={colorTagTitle(task.color, colorLabels)}
          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colorDot}`}
        />
      )}
      <button
        onClick={() => onToggle(task)}
        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
          task.is_completed
            ? 'bg-green-500 border-green-500 text-white'
            : 'border-gray-300 hover:border-yellow-500'
        }`}
      >
        {task.is_completed && <span className="text-[9px]">✓</span>}
      </button>

      {/* 진행중 토글 — 완료된 task에는 숨김 */}
      {!task.is_completed && (
        <button
          onClick={() => onToggleInProgress(task)}
          title={task.is_in_progress ? '진행중 해제' : '진행중으로 표시 — 다음날 자동 복사'}
          className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 text-[8px] font-bold transition-colors ${
            task.is_in_progress
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 text-gray-400 hover:bg-blue-100 hover:text-blue-500'
          }`}
        >
          ▶
        </button>
      )}

      {/* 우선순위 순환 토글 — 완료된 task에는 숨김 */}
      {!task.is_completed && (
        <button
          onClick={() => onCyclePriority(task)}
          title={`우선순위: ${priorityLabel(priority)} — 클릭하면 ${priorityLabel(nextPriority(priority))}`}
          className="w-4 h-4 flex items-center justify-center flex-shrink-0 transition-colors"
        >
          <PriorityMeter value={priority} className="scale-75" />
        </button>
      )}

      <span className={`flex-1 text-xs font-semibold leading-tight line-clamp-2 min-w-0 ${
        task.is_completed ? 'line-through text-gray-400 dark:text-slate-500' : 'text-gray-800 dark:text-slate-100'
      }`}>
        {task.title}
      </span>

      <button
        onClick={() => onDelete(task)}
        className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 text-xs flex-shrink-0 transition-opacity"
      >
        ✕
      </button>
    </div>
  )
}
