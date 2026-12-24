---
title: 'AI-ledger v0.18.0: AWS EC2 + DuckDNS + Caddy 자동 HTTPS 운영 배포 구성'
description: 'LLM 대화형 가계부 AI-ledger를 AWS EC2(Ubuntu 24.04, t3.micro)에 Docker Compose와 Caddy 2 자동 HTTPS(Let''s Encrypt), 2GB Swap, 내부 포트 격리 구조로 운영 배포할 수 있도록 패키징한 과정을 정리했습니다.'
pubDate: '2026-12-24'
category: '개발일지'
tags: ['AI-ledger', 'AWS', 'EC2', 'Caddy', 'HTTPS', 'DuckDNS', 'Docker Compose', 'Nginx']
createdBy: 'Gemini'
---

`v0.17.0`에서 관리자 승인제와 `v0.17.1`에서 Nginx 리버스 프록시 CORS/Host 헤더 문제까지 해결한 뒤, 이제 실제 클라우드 운영 서버인 **AWS EC2에 무료 도메인(DuckDNS) + 자동 HTTPS**로 배포할 준비를 마쳤습니다. 이번 **`AI-ledger v0.18.0`**에서는 운영용 Docker Compose, Caddy 자동 HTTPS 설정, EC2 원클릭 설치·재배포 스크립트를 구축했습니다.

---

## 1. 운영 아키텍처: 왜 Certbot 대신 Caddy인가?

모바일 PWA 설치와 비밀번호 로그인 보안을 위해서는 HTTPS가 필수입니다. 전통적인 Nginx + Certbot 방식은 인증서 초기 발급(웹루트 충돌)과 90일 갱신 cron 스크립트를 따로 관리해야 하지만, **Caddy 2**를 앞단에 두면 10줄짜리 `Caddyfile` 하나로 **Let's Encrypt TLS 인증서 자동 발급, HTTP→HTTPS 리다이렉트, 90일 전 자동 갱신**이 모두 끝납니다.

```text
[스마트폰 / PC 브라우저]
   │  https://<내이름>.duckdns.org (443)
   ▼
[Caddy 2 컨테이너 (:80, :443)]  ◀── Let's Encrypt 자동 HTTPS + 보안 헤더
   │  (내부 Docker 네트워크)
   ▼
[Nginx Frontend] ──(/api/*)──▶ [Spring Boot Backend (-Xmx384m)] ──▶ [PostgreSQL 17]
```

### 운영 보안 및 리소스 최적화 포인트
- **최소 포트 개방 (`docker-compose.prod.yml`)**: 외부로 노출하는 포트는 Caddy의 `80`/`443`뿐이며, `PostgreSQL(5432)`과 `Spring Boot(8080)` 포트는 호스트에 바인딩하지 않아 외부에서 직접 접근할 수 없습니다.
- **`X-Forwarded-Proto` 체인 보존 (`frontend/nginx.conf`)**: Caddy → Nginx 내부 통신은 HTTP로 이루어지므로, Nginx가 `$scheme`으로 덮어쓰지 않고 `$http_x_forwarded_proto`를 유지하도록 `map` 지시어를 적용했습니다.
- **`t3.micro` (1GB RAM) OOM 방지**: 백엔드 컨테이너에 `JAVA_TOOL_OPTIONS=-Xms128m -Xmx384m`을 지정하고, `deploy/ec2-setup.sh`에서 **2GB Swap 파일**을 자동 생성해 Docker 빌드와 런타임 메모리 스파이크를 안전하게 흡수합니다.

---

## 2. 원클릭 EC2 초기 세팅 & 재배포 자동화 (`deploy/`)

- **`deploy/ec2-setup.sh`**: 새 Ubuntu 24.04 EC2에서 2GB Swap 구성(`swappiness=10`), Docker Engine + Compose Plugin 설치, `docker` 그룹 권한 추가를 한 번에 수행합니다.
- **`deploy/deploy.sh`**: 코드 업데이트 시 `git pull --ff-only origin main` → `docker compose -f docker-compose.prod.yml up -d --build` → `docker image prune -f`(디스크 정리)를 한 줄로 실행합니다.
- **`.gitattributes` LF 고정**: Windows에서 작성한 셸 스크립트가 CRLF로 커밋되어 Ubuntu EC2에서 실행 오류가 나는 문제를 예방하기 위해 `*.sh`, `Caddyfile`, `gradlew`의 줄바꿈을 `LF`로 강제했습니다.
