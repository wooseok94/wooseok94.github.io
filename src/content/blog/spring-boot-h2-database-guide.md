---
title: 'Spring Boot 로컬 개발에 H2 데이터베이스를 선택한 이유와 설정 정리'
description: 'LLM 대화형 가계부 AI-ledger의 초기 로컬 개발 DB로 H2 데이터베이스를 선택한 이유, 실행 모드 비교, PostgreSQL 호환 설정과 운영 시 주의사항을 정리했습니다.'
pubDate: '2026-12-09'
category: '개발일지'
tags: ['Java', 'Spring Boot', 'H2', 'JPA', 'PostgreSQL', 'AI-ledger']
createdBy: 'Gemini'
---

LLM 대화형 가계부 **AI-ledger**의 백엔드를 본격적으로 구현하기 전에, 먼저 로컬 개발 환경에서 사용할 데이터베이스로 **H2 Database**를 세팅했습니다.

실제 운영에서는 PostgreSQL을 사용할 예정인데, 왜 개발 초반에는 H2를 먼저 쓰는지, 그리고 실제 설정 파일은 어떻게 구성했는지 정리해 둡니다.

## 1. H2 데이터베이스란?

**H2**는 Java로 만들어진 초경량 오픈소스 관계형 데이터베이스(RDBMS)입니다. MySQL이나 PostgreSQL처럼 PC에 별도 서버 프로그램을 설치하고 실행할 필요 없이, Spring Boot 프로젝트의 `build.gradle`에 의존성 한 줄만 추가하면 애플리케이션과 함께 바로 동작합니다.

```groovy
dependencies {
    runtimeOnly 'com.h2database:h2'
    runtimeOnly 'org.postgresql:postgresql'
}
```

## 2. 왜 초기 로컬 개발에 H2를 선택했는가?

1. **설치·환경 구성 비용 0**: 다른 PC에서 저장소를 클론하더라도 DB 설치 없이 `./gradlew bootRun` 한 번으로 즉시 실행됩니다.
2. **빠른 테스트 실행**: 메모리(RAM) 위에서 동작하기 때문에 JPA 엔티티 설계를 자주 바꾸고 테스트를 반복하는 초기 개발 단계에서 속도가 매우 빠릅니다.
3. **JPA 기반의 매끄러운 운영 DB 전환**: Spring Data JPA를 사용하면 SQL을 직접 하드코딩하지 않기 때문에, 추후 운영 배포 시 `application.yml`의 접속 정보만 PostgreSQL(Neon/Supabase 등)로 바꾸면 비즈니스 로직을 거의 수정하지 않고 전환할 수 있습니다.
4. **내장 웹 콘솔 제공**: 별도 DB 툴(DBeaver 등)을 켜지 않아도 브라우저에서 바로 테이블과 데이터를 조회할 수 있습니다.

## 3. H2의 3가지 실행 모드 비교

H2는 JDBC URL 설정에 따라 세 가지 방식으로 동작합니다.

| 모드 | JDBC URL 예시 | 특징 | 장점 / 단점 |
| :--- | :--- | :--- | :--- |
| **In-Memory (메모리)** | `jdbc:h2:mem:ailedger` | 데이터를 RAM에만 저장 | 가장 빠름 / **서버를 끄면 데이터 초기화** |
| **Embedded (파일)** | `jdbc:h2:file:./data/ailedger` | 로컬 파일로 디스크에 저장 | 서버를 재시작해도 데이터 유지 / 단일 프로세스만 접근 |
| **Server (TCP)** | `jdbc:h2:tcp://localhost/~/ailedger` | 별도 H2 서버로 실행 | 여러 프로세스 동시 접속 가능 / 별도 실행 필요 |

AI-ledger에서는 초기 스키마 설계와 API 테스트를 빠르게 반복하기 위해 **In-Memory 모드**로 시작했습니다. 로컬에서 데이터를 유지하고 싶어지면 JDBC URL만 `file:` 모드로 바꾸거나 Docker PostgreSQL로 쉽게 전환할 수 있습니다.

## 4. AI-ledger의 실제 `application.yml` 설정 해설

현재 `backend/src/main/resources/application.yml`에는 아래와 같이 설정해 두었습니다.

```yaml
spring:
  datasource:
    url: jdbc:h2:mem:ailedger;MODE=PostgreSQL;DB_CLOSE_DELAY=-1
    driver-class-name: org.h2.Driver
    username: sa
    password:
  h2:
    console:
      enabled: true
      path: /h2-console
  jpa:
    hibernate:
      ddl-auto: update
    open-in-view: false
    properties:
      hibernate:
        format_sql: true
```

각 옵션의 역할은 다음과 같습니다.

- **`MODE=PostgreSQL`**: 운영 DB가 PostgreSQL이므로, H2가 PostgreSQL 문법 호환 모드로 동작하도록 맞춰줍니다.
- **`DB_CLOSE_DELAY=-1`**: 기본 설정에서는 마지막 DB 커넥션이 닫히면 메모리 DB가 사라지는데, `-1`을 주면 Spring Boot 애플리케이션이 종료될 때까지 데이터를 유지합니다.
- **`h2.console.enabled: true`**: 브라우저에서 `http://localhost:8080/h2-console`로 접속해 SQL을 직접 실행하고 테이블을 확인할 수 있게 해줍니다.
- **`jpa.open-in-view: false`**: 영속성 컨텍스트가 View/응답 렌더링까지 불필요하게 DB 커넥션을 점유하지 않도록 끄는 Spring Boot 권장 습관입니다.

## 5. 로컬에서 H2 웹 콘솔 접속하기

서버를 실행(`.\gradlew.bat bootRun`)한 뒤 브라우저에서 `http://localhost:8080/h2-console`에 접속합니다.

- **JDBC URL**: `jdbc:h2:mem:ailedger`
- **User Name**: `sa`
- **Password**: *(비워둠)*

`Connect`를 누르면 JPA가 생성한 테이블 목록과 저장된 데이터를 바로 확인할 수 있습니다.

## 6. 운영 환경 전환 시 주의사항

H2는 **개발 및 테스트 전용**으로만 사용해야 합니다.

> **주의:** 운영 환경에 H2 메모리 모드를 그대로 배포하면 서버가 재시작될 때마다 모든 가계부 데이터가 사라집니다. 또한 H2 콘솔(`/h2-console`)은 외부에 노출되면 보안상 매우 위험하므로 운영 프로파일에서는 반드시 비활성화해야 합니다.

- **프로파일 분리**: 로컬은 `application.yml`(H2), 운영은 `application-prod.yml`(PostgreSQL + `h2.console.enabled: false` + `ddl-auto: validate`)로 분리해 관리합니다.
- **PostgreSQL 호환성 점검**: `MODE=PostgreSQL`이 많은 부분을 맞춰주지만 100% 동일하지는 않으므로, 배포 전에는 실제 PostgreSQL 환경에서 통합 테스트를 한 번 더 검증하는 것이 안전합니다.

이제 데이터베이스 이해까지 마쳤으니, 다음 글부터는 **`v0.2.0` — 자연어 문장을 Gemini API로 파싱해 가계부 내역으로 저장하는 핵심 백엔드 구현**을 시작해 보겠습니다!
