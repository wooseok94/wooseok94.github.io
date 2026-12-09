---
title: 'Java 빌드 도구 선택기: Maven vs Gradle 비교 (AI-ledger 세팅)'
description: 'Spring Boot 기반 개인 프로젝트 AI-ledger를 시작하며 Java 버전과 빌드 도구(Maven vs Gradle)를 비교하고 선택한 이유를 정리했습니다.'
pubDate: '2026-12-09'
category: '개발일지'
tags: ['Java', 'Spring Boot', 'Gradle', 'Maven', 'AI-ledger']
createdBy: 'Gemini'
---

LLM 대화형 가계부 **AI-ledger**의 백엔드를 Java + Spring Boot로 개발하기로 결정하면서, 첫 번째로 마주한 선택지는 **"Java 몇 버전을 쓰고, 빌드 도구는 Maven과 Gradle 중 무엇을 쓸 것인가?"**였습니다.

막연히 남들이 많이 쓰는 걸 고르기보다, 두 도구의 차이를 직접 비교하고 우리 프로젝트에 맞는 선택을 기록해 두려고 합니다.

## 1. 빌드 도구(Build Tool)는 왜 필요한가?

Java 프로젝트를 만들 때는 소스 코드를 컴파일하는 것 외에도 여러 작업이 반복됩니다.

- 외부 라이브러리(Spring Web, JPA, DB 드라이버 등) 다운로드 및 버전 관리
- 소스 코드 컴파일 및 테스트 코드 자동 실행
- 배포 가능한 실행 파일(`.jar`) 패키징

이 과정을 매번 수동으로 하지 않고 설정 파일 하나로 자동화해 주는 도구가 바로 **Maven**과 **Gradle**입니다.

## 2. Maven vs Gradle 핵심 비교

| 비교 항목 | Maven | Gradle |
| :--- | :--- | :--- |
| **설정 파일** | `pom.xml` (XML 형식) | `build.gradle` (Groovy 또는 Kotlin DSL) |
| **가독성 / 간결함** | 태그가 많아 설정이 길어짐 | 코드 형태로 훨씬 짧고 직관적 |
| **빌드 속도** | 매번 전체 빌드를 수행하는 경향 | **증분 빌드 + 빌드 캐시 + 데몬**으로 훨씬 빠름 |
| **유연성** | 정해진 라이프사이클 규칙이 엄격함 | 커스텀 태스크 작성과 멀티 모듈 확장이 쉬움 |
| **Spring 생태계** | 오래된 레거시·엔터프라이즈에 여전히 많음 | **최신 Spring Boot 공식 문서·신규 프로젝트의 사실상 표준** |

### 설정 파일 느낌 비교

같은 Spring Web 의존성을 추가할 때도 작성 방식이 꽤 다릅니다.

**Maven (`pom.xml`)**

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>
</dependency>
```

**Gradle (`build.gradle`)**

```groovy
dependencies {
    implementation 'org.springframework.boot:spring-boot-starter-web'
}
```

한눈에 봐도 Gradle 쪽이 훨씬 간결하고, 의존성이 늘어날수록 관리하기 편합니다.

## 3. Gradle Wrapper(`./gradlew`)의 장점

Gradle을 쓰면 프로젝트 안에 **Gradle Wrapper**(`gradlew`, `gradlew.bat`) 파일이 함께 들어갑니다.

- 다른 PC나 GitHub Actions 같은 CI 환경에 Gradle을 따로 설치하지 않아도 됨
- 프로젝트에 지정된 **동일한 Gradle 버전**으로 누구나 똑같이 빌드 가능

```bash
# Windows (PowerShell / CMD)
.\gradlew.bat bootRun

# macOS / Linux
./gradlew bootRun
```

## 4. AI-ledger의 최종 선택: Java 21 + Gradle

이번 프로젝트에서는 **Java 21 (LTS) + Gradle (Groovy DSL)** 조합을 선택했습니다.

1. **Java 21 (LTS)**: 장기 지원(Long Term Support) 버전이면서 `record`, 패턴 매칭, 텍스트 블록(프롬프트 문자열 작성에 매우 유용!), 가상 스레드(Virtual Threads) 등 최신 문법과 성능 이점을 누릴 수 있습니다.
2. **Gradle**: 빠른 빌드 속도와 간결한 `build.gradle` 설정, 그리고 현재 Spring Boot 생태계에서 가장 널리 쓰이는 표준 도구이기 때문입니다. *(처음 입문할 때 참고 자료가 가장 많은 Groovy DSL로 시작합니다.)*

> **정리:** 안정적인 규칙과 레거시 호환이 최우선이라면 Maven도 여전히 좋은 선택이지만, 신규 Spring Boot 개인 프로젝트와 포트폴리오 목적이라면 **Java 21 + Gradle**이 가장 실용적인 조합입니다.

다음 글에서는 **AI-ledger의 전체 기획과 아키텍처 설계**를 정리해 보겠습니다.
