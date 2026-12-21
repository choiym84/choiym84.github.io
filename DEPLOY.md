# 내 포트폴리오로 GitHub Actions 연습하기

[실제 워크플로](.github/workflows/pages.yml) · [실행 목록](https://github.com/choiym84/choiym84.github.io/actions/workflows/pages.yml) · [공개 버전](https://choiym84.github.io/#deploy)

## 1. 지금 배포된 버전 추적하기

1. 포트폴리오 하단의 짧은 커밋 번호를 열고 변경된 파일을 봅니다.
2. 같은 화면에서 **이 버전의 실행 로그**를 엽니다. `check`를 펼쳐 어떤 입력으로 테스트했는지 확인합니다.
3. `deploy`의 **Verify the live revision**에서 실제 URL을 읽어 검증한 커밋을 확인합니다. [release.json](https://choiym84.github.io/release.json)의 revision 값과 같아야 합니다.

| 시점 | GitHub가 하는 일 | 중단되면 확인할 곳 |
| --- | --- | --- |
| main 대상 PR | 단위 테스트, 주문 1,000건 재생, JS 문법과 링크 확인 | check에서 실패한 단계의 첫 오류 |
| main 반영 | 검사를 다시 실행하고 dist만 배포 파일로 보관 | upload-pages-artifact 단계 |
| 배포 | 동일한 파일을 GitHub Pages에 게시 | 저장소 Settings → Pages의 Source가 GitHub Actions인지 확인 |
| 게시 직후 | 공개 주소의 커밋, HTML, 이미지, 시연 영상, 원장을 다시 읽음 | 실제 URL과 커밋이 다르면 캐시 또는 배포 지연 확인 |

PR은 배포하지 않습니다. main의 검사에 실패하면 배포 작업은 실행되지 않습니다. 게시 후 검사가 실패하면 이미 새 버전이 노출됐을 수 있습니다. 자동 복구는 설정하지 않았습니다.

## 2. 실패를 한 번 만들어 보기

저장소 루트에서 작업합니다. 먼저 `git status`로 별도 작업이 남아 있는지 확인합니다.

```sh
git switch main
git pull --ff-only
git switch -c practice/retry
```

[주문 테스트](tests/test_orders.py)의 `test_concurrent_retry_has_single_fill`에서 기대 체결 건수를 1에서 2로 바꿉니다. 로컬에서 아래 명령을 실행하면 실제 체결이 한 번이라 실패합니다.

```sh
python3 -m unittest discover -s tests -v
git add tests/test_orders.py
git commit -m "연습용으로 중복 체결 기대값 변경"
git push -u origin practice/retry
gh pr create --base main --title "주문 재시도 검사 연습" --body "기대값을 수정하고 테스트 통과 후 배포합니다."
gh pr checks --watch
```

실패한 PR은 병합하지 않습니다. Actions에서 실패한 줄을 찾고, 기존 공개 페이지의 커밋 번호가 바뀌지 않았는지 봅니다.

## 3. 고쳐서 배포하기

기대값을 1로 되돌립니다. [첫 화면](site/index.html)의 소개 문장을 한 줄 다듬고 다음 순서로 확인합니다.

```sh
python3 -m unittest discover -s tests -v
python3 scripts/build.py
node --check dist/app.js
python3 scripts/check.py
git add tests/test_orders.py site/index.html
git commit -m "재시도 기대값 복원과 소개 문구 수정"
git push
gh pr checks --watch
```

통과한 변경을 확인하고 GitHub에서 **Squash and merge**로 병합합니다. 병합 후 [Actions](https://github.com/choiym84/choiym84.github.io/actions/workflows/pages.yml)에서 main 실행이 완료되면 공개 URL을 다시 검사합니다.

```sh
git switch main
git pull --ff-only
GITHUB_SHA=$(git rev-parse HEAD) python3 scripts/check.py https://choiym84.github.io/
```

## 4. 되돌리기

문제가 생기면 `git log --oneline -5`로 방금 병합한 커밋을 확인합니다. 단일 커밋으로 병합했다면 새 브랜치에서 `git revert <해당 커밋 번호>`를 실행하고 PR을 생성합니다. 되돌린 PR도 같은 검사와 배포를 거칩니다. 같은 버전의 배포만 재시도할 때는 Actions에서 해당 실행의 **Re-run jobs**를 사용합니다.

## 별도 도메인을 붙일 때

현재 주소는 [choiym84.github.io](https://choiym84.github.io/)입니다. 소유한 도메인이 생기면 계정의 Pages 설정에서 소유권을 먼저 확인하고 저장소의 Pages → Custom domain에 원하는 www 주소를 등록합니다. DNS에서 www의 CNAME 대상을 `choiym84.github.io`로 설정합니다. 인증서가 준비되면 Enforce HTTPS를 확인하고 프로필 링크도 바꿉니다.

공식 문서에서 [Actions 배포 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)과 [도메인 연결 순서](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)를 볼 수 있습니다.
