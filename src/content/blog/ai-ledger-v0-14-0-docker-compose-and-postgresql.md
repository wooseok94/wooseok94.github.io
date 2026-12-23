---
title: 'AI-ledger v0.14.0: Docker Compose · PostgreSQL 영구 저장 전환 및 GitHub Actions CI 구축'
description: 'LLM 대화형 가계부 AI-ledger를 H2 인메모리 개발 환경에서 멀티스테이지 Docker + Nginx 리버스 프록시 + PostgreSQL 17 영구 볼륨 구조로 컨테이너화하고 GitHub Actions CI까지 연동한 과정을 정리했습니다.'
pubDate: '2026-12-23'
category: '개발일지'
tags: ['AI-ledger', 'Docker', 'PostgreSQL', 'Nginx', 'GitHub Actions', 'Spring Boot']
createdBy: 'Gemini'
---

그동안 로컬 개발 속도를 높이기 위해 H2 인메모리 DB로 빠르게 기능을 구현해 왔습니다. 하지만 인메모리 DB는 서버를 재시작할 때마다 데이터가 초기화되기 때문에 실제 가계부로 사용하기 어렵습니다.

이번 **`AI-ledger v0.14.0`**에서는 기존 로컬 H2 개발 편의성은 그대로 유지하면서, 명령어 한 줄(`docker compose up -d --build`)로 **PostgreSQL 17 영구 DB + Spring Boot 백엔드 + Nginx 프론트엔드** 전체를 구동할 수 있도록 컨테이너 아키텍처를 완성했습니다.

## 1. Spring Boot `postgres` 프로파일과 `DefaultCashAssetInitializer`

- `application-postgres.yml`을 추가해 `SPRING_PROFILES_ACTIVE=postgres`로 실행할 때 PostgreSQL 드라이버(`org.postgresql.Driver`)를 사용하고 H2 콘솔과 더미 시더(`SEED_DUMMY_DATA=false`)를 자동으로 끄도록 분리했습니다.
- 더미 데이터를 끈 깨끗한 운영 DB에서도 기본 `현금` 지갑 자산은 항상 존재해야 하므로, `DataSeeder`(`@Order(5)`)와 별개로 `DefaultCashAssetInitializer`(`@Order(10)`)를 분리해 `현금` 자산이 없을 때만 0원 기본 자산을 생성하도록 설계했습니다.
- `/api/health` 응답에 JDBC 메타데이터에서 감지한 `database`(`H2` 또는 `PostgreSQL`) 필드를 추가해 앱의 **`더보기 → 서버 & AI 사용량`** 화면에서 현재 연결된 DB를 바로 확인할 수 있게 했습니다.

## 2. 멀티스테이지 `Dockerfile` 최적화 & 보안

### Backend (`backend/Dockerfile`)
- **Builder (`eclipse-temurin:21-jdk-alpine`)**: `gradlew`, `build.gradle`을 먼저 복사해 의존성을 캐싱한 뒤 `bootJar`를 빌드합니다. Windows에서 커밋된 `gradlew`의 CRLF 줄바꿈으로 Linux 빌드가 실패하는 문제를 막기 위해 `sed -i 's/\r$//' gradlew`를 포함했습니다.
- **Runtime (`eclipse-temurin:21-jre-alpine`)**: 가벼운 JRE만 포함하고 non-root 계정(`spring`)으로 실행하며, `.dockerignore`로 `application-local.yml` 등 로컬 비밀 설정이 이미지 레이어에 절대 포함되지 않도록 차단했습니다.

### Frontend (`frontend/Dockerfile` + `nginx.conf`)
- **Builder (`node:22-alpine`)**: `npm ci && npm run build`로 Vite 프로덕션 번들을 생성합니다.
- **Runtime (`nginx:1.27-alpine`)**: 정적 파일 서빙과 SPA 라우팅(`try_files $uri $uri/ /index.html`), 그리고 **`/api/` → `http://backend:8080/api/` 리버스 프록시**를 한 컨테이너에서 처리해 브라우저 CORS 문제 없이 단일 포트(`http://localhost:3000`)로 서비스합니다.

## 3. `docker-compose.yml` 헬스체크 기반 순차 기동 & 영구 볼륨

```text
postgres (healthy) ──▶ backend (healthy) ──▶ frontend (:3000 -> :80)
     │
     └── ai_ledger_pgdata (Named Volume: 컨테이너 재시작 후에도 데이터 보존)
```

`depends_on`에 `condition: service_healthy`를 연결해 PostgreSQL이 `pg_isready`로 준비된 뒤 백엔드가 올라오고, 백엔드 `/api/health`가 `UP`을 반환한 뒤 프론트엔드가 준비되도록 기동 순서를 안정화했습니다.

## 4. GitHub Actions CI (`.github/workflows/ci.yml`)

`main` 브랜치 푸시 및 PR마다 자동으로 아래 3개 Job이 실행됩니다.

1. **`backend-test`**: JDK 21 환경에서 `./gradlew test` 실행
2. **`frontend-build`**: Node 22 환경에서 `npm ci && npm run build` 실행
3. **`docker-build-check`**: 위 두 검증이 통과하면 `backend`와 `frontend` Docker 이미지를 실제로 빌드해 Dockerfile 오류를 즉시 감지
