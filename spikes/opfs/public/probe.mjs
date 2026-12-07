const status = document.querySelector('#status');
const result = document.querySelector('#result');
const buttons = [...document.querySelectorAll('[data-command]')];

function showState(state, data) {
  status.dataset.state = state;
  status.textContent = {
    ready: '操作できます',
    busy: '処理中',
    contention: '別のタブで検証中です。そのタブを閉じると、このページで操作できます。',
    error: 'OPFSを利用できません。エラーの詳細を確認してください。'
  }[state];
  result.textContent = data ? JSON.stringify(data, null, 2) : '';
  for (const button of buttons) button.disabled = state !== 'ready';
}

window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});

try {
  if (!window.isSecureContext || !navigator.locks) {
    throw new Error(`セキュアコンテキストとWeb Locksが必要です（secureContext=${window.isSecureContext}, locks=${typeof navigator.locks}）。`);
  }
  const lockName = 'prompt-souko-phase02-opfs-probe';
  await navigator.locks.request(lockName, { ifAvailable: true }, async lock => {
    if (lock) return runWorker();
    showState('contention');
    return navigator.locks.request(lockName, runWorker);
  });
} catch (error) {
  showState('error', { error: error.message });
}

function runWorker() {
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
  return new Promise(resolve => {
    function release() {
      window.removeEventListener('pagehide', release);
      worker.terminate();
      resolve();
    }
    window.addEventListener('pagehide', release, { once: true });
    worker.onmessage = ({ data }) => {
      showState(data.state, data.result);
      if (data.state === 'error') release();
    };
    worker.onerror = event => {
      showState('error', { error: event.message || 'Workerの読み込みに失敗しました。' });
      release();
    };
    for (const button of buttons) {
      button.addEventListener('click', () => {
        showState('busy');
        worker.postMessage(button.dataset.command);
      });
    }
  });
}
