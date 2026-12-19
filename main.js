const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');
function toggleMenu(state) {
  menu.setAttribute('aria-expanded', String(state));
  menu.setAttribute('aria-label', state ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('open', state);
}
menu.addEventListener('click', () => toggleMenu(!navigation.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('.site-header')) toggleMenu(false);
});
matchMedia('(max-width: 760px)').addEventListener('change', () => toggleMenu(false));
const studies = [...document.querySelectorAll('dialog')];
function readLocation() {
  const desired = studies.find(d => '#' + d.id === location.hash);
  for (const d of studies) {
    if (d.open && d !== desired) d.close();
  }
  if (desired && !desired.open) {
    desired.showModal();
    desired.scrollTop = 0;
  }
}
function dismiss(d) {
  if (history.state?.caseStudy) {
    history.back();
  } else {
    history.replaceState(null, '', '#projects');
    d.close();
    document.querySelector('#projects').scrollIntoView();
  }
}
for (const study of studies) {
  document.querySelectorAll('a[href="#' + study.id + '"]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      history.pushState({caseStudy: study.id}, '', '#' + study.id);
      readLocation();
    });
  });
  study.addEventListener('cancel', e => {
    e.preventDefault();
    dismiss(study);
  });
  study.querySelector('.dismiss').addEventListener('click', () => dismiss(study));
  study.addEventListener('click', e => {
    if (e.target !== study) return;
    const r = study.getBoundingClientRect();
    if (e.clientX < r.x || e.clientY < r.y || e.clientX > r.right || e.clientY > r.bottom) dismiss(study);
  });
}
window.addEventListener('hashchange', readLocation);
readLocation();
const email = document.querySelector('#address');
const statusMessage = document.querySelector('#copy-status');
let clearMessage;
document.querySelector('#copy-email').addEventListener('click', async () => {
  clearTimeout(clearMessage);
  try {
    await navigator.clipboard.writeText(email.textContent);
    statusMessage.textContent = 'Copied';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(email);
    statusMessage.textContent = 'Email selected for copying';
  }
  clearMessage = setTimeout(() => {statusMessage.textContent = '';}, 2800);
});
