'use strict';
const $ = query => document.querySelector(query);
const repo = 'choiym84/choiym84.github.io';
const revision = $('meta[name="revision"]').content;
const code = 'https://github.com/' + repo;
const getJSON = async path => {
  const r = await fetch(path + '?v=' + revision, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};

// The three menu entries and all project details are also direct links.
const homeTitle = document.title;
const menu = [...document.querySelectorAll('.selection a')];
const screens = [...document.querySelectorAll('dialog')];
let chosen = 0;
function choose(index) {
  chosen = (index + menu.length) % menu.length;
  menu.forEach((a,i) => a.classList.toggle('chosen', i === chosen));
}
menu.forEach((link,i) => {
  link.addEventListener('pointermove', () => {
    if (chosen !== i) choose(i);
  });
  link.addEventListener('focus', () => choose(i));
});
addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || $('dialog[open]')) return;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    choose(chosen + (['ArrowDown','ArrowRight'].includes(e.key) ? 1 : -1));
    menu[chosen].focus({preventScroll:true});
  } else if (e.key === 'Enter' && (document.activeElement === document.body || menu.includes(document.activeElement))) {
    e.preventDefault();
    if (!e.repeat) menu[chosen].click();
  }
});

function route() {
  const next = screens.find(d => '#' + d.id === location.hash);
  const current = $('dialog[open]');
  if (current === next) return;
  if (current) {
    current.querySelectorAll('video').forEach(v => v.pause());
    current.close();
  }
  document.title = next ? next.querySelector('strong').textContent + ' | 최열음' : homeTitle;
  if (!next) {
    if (current) menu[chosen].focus({preventScroll:true});
    return;
  }
  // Restore the exact row that opened a detail, including on browser Back.
  const row = current && next.querySelector('a[href="#' + current.id + '"]');
  const index = menu.findIndex(a => a.hash === location.hash);
  choose(index === -1 ? 2 : index);
  next.showModal();
  if (row && !row.classList.contains('return')) row.focus();
  else next.scrollTop = 0;
  if (next.id === 'lab' && !traces) lab();
  if (next.id === 'deploy') statusOfRelease();
}

function dismiss() {
  if (history.state?.from != null) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    route();
  }
}
for (const d of screens) {
  d.querySelector('.close').onclick = dismiss;
  d.oncancel = e => { e.preventDefault(); dismiss(); };
  d.onclick = e => {
    if (e.target !== d) return;
    const rect = d.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
  };
  document.querySelectorAll('a[href="#' + d.id + '"]').forEach(a => {
    a.onclick = e => {
      if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.button) return;
      e.preventDefault();
      if (a.classList.contains('return')) {
        if (history.state?.from === a.hash) return history.back();
        history.replaceState(history.state, '', a.hash);
      } else {
        history.pushState({from:location.hash}, '', a.hash);
      }
      route();
    };
  });
}
addEventListener('hashchange',route);

const casesText = {
  retry: ['같은 번호로 2주씩 두 번', '두 요청의 번호와 수량이 같습니다. 먼저 체결한 결과를 다시 돌려주고 돈은 한 번만 뺐습니다.'],
  change: ['같은 번호로 2주 주문 후 1주', '번호는 같은데 수량이 달라 두 번째 요청을 거절했습니다. 수량을 바꾸려면 새 주문 번호가 필요합니다.'],
  race: ['다른 번호로 동시에 2주씩', '먼저 처리한 주문이 7만 원을 썼습니다. 다음 주문은 남은 3만 원으로 두 주를 살 수 없어 거절됐습니다.']
};
const outcomes = {filled:'체결',replay:'기존 결과 반환',conflict:'수량 불일치',insufficient:'잔고 부족'};
const controls = [...document.querySelectorAll('[data-case]')];
const money = n => n.toLocaleString('ko-KR') + '원';
let traces, selected = 'retry', timers = [];
function display(key, animate) {
  selected = key;
  timers.forEach(clearTimeout);
  timers = [];
  controls.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.case === key)));
  $('#scenario').textContent = casesText[key][0];
  if (!traces) return;
  const trace = traces[key];
  const account = (cash, shares, message) => {
    $('#cash').textContent = money(cash);
    $('#shares').textContent = shares + '주';
    $('#remaining').style.width = (cash * 100 / trace.initial) + '%';
    $('#reason').textContent = message;
  };
  account(trace.initial, 0, trace.parallel ? '두 요청을 동시에 보냈습니다. DB가 처리한 순서로 표시합니다.' : '먼저 2주를 주문합니다.');
  const events = $('#events');
  events.replaceChildren();
  const step = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  trace.attempts.forEach((a, i) => {
    const li = document.createElement('li');
    const id = document.createElement('code');
    const desc = document.createElement('span');
    const result = document.createElement('b');
    id.textContent = a.client_key;
    desc.textContent = a.quantity + '주 · ' + money(a.quantity * trace.price);
    result.textContent = outcomes[a.outcome];
    if (a.outcome === 'filled') result.className = 'ok';
    li.append(id,desc,result);
    li.className = 'waiting';
    events.append(li);
    const show = () => {
      li.classList.remove('waiting');
      account(a.cash, a.shares, i === trace.attempts.length-1 ? casesText[key][1] : '첫 주문으로 2주가 체결됐습니다.');
    };
    if (step) timers.push(setTimeout(show, 320 + i*900));
    else show();
  });
}
controls.forEach(b => b.onclick = () => display(b.dataset.case,true));
$('#replay').onclick = () => display(selected,true);
async function lab() {
  try {
    const data = await getJSON('traces.json');
    if (traces) return;
    traces = data;
    $('#replay').disabled = false;
    display(selected,false);
    const {requests,orders,fills} = traces.summary;
    for (const [label,n] of [['전체 요청',requests],['주문 번호',orders],['체결',fills],['잔고 부족',orders-fills]]) {
      const group = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = label;
      const count = document.createElement('dd');
      count.textContent = n.toLocaleString('ko-KR') + '건';
      group.append(term,count);
      $('#totals').append(group);
    }
  } catch {
    $('#reason').textContent = '거래 기록을 불러오지 못했습니다. 새로고침하거나 아래에서 원장을 내려받아 주세요.';
  }
}
async function statusOfRelease() {
  const status = $('#runState');
  try {
    const release = await getJSON('release.json');
    if (release.revision !== revision) {
      status.textContent = '페이지와 배포 정보의 버전이 다릅니다. 잠시 뒤 새로고침해 주세요.';
      return;
    }
    if (!release.run) {
      $('#revision').textContent = '로컬 빌드';
      status.textContent = '로컬 미리보기 · 공개 배포 결과는 GitHub에서 확인할 수 있습니다.';
      return;
    }
    const commit = document.createElement('a');
    commit.href = code + '/commit/' + revision;
    commit.textContent = revision.slice(0,7);
    $('#revision').replaceChildren(commit);
    $('#workflow').href = code + '/actions/runs/' + release.run;
    $('#workflow').textContent = '이 버전의 실행 로그';
    status.textContent = '화면과 배포 파일의 버전 일치 · GitHub 기록 조회 중';
    const response = await fetch('https://api.github.com/repos/' + repo + '/actions/runs/' + release.run, {
      signal: AbortSignal.timeout(6000), credentials:'omit', referrerPolicy:'no-referrer'
    });
    if (!response.ok) throw new Error();
    const run = await response.json();
    if (run.head_sha !== revision) throw new Error();
    const time = new Date(run.updated_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
    const result = run.status !== 'completed' ? '실행 중' : run.conclusion === 'success' ? '배포와 공개 주소 검증 통과' : '실행 결과 확인 필요';
    status.textContent = result + ' · ' + time + ' (한국 시간)';
  } catch {
    status.textContent = 'GitHub 상태를 가져오지 못했습니다. 실행 기록에서 확인해 주세요.';
  }
}
route();
