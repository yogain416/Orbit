import { PRIORITY_NONE, priorityMeta, taskPriority } from '../utils/priority'

// 우선순위 게이지 — 아래에서 위로 차는 막대 3칸.
// 색상 태그와 헷갈리지 않게 '색'이 아니라 '찬 칸 수'가 1차 신호가 되도록 했다.
export function PriorityMeter({ value, className = '' }) {
  const meta = priorityMeta(value)
  return (
    <span className={`flex flex-col items-center justify-center gap-[2px] ${className}`}>
      {[3, 2, 1].map((level) => (
        <span
          key={level}
          className={`w-3 h-[3px] rounded-full transition-colors ${
            meta && value >= level ? meta.bar : 'bg-slate-200 dark:bg-slate-600'
          }`}
        />
      ))}
    </span>
  )
}

// 목록에서 단계를 글자로 못박아주는 pill. 없음이면 아무것도 안 그린다.
export function PriorityPill({ value, className = '' }) {
  const meta = priorityMeta(value)
  if (!meta || value === PRIORITY_NONE) return null
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full font-normal align-middle ${meta.pill} ${className}`}
    >
      <PriorityMeter value={value} className="scale-75 -my-0.5" />
      {meta.label}
    </span>
  )
}

export { taskPriority }
