export const DEFAULT_CATEGORIES = [
  { id: 'work', label: '업무', color: '#3B82F6' },
  { id: 'personal', label: '개인', color: '#22C55E' },
  { id: 'exercise', label: '운동', color: '#F97316' },
  { id: 'other', label: '기타', color: '#94A3B8' },
]

export const PALETTE = [
  '#EF4444', '#F97316', '#F59E0B', '#EAB308',
  '#22C55E', '#10B981', '#06B6D4', '#3B82F6',
  '#6366F1', '#8B5CF6', '#EC4899', '#94A3B8',
]

export function getCategoryById(id, categories) {
  return (categories?.length ? categories : DEFAULT_CATEGORIES).find((c) => c.id === id) || null
}

// 카테고리 pill 스타일 헬퍼 — 색상은 CSS 변수(--cat)로만 넘기고,
// 실제 배경/글자 명암은 index.css의 `.cat-pill`이 라이트/다크에 맞게 계산한다.
// (예전엔 여기서 `color + '18'` 배경 + 원색 글자를 직접 지정했는데,
//  다크 배경에서 파랑·보라 계열 원색 글자가 거의 안 보였다.)
export function categoryStyle(color) {
  return { '--cat': color }
}

// .cat-pill 클래스명 — selected면 진하게(테두리 표시).
export function catPillClass(selected = false) {
  return selected ? 'cat-pill cat-pill--on' : 'cat-pill'
}
