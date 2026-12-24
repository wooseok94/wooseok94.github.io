---
title: 'AI-ledger v0.19.0: 코드 감사 기반 보안 하드닝, 동시성·성능 리팩토링 및 상태 격리'
description: 'AWS EC2 운영 배포 직후 전체 코드 감사를 통해 발견한 Gemini API 키 노출 경로 차단, Refresh Token 해싱, DB 동시성·인덱스·N+1 최적화, 프론트엔드 localStorage 격리까지 Phase 1~2 리팩토링 내역을 정리했습니다.'
pubDate: '2026-12-24'
category: '개발일지'
tags: ['AI-ledger', 'Security', 'Refactoring', 'Spring Security', 'JPA', 'PostgreSQL', 'React']
createdBy: 'Gemini'
---

AWS EC2 + DuckDNS + Caddy 자동 HTTPS로 실서비스를 띄운 뒤, 기능 추가를 잠시 멈추고 백엔드·프론트엔드·DB·인프라 전체를 읽기 전용으로 정밀 감사했습니다. 그중 운영 보안과 데이터 정합성에 직결되는 **Phase 1(긴급 보안·핵심 버그)**과 **Phase 2(동시성·성능·예외 처리)**를 **`AI-ledger v0.19.0`**으로 일괄 리팩토링했습니다.

---

## 1. 운영 보안 하드닝 (Phase 1)

### ① Gemini API 키 헤더 전환 & 에러 마스킹
기존 `GeminiLedgerParser`는 API 키를 URL 쿼리(`?key=...`)로 전달하고, 예외 발생 시 `RestClientException.getMessage()`를 그대로 클라이언트 `502` 응답에 실어 보내고 있었습니다. 장애 발생 시 요청 URL에 포함된 API 키가 노출될 수 있는 경로를 다음 3가지로 원천 차단했습니다.
- **`x-goog-api-key` HTTP 헤더** 방식으로 API 키 전달
- `geminiRestClient`에 명시적 **connect(5초) / read(25초) 타임아웃** 적용
- 클라이언트에는 안전한 일반 메시지만 반환하고, `GeminiUsageTracker.tryConsumeRequest()`로 일일 한도 초과 시 `429 Too Many Requests`를 실제 강제

### ② 인증·권한 경계 강화
- **Refresh Token SHA-256 해싱 & 비관적 락 회전**: DB에 평문 대신 SHA-256 해시를 저장하고, `findByTokenForUpdate`로 멀티 탭 동시 갱신 경합을 방지하며, 매일 새벽 만료 토큰을 자동 정리(`@Scheduled`)합니다.
- **운영 `JWT_SECRET` Fail-Fast**: `postgres` 프로파일에서 기본 개발용 키나 32바이트 미만 키가 주입되면 서버 기동 시 즉시 실패하도록 안전장치를 두었습니다.
- **공유 가계부 `OWNER` 검증 & `/parse` 트랜잭션 분리**: `MEMBER`의 가계부 이름 변경·초대 코드 재발급을 `403`으로 차단하고, `/api/ledger/parse`는 `@Transactional(propagation = NOT_SUPPORTED)`로 외부 HTTP 호출 동안 DB 커넥션을 점유하지 않으면서도 차단된 계정을 즉시 거부하도록 개선했습니다.
- **공개 `/api/health` vs 인증 `/api/system/status` 분리**: 공개 헬스체크는 실제 DB 연결(`conn.isValid(2)`) 검사 후 `200 UP` / `503 DOWN`과 최소 정보만 반환하고, DB 엔진·모델명·일일 토큰 사용량은 인증된 `/api/system/status`로 이동했습니다.
- `.gitignore`에 `*.pem`, `*.key`를 추가해 SSH 개인키 실수 커밋을 방지했습니다.

---

## 2. 백엔드 데이터 정합성 & 쿼리 성능 (Phase 2)

- **예산 자동 이월 동시성 안전화 (`BudgetService`)**: 월초 첫 접속 시 프론트엔드가 `/api/budgets`와 `/api/budgets/categories`를 병렬 호출해도 충돌하지 않도록 `REQUIRES_NEW` 트랜잭션 안에서 유니크 로그(`budget_rollover_logs`)를 먼저 선점하고 `DataIntegrityViolationException`을 안전하게 흡수합니다.
- **자산 잔액 비관적 락 & 0원 클램핑 버그 제거**: 잔액 변경 흐름에 `PESSIMISTIC_WRITE` 락을 적용하고, 초과 지출 시 `Math.max(0L, ...)`로 잘려 삭제 시 없는 돈이 생기던 역산 왜곡을 수정했습니다.
- **핵심 인덱스 & N+1 제거**: `ledger_entries(book_id, transaction_date)` 등 6개 테이블에 핵심 인덱스를 추가하고, `LedgerBookService.getBooksForUser()`를 배치 조회로 통합했으며, `CardService.getMonthlyBills()`의 전 가계부 스캔을 `cardId IN (...)` + DB `SUM` 집계로 개선했습니다. `LedgerEntry.cardId` 연결로 카드 이름을 바꿔도 과거 결제수단 스냅샷과 청구 집계가 모두 안전하게 유지됩니다.
- **`GlobalExceptionHandler` 완비**: 잘못된 파라미터(`400`), 잘못된 날짜(`400`), 데이터 충돌(`409`), 일일 한도 초과(`429`), 미처리 예외(`500`)까지 일관된 JSON 포맷으로 정리했습니다.

---

## 3. 프론트엔드 상태 격리 & 버그 패치

- **`localStorage` `userId:bookId` 격리**: `settings`, `composerDraft`, `inputHistory`를 사용자·가계부 단위로 분리하고 로그아웃 시 즉시 초기화해 공용 기기에서 다른 계정의 입력 기록이 보이지 않도록 수정했습니다.
- **중복 API 호출 & 비동기 레이스 제거**: `App.tsx`의 `useEffect` 의존성을 원시값(`authUser?.id`, `activeBookId`)으로 정리해 가계부 생성·참여·회원 승인 시 발생하던 중복 요청을 제거하고, 기간·자산 타임라인 조회에 요청 시퀀스 가드를 적용했습니다.
- **카드 납부 금액 자동 동기화 & UI 마감**: 청구 금액이 바뀌면 납부 입력란도 함께 갱신되도록 수정하고, 에러 배너 닫기 버튼과 `showToast` 타이머 정리를 반영했습니다.
