'use strict';
// Presentation only: leave persistence and conflict handling in the existing editor.
(() => {
  const editor = document.getElementById('editor');
  const workspace = document.getElementById('workspace');
  const back = document.getElementById('back-to-list');
  const update = () => workspace.classList.toggle('editing', !editor.hidden);
  new MutationObserver(update).observe(editor, {attributes:true, attributeFilter:['hidden']});
  back.addEventListener('click', async () => {
    // Erst speichern bzw. unberührten Entwurf verwerfen, dann zur Liste.
    if (typeof leave === 'function' && !(await leave())) return;
    dirty = false;
    editor.hidden = true;
    document.getElementById('editor-placeholder').hidden = false;
    document.querySelector('.note-card.selected')?.focus();
  });
  update();
})();
