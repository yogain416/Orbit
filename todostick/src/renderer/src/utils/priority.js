// 할일 우선순위 — 0=없음 1=낮음 2=보통 3=높음.
// main/database.js의 normalizePriority/PRIORITY_* 와 값이 같아야 한다 (IPC로 그대로 오간다).
//
// 색상 태그(task.color)와 역할이 다르다: 색상 태그는 '분류', 우선순위는 '순서'다.
// 그래서 우선순위는 색만으로 구분하지 않고 라벨 텍스트 + 막대 게이지를 함께 쓴다.
export const PRIORITY_NONE = 0
export const PRIORITY_LOW = 1
export const PRIORITY_MID = 2
export const PRIORITY_HIGH = 3

// 높은 것부터 — 선택 UI가 이 순서로 렌더된다.
export const PRIORITY_LEVELS = [
  {
    value: PRIORITY_HIGH,
    label: '높음',
    pill: 'bg-red-50 text-red-600 dark:bg-red-500/20 dark:text-red-300',
    bar: 'bg-red-500 dark:bg-red-400',
    swatch: 'bg-red-500'
  },
  {
    value: PRIORITY_MID,
    label: '보통',
    pill: 'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    bar: 'bg-amber-500 dark:bg-amber-400',
    swatch: 'bg-amber-500'
  },
  {
    value: PRIORITY_LOW,
    label: '낮음',
    pill: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
    bar: 'bg-slate-400 dark:bg-slate-400',
    swatch: 'bg-slate-400'
  }
]

// task에서 우선순위를 읽는다. priority가 없는 예전 객체는 ★(is_starred)를 '높음'으로 해석 —
// DB 마이그레이션과 같은 규칙이라 화면과 저장값이 어긋나지 않는다.
export function taskPriority(task) {
  if (!task) return PRIORITY_NONE
  const raw = task.priority
  if (raw === null || raw === undefined) return task.is_starred ? PRIORITY_HIGH : PRIORITY_NONE
  const n = Math.round(Number(raw))
  if (!Number.isFinite(n)) return PRIORITY_NONE
  return Math.min(PRIORITY_HIGH, Math.max(PRIORITY_NONE, n))
}

export function priorityMeta(value) {
  return PRIORITY_LEVELS.find((l) => l.value === value) || null
}

export function priorityLabel(value) {
  return priorityMeta(value)?.label || '없음'
}

// 카드의 토글 버튼이 도는 순서 — 없음 → 높음 → 보통 → 낮음 → 없음.
// 내림차순인 이유: 예전 ★ 버튼이 "한 번 누르면 중요"였고, 그 손버릇을 깨지 않기 위해
// 첫 클릭이 가장 자주 쓰는 '높음'에 바로 닿게 했다.
const CYCLE = [PRIORITY_NONE, PRIORITY_HIGH, PRIORITY_MID, PRIORITY_LOW]

export function nextPriority(current) {
  const i = CYCLE.indexOf(taskPriority({ priority: current }))
  return CYCLE[(i + 1) % CYCLE.length]
}

// 정렬 그룹 — 낮을수록 위. main/database.js의 sortDayTasks와 같은 기준.
// 진행중(0) → 높음(1) → 보통(2) → 낮음(3) → 없음(4) → 완료(9)
export function prioritySortGroup(task) {
  if (task.is_completed) return 9
  if (task.is_in_progress) return 0
  return 4 - taskPriority(task)
}
