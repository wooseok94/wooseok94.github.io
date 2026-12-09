# wooseok.log

Astro와 GitHub Pages로 구축한 개인 개발 블로그입니다.  
배포 주소: https://wooseok94.github.io

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:4321`로 접속하면 실시간으로 미리볼 수 있습니다.

## 새 글 작성 및 배포

1. `src/content/blog/` 폴더에 새 마크다운 파일(예: `my-first-project.md`)을 생성합니다.
2. 상단에 프론트매터를 작성합니다.
   ```yaml
   ---
   title: '글 제목'
   description: '한 줄 요약'
   pubDate: '2026-12-09'
   category: '개발일지'
   tags: ['태그1', '태그2']
   ---
   ```
3. `main` 브랜치에 푸시하면 GitHub Actions가 자동으로 빌드 및 배포합니다.
   ```bash
   git add .
   git commit -m "post: 새 글 작성"
   git push
   ```

## 주요 파일

- `src/consts.ts` — 사이트 제목, 설명, GitHub/이메일 정보
- `src/content/blog/` — 블로그 포스트 (`.md`, `.mdx`)
- `src/pages/projects.astro` — 프로젝트 목록 페이지
- `src/pages/about.astro` — 소개 페이지
