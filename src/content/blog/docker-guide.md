---
title: 'Docker 완벽 정리: 개념, 쓰는 이유, 장단점, 그리고 필수 명령어'
description: 'Docker 컨테이너가 무엇인지 가상머신(VM)과 비교해 이해하고, 개발과 배포에서 Docker를 사용하는 이유, 장단점, 그리고 실무에서 가장 자주 쓰는 Docker & Docker Compose 명령어를 정리했습니다.'
pubDate: '2026-12-23'
category: '기술정리'
tags: ['Docker', 'Docker Compose', '컨테이너', '인프라', 'DevOps']
createdBy: 'Gemini'
---

백엔드·프론트엔드 프로젝트를 로컬에서 개발하다 보면 *"내 컴퓨터에서는 잘 됐는데 서버에 올리니 안 된다"*는 문제를 한 번쯤 겪게 됩니다. Java 버전, Node 버전, PostgreSQL 설정, OS 환경변수 등이 조금만 달라도 애플리케이션이 깨지기 때문입니다. **Docker(도커)**는 이 환경 불일치 문제를 근본적으로 해결하기 위해 등장한 컨테이너 플랫폼입니다.

## 1. Docker란 무엇인가?

Docker는 애플리케이션 코드와 그 실행에 필요한 런타임·라이브러리·시스템 설정을 하나의 **이미지(Image)**로 패키징하고, 이를 격리된 프로세스인 **컨테이너(Container)**로 실행하는 기술입니다.

### 가상머신(VM) vs Docker 컨테이너

| 구분 | 가상머신 (VM) | Docker 컨테이너 |
| :--- | :--- | :--- |
| **구조** | 하이퍼바이저 위에 Guest OS 전체를 설치 | 호스트 OS 커널을 공유하고 프로세스만 격리 |
| **용량** | 수 GB ~ 수십 GB | 수십 MB ~ 수백 MB |
| **기동 속도** | 수십 초 ~ 수 분 | **1~3초 이내** |
| **자원 효율** | OS 중복 점유로 무거움 | 가볍고 동일 서버에 훨씬 많이 실행 가능 |

## 2. 왜 Docker를 써야 하는가?

1. **환경 일관성 ("어디서나 똑같이 실행")**: Windows 개발 PC, macOS, Linux 운영 서버, GitHub Actions CI 어디서 실행해도 완전히 동일한 런타임과 의존성을 보장합니다.
2. **복잡한 의존성 설치 제거**: PostgreSQL, Redis, Nginx를 로컬 PC에 직접 설치·설정하고 꼬일 걱정 없이 `docker compose up` 한 줄로 띄우고 `down`으로 깔끔하게 정리할 수 있습니다.
3. **빠른 온보딩과 재현성**: `Dockerfile`과 `docker-compose.yml`이 곧 실행 문서 역할을 하므로, 새 환경에서도 몇 분 안에 전체 스택을 재현할 수 있습니다.
4. **클라우드·쿠버네티스의 표준 단위**: AWS ECS/EKS, GCP Cloud Run/GKE 등 현대 배포 환경 대부분이 컨테이너 이미지를 기본 배포 단위로 사용합니다.

## 3. Docker의 장점과 단점

### 장점
- **경량성 & 빠른 빌드/배포**: 레이어 캐싱 덕분에 코드만 바뀌면 의존성 설치 단계를 건너뛰어 빠르게 재빌드됩니다.
- **격리성과 깔끔한 정리**: 프로젝트마다 서로 다른 Java/Node/DB 버전을 충돌 없이 동시에 띄울 수 있습니다.
- **멀티스테이지 빌드**: 빌드 도구(JDK, npm)는 빌드 단계에만 쓰고 최종 이미지에는 경량 런타임(JRE, Nginx)만 담아 보안과 용량을 모두 챙길 수 있습니다.

### 단점 (주의할 점)
- **영구 데이터 관리 필요**: 컨테이너는 삭제되면 내부 파일도 함께 사라지므로, DB 데이터는 반드시 **Volume(볼륨)**으로 외부에 마운트해야 합니다.
- **초기 학습 비용**: 네트워크 브리지, 포트 포워딩(`호스트:컨테이너`), 볼륨 권한, `.dockerignore` 등 컨테이너 개념을 익혀야 합니다.
- **Windows/macOS 오버헤드**: 리눅스 커널 기반 기술이므로 Windows에서는 WSL 2 같은 경량 리눅스 가상화 레이어를 거쳐 실행됩니다.

## 4. 핵심 개념 5가지

- **`Dockerfile`**: 이미지를 만드는 설계도(레시피). 어떤 베이스 이미지에서 어떤 파일을 복사하고 실행할지 정의합니다.
- **`Image` (이미지)**: `Dockerfile`을 빌드해 만든 읽기 전용 템플릿(클래스에 비유).
- **`Container` (컨테이너)**: 이미지를 실제로 실행한 격리 인스턴스(객체에 비유).
- **`Volume` (볼륨)**: 컨테이너가 삭제되어도 데이터를 보존하는 영구 저장소.
- **`Docker Compose`**: DB·백엔드·프론트엔드처럼 여러 컨테이너를 하나의 `docker-compose.yml`로 묶어 함께 띄우고 연결하는 도구.

## 5. 자주 쓰는 Docker 필수 명령어

### 이미지 & 컨테이너 기본 명령어
```bash
# 현재 디렉토리의 Dockerfile로 이미지 빌드
docker build -t my-app:local .

# 컨테이너 실행 (-d: 백그라운드, -p: 호스트포트:컨테이너포트, --name: 이름)
docker run -d -p 8080:8080 --name my-backend my-app:local

# 실행 중인 컨테이너 목록 확인 (-a를 붙이면 중지된 컨테이너까지 표시)
docker ps
docker ps -a

# 실시간 로그 확인 (-f: follow, --tail: 최근 N줄)
docker logs -f --tail 100 my-backend

# 실행 중인 컨테이너 내부 셸 접속
docker exec -it my-backend sh

# 컨테이너 중지 및 삭제
docker stop my-backend
docker rm my-backend

# 사용하지 않는 이미지·중지된 컨테이너 정리 (디스크 확보)
docker system prune
```

### Docker Compose 필수 명령어
```bash
# 전체 서비스 빌드 및 백그라운드 기동
docker compose up -d --build

# 현재 Compose 서비스 상태 및 헬스체크 확인
docker compose ps

# 특정 서비스 로그 실시간 확인
docker compose logs -f backend

# 컨테이너 중지 및 제거 (Named Volume 데이터는 유지됨)
docker compose down

# 볼륨까지 완전히 초기화하고 싶을 때 (-v 주의!)
docker compose down -v
```
