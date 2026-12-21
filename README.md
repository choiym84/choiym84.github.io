# 최열음 · 백엔드 포트폴리오

[포트폴리오](https://choiym84.github.io/) · [주문 실험](https://choiym84.github.io/#lab) · [배포 기록](https://choiym84.github.io/#deploy) · [GitHub Actions 실습](DEPLOY.md)

웹에서 세 프로젝트의 시연과 시행착오를 볼 수 있습니다. 페이지를 빌드할 때는 가상 계좌로 주문을 처리한 뒤 요청, 주문, 체결 기록을 각각 저장합니다.

| 프로젝트 | 확인한 문제 |
| --- | --- |
| [화분](https://choiym84.github.io/#hwabun) | 클릭 로그의 일부가 잘못됐을 때 수집기가 어디까지 처리할지 결정했습니다. 대기열 실험 두 번의 결과도 함께 실었습니다. |
| [방방봐](https://choiym84.github.io/#bangbangbwa) | 하자 여러 곳을 사진 한 장에 연결하고 DB 저장이 실패했을 때 [업로드한 사진을 처리했습니다](https://github.com/choiym84/bangbangbwa/blob/main/backend/src/main/java/com/backend/bangbangbwa/domain/detection/event/CaptureImageStorageEventListener.java). |
| [Watch Clone](https://choiym84.github.io/#watchclone) | 같은 주먹 녹음을 다시 재생하며 음향 특징과 워치 재착용이 예측에 주는 영향을 비교했습니다. |

## 같은 요청이 두 번 들어오면

[실험 코드](scripts/orders.py) · [테스트](tests/test_orders.py) · [원장 JSON](https://choiym84.github.io/ledger.json)

가상 계좌는 하나, 가격은 주당 35,000원으로 고정했습니다. 두 스레드가 동시에 요청하는 경우 각각 별도 DB 연결을 열고, 두 연결이 준비되면 함께 시작합니다. SQLite의 `BEGIN IMMEDIATE`로 쓰기 작업에 순서를 정합니다.

```mermaid
flowchart TD
  A["거래 시작"] --> B{"이미 처리한 주문 번호인가?"}
  B -->|예| C{"수량도 같은가?"}
  C -->|예| D["기존 결과 반환"]
  C -->|아니요| E["수량 불일치로 거절"]
  B -->|아니요| F{"잔고 차감에 성공했나?"}
  F -->|예| G["주문과 체결 저장"]
  F -->|아니요| H["잔고 부족 주문 저장"]
  G --> I["시도 기록 후 커밋"]
  H --> I
  D --> I
  E --> I
```

- **재전송** — 같은 번호와 수량이면 최초 결과가 잔고 부족이었더라도 그대로 반환합니다.
- **다른 주문** — 잔고 조건을 UPDATE에 넣어 남은 돈으로 주문할 수 있을 때만 차감합니다.
- **중간 실패** — 체결 INSERT가 실패하도록 만든 테스트에서 잔고와 주문이 함께 원상 복구되는지 확인합니다. 트랜잭션 전체가 실패하면 그 시도 역시 롤백됩니다.

더미 실험에서는 250개 주문 번호를 네 번씩 섞어 **순차로** 보냅니다. 200주를 살 수 있는 잔고로 시작해 체결 200건과 잔고 부족 50건이 남아야 합니다. 모든 처리 단계에서 잔고와 보유 주식 매입액의 합이 초기 잔고와 같은지 검사합니다.

이 실험의 범위는 단일 계좌와 SQLite의 쓰기 순서입니다. 실제 모의투자 서버의 처리량이나 PostgreSQL 동시성은 별도 검증이 필요합니다. 공개 사이트는 빌드 결과를 재생하며 방문자의 주문을 수집하지 않습니다.

## 로컬 실행

Python 3.10 이상과 Node.js 20 이상을 사용합니다. 별도 패키지 설치는 필요하지 않습니다.

```sh
python3 -m unittest discover -s tests -v
python3 scripts/build.py
node --check dist/app.js
python3 scripts/check.py
python3 -m http.server 4184 --bind 127.0.0.1 --directory dist
```

[로컬 화면](http://127.0.0.1:4184/)에서 확인합니다. 화면은 [site](site), 실험은 [scripts/orders.py](scripts/orders.py)를 수정하고 빌드를 다시 실행합니다. 배포할 파일은 [빌드 스크립트](scripts/build.py)가 `dist/` 안에 생성합니다.

## 자료

화분과 Watch Clone 영상은 팀 프로젝트 시연 일부입니다. Grafana 이미지는 화분 수집기의 로컬 검증 화면입니다. 방방봐 좌표 설명에 쓴 사진과 라벨은 [jang-bjte6, mold v1](https://universe.roboflow.com/jang-bjte6/mold-xo4dq/dataset/1)의 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 자료를 일부 자르고 크기를 조정해 영역을 표시했습니다.
