import { useState } from 'react'
import { getTodayStr, toDateStr } from '../utils/date'

// 습관 그리드가 렌더 가능한 6색 — DB color 키와 1:1.
const COLORS = [
  { key: 'red', cls: 'bg-red-400' },
  { key: 'orange', cls: 'bg-orange-400' },
  { key: 'yellow', cls: 'bg-yellow-400' },
  { key: 'green', cls: 'bg-green-500' },
  { key: 'blue', cls: 'bg-blue-400' },
  { key: 'purple', cls: 'bg-purple-400' }
]

// 표시 순서 월~일, 값은 Date.getDay() (0=일)
const WEEKDAYS = [
  { v: 1, label: '월' }, { v: 2, label: '화' }, { v: 3, label: '수' },
  { v: 4, label: '목' }, { v: 5, label: '금' }, { v: 6, label: '토' }, { v: 0, label: '일' }
]

const DOW_KO = ['일', '월', '화', '수', '목', '금', '토']

// 시작일의 요일을 target 요일로 옮긴다(같은 주 안에서 이동) — '매주 X요일' 편집용.
function shiftToWeekday(dateStr, target) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + (target - d.getDay()))
  return toDateStr(d)
}

// 시작일의 '일자'를 day로 옮긴다(그 달의 마지막 날로 클램프) — '매월 N일' 편집용.
function shiftToMonthDay(dateStr, day) {
  const d = new Date(dateStr + 'T00:00:00')
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(Math.max(1, day), last))
  return toDateStr(d)
}

export default function HabitEditModal({ habit, onClose, onSaved, allowGoal = true }) {
  const isEdit = !!habit
  const [title, setTitle] = useState(habit?.title || '')
  const [color, setColor] = useState(habit?.color || 'green')
  // mode: 'daily' 매일/요일, 'weekly' 매주, 'monthly' 매월, 'goal' 주 N회
  const initialMode = habit?.weekly_goal ? 'goal' : (habit?.repeat_type || 'daily')
  const [mode, setMode] = useState(initialMode)
  const [days, setDays] = useState(Array.isArray(habit?.repeat_days) ? habit.repeat_days : [])
  const [goal, setGoal] = useState(habit?.weekly_goal || 3)
  // 시작일 — weekly의 '요일', monthly의 '며칠'이 여기서 결정된다(반복 규칙의 기준일).
  const [startDate, setStartDate] = useState(habit?.start_date || habit?.date || getTodayStr())
  const [remindAt, setRemindAt] = useState(habit?.remind_at || '')
  const [saving, setSaving] = useState(false)

  const startDow = new Date(startDate + 'T00:00:00').getDay()
  const startDay = new Date(startDate + 'T00:00:00').getDate()

  const toggleDay = (v) => {
    setDays((prev) => (prev.includes(v) ? prev.filter((d) => d !== v) : [...prev, v]))
  }

  const handleSave = async () => {
    const t = title.trim()
    if (!t || saving) return
    setSaving(true)
    const payload = {
      title: t,
      color,
      repeat_type: mode === 'goal' ? 'daily' : mode,
      repeat_days: mode === 'daily' && days.length > 0 && days.length < 7 ? days : null,
      weekly_goal: mode === 'goal' ? Number(goal) || 1 : null,
      start_date: startDate,
      remind_at: remindAt || null
    }
    try {
      if (isEdit) await window.api.habits.update(habit.id, payload)
      else await window.api.habits.create(payload)
      onSaved?.()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-700">
          {/* allowGoal=false면 '주 N회'가 없는 일반 반복 일정 편집 */}
          <h3 className="font-bold text-gray-800 dark:text-slate-100">
            {allowGoal ? (isEdit ? '🌱 습관 편집' : '🌱 새 습관') : '🔁 반복 일정 편집'}
          </h3>
          <button onClick={onClose} className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 text-lg">✕</button>
        </div>

        <div className="px-6 py-4 flex flex-col gap-4 overflow-y-auto flex-1">
          {/* 이름 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400">이름</label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSave() }}
              placeholder="예: 물 8잔, 스트레칭, 독서 30분"
              maxLength={40}
              className="mt-1 w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-500 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
            />
          </div>

          {/* 색상 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400">색상</label>
            <div className="mt-2 flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setColor(c.key)}
                  className={`w-7 h-7 rounded-full transition-all ${c.cls} ${color === c.key ? 'ring-2 ring-offset-2 ring-indigo-400 scale-110' : 'hover:scale-110 opacity-80'}`}
                />
              ))}
            </div>
          </div>

          {/* 반복 방식 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400">반복 방식</label>
            <div className={`mt-2 grid gap-1.5 ${allowGoal ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {[['daily', '매일/요일'], ['weekly', '매주'], ['monthly', '매월'], ...(allowGoal ? [['goal', '주 N회']] : [])].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    mode === key ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' : 'border-gray-200 dark:border-slate-600 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 매주 — 어느 요일에 반복할지 (시작일의 요일이 곧 반복 요일) */}
          {mode === 'weekly' && (
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400">반복 요일</label>
              <div className="mt-2 flex gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    onClick={() => setStartDate(shiftToWeekday(startDate, d.v))}
                    className={`w-9 h-9 rounded-full text-xs font-medium transition-colors ${
                      startDow === d.v ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">매주 {DOW_KO[startDow]}요일에 반복됩니다.</p>
            </div>
          )}

          {/* 매월 — 며칠에 반복할지 (시작일의 일자가 곧 반복일) */}
          {mode === 'monthly' && (
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400">반복 일자</label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={startDay}
                  onChange={(e) => setStartDate(shiftToMonthDay(startDate, Number(e.target.value)))}
                  className="w-20 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
                />
                <span className="text-sm text-gray-500 dark:text-slate-400">일 / 매월</span>
              </div>
              {startDay > 28 && (
                <p className="text-xs text-amber-600 dark:text-amber-300 mt-2">{startDay}일이 없는 달은 건너뜁니다.</p>
              )}
            </div>
          )}

          {/* 요일 선택 (매일/요일 모드) */}
          {mode === 'daily' && (
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400">요일 (선택 안 하면 매일)</label>
              <div className="mt-2 flex gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    onClick={() => toggleDay(d.v)}
                    className={`w-9 h-9 rounded-full text-xs font-medium transition-colors ${
                      days.includes(d.v) ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 주 N회 목표 */}
          {mode === 'goal' && (
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-slate-400">주간 목표 횟수</label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-20 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
                />
                <span className="text-sm text-gray-500 dark:text-slate-400">회 / 주</span>
              </div>
              <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">고정 요일 없이 일주일에 정한 횟수만 채우면 되는 습관(예: 주 3회 운동).</p>
            </div>
          )}

          {/* 시작일 — 이 날짜부터 반복. weekly/monthly는 이 날짜가 요일·일자 기준이 된다. */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400">
              시작일{mode === 'weekly' ? ' (반복 요일 기준)' : mode === 'monthly' ? ' (반복 일자 기준)' : ''}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => { if (e.target.value) setStartDate(e.target.value) }}
              className="mt-1 w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
            />
            <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">
              {startDate} ({DOW_KO[startDow]}) 이후 날짜부터 반복 항목이 만들어집니다.
            </p>
          </div>

          {/* 알림 시간 */}
          <div>
            <label className="text-xs font-medium text-gray-500 dark:text-slate-400">알림 시간 (선택)</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="time"
                value={remindAt}
                onChange={(e) => setRemindAt(e.target.value)}
                className="flex-1 border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {remindAt && (
                <button
                  type="button"
                  onClick={() => setRemindAt('')}
                  className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-200 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700"
                >
                  지우기
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-slate-700">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors">
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={!title.trim() || saving}
            className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40 transition-colors"
          >
            {isEdit ? '저장' : '추가'}
          </button>
        </div>
      </div>
    </div>
  )
}
