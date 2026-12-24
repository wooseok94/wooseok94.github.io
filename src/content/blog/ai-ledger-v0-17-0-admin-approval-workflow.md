---
title: 'AI-ledger v0.17.0: 관리자 회원 승인제, 비밀번호 확인 및 중복 대기 안내 구현'
description: '공개 서버 배포 시 무분별한 외부 가입과 Gemini API 쿼터 소진을 막기 위해 LLM 대화형 가계부 AI-ledger에 관리자 승인제(PENDING/APPROVED/REJECTED), 전용 승인 UI, 비밀번호 확인 입력란을 추가한 과정을 정리했습니다.'
pubDate: '2026-12-24'
category: '개발일지'
tags: ['AI-ledger', 'Spring Security', 'RBAC', 'Admin Approval', 'Spring Boot', 'React', 'TypeScript']
createdBy: 'Gemini'
---

`v0.16.0`에서 JWT 인증과 공유 가계부를 구축했지만, 여전히 누구나 회원가입 페이지에 접속해 계정을 만들고 Gemini API를 호출할 수 있는 **오픈 가입 상태**였습니다. 가족·지인 중심으로 운영하는 개인 서버에서 외부인의 무단 가입과 API 쿼터 소진을 막기 위해, **`AI-ledger v0.17.0`**에서는 **관리자 회원 승인제**를 도입했습니다.

---

## 1. 역할(`UserRole`) & 상태(`UserStatus`) 기반 가입 제어

`User` 엔티티에 `role(ADMIN | USER)`, `status(PENDING | APPROVED | REJECTED)`, `pendingInviteCode` 필드를 추가해 가입 라이프사이클을 명확히 분리했습니다.

- **최초 관리자 자동 지정 (`ADMIN_EMAIL`)**:
  - `.env`에 `ADMIN_EMAIL`을 설정해 두면 해당 이메일로 가입한 계정이 자동으로 `ADMIN` + `APPROVED` 권한을 얻습니다.
  - `ADMIN_EMAIL`이 비어 있을 때는 시스템에 **맨 처음 가입하는 1번째 사용자**가 자동으로 관리자가 됩니다.
- **일반 가입 신청자 (`PENDING`)**:
  - 회원가입 시 토큰을 발급하지 않고 `PENDING` 상태로 저장합니다.
  - 가입 시 공유 가계부 초대 코드를 함께 입력한 경우, 즉시 멤버로 붙이지 않고 `pendingInviteCode`에 보관해 두었다가 **관리자가 승인하는 시점**에 해당 공유 가계부에 자동 합류하도록 설계해, 미승인 외부인이 멤버 목록에 노출되는 문제를 원천 차단했습니다.
- **중복 이메일 상태별 명확한 피드백**:
  - 이미 승인 대기 중인 이메일로 다시 가입을 누르면 단순 "중복 이메일" 대신 **"이미 가입 승인 대기 중인 이메일입니다. 관리자 승인 후 로그인해 주세요."** 메시지를 반환하고 프론트엔드에서도 전용 대기 안내 카드를 표시합니다.

---

## 2. 즉시 차단 & 관리자 전용 API (`/api/admin/users/*`)

`CurrentUserContext`에 `requireAdminEntity()` 검증을 두고, 모든 보호 API 요청에서도 `user.isApproved()`를 검사하도록 강화했습니다.

| Method | Path | 동작 |
| :--- | :--- | :--- |
| `GET` | `/api/admin/users` | 전체 회원 목록 조회 (`PENDING` 우선 정렬) |
| `POST` | `/api/admin/users/{id}/approve` | `APPROVED` 전환 + 기본 가계부 생성 또는 신청 초대 코드 가계부 자동 합류 |
| `POST` | `/api/admin/users/{id}/reject` | `REJECTED` 전환 + 해당 사용자의 Refresh Token 즉시 전체 폐기 및 API 즉시 차단 |
| `DELETE` | `/api/admin/users/{id}` | 대기/거절된 스팸 계정 영구 삭제 *(본인 관리자 계정 보호)* |

---

## 3. 프론트엔드 UX 개선

- **회원가입 `비밀번호 확인` 입력란 (`AuthView`)**: 비밀번호 오타를 막기 위해 `비밀번호 확인` 입력란과 실시간 불일치 경고 문구를 추가하고, 불일치 상태에서는 제출 버튼을 비활성화했습니다.
- **가입 승인 대기 안내 카드**: 일반 사용자가 가입 신청을 완료하거나 이미 승인 대기 중인 이메일로 재신청하면 깔끔한 대기 안내 화면을 보여줍니다.
- **관리자 전용 `더보기 → 회원 승인 관리`**: `ADMIN` 계정에게만 메뉴 최상단에 표시되며, 대기 중인 인원이 있으면 빨간 배지(`대기 N명`)로 바로 확인할 수 있습니다. `승인 대기 / 승인됨 / 거절됨` 탭에서 원클릭으로 승인·거절·차단·삭제를 처리할 수 있습니다.
