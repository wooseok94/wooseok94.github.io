---
title: 'Kubernetes(쿠버네티스) 완벽 정리: 개념, 장단점, 핵심 구성요소, kubectl 명령어'
description: 'Kubernetes가 무엇인지 Docker Compose와 비교해 이해하고, 운영 환경에서 쿠버네티스를 도입하는 이유, 장단점, 핵심 오브젝트와 자주 쓰는 kubectl 명령어를 정리했습니다.'
pubDate: '2026-12-23'
category: '기술정리'
tags: ['Kubernetes', 'K8s', 'kubectl', 'Docker', '인프라', 'DevOps']
createdBy: 'Gemini'
---

Docker와 Docker Compose만으로도 내 컴퓨터나 단일 서버에서 여러 컨테이너를 손쉽게 띄울 수 있습니다. 그런데 서비스 사용자가 늘어나 서버를 여러 대로 확장해야 하거나, 새벽에 컨테이너가 갑자기 죽었을 때 자동으로 되살리고 무중단 배포를 해야 한다면 어떻게 할까요? 이 지점에서 등장하는 것이 **Kubernetes(쿠버네티스, K8s)**입니다.

## 1. Kubernetes란 무엇인가?

Kubernetes는 수많은 컨테이너의 **배포, 확장(스케일링), 네트워킹, 장애 복구를 자동화하는 컨테이너 오케스트레이션 플랫폼**입니다.

### Docker Compose vs Kubernetes

| 구분 | Docker Compose | Kubernetes (K8s) |
| :--- | :--- | :--- |
| **적용 범위** | 단일 호스트(로컬 개발·소규모 서버) | 단일/다중 서버 클러스터(운영 환경 표준) |
| **장애 복구** | 단순 재시작(`restart`) | 비정상 Pod 자동 감지(Probe)·교체·다른 노드로 재배치 |
| **트래픽 분산** | 수동 프록시 구성 | `Service`를 통한 자동 로드밸런싱 & 내장 DNS |
| **배포 방식** | 컨테이너 재생성(짧은 중단 발생) | **Rolling Update(무중단 배포)** 및 즉시 롤백 |
| **설정 관리** | `.env` / YAML | `ConfigMap`, `Secret`, `Namespace`로 체계적 분리 |

## 2. 왜 Kubernetes를 써야 하는가?

1. **선언적 상태 관리 (Desired State)**: *"프론트엔드 파드는 항상 2개 유지해 줘"*라고 YAML로 선언해 두면, 1개가 죽어도 쿠버네티스 컨트롤 플레인이 즉시 새 파드를 띄워 원하는 상태를 맞춥니다.
2. **자가 치유 (Self-Healing)**: `livenessProbe`와 `readinessProbe`로 앱의 건강 상태를 주기적으로 검사해, 준비되지 않은 컨테이너에는 트래픽을 보내지 않고 응답 없는 컨테이너는 자동 재시작합니다.
3. **무중단 배포와 롤백**: 새 버전을 순차적으로 교체(Rolling Update)하다가 헬스체크에 실패하면 배포를 멈추고 이전 버전으로 즉시 되돌릴 수 있습니다.
4. **클라우드 벤더 종속성 감소**: AWS EKS, GCP GKE, Azure AKS, 사내 온프레미스 어디든 동일한 YAML 매니페스트로 배포할 수 있습니다.

## 3. Kubernetes의 장점과 단점

### 장점
- **고가용성과 확장성**: 트래픽이 몰리면 명령어 한 줄(또는 HPA 자동 확장)로 파드 수를 늘리고 줄일 수 있습니다.
- **표준화된 운영 도구**: 로깅, 모니터링, Secret 관리, 네트워크 정책이 일관된 모델로 통합됩니다.
- **선언적 GitOps 친화성**: 모든 인프라 상태를 YAML 코드로 Git에 관리하고 코드 리뷰·CI 검증이 가능합니다.

### 단점 (도입 시 주의할 점)
- **높은 러닝 커브**: `Pod`, `Service`, `Ingress`, `PVC`, `RBAC` 등 알아야 할 개념과 YAML 양이 많습니다.
- **소규모 프로젝트의 오버엔지니어링 위험**: 트래픽이 적은 개인 프로젝트에 바로 클라우드 K8s 클러스터를 운영하면 비용과 관리 부담이 오히려 커질 수 있습니다.
- **디버깅 난이도**: 네트워크 계층과 추상화가 많아 장애 시 파드 로그·이벤트·서비스 셀렉터를 단계별로 추적하는 습관이 필요합니다.

## 4. 핵심 구성요소 한눈에 보기

- **`Namespace`**: 클러스터 안에서 프로젝트/환경별로 리소스를 논리적으로 격리하는 공간.
- **`Pod` (파드)**: 쿠버네티스의 최소 배포 단위(보통 1개의 컨테이너 실행).
- **`Deployment`**: 무상태(Stateless) 앱(Spring Boot, Nginx 등)의 파드 개수와 무중단 업데이트를 관리.
- **`StatefulSet`**: 데이터베이스(PostgreSQL 등)처럼 고정된 네트워크 이름과 영구 저장소가 필요한 유상태(Stateful) 워크로드 관리.
- **`Service`**: IP가 계속 바뀌는 파드 앞단에서 고정된 DNS 이름과 로드밸런싱을 제공 (`ClusterIP`: 내부 통신, `NodePort`/`LoadBalancer`: 외부 노출).
- **`ConfigMap` & `Secret`**: 일반 설정값과 비밀번호·API 키를 분리해 컨테이너 환경변수로 주입.
- **`PVC (PersistentVolumeClaim)`**: 파드가 재시작·교체되어도 DB 데이터를 유지하는 영구 볼륨 요청.
- **`Probe` (`startup` / `readiness` / `liveness`)**: 기동 완료 여부, 트래픽 수신 준비 여부, 프로세스 생존 여부를 검사.

## 5. 자주 쓰는 `kubectl` 필수 명령어

```bash
# 현재 연결된 클러스터 컨텍스트 및 노드 확인
kubectl config get-contexts
kubectl get nodes

# Kustomize로 k8s/ 폴더 전체 매니페스트 적용 (또는 단일 파일 -f)
kubectl apply -k k8s/
kubectl apply -f k8s/namespace.yaml

# 특정 네임스페이스(-n)의 리소스 상태 한눈에 확인
kubectl get all -n ai-ledger
kubectl get pods,svc,pvc -n ai-ledger

# 파드가 안 뜰 때 원인(이벤트·에러 메시지) 상세 추적
kubectl describe pod <파드명> -n ai-ledger

# 파드 실시간 로그 확인
kubectl logs -f deployment/backend -n ai-ledger

# 실행 중인 파드 내부 셸 접속
kubectl exec -it deployment/backend -n ai-ledger -- sh

# 파드 개수 수동 스케일링 (예: 프론트엔드 3개로 확장)
kubectl scale deployment/frontend --replicas=3 -n ai-ledger

# 배포 상태 확인 및 문제 시 이전 버전 롤백
kubectl rollout status deployment/backend -n ai-ledger
kubectl rollout undo deployment/backend -n ai-ledger

# Kustomize로 배포한 리소스 일괄 삭제
kubectl delete -k k8s/
```
