// 색상 태그 — tasks.color에 들어가는 키워드와 표시 정보.
//
// 색만으로는 "파란색이 무슨 뜻이었더라"가 되기 때문에, 사용자가 색마다 이름을 붙일 수 있다
// (설정 → 분류 → 색상 태그 이름, DB는 color_labels 테이블). 이름이 있으면 목록에 글자로 뜨고,
// 없으면 예전처럼 색 띠만 보인다 — 기존 사용 방식을 깨지 않으려는 것.
//
// hex는 pill 배경/글자 명암 계산용(index.css의 .cat-pill이 --cat으로 받아 테마별로 계산).
export const TAG_COLORS = [
  { value: 'red', fallback: '빨강', bg: 'bg-red-400', hex: '#EF4444' },
  { value: 'orange', fallback: '주황', bg: 'bg-orange-400', hex: '#F97316' },
  { value: 'yellow', fallback: '노랑', bg: 'bg-yellow-400', hex: '#EAB308' },
  { value: 'green', fallback: '초록', bg: 'bg-green-400', hex: '#22C55E' },
  { value: 'blue', fallback: '파랑', bg: 'bg-blue-400', hex: '#3B82F6' },
  { value: 'purple', fallback: '보라', bg: 'bg-purple-400', hex: '#A855F7' }
]

export function getTagColor(value) {
  return TAG_COLORS.find((c) => c.value === value) || null
}

// 사용자가 붙인 이름. 없으면 null — 호출부가 "이름 없음"을 구분할 수 있어야 하므로
// 색 이름('빨강')으로 대체하지 않는다.
export function colorTagName(value, labels) {
  if (!value) return null
  const name = labels?.[value]
  return typeof name === 'string' && name.trim() ? name.trim() : null
}

// 툴팁용 — 이름이 있으면 이름, 없으면 색 이름.
export function colorTagTitle(value, labels) {
  if (!value) return ''
  return colorTagName(value, labels) || getTagColor(value)?.fallback || ''
}
