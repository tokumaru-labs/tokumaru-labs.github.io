// Illustrate the one-way action on four fictional rows. No mailbox access.
(() => {
  const demo = document.getElementById('try');
  const rows = Array.from(demo.querySelectorAll('label'));
  const result = document.getElementById('result');
  const ja = document.documentElement.lang === 'ja';
  const selected = row => row.querySelector('input').checked;
  const unread = row => row.classList.contains('unread');

  function render(message) {
    for (const row of rows) {
      row.querySelector('.state').textContent = unread(row)
        ? (ja ? '未読' : 'Unread') : (ja ? '既読' : 'Read');
    }
    const count = rows.filter(unread).length;
    document.getElementById('count').textContent = ja ? '未読 ' + count + ' 通' : count + ' unread';
    const n = rows.filter(selected).length;
    result.textContent = message || (ja ? n + ' 通を選択中' : n + ' selected');
  }

  function reset() {
    rows.forEach((row, index) => {
      row.querySelector('input').checked = index < 2;
      row.classList.toggle('unread', index !== 3);
    });
    render();
  }

  demo.addEventListener('change', () => render());
  document.getElementById('reset').addEventListener('click', reset);
  document.getElementById('mark').addEventListener('click', () => {
    const targets = rows.filter(selected);
    const changes = targets.filter(unread);
    if (!targets.length) return render(ja ? '– メールを選択してください' : '– Select a message first');
    if (!changes.length) return render(ja ? '✓ 選んだメールはすべて既読です' : '✓ Already read');
    changes.forEach(row => row.classList.remove('unread'));
    render(ja ? '✓ ' + changes.length + ' 通を既読にしました' : '✓ Marked as read · ' + changes.length);
  });
  reset();
  demo.hidden = false;
})();
