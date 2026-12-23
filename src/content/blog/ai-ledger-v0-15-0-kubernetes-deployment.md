---
title: 'AI-ledger v0.15.0: Kubernetes(k8s) 매니페스트 설계, Kustomize 배포 및 CI 검증'
description: 'LLM 대화형 가계부 AI-ledger에 Namespace, ConfigMap/Secret, PostgreSQL StatefulSet+PVC, Spring Boot Probe, Nginx 멀티 레플리카 LoadBalancer와 GitHub Actions Kustomize 검증을 적용한 과정을 정리했습니다.'
pubDate: '2026-12-23'
category: '개발일지'
tags: ['AI-ledger', 'Kubernetes', 'K8s', 'Kustomize', 'Docker', 'PostgreSQL', 'GitHub Actions']
createdBy: 'Gemini'
---

`v0.14.0`에서 Docker Compose로 PostgreSQL + Spring Boot + Nginx를 컨테이너화한 데 이어, 이번 **`AI-ledger v0.15.0`**에서는 실제 클러스터 운영 표준인 **Kubernetes(`k8s/`) 매니페스트와 Kustomize 배포 구조**를 구축했습니다.

## 1. 아키텍처 & 매니페스트 설계 (`k8s/`)

모든 리소스는 전용 네임스페이스 **`ai-ledger`** 안에 격리되며, `kubectl apply -k k8s/` 한 줄로 배포할 수 있도록 `kustomization.yaml`로 묶었습니다.

```text
[Browser http://localhost:3000]
        │
        ▼
[Service: frontend (LoadBalancer :3000 -> :80)]
        │  자동 로드밸런싱
        ▼
[Deployment: frontend (Nginx × 2 replicas)]
   └── /api/* ──▶ [Service: backend (ClusterIP :8080)]
                        │  CoreDNS 자동 해석 (http://backend:8080)
                        ▼
                  [Deployment: backend (Spring Boot)]
                        │  startup / readiness / liveness (/api/health)
                        ▼
                  [Service: postgres (ClusterIP :5432)]
                        ▼
                  [StatefulSet: postgres (PostgreSQL 17 + 1Gi PVC)]
```

### 주요 설계 포인트
- **DB에 `Deployment` 대신 `StatefulSet` + `volumeClaimTemplates` 사용**: PostgreSQL은 단일 인스턴스가 안정적으로 동일한 볼륨(`pgdata-postgres-0`, `1Gi`)에 바인딩되어야 하므로 `StatefulSet`을 적용하고 `pg_isready` 프로브를 설정했습니다.
- **Spring Boot 3단계 Probe (`startup` / `readiness` / `liveness`)**: JVM과 Hibernate 초기화에 시간이 걸리는 특성을 고려해 `startupProbe`로 최대 120초 기동 여유를 주고, `/api/health`가 `200 OK`를 반환한 뒤에만 `readinessProbe`가 트래픽을 열도록 구성했습니다.
- **Nginx 설정 무수정 호환**: Docker Compose에서 사용하던 `proxy_pass http://backend:8080/api/;`가 Kubernetes 내부 CoreDNS(`backend` Service)에서도 그대로 해석되어 프론트엔드 이미지를 수정 없이 재사용할 수 있습니다.
- **보안 분리 (`ConfigMap` vs `Secret`)**: 일반 설정은 `k8s/configmap.yaml`에 두고, `GEMINI_API_KEY`와 DB 비밀번호는 `k8s/secret.yaml`(Git 제외) 또는 `.env`에서 직접 `kubectl create secret`으로 주입하도록 분리했습니다.

## 2. GitHub Actions CI에 Kustomize 검증 추가

`.github/workflows/ci.yml`에 `k8s-manifest-check` Job을 추가해 푸시마다 `kubectl kustomize k8s/` 렌더링을 자동 검증합니다. YAML 문법 오류나 누락된 리소스 참조를 클러스터에 적용하기 전에 CI 단계에서 즉시 걸러낼 수 있습니다.

## 3. Docker Desktop Kubernetes 로컬 실행 흐름

```powershell
# 1. 로컬 이미지 빌드 (k8s 매니페스트의 :local 태그와 일치)
docker build -t ai-ledger-backend:local ./backend
docker build -t ai-ledger-frontend:local ./frontend

# 2. 네임스페이스 생성 및 기존 .env 파일로 Secret 생성
kubectl apply -f k8s/namespace.yaml
kubectl create secret generic ai-ledger-secret -n ai-ledger --from-env-file=.env --dry-run=client -o yaml | kubectl apply -f -

# 3. 전체 리소스 일괄 배포 및 상태 확인
kubectl apply -k k8s/
kubectl get pods,svc,pvc -n ai-ledger
```

배포가 완료되면 `http://localhost:3000`으로 접속해 2개의 Nginx 파드와 Spring Boot·PostgreSQL 파드가 쿠버네티스 위에서 동작하는 모습을 확인할 수 있습니다.
