---
title: 'AI-ledger v0.7.0: 자산별 수입·지출 타임라인, 잔액 수정 이력, 결제수단 자동 연동'
description: 'LLM 대화형 가계부 AI-ledger의 자산 화면을 조회·상세·관리 3단계로 분리하고, 체크박스 기반 DB 합산, 자산별 수입·지출 타임라인, 수동 잔액 조정 이력 추적, 결제수단 자동 연동까지 구현한 과정을 정리했습니다.'
pubDate: '2026-12-22'
category: '개발일지'
tags: ['AI-ledger', 'Spring Boot', 'JPA', 'React', 'TypeScript', '도메인 설계']
createdBy: 'Gemini'
---

`v0.6.x`에서 보유 자산 탭을 추가하고 실제로 사용해 보면서, 개인 가계부에서 자산을 제대로 관리하기 위해 꼭 필요한 현실적인 요구사항들이 보였습니다.

1. 자산 조회 화면에 `추가/수정/삭제` 버튼이 바로 떠 있으면 복잡하고 오작동하기 쉽다 → **⚙️ 설정 아이콘으로 한 단계 들어가서 관리**
2. 비상금이나 적금처럼 당장 쓸 돈이 아닌 항목은 빼고 보고 싶을 때가 있다 → **체크박스로 합산 대상 선택 (어느 기기에서나 동일하게 유지되도록 DB 저장)**
3. 계좌나 페이를 등록하면 결제수단에 따로 또 등록해야 하는 번거로움 → **자산 유형에 맞춰 결제수단 자동 연동**
4. 오픈뱅킹처럼 은행 앱과 자동 연동되지 않으므로, 실제 통장 잔액과 다를 때 금액을 직접 수정하게 되는데 **"언제 왜 바꿨는지"** 기록이 남아야 한다 → **잔액 수정 이력 + 자산별 수입·지출 타임라인**

이 네 가지 문제를 **`AI-ledger v0.7.0`**에서 도메인 모델부터 UI까지 한 번에 해결했습니다.

## 1. 자산 유형 개편과 결제수단 자동 연동

기존 `은행 계좌`, `예·적금` 구분을 실생활 감각에 맞게 5가지로 재정비했습니다.

| 자산 유형 | 코드 | 자동 연동 결제수단 |
| :--- | :--- | :--- |
| **예금** | `DEPOSIT` | `계좌이체 - {계좌명}` |
| **적금** | `SAVINGS` | — |
| **현금** | `CASH` | `현금` |
| **페이 계좌** | `PAY` | `페이결제(이체) - {계좌명}` |
| **기타** | `OTHER` | — |

`예금`이나 `페이 계좌` 자산을 등록하면 결제수단 목록에 `계좌이체 - 카카오뱅크`, `페이결제(이체) - 카카오페이`가 자동으로 추가됩니다.

### 과거 거래 기록을 안전하게 지키는 삭제 설계

여기서 가장 신경 쓴 부분은 **"자산을 삭제해도 과거 가계부 기록이 절대 깨지지 않아야 한다"**는 점이었습니다.

- `ledger_entries`는 `payment_method` 문자열을 스냅샷으로 보관하면서 선택적 `asset_id`만 함께 저장합니다.
- 자산을 삭제할 때 `LedgerEntryRepository.clearAssetReference(assetId)`로 참조(`asset_id`)만 `NULL`로 비우고 거래 내역 자체와 결제수단 목록은 그대로 유지합니다.

## 2. 체크박스 합산 상태의 DB 영구 저장

체크 상태를 브라우저 `localStorage`에만 두면 PC와 스마트폰에서 다르게 보이는 문제가 생깁니다. `assets` 테이블에 `included_in_total` (`boolean`, 기본값 `true`) 컬럼을 추가해 체크박스를 토글할 때마다 `PATCH /api/assets/{id}`로 저장하고, 서버의 `AssetOverviewResponse`에서 체크된 자산만 합산한 `totalBalance`와 `includedCount`를 내려주도록 설계했습니다.

## 3. 수동 잔액 수정 이력(`AssetBalanceHistory`) & 통합 타임라인

은행 앱과 연동되지 않은 가계부에서는 월말이나 주기적으로 실제 계좌 잔액을 맞춰주는 작업이 필수입니다. `AssetService.update()`에서 잔액 변경을 감지하면 자동으로 이력을 남기도록 구현했습니다.

```java
Long previousBalance = asset.getBalance();
asset.update(
        request.type(),
        request.name(),
        request.balance(),
        request.includedInTotal(),
        request.memo());

if (request.balance() != null && !request.balance().equals(previousBalance)) {
    balanceHistoryRepository.save(new AssetBalanceHistory(
            asset.getId(),
            previousBalance,
            request.balance(),
            request.adjustmentReason()));
}
```

그리고 신규 엔드포인트 `GET /api/assets/{id}/timeline`을 통해 특정 자산에 연결된 **수입·지출 거래 내역**과 **잔액 수정 기록**(수정 전→후 금액, `+/-` 차액, 수정 사유, 수정 시각)을 함께 반환해, 자산 상세 화면에서 **`전체` | `수입·지출` | `잔액 수정`** 탭으로 한눈에 흐름을 추적할 수 있게 했습니다.

## 4. 검증

- 백엔드 `AssetControllerTest`: 체크박스 합산 제외(`includedInTotal: false`) → 잔액 수정 및 `AssetBalanceHistory` 생성 → 연동 결제수단 거래 자동 매핑(`assetId`) → `/api/assets/{id}/timeline` 조회 → 자산 삭제 후 과거 거래 보존까지 전체 통합 테스트 통과
- 프론트엔드 `tsc -b && vite build` 통과 확인

- 관련 릴리스 태그: [AI-ledger `v0.7.0`](https://github.com/wooseok94/AI-ledger/releases/tag/v0.7.0)
