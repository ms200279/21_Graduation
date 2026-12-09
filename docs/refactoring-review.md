# Repository Refactoring Review

검토일: 2026-10-31

## 점검 기준

기존 레이아웃, route 전환, 캐러셀 스냅, WebGL 재질과 애니메이션 수치를 보존하면서 책임이 혼재된 코드를 분리한다. 새 dependency를 추가하지 않는다.

시작 시 main의 작업 트리는 깨끗했으며, 기준 검사에서 ESLint, TypeScript, Vitest 21개 파일의 105개 테스트가 통과했다. 작업 브랜치는 `refactor/interaction-modules`이다.

## 분할 작업

| 영역 | 확인한 문제 | 적용 내용 |
| --- | --- | --- |
| Credits | scene 컴포넌트에 라벨 탐색·Canvas 라벨·파편 생성·셰이더 코드가 함께 있음 | `creditSceneFragment.ts`에 파편 생성과 전용 리소스 해제 배치 |
| Showroom | React UI와 픽셀 샘플링·해파리 패스 생성이 함께 있음 | `particleSampling.ts`로 좌표 생성과 입자 수 제한 이동 |
| People | 표시 슬롯 선택이 컴포넌트에 있어 묶음 경계·모바일 표시를 독립 검증하기 어려움 | `peopleCarouselSlots.ts`로 이동, 마지막 묶음·1명 결과·모바일 테스트 추가 |
| Header | 모바일 감지 훅이 기존 공통 훅과 중복 | `useIsMobileViewport` 재사용 |
| People 접근성 | 모바일 확대 시 dialog는 숨겨진 3D 루트에만 있고 중복 링크가 노출됨 | 보이는 모바일 카드에 dialog 의미 부여, 숨겨진 루트에 `aria-hidden`·`inert` 적용 |
| Validation | 3000 포트를 다른 앱이 사용하면 잘못된 서버를 테스트할 수 있음 | `PLAYWRIGHT_PORT`, `PLAYWRIGHT_CHANNEL` 선택 지원 |
| Animation 검사 | 짧은 CSS 전환을 polling 시 놓칠 수 있음 | 클릭 전 `transitionrun`을 기록하고 진입·닫기 각각의 발생 확인 |

## 유지한 영역

- Projects는 데이터 검증, 덱, 배치 계산, 행 렌더링이 이미 분리되어 있어 이번에는 동작을 변경하지 않는다.
- Landing/Header/Footer의 gesture handoff와 route timing은 결합도가 높다. 검증 없이 훅 수만 늘리는 분리는 진행하지 않는다.
- Credit 선택 state, renderer loop, People 확대 state와 스크롤 잠금은 기존 소유 컴포넌트에 유지한다.
- 데이터 파일, 실제 이미지 경로, CSS, 재질 수치, route 경로, 배포 설정은 변경하지 않는다.

## 재현 가능한 검증

```bash
npm run lint
npm run typecheck
npm test
npm run build
PLAYWRIGHT_PORT=3100 PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
```

전용 Chromium이 설치되어 있지 않으면 `PLAYWRIGHT_CHANNEL=chrome`으로 기존 Chrome을 사용할 수 있다. 실행 중인 버츄얼 오피스의 3000 포트를 웹사이트 검증 서버로 사용하지 않는다.

GPU 부하가 큰 scene을 병렬 검증할 때 Chrome 실행 지연과 일시적인 소켓 오류가 관찰됐다. 실패 항목을 진단할 때는 `--workers=1`로 단독 재검증하고, 실제 UI/접근성 실패와 브라우저 실행 실패를 구분한다. Windows 검사는 macOS Chrome의 Windows user-agent 에뮬레이션이며 실제 Windows 장치 검증을 대체하지 않는다.

## 버츄얼 오피스

사용자가 제공한 로컬 3000 주소에서 `Codex Virtual Office` 응답과 프로젝트 관계도 렌더링을 확인했다. 처음 URL은 `codex-virtual-office` 프로젝트를 선택하고 있어 `작업 중 0`, `미확인 56`으로 표시했다. 공통 프로젝트 선택을 `21stgraduation`으로 변경한 후 `관측 8 · 작업 중 1 · 미확인 7`을 확인했다. 활성 에이전트 상세에는 `Desktop 작업 시작·활동 기록`, `최근 확인`과 2026-10-31 00:16 KST의 최신 활동 시각이 표시됐다. 업무 이름·실행 역할·상세 이벤트는 제공되지 않았다. 프로젝트의 작업 중 상태 관측은 확인했지만, 분할 작업별 이름·완료 결과까지 관측됐다는 의미는 아니다.

전체 사이트의 로컬 실행과 브라우저 회귀 검사는 별도 3100 포트에서 수행한다. 이 저장소에는 버츄얼 오피스의 관측·이벤트 수집 구현이 없으므로 그 서비스 코드를 이 프로젝트에서 변경하지 않는다.

## 검증 결과

- ESLint 및 TypeScript 검사 통과.
- 최종 `npm run build` 성공, 정적 페이지 90개 생성 완료.
- Vitest 24개 파일, 114개 테스트 통과.
- E2E 최초 전체 실행: 24개 통과, 6개 실패, 2개 조건 제외.
- 실패 6개 단독 재검증: 5개 통과, 모바일 중복 링크 1개 추가 발견.
- 숨겨진 모바일 레이어를 접근성 트리에서 제외한 후 모바일 확대/닫기 및 프로젝트↔참여자 연결 2개 모두 통과.
- 최초 실패 항목 모두 재검증 완료. 전체 32개를 한 번에 재실행한 결과는 아님.
- 이동한 크레딧 파편 생성 함수와 쇼룸 샘플링 함수의 본문이 기존 구현과 동일함을 비교 확인.
