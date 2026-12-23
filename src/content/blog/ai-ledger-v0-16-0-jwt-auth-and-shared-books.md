---
title: 'AI-ledger v0.16.0: Spring Security + JWT 인증, 공유 가계부 및 데이터 격리 구현'
description: 'AWS 배포를 앞두고 LLM 대화형 가계부 AI-ledger에 Spring Security + HS256 JWT(회전식 Refresh Token), 초대 코드 기반 공유 가계부(LedgerBook), book_id 단위 데이터 격리와 작성자 배지 UI를 구현한 과정을 정리했습니다.'
pubDate: '2026-12-24'
category: '개발일지'
tags: ['AI-ledger', 'Spring Security', 'JWT', 'Spring Boot', 'React', 'TypeScript', 'PostgreSQL']
createdBy: 'Gemini'
---

`v0.15.0`까지 Docker와 Kubernetes 배포 구조를 완성한 뒤, 실제 클라우드(AWS EC2)에 공개 배포하기 전에 반드시 해결해야 할 과제가 있었습니다. 바로 **"누구든 주소만 알면 내 가계부를 볼 수 있는 상태"를 막고, 가족·파트너와 안전하게 공유할 수 있는 인증 및 가계부 격리 구조**입니다.

이번 **`AI-ledger v0.16.0`**에서는 **Spring Security + JWT 인증**과 **초대 코드 기반 공유 가계부(`LedgerBook`)**를 백엔드·프론트엔드·인프라 전체에 걸쳐 구현했습니다.

---

## 1. Spring Security + Stateless JWT 인증 설계

### 왜 세션 대신 JWT + 회전식 Refresh Token을 선택했는가?
- **Stateless API**: 향후 컨테이너나 Kubernetes Pod를 수평 확장하더라도 서버 메모리에 세션을 공유할 필요가 없습니다.
- **짧은 Access Token(1시간) + DB 관리 Refresh Token(30일)**: 탈취 위험을 줄이면서 모바일 PWA 환경에서도 매번 로그인하지 않도록 설계했습니다.
- **토큰 회전(Rotation) & 로그아웃 즉시 폐기**: `/api/auth/refresh` 호출 시 기존 Refresh Token을 즉시 `revoked = true` 처리하고 새 토큰 쌍을 발급하며, 로그아웃 시에도 DB에서 폐기합니다.

### Spring Boot 4.2 + Jackson 3 호환을 위한 순수 Java 21 HS256 구현
Spring Boot 4.2부터는 `tools.jackson.databind.ObjectMapper`(Jackson 3)가 기본 적용됩니다. 외부 JWT 라이브러리의 Jackson 2 의존성 충돌을 원천 차단하기 위해, Java 21 표준 `javax.crypto.Mac` (`HmacSHA256`)과 `MessageDigest.isEqual`(상수 시간 서명 비교) + Jackson 3 `ObjectMapper`로 RFC 7519 표준 HS256 `JwtTokenProvider`를 직접 구현했습니다.

### 보안 경계 (`SecurityConfig`)
- **공개 엔드포인트**: `GET /api/health`, `/api/auth/signup`, `/api/auth/login`, `/api/auth/refresh`
- **인증 필수**: `/api/auth/me`, `/api/auth/logout`, `/api/books/**`, `/api/ledger/**`, `/api/assets/**`, `/api/cards/**`, `/api/budgets/**`
- 비밀번호는 `BCryptPasswordEncoder`로 단방향 해싱 저장합니다.

---

## 2. 공유 가계부(`LedgerBook`)와 `book_id` 단위 데이터 격리

단순히 사용자별(`user_id`)로만 데이터를 나누면 부부·가족이 함께 가계부를 볼 수 없습니다. 그래서 **사용자(`User`)와 데이터 사이에 공유 가계부(`LedgerBook`) 계층**을 두었습니다.

```text
[User] ◀── N:M (LedgerBookMember: OWNER / MEMBER) ──▶ [LedgerBook (8자리 invite_code)]
                                                             │
              ┌──────────────┬──────────────┬────────────────┴──────────────┐
              ▼              ▼              ▼                               ▼
       [ledger_entries]   [assets]       [cards]          [budgets / category_budgets / rollover]
       (book_id + 작성자)   (book_id)    (book_id)                    (book_id)
```

### 주요 도메인 규칙
- **자동 기본 가계부 & 기본 현금 자산**: 회원가입 시 초대 코드를 입력하지 않으면 `"{이름}의 가계부"`와 기본 `현금` 자산을 자동 생성하고 `OWNER(방장)` 권한을 부여합니다. 초대 코드를 입력하면 해당 공유 가계부에 즉시 `MEMBER`로 합류합니다.
- **완벽한 가계부 단위 격리**: 모든 거래 내역·자산·카드·예산·카테고리 예산·월 자동 이월 로그(`budget_rollover_logs`)가 현재 사용자의 `activeBookId` 기준으로 조회·저장·수정·삭제됩니다. 다른 가계부의 ID로 접근하면 `404`로 차단됩니다.
- **작성자 스냅샷(`createdByUserId`, `createdByName`)**: 거래 내역 저장 시 작성자 정보를 함께 기록하고, 2명 이상이 참여 중인 공유 가계부에서만 거래 내역 카드에 작성자 배지를 자연스럽게 표시합니다.

---

## 3. 프론트엔드 UX & 자동 토큰 갱신

- **로그인/회원가입 화면 (`AuthView`)**: 이메일·비밀번호 로그인 및 회원가입(선택적 초대 코드 입력)을 지원합니다. 로컬 H2 개발 환경(`DataSeeder` 활성화 시)에서만 `/api/health`의 `demoAccountAvailable: true`를 감지해 원클릭 데모 체험 버튼을 노출합니다.
- **401 자동 재발급 (`ledgerApi.ts`)**: API 호출 중 Access Token이 만료(`401`)되면 싱글톤 Promise로 `/api/auth/refresh`를 1회 호출해 토큰을 갱신하고 원래 요청을 투명하게 재시도합니다. Refresh Token까지 만료되면 안전하게 로그아웃 처리합니다.
- **`더보기 → 공유 가계부`**: 현재 사용 중인 가계부 이름 수정(방장), 8자리 초대 코드 원클릭 복사 및 재발급(방장), 참여 멤버 목록(`방장`/`멤버`), 초대 코드 참여, 새 가계부 생성, 다중 가계부 실시간 전환을 모두 한 화면에서 관리할 수 있습니다.

---

## 4. 인프라 환경변수 연동 & 검증

- `.env.example`, `docker-compose.yml`, `k8s/secret.example.yaml`, `k8s/backend.yaml`에 **`JWT_SECRET`** 환경변수를 추가해 배포 환경에서 안전한 서명 키를 주입할 수 있게 했습니다.
- **통합 테스트(`AuthAndBookControllerTest`)**: 회원가입 → 중복 이메일 차단 → 로그인 → Refresh Token 회전 및 구 토큰 재사용 차단 → 초대 코드로 2번째 사용자 합류 → 두 사용자 간 거래 공유 및 작성자 배지 확인 → 서로 다른 가계부 간 데이터 완전 격리까지 MockMvc로 자동 검증했습니다.
