'use strict';
(() => {
  const get = id => document.getElementById(id);
  async function refresh() {
    try {
      const d = await api('google_status');
      get('google-login-form').hidden = !d.enabled;
      get('google-link-form').hidden = !d.enabled || !!d.linked_email;
      get('google-unlink-form').hidden = !d.linked_email;
      for (const form of ['google-login-form','google-link-form']) get(form).elements.csrf.value = d.csrf;
      get('google-state').textContent = d.linked_email ? 'Linked with '+d.linked_email : d.enabled ? 'Link your Google account once using your Onota password. After that you can sign in with Google.' : 'Not enabled yet. The Google credentials must be stored in config.php.';
      if (d.notice) {
        if (get('login').hidden) toast(d.notice);
        else {get('google-notice').textContent=d.notice;get('google-notice').hidden=false;}
      }
    } catch {get('google-state').textContent='Google status not available. Please reload the page.';}
  }
  get('google-link-form').addEventListener('submit',async e=>{const form=e.currentTarget;if(form.dataset.confirmed){delete form.dataset.confirmed;return;}e.preventDefault();if(await leave()){form.dataset.confirmed='1';form.submit();}});
  get('google-unlink-form').addEventListener('submit',async e=>{
    e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;
    try {await api('google_unlink',{password:e.target.elements.password.value});e.target.reset();await refresh();toast('Google link removed.');}
    catch(err){toast(err.message);}finally{btn.disabled=false;}
  });
  // Refresh after a normal login and whenever settings opens. No credentials kept in JS storage.
  new MutationObserver(()=>{if(!get('settings').open)return;get('google-link-form').reset();get('google-unlink-form').reset();refresh();}).observe(get('settings'),{attributes:true,attributeFilter:['open']});
  refresh();
})();
