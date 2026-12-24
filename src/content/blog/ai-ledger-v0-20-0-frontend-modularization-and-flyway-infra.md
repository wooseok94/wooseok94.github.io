---
title: 'AI-ledger v0.20.0: 프론트엔드 모듈화·코드 스플리팅·Vitest와 Flyway 운영 인프라 고도화'
description: '2,915줄 SettingsView를 9개 모듈로 분해하고 React.lazy 코드 스플리팅·Vitest 단위 테스트·Flyway PostgreSQL 마이그레이션(ddl-auto: validate)·Nginx Rate Limiting·자동 백업까지 마무리한 Phase 3~4 리팩토링 기록입니다.'
pubDate: '2026-12-24'
category: '개발일지'
tags: ['AI-ledger', 'Refactoring', 'React', 'Vitest', 'Flyway', 'PostgreSQL', 'Nginx', 'Docker']
createdBy: 'Gemini'
---

`v0.19.0`에서 보안과 데이터 정합성(Phase 1~2)을 다진 데 이어, 이번 **`AI-ledger v0.20.0`**에서는 감사 리포트의 남은 두 단계인 **Phase 3(프론트엔드 아키텍처 대수술)**와 **Phase 4(Flyway · 운영 인프라 고도화)**를 완료했습니다.

---

## 1. 프론트엔드 모듈화 · 공용 UI · 번들 최적화 (Phase 3)

### ① 2,915줄 `SettingsView.tsx` → 9개 전용 모듈로 분해
기능이 빠르게 늘어나며 10개 화면이 한 파일에 쌓여 있던 `SettingsView.tsx`를 `src/components/settings/` 아래 9개의 독립 컴포넌트로 분리했습니다.
- `AdminUsersSection`, `SharedBooksSection`, `AssetsManageSection`, `CardsManageSection`, `PaymentsSection`, `CategoriesSection`, `BudgetModeSection`, `StatsDisplaySection`, `InputHistorySection`
- 렌더링마다 DOM을 재생성하던 내부 `SubHeader` 함수를 최상위 컴포넌트로 승격했고, `StatsDashboard`와 `StatsDisplaySection`에 중복 구현돼 있던 4종 지출 구성 UI(225줄)를 공용 **`ExpenseSplitHero`**로 통합했습니다.

### ② 공용 프리미티브 & 브라우저 기본 팝업 전면 제거
- **`BottomSheet`**(ESC 닫기 + 배경 스크롤 잠금), **`ConfirmDialog`**(앱 전용 확인 모달), **`ErrorBoundary`**(렌더링 예외 복구 화면)를 추출해 프로젝트 곳곳에 남아 있던 `window.confirm()`·`window.alert()`를 모두 제거했습니다.
- 더 이상 쓰지 않는 레거시 CSS(`.split-mini-preview` 220줄 등)를 삭제하고, `100dvh`, `<= 380px` 소형 폰 레이아웃, 키보드 `:focus-visible`, `prefers-reduced-motion`까지 마감했습니다.

### ③ `React.lazy` 코드 스플리팅 & `Vitest` 단위 테스트
- `AssetsView`, `BudgetView`, `SettingsView`를 `React.lazy` + `Suspense`로 분리해 초기 메인 번들을 **392kB → 302kB**로 줄였습니다.
- **`Vitest`**를 도입해 금액 포맷(`format`), 예산 계산(`budget`), 사용자·가계부 단위 `localStorage` 격리(`storage`) 단위 테스트를 작성하고 GitHub Actions CI에도 자동 실행을 연결했습니다.

---

## 2. Flyway 마이그레이션 & 프로덕션 운영 인프라 고도화 (Phase 4)

### ① `ddl-auto: update` → **Flyway + `ddl-auto: validate`**
운영 PostgreSQL에서 Hibernate 자동 스키마 변경에 의존하던 구조를 **Flyway 버전 마이그레이션**으로 전환했습니다.
- `V1__initial_schema.sql`: 12개 테이블의 전체 기준 스키마
- `V2__ensure_indexes_and_column_lengths.sql`: 이미 EC2에서 운영 중인 PostgreSQL에도 `baseline-on-migrate: true` (`baseline-version: 1`)로 안전하게 적용되며, `payment_method VARCHAR(100)` 확장·`card_id` 컬럼·핵심 인덱스 10개를 멱등하게 보장합니다.

### ② `t3.micro` 저메모리 튜닝, Rate Limiting & 자동 백업
- **`docker-compose.prod.yml`**: 모든 컨테이너에 로그 로테이션(`10m × 3`)과 `mem_limit`을 지정하고, PostgreSQL에 `shared_buffers=128MB`, `work_mem=4MB`, `max_connections=50` 튜닝을 적용했습니다.
- **`frontend/nginx.conf`**: `/api/auth/`(`15r/m`) 및 `/api/ledger/parse`(`20r/m`)에 `limit_req_zone` 레이트 리미팅(`429`)과 `client_max_body_size 1m`, `index.html` `no-cache`, 보안 헤더를 추가했습니다.
- **`deploy/backup-db.sh`**: 14일 자동 보관 정책이 포함된 gzip PostgreSQL 백업 스크립트를 추가해 EC2 `crontab` 한 줄로 매일 자동 백업할 수 있게 했습니다.
- **`k8s/` 최신화**: `ConfigMap`에 `CORS_ALLOWED_ORIGINS`를 반영하고, 백엔드 Pod에 `runAsNonRoot: true` / `allowPrivilegeEscalation: false` / `capabilities.drop: ["ALL"]` 보안 컨텍스트를 적용했습니다.
