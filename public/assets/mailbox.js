'use strict';
// Einstellungen → "Notes by email": eigenes Eingangspostfach, E-Mail ohne Code, Hinweise zum automatischen Abruf.
(() => {
  const section = [...document.querySelectorAll('#settings > section')].find(s => /^Notes by email/i.test(s.querySelector('h3')?.textContent || ''));
  if (!section) return;
  const $ = id => document.getElementById(id);
  const when = iso => iso ? new Date(iso).toLocaleString('en-GB') : 'never';
  const box = el('div', 'mailbox-box');
  box.innerHTML = `<h4>Receiving mailbox</h4>
<p class="small">The mailbox Onota reads to collect your notes. Use a mailbox just for this. Onota only reads it and never deletes or moves messages.</p>
<p id="mb-state" class="small" role="status"></p>
<form id="mb-form" autocomplete="off">
<label>IMAP server<input name="host" maxlength="190" placeholder="imap.example.com" autocapitalize="none" spellcheck="false" required></label>
<div class="mb-row"><label>Connection<select name="portsec"><option value="993/ssl">SSL, port 993 (recommended)</option><option value="143/tls">STARTTLS, port 143</option></select></label>
<label>Folder<input name="folder" maxlength="190" value="INBOX"></label></div>
<label>Mailbox user name<input name="username" maxlength="190" autocapitalize="none" spellcheck="false" required></label>
<label>Mailbox password<input name="mailbox_password" type="password" maxlength="300" autocomplete="new-password" placeholder="Leave empty to keep the saved password"></label>
<label>Confirm Onota password<input name="password" type="password" maxlength="200" autocomplete="current-password" required></label>
<div class="mb-actions"><button type="button" id="mb-test" class="button" data-icon="refresh-cw">Test connection</button><button type="submit" class="primary">Save mailbox</button><button type="button" id="mb-remove" class="button danger" hidden>Remove</button></div>
<p id="mb-msg" class="small" role="status"></p></form>
<details class="mb-cron"><summary>Automatic fetching (cron job)</summary><div id="mb-cron-body"></div></details>`;
  const h3 = section.querySelector('h3'); h3.after(box);
  // "E-Mail ohne Code" gehört hierher: vorhandene Schalter aus dem Abschnitt "Email assignment" hierher verschieben
  const nocode = $('mail-nocode'); if (nocode) {
    const wrap = el('div', 'mb-nocode'); wrap.append(el('h4', '', 'Emails without a code'));
    const nodes = [nocode.closest('label'), nocode.closest('label')?.nextElementSibling, $('mail-auth-row'), $('mail-auth-note')].filter(Boolean);
    for (const n of nodes) wrap.append(n);
    box.after(wrap);
  }
  const form = $('mb-form'), msg = $('mb-msg'), state = $('mb-state');
  const val = n => form.elements[n].value;
  const payload = () => { const [port, security] = val('portsec').split('/'); return { host: val('host').trim(), port: Number(port), security, folder: val('folder').trim() || 'INBOX', username: val('username').trim(), mailbox_password: val('mailbox_password'), password: val('password') }; };
  async function run(fn) { msg.textContent = ''; const bs = [...form.querySelectorAll('button')]; bs.forEach(b => b.disabled = true); let good = false; try { await fn(); good = true; } catch (e) { msg.textContent = e.message; } finally { bs.forEach(b => b.disabled = false); form.elements.password.value = ''; if (good) form.elements.mailbox_password.value = ''; } }
  $('mb-test').onclick = () => run(async () => { const d = await api('mailbox_test', payload()); msg.textContent = 'Connection works. ' + d.messages + ' message' + (d.messages === 1 ? '' : 's') + ' in the folder.'; });
  form.onsubmit = e => { e.preventDefault(); run(async () => { await api('mailbox_save', payload()); msg.textContent = 'Saved. Onota will collect from this mailbox on the next automatic run.'; await refresh(); }); };
  $('mb-remove').onclick = () => run(async () => { if (!(await uiConfirm('Remove the saved mailbox from Onota? Messages in the mailbox are not touched.'))) return; await api('mailbox_remove', { password: val('password') }); form.reset(); form.elements.folder.value = 'INBOX'; msg.textContent = 'Removed.'; await refresh(); });
  const copyBtn = (label, text) => { const b = el('button', 'button', label); b.type = 'button'; b.dataset.icon = 'copy'; b.onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Copied.'); } catch { toast('Copy not possible here. Select the text and copy it.'); } }; return b; };
  function cronBody(c) {
    const b = $('mb-cron-body'); b.replaceChildren();
    const p = (t, cls) => b.append(el('p', cls || 'small', t));
    p('Onota collects emails when a scheduled job opens its fetch address. Without this job nothing is collected. The job runs on your web host, not in Onota.');
    p(c.last_cron ? 'Last automatic run: ' + when(c.last_cron) : 'No automatic run seen yet.', 'small');
    if (!c.imap) p('The PHP IMAP module is not enabled on this server. Ask your web host to enable it for this PHP version.', 'small warn');
    if (!c.is_admin) { p('The fetch address is managed by the administrator of this Onota. Ask them if your notes do not arrive.'); return; }
    p('Set it up once in your web host’s control panel under “Cron jobs” (the wording varies by host):');
    const ol = el('ol', 'small'); for (const t of ['Create a new cron job that calls a URL (or runs the command further below).', 'Interval: every 5 minutes.', 'Address: the line below.', 'Save. Notes arrive within about 5 minutes after you send an email.']) ol.append(el('li', '', t)); b.append(ol);
    const url = el('input'); url.readOnly = true; url.value = c.cron_url; url.setAttribute('aria-label', 'Fetch address'); b.append(url, copyBtn('Copy address', c.cron_url));
    p('Keep this address private: it contains your secret key. Anyone with it can trigger a fetch, but cannot read your notes.');
    b.append(el('p', 'small', 'Alternative with the command line (crontab):'), el('code', 'mb-code', '*/5 * * * * ' + c.cron_command), copyBtn('Copy command', '*/5 * * * * ' + c.cron_command));
  }
  async function refresh() {
    try {
      const d = await api('mailbox_get'), m = d.mailbox;
      if (m) { form.elements.host.value = m.host; form.elements.portsec.value = m.port + '/' + m.security; form.elements.folder.value = m.folder; form.elements.username.value = m.username; }
      $('mb-remove').hidden = !m;
      state.textContent = m ? 'Saved: ' + m.username + ' at ' + m.host + ' · last fetch ' + when(m.last_run) + (m.last_status ? ' · ' + (m.last_status === 'ok' ? 'OK' : m.last_status) : '')
        : d.config_mailbox ? 'A mailbox is set up by the administrator (' + d.config_mailbox.username + '). You can add your own here instead.' : 'No mailbox yet. Enter the details of the mailbox that should receive your notes.';
      cronBody(d.cron);
    } catch (e) { state.textContent = e.message; }
  }
  new MutationObserver(() => { if ($('settings').open) refresh(); else { form.elements.password.value = ''; form.elements.mailbox_password.value = ''; msg.textContent = ''; } }).observe($('settings'), { attributes: true, attributeFilter: ['open'] });
})();
