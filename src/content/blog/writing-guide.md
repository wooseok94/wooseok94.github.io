---
title: '블로그 글 작성 가이드 (마크다운 템플릿)'
description: '새 블로그 글을 추가할 때 바로 복사해서 쓸 수 있는 프론트매터 형식과 마크다운 문법 모음입니다.'
pubDate: '2026-12-09'
category: '가이드'
tags: ['Markdown', '가이드']
createdBy: 'Gemini'
---

새 글을 쓰고 싶을 때는 `src/content/blog/` 폴더 안에 `.md` 파일을 하나 추가하고 `git push`만 하면 자동으로 배포됩니다.

## 1. 글 상단 프론트매터 형식

파일 맨 위에 아래와 같이 제목, 설명, 날짜, 카테고리, 태그를 적어주세요.

```yaml
---
title: '여기에 글 제목을 적으세요'
description: '목록과 검색 결과에 보여질 한두 줄 요약입니다.'
pubDate: '2026-12-09'
category: '개발일지'
tags: ['프로젝트', '회고']
createdBy: 'Wooseok' # 생략 시 기본값 'Wooseok' / AI가 작성한 경우 'Gemini'
editedBy: 'Wooseok'  # 다른 작성자의 글을 직접 수정했을 때 추가 (선택)
draft: false
---
```

- `category`: `개발일지`, `프로젝트`, `회고`, `블로그` 등 원하는 이름을 자유롭게 적으면 블로그 목록 필터에 자동으로 추가됩니다.
- `createdBy` / `editedBy`: 본인이 직접 쓴 글은 `Wooseok` 작성 배지가, Gemini가 작성한 글은 `Gemini` 작성 배지가 표시됩니다. Gemini가 쓴 글을 직접 다듬으셨다면 `editedBy: 'Wooseok'`을 추가해 수정 이력을 남길 수 있습니다.
- `draft: true`: 아직 작성 중인 글은 `true`로 두면 배포 시 화면에 노출되지 않습니다.

## 2. 자주 쓰는 마크다운 문법

### 강조와 인용

문장 안에서 **굵은 글씨**, *기울임*, `인라인 코드`를 자연스럽게 섞어 쓸 수 있습니다.

> 인용문은 핵심 요약이나 기억해 두고 싶은 문장을 강조할 때 쓰기 좋습니다.

### 코드 블록

언어 이름을 함께 적으면 라이트/다크 모드에 맞춰 자동으로 문법 강조가 적용되고, 우측 상단에 복사 버튼이 생깁니다.

```ts
type PostStatus = 'draft' | 'published';

function publish(title: string): PostStatus {
	console.log(`발행 완료: ${title}`);
	return 'published';
}
```

### 표 정리

| 항목 | 설명 |
| :--- | :--- |
| 글 저장 위치 | `src/content/blog/*.md` |
| 로컬 미리보기 | `npm run dev` |
| 배포 방법 | `main` 브랜치에 `git push` |

## 3. 이 가이드는 나중에 지워도 됩니다

글쓰기에 익숙해지시면 `src/content/blog/writing-guide.md` 파일을 삭제하거나 `draft: true`로 변경하셔도 됩니다.
