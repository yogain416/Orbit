import { useState, useEffect } from 'react'
import { getTodayStr } from '../utils/date'
import { DEFAULT_CATEGORIES, categoryStyle, catPillClass } from '../utils/categories'
import { PRIORITY_LEVELS, PRIORITY_NONE, taskPriority } from '../utils/priority'
import { TAG_COLORS, colorTagName, colorTagTitle } from '../utils/colorTags'
import { PriorityMeter } from './PriorityBadge'
import RichMemoEditor from './RichMemoEditor'

// 색 목록은 utils/colorTags.js가 단일 출처 — 앞에 '없음'만 붙여 쓴다.
const COLORS = [{ value: null, bg: 'bg-slate-200', fallback: '없음' }, ...TAG_COLORS]

const REPEAT_OPTIONS = [
  { value: 'none', label: '없음' },
  { value: 'daily', label: '매일' },
  { value: 'weekly', label: '매주' },
  { value: 'monthly', label: '매월' }
]

// 'HH:MM' → 'HH:00' — 일정 시간은 항상 정시(00분) 기준으로 스냅한다.
function snapToHour(timeStr) {
  if (!timeStr) return ''
  const [h] = timeStr.split(':')
  return `${String(Number(h)).padStart(2, '0')}:00`
}

// 'HH:MM' + 60분 (자정 넘으면 23:00로 클램프 — 일정이 다음날로 넘어가는 건 사용자가 수동 조정)
function addOneHour(timeStr) {
  if (!timeStr) return ''
  const [h, m] = timeStr.split(':').map(Number)
  const total = h * 60 + m + 60
  const cap = Math.min(total, 23 * 60)
  const nh = Math.floor(cap / 60)
  const nm = cap % 60
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`
}

export default function TaskModal({ task, defaultDate, timeDefaults, onClose }) {
  const [title, setTitle] = useState(task?.title || '')
  const [memo, setMemo] = useState(task?.memo || '')
  const [date, setDate] = useState(task?.date || defaultDate || getTodayStr())
  const [endDate, setEndDate] = useState(task?.end_date || '')
  const [repeatType, setRepeatType] = useState(task?.repeat_type || 'none')
  const [repeatDays, setRepeatDays] = useState(task?.repeat_days || [0, 1, 2, 3, 4, 5, 6])
  const [isHabit, setIsHabit] = useState(!!task?.is_habit)
  const [remindAt, setRemindAt] = useState(task?.remind_at || '')
  const [color, setColor] = useState(task?.color || null)
  const [priority, setPriority] = useState(taskPriority(task))
  const [category, setCategory] = useState(task?.category || null)
  const [startTime, setStartTime] = useState(task?.start_time || timeDefaults?.start_time || '')
  const [endTime, setEndTime] = useState(task?.end_time || timeDefaults?.end_time || '')
  const [completionNote, setCompletionNote] = useState(task?.completion_note || '')
  const [saving, setSaving] = useState(false)
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES)
  const [colorLabels, setColorLabels] = useState({})

  useEffect(() => {
    window.api.categories.get().then((cats) => {
      if (cats.length) setCategories(cats)
    })
    window.api.colorLabels.get().then((labels) => setColorLabels(labels || {}))
  }, [])

  const isEdit = !!task
  const titleLen = title.length
  const overLimit = titleLen > 100

  const handleSave = async () => {
    if (!title.trim() || overLimit) return
    setSaving(true)
    // 다일 이벤트: 비반복 + 종료일이 시작일보다 늦을 때만 유효
    const resolvedEndDate = (repeatType === 'none' && endDate && endDate > date) ? endDate : null
    const payload = {
      title: title.trim(), memo, date,
      end_date: resolvedEndDate,
      repeat_type: repeatType,
      repeat_days: repeatType === 'daily' ? repeatDays : null,
      remind_at: remindAt || null,
      start_time: startTime || null,
      end_time: endTime || null,
      color: color || null,
      priority,
      category: category || null,
      is_habit: repeatType !== 'none' ? isHabit : false,
      ...(isEdit && task.is_completed ? { completion_note: completionNote.trim() || null } : {})
    }
    if (isEdit) {
      await window.api.tasks.update(task.id, payload)
    } else {
      await window.api.tasks.create(payload)
    }
    window.api.tasks.notifyChanged()
    setSaving(false)
    onClose()
  }

  const handleKeyDown = (e) => {
    // 저장은 '저장' 버튼으로만 — Enter는 메모(에디터) 줄바꿈 등 입력에 그대로 쓰이도록 가로채지 않는다.
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-700">
          <h3 className="font-bold text-gray-800 dark:text-slate-100">{isEdit ? '할 일 편집' : '할 일 추가'}</h3>
          <button onClick={onClose} className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 text-lg">✕</button>
        </div>

        {/* 폼 */}
        <div className="px-6 py-4 flex flex-col gap-4 overflow-y-auto">
          {/* 제목 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">제목 *</label>
            <input
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="할 일을 입력하세요"
              maxLength={110}
              className={`w-full border rounded-lg px-3 py-2 text-sm outline-none transition-colors dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-500 ${
                overLimit
                  ? 'border-red-300 focus:border-red-400'
                  : 'border-gray-200 dark:border-slate-600 focus:border-indigo-400'
              }`}
            />
            <div className={`text-xs text-right mt-1 ${overLimit ? 'text-red-500' : 'text-gray-400 dark:text-slate-500'}`}>
              {titleLen}/100
            </div>
          </div>

          {/* 날짜 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">날짜</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {repeatType === 'none' && (
                <>
                  <span className="text-xs text-gray-400 dark:text-slate-500 flex-shrink-0">~</span>
                  <input
                    type="date"
                    value={endDate}
                    min={date}
                    placeholder="종료일"
                    onChange={(e) => setEndDate(e.target.value)}
                    className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-500 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
                  />
                  {endDate && (
                    <button
                      type="button"
                      onClick={() => setEndDate('')}
                      className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 flex-shrink-0"
                    >
                      지우기
                    </button>
                  )}
                </>
              )}
            </div>
            {repeatType === 'none' && endDate && endDate > date && (
              <p className="text-xs text-indigo-500 dark:text-indigo-300 mt-1">📅 다일 이벤트 ({date} ~ {endDate})</p>
            )}
            {repeatType === 'none' && endDate && endDate <= date && (
              <p className="text-xs text-red-400 dark:text-red-300 mt-1">종료일은 시작일 이후여야 합니다</p>
            )}
          </div>

          {/* 시간 (타임블록용) */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">시간 (선택 — 타임블록 뷰용)</label>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={startTime}
                step={3600}
                onChange={(e) => {
                  // 분은 항상 00으로 스냅 (정시 기준).
                  const next = snapToHour(e.target.value)
                  setStartTime(next)
                  // 처음 시작시간을 정하면(종료 시간이 비어 있을 때만) 자동으로 +1시간 — 사용자가 직접 정한 endTime은 보존.
                  if (next && !endTime) {
                    setEndTime(addOneHour(next))
                  }
                }}
                className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              <span className="text-gray-400 dark:text-slate-500 text-xs flex-shrink-0">~</span>
              <input
                type="time"
                value={endTime}
                step={3600}
                onChange={(e) => setEndTime(snapToHour(e.target.value))}
                className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {(startTime || endTime) && (
                <button
                  type="button"
                  onClick={() => { setStartTime(''); setEndTime('') }}
                  className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 flex-shrink-0"
                >
                  지우기
                </button>
              )}
            </div>
            {startTime && endTime && (() => {
              const [sh, sm] = startTime.split(':').map(Number)
              const [eh, em] = endTime.split(':').map(Number)
              const dur = (eh * 60 + em) - (sh * 60 + sm)
              return dur > 0 ? <p className="text-xs text-indigo-500 dark:text-indigo-300 mt-1">⏱ {startTime} ~ {endTime} ({dur}분)</p> : null
            })()}
          </div>

          {/* 카테고리 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-2 block">카테고리</label>
            <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              <button
                type="button"
                onClick={() => setCategory(null)}
                className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all border ${
                  category === null
                    ? 'bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 ring-2 ring-offset-1 ring-indigo-400'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                없음
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  style={categoryStyle(c.color)}
                  className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all border ${catPillClass(category === c.id)} ${
                    category === c.id ? 'ring-2 ring-offset-1 ring-indigo-400' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* 우선순위 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-2 block">우선순위</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPriority(PRIORITY_NONE)}
                className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all border ${
                  priority === PRIORITY_NONE
                    ? 'bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 ring-2 ring-offset-1 ring-indigo-400'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                없음
              </button>
              {PRIORITY_LEVELS.map((lv) => (
                <button
                  key={lv.value}
                  type="button"
                  onClick={() => setPriority(lv.value)}
                  className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all border border-transparent ${lv.pill} ${
                    priority === lv.value
                      ? 'ring-2 ring-offset-1 ring-indigo-400'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <PriorityMeter value={lv.value} />
                  {lv.label}
                </button>
              ))}
            </div>
          </div>

          {/* 색상 태그 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-2 block">색상 태그</label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={String(c.value)}
                  type="button"
                  onClick={() => setColor(c.value)}
                  title={c.value ? colorTagTitle(c.value, colorLabels) : '없음'}
                  className={`w-7 h-7 rounded-full ${c.bg} transition-all ${
                    color === c.value
                      ? 'ring-2 ring-offset-2 ring-indigo-400 scale-110'
                      : 'hover:scale-110 opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
            {/* 선택한 색에 이름이 있으면 뭘 고른 건지 글자로 확인시켜준다. */}
            <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">
              {color
                ? colorTagName(color, colorLabels)
                  ? `“${colorTagName(color, colorLabels)}”`
                  : `${colorTagTitle(color, colorLabels)} — 설정 → 분류에서 이름을 붙일 수 있습니다`
                : '선택 안 함'}
            </p>
          </div>

          {/* 반복 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">반복</label>
            <select
              value={repeatType}
              onChange={(e) => setRepeatType(e.target.value)}
              className="w-full border border-gray-200 dark:border-slate-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400 bg-white dark:bg-slate-700 dark:text-slate-100"
            >
              {REPEAT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            {repeatType === 'daily' && (
              <div className="mt-2">
                <div className="flex gap-1">
                  {['일', '월', '화', '수', '목', '금', '토'].map((label, day) => {
                    const active = repeatDays.includes(day)
                    const isWeekend = day === 0 || day === 6
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setRepeatDays((prev) =>
                          active ? prev.filter((d) => d !== day) : [...prev, day].sort()
                        )}
                        className={`flex-1 py-1 text-xs rounded-md font-medium transition-all border ${
                          active
                            ? isWeekend
                              ? 'bg-rose-100 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                              : 'bg-indigo-100 dark:bg-indigo-500/20 border-indigo-300 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                            : 'bg-gray-50 dark:bg-slate-700/40 border-gray-200 dark:border-slate-600 text-gray-400 dark:text-slate-500 hover:border-gray-300 dark:hover:border-slate-500'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={() => setRepeatDays([1, 2, 3, 4, 5])}
                    className="text-xs text-indigo-500 dark:text-indigo-300 hover:text-indigo-700 dark:hover:text-indigo-200"
                  >
                    평일만
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepeatDays([0, 1, 2, 3, 4, 5, 6])}
                    className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200"
                  >
                    매일
                  </button>
                </div>
              </div>
            )}
            {repeatType !== 'none' && (
              <p className="text-xs text-indigo-500 dark:text-indigo-300 mt-1">🔁 선택한 날짜부터 자동으로 반복 생성됩니다</p>
            )}

            {/* 습관 트래커 — 반복일 때만 노출 */}
            {repeatType !== 'none' && (
              <label className="flex items-center gap-2 mt-2 px-2 py-2 bg-emerald-50 dark:bg-emerald-500/15 rounded-lg border border-emerald-100 dark:border-emerald-500/30 cursor-pointer hover:bg-emerald-100/50 dark:hover:bg-emerald-500/20 transition-colors">
                <input
                  type="checkbox"
                  checked={isHabit}
                  onChange={(e) => setIsHabit(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span className="text-xs text-emerald-800 dark:text-emerald-300">
                  🌱 <span className="font-semibold">습관으로 추적</span>
                  <span className="text-emerald-600 dark:text-emerald-400 ml-1">— 잔디/스트릭 표시</span>
                </span>
              </label>
            )}
          </div>

          {/* 알림 시간 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">알림 시간 (선택)</label>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={remindAt}
                onChange={(e) => setRemindAt(e.target.value)}
                className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {remindAt && (
                <button
                  onClick={() => setRemindAt('')}
                  className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700"
                >
                  지우기
                </button>
              )}
            </div>
            {remindAt && (
              <p className="text-xs text-indigo-500 dark:text-indigo-300 mt-1">🔔 {remindAt}에 시스템 알림이 울립니다</p>
            )}
          </div>

          {/* 메모 — 노션 스타일 라이브 마크다운 (# + space → H1, **굵게**, - [ ] 체크박스 …) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400">메모</label>
              <span className="text-[11px] text-gray-400 dark:text-slate-500">노션 스타일 — # 제목, **굵게**, - 리스트, - [ ] 체크박스</span>
            </div>
            <RichMemoEditor value={memo} onChange={setMemo} tone="indigo" />
          </div>

          {/* 완료 메모 (완료된 할일 편집 시만 표시) */}
          {isEdit && task.is_completed && (
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400 mb-1 block">완료 메모</label>
              <RichMemoEditor value={completionNote} onChange={setCompletionNote} tone="green" />
            </div>
          )}
        </div>

        {/* 버튼 */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={!title.trim() || overLimit || saving}
            className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}

