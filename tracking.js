// Event-aware Tracking tab. Load AFTER the main script in index.html.
(() => {
  let events = [], leaders = [], att = [], picked = false;
  const when = t => t ? new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  $('remindBtn').remove();
  const sel = document.createElement('select');
  sel.style.cssText = 'padding:12px;border-radius:14px;font:inherit';
  document.querySelector('#page-track .track-tools').prepend(sel);
  const team = sel.cloneNode();
  sel.after(team);
  const table = $('trows').closest('table');
  table.style.minWidth = '1400px';
  table.tHead.innerHTML = '<tr>' + ['Event', 'Usher', 'Team Leader', 'WhatsApp', 'Code', 'Status', 'Check In', 'Scanned By', 'Check Out', 'Scanned By', 'QR / Resend']
    .map(h => `<th>${h}</th>`).join('') + '</tr>';

  const box = document.createElement('div');
  box.style.cssText = 'display:none;position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.65);align-items:center;justify-content:center;padding:20px';
  box.innerHTML = '<div style="background:#fff;color:#14213D;border-radius:20px;padding:20px;text-align:center;max-width:340px;width:100%"><h3></h3><img alt="Usher QR code" style="width:100%"><p></p><button class="btn gold block">Close</button></div>';
  document.body.append(box);
  box.querySelector('button').onclick = () => box.style.display = 'none';

  async function fetchExtra() {
    const [e, l, a] = await Promise.all([
      sb.from('events').select('*').order('id', { ascending: false }),
      sb.from('team_leaders').select('username,full_name'),
      sb.from('attendance').select('*')
    ]);
    const bad = e.error || l.error || a.error;
    if (bad) return toast('Could not load events: ' + bad.message, 'err');
    events = e.data; leaders = l.data; att = a.data;
    const cur = picked ? sel.value : String(events[0]?.id ?? '');
    picked = true;
    sel.innerHTML = '<option value="">All events</option>' + events.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    sel.value = cur;
    const t = team.value;
    team.innerHTML = '<option value="">All teams</option>' + leaders.map(x => `<option>${esc(x.full_name)}</option>`).join('');
    team.value = t;
    draw();
  }

  function draw() {
    const id = sel.value;
    let rows = allRows.flatMap(u => {
      const mine = att.filter(a => a.code === u.code && (!id || String(a.event_id) === id));
      // No record for this view: waiting (or an old check-in made before events existed)
      const list = mine.length ? mine : [id ? {} : { check_in: u.scanned_at }];
      return list.map(a => ({ u, a,
        ev: events.find(x => String(x.id) === (id || String(a.event_id)))?.name || '—',
        ln: a.leader_name || leaders.find(x => x.username === u.leader)?.full_name || '—' }));
    });
    if (team.value) rows = rows.filter(r => r.ln === team.value);
    const inCount = rows.filter(r => r.a.check_in).length;
    $('sTotal').textContent = rows.length;
    $('sScanned').textContent = inCount;
    $('sPending').textContent = rows.length - inCount;
    const q = $('search').value.trim().toLowerCase();
    const view = rows.filter(r =>
      (filter === 'all' || (filter === 'in' ? r.a.check_in : !r.a.check_in)) &&
      (!q || [r.u.usher_name, r.u.usher_phone, r.u.usher_email, r.u.code, r.ln, r.ev].some(v => (v || '').toLowerCase().includes(q))));
    $('trows').innerHTML = view.map(r => `<tr>
      <td>${esc(r.ev)}</td><td><b>${esc(r.u.usher_name)}</b></td><td>${esc(r.ln)}</td>
      <td>${prettyPhone(r.u.usher_phone)}</td><td class="ccode">${esc(r.u.code)}</td>
      <td>${r.a.check_out ? 'Checked out' : r.a.check_in ? 'Checked in' : 'Waiting'}</td>
      <td>${when(r.a.check_in)}</td><td>${esc(r.a.in_by || '—')}</td>
      <td>${when(r.a.check_out)}</td><td>${esc(r.a.out_by || '—')}</td>
      <td><div class="re">
        <button class="chip" data-qr="${esc(r.u.code)}">Show QR</button>
        <button class="chip wa" data-resend="${esc(r.u.code)}" data-via="WhatsApp">WhatsApp</button>
        <button class="chip mail" data-resend="${esc(r.u.code)}" data-via="Email">Email</button>
      </div></td></tr>`).join('') || '<tr><td colspan="11" style="text-align:center;padding:30px">No ushers match this view.</td></tr>';
  }

  $('trows').addEventListener('click', e => {
    const b = e.target.closest('[data-qr]');
    if (!b) return;
    const u = allRows.find(r => r.code === b.dataset.qr);
    box.querySelector('h3').textContent = u.usher_name;
    box.querySelector('img').src = qrDataUrl(scanLinkFor(u.code));
    box.querySelector('p').textContent = u.code;
    box.style.display = 'flex';
  });

  // Replace the old table renderer; loadAll() calls it on refresh
  renderTrack = () => { draw(); fetchExtra(); };
  sel.onchange = team.onchange = draw;
  $('search').oninput = draw;
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    filter = b.dataset.f;
    document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b));
    draw();
  });
  if (isLoggedIn()) loadAll();
})();
