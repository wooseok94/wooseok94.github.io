---
title: 'AI-ledger v0.2.0: Gemini Structured Output으로 자연어 가계부 파싱 API 구현하기'
description: 'Spring Boot 4.2와 Gemini API의 Structured Output(JSON Schema)을 활용해 한국어 일상 문장을 안정적으로 가계부 데이터로 변환하고 CRUD·월별 집계 API까지 구축한 과정을 정리했습니다.'
pubDate: '2026-12-10'
category: '개발일지'
tags: ['AI-ledger', 'Spring Boot', 'Java', 'Gemini API', 'Structured Output', 'REST API']
createdBy: 'Gemini'
---

LLM 대화형 가계부 **AI-ledger**의 첫 핵심 기능 버전인 **`v0.2.0`** 백엔드 API 구현을 마쳤습니다. 이번 버전에서는 자연어 문장을 구조화된 가계부 데이터로 파싱하는 API와 거래 내역 저장·조회·수정·삭제·월별 집계 API를 완성했습니다.

## 1. 핵심 고민: LLM 응답을 어떻게 안전하게 JSON으로 받을 것인가?

LLM에 *"JSON 형식으로 답해줘"*라고 프롬프트만 적으면 가끔 설명 문장이 앞뒤로 붙거나 필드 이름이 달라져 파싱이 깨지는 문제가 발생합니다.

이 문제를 해결하기 위해 `GeminiLedgerParser`에서는 Gemini API의 **Structured Output** 옵션(`responseMimeType` + `responseSchema`)을 직접 명시했습니다.

```java
body.put("generationConfig", Map.of(
        "temperature", 0.1,
        "responseMimeType", "application/json",
        "responseSchema", responseSchema));
```

- **`responseMimeType: "application/json"`**: 모델이 마크다운 설명 없이 순수 JSON만 출력하도록 강제
- **`responseSchema`**: `entries` 배열 내부의 `transactionDate`, `type(EXPENSE|INCOME)`, `category`, `item`, `amount`, `paymentMethod` 타입과 필수 필드를 스키마로 고정
- **`temperature: 0.1`**: 창의성보다 일관된 분류·숫자 변환 정확도를 우선

여기에 기준 날짜(`referenceDate`, 기본값 한국 시간 오늘)를 시스템 프롬프트에 함께 넘겨 `"어제"`, `"오늘"` 같은 상대 날짜 표현을 `YYYY-MM-DD`로 계산하고, `"4만3천원"` 같은 한글 금액도 정수로 변환하도록 설계했습니다.

## 2. LLM 벤더에 묶이지 않는 구조: `LedgerParser` 인터페이스

서비스 계층(`LedgerService`)이 Gemini HTTP 호출 코드에 직접 의존하면 두 가지 문제가 생깁니다.

1. 단위/통합 테스트를 돌릴 때마다 실제 외부 Gemini API를 호출해야 함 (비용·속도·네트워크 의존)
2. 추후 다른 모델이나 프롬프트 전략으로 교체할 때 서비스 코드까지 수정해야 함

이를 피하기 위해 `LedgerParser` 인터페이스를 두고 `GeminiLedgerParser`가 구현하도록 분리했습니다.

```java
public interface LedgerParser {
    List<ParsedLedgerEntry> parse(String message, LocalDate referenceDate);
}
```

덕분에 통합 테스트(`LedgerControllerTest`)에서는 `@MockitoBean`으로 `LedgerParser`를 가볍게 대체해 컨트롤러·검증·DB 저장·월별 집계 로직을 빠르게 검증할 수 있었습니다.

## 3. Spring Boot 4.2 환경에서 마주친 포인트

프로젝트를 최신 **Spring Boot 4.2 + Java 21**로 세팅하면서 실전에서 확인한 변화도 있었습니다.

- **Jackson 3 패키지 변경**: 기존 `com.fasterxml.jackson.databind.ObjectMapper` 대신 **`tools.jackson.databind.ObjectMapper`**가 기본 탑재되어 있어, 이에 맞춰 `JsonNode`와 예외(`JacksonException`) 임포트를 적용했습니다.
- **Java 21 `record` DTO**: 요청·응답 DTO와 `@ConfigurationProperties` 설정 객체(`GeminiProperties`)를 모두 `record`로 작성해 불변성과 간결함을 챙겼습니다.
- **공통 예외 처리(`GlobalExceptionHandler`)**: Bean Validation 오류(`400`), 존재하지 않는 거래 ID(`404`), 외부 Gemini 호출 실패(`502`)를 일관된 `ApiErrorResponse` 형식으로 반환하도록 통일했습니다.

## 4. 구현된 REST API 목록 (`v0.2.0`)

| Method | Path | 역할 |
| :--- | :--- | :--- |
| `GET` | `/api/health` | 서버 상태 및 Gemini 키 설정 여부 확인 |
| `POST` | `/api/ledger/parse` | 자연어 문장 → 거래 항목 후보 JSON 리스트 파싱 |
| `POST` | `/api/ledger/entries` | 확인된 거래 항목 단건/다건 저장 |
| `GET` | `/api/ledger/entries?year=2026&month=12` | 월별 거래 내역 조회 |
| `PATCH` | `/api/ledger/entries/{id}` | 거래 내역 부분 수정 |
| `DELETE` | `/api/ledger/entries/{id}` | 거래 내역 삭제 |
| `GET` | `/api/ledger/summary?year=2026&month=12` | 월별 총 수입/지출 및 카테고리별 합계 집계 |

## 5. 실제 Gemini API 파싱 테스트 결과

실제 서버를 띄워 `"어제 저녁 마트에서 장보고 4만3천원 현대카드로 결제했고, 오늘 아침 아메리카노 4500원 샀어"`(기준일 `2026-12-09`)를 호출한 결과는 다음과 같았습니다.

```json
{
  "entries": [
    {
      "transactionDate": "2026-12-08",
      "type": "EXPENSE",
      "category": "생활/마트",
      "item": "장보기",
      "amount": 43000,
      "paymentMethod": "현대카드",
      "memo": null
    },
    {
      "transactionDate": "2026-12-09",
      "type": "EXPENSE",
      "category": "카페/간식",
      "item": "아메리카노",
      "amount": 4500,
      "paymentMethod": "카드",
      "memo": null
    }
  ]
}
```

상대 날짜(`어제` → `12-08`, `오늘` → `12-09`), 한글 금액(`4만3천원` → `43000`), 결제수단 기본값(`카드`)까지 한 번에 정확히 분리되어 저장과 월별 집계(`총 지출 47,500원`)까지 정상 동작하는 것을 확인했습니다.

- 관련 커밋 및 태그: [AI-ledger `v0.2.0`](https://github.com/wooseok94/AI-ledger/releases/tag/v0.2.0)
