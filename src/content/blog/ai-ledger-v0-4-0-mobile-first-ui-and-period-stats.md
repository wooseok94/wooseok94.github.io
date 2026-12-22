---
title: 'AI-ledger v0.4.0: 모바일 중심 하단 탭바 UX와 일·월·년 통계 구현기'
description: 'LLM 대화형 가계부 AI-ledger에 React + TypeScript 프론트엔드를 구축하고, 모바일 사용성을 고려한 하단 3버튼 네비게이션, 입력 내용이 유지되는 바텀 시트 팝업, 일별·월별·년별 통계 API까지 확장한 과정을 정리했습니다.'
pubDate: '2026-12-22'
category: '개발일지'
tags: ['AI-ledger', 'React', 'TypeScript', 'Spring Boot', 'PWA', 'UX']
createdBy: 'Gemini'
---

백엔드 파싱·CRUD API(`v0.2.0`)를 완성한 뒤, 실제로 브라우저와 모바일에서 바로 써볼 수 있도록 프론트엔드를 구축하고(`v0.3.0`) 스마트폰 사용 흐름에 맞춰 전면 개편했습니다(`v0.4.0`).

## 1. 첫 화면 재설계: 입력창보다 "현재 재정 상태"를 먼저

초기 프로토타입(`v0.3.0`)에서는 페이지 맨 위에 대화형 입력창을 고정해 두었지만, 실제 가계부 앱을 켜는 순간 가장 먼저 보고 싶은 정보는 **"지금 내 재정 상태와 이번 달 지출 현황"**이었습니다.

그래서 `v0.4.0`에서는 모바일 앱에 가까운 구조로 레이아웃을 다시 잡았습니다.

- **첫 화면(`통계` 탭)**: 상단에 **현재 재정 상태 히어로 카드**(순수지·총 지출·총 수입 + 월 목표 예산 대비 사용률 바)와 카테고리별 지출 통계, 거래 내역을 배치
- **하단 고정 3버튼 네비게이션 (`통계` · `+` · `더보기`)**: 스마트폰에서 한 손 엄지로 바로 닿는 위치에 핵심 메뉴만 배치
  - `통계`: 일별 / 월별 / 년별 재정 요약 및 내역
  - `+`: 중앙 강조 원형 버튼 → 아래에서 올라오는 대화형 입력 바텀 시트 열기
  - `더보기`: 월 목표 예산, 기본 결제수단, 다크 모드, 서버·AI 연결 상태 설정

## 2. 내려도 입력 내용이 유지되는 바텀 시트 (Bottom Sheet)

모바일에서 지출을 적다 보면 이전 내역을 잠깐 확인하거나 다른 탭을 보고 다시 돌아오는 일이 잦습니다. 팝업을 닫을 때마다 입력하던 문장이나 AI가 분석해 둔 카드가 날아가면 사용성이 크게 떨어집니다.

이를 해결하기 위해 바텀 시트(`InputBottomSheet`)의 상태를 최상위 `App`과 `localStorage`에 동기화했습니다.

```ts
export interface ComposerDraftState {
  message: string;
  rawInput: string;
  entries: ParsedLedgerEntry[] | null;
}
```

- **내리기 동작**: 상단 드래그 핸들 스와이프 다운, 닫기 버튼, 배경 클릭, `Esc` 키 지원
- **자동 임시저장**: 입력 중인 문장과 Gemini 파싱 결과 카드가 `localStorage`에 유지되어 팝업을 내렸다 다시 열거나 새로고침해도 그대로 복원
- **시각적 알림**: 저장되지 않은 초안이 남아 있을 때는 하단 중앙 `+` 버튼 우측 상단에 작은 알림 점을 표시해 잊지 않고 이어서 저장할 수 있게 구성

## 3. 백엔드 확장: 일별 / 월별 / 년별 통계 API

프론트엔드 통계 탭에서 `일별`, `월별`, `년별`을 자유롭게 오갈 수 있도록 Spring Boot 백엔드 API도 함께 확장했습니다.

- `GET /api/ledger/entries?period=DAILY|MONTHLY|YEARLY`
- `GET /api/ledger/summary?period=DAILY|MONTHLY|YEARLY`

기존 `?year=2026&month=12` 호출과의 하위 호환성을 유지하기 위해 `period` 파라미터의 기본값은 `MONTHLY`로 두었고, Java 21 `switch` 표현식으로 기간별 조회 범위를 깔끔하게 계산하도록 작성했습니다.

```java
return switch (resolvedPeriod) {
    case DAILY -> {
        LocalDate targetDate = date != null ? date : today;
        yield new DateRange(StatsPeriod.DAILY, targetDate, targetDate,
                targetDate.getYear(), targetDate.getMonthValue());
    }
    case MONTHLY -> {
        YearMonth ym = YearMonth.of(resolvedYear, resolvedMonth);
        yield new DateRange(StatsPeriod.MONTHLY, ym.atDay(1), ym.atEndOfMonth(),
                resolvedYear, resolvedMonth);
    }
    case YEARLY -> new DateRange(StatsPeriod.YEARLY,
            LocalDate.of(resolvedYear, 1, 1), LocalDate.of(resolvedYear, 12, 31),
            resolvedYear, null);
};
```

`YEARLY` 조회 시에는 응답에 `monthlyTrend`(1월~12월 월별 수입·지출 합계)를 함께 내려주어, 프론트엔드에서 **연간 월별 지출 추이 막대 그래프**를 그리고 특정 월 막대를 터치하면 바로 해당 월의 `MONTHLY` 상세 화면으로 이동하도록 연결했습니다.

## 4. `더보기` 설정 화면과 라이트/다크 테마

`더보기` 탭에서는 실제 사용에 바로 도움이 되는 설정들을 우선 구성했습니다.

- **월 목표 예산 설정**: 목표 금액을 저장하면 월별 재정 상태 카드에 예산 사용률 프로그레스 바와 남은 예산(또는 초과 금액)이 표시됨
- **기본 결제수단 설정**: 수동 항목 추가 시 기본값으로 자동 채움
- **다크 모드 토글**: CSS 변수(`html.dark`) 기반 즉시 전환 및 로컬 저장
- **서버 & AI 상태 확인**: `/api/health`를 호출해 백엔드 연결 상태와 현재 Gemini 모델명을 한눈에 점검

## 5. 검증

- 백엔드: `LedgerControllerTest`에 `DAILY` / `YEARLY` 통합 테스트 케이스를 추가해 `./gradlew test` 전체 통과 확인
- 프론트엔드: `tsc -b && vite build`로 TypeScript 엄격 타입 체크 및 프로덕션 번들 빌드 검증 완료

- 관련 릴리스 태그: [AI-ledger `v0.4.0`](https://github.com/wooseok94/AI-ledger/releases/tag/v0.4.0)
