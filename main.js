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
matchMedia('(max-width: 900px)').addEventListener('change', () => toggleMenu(false));
const viewer = document.querySelector('#viewer');
const studies = [...document.querySelectorAll('dialog:not(#viewer)')];
function readLocation() {
  if (viewer.open) viewer.close();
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
  if (history.state?.caseStudy === d.id) {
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


// The same viewer works above a case study or on the main page.
const frame = viewer.querySelector('.view-window');
const zoom = document.querySelector('#zoom-image');
const photo = zoom.querySelector('img');
const label = document.querySelector('#preview-title');
function setZoom(active) {
  zoom.setAttribute('aria-pressed', String(active));
  zoom.setAttribute('aria-label', active ? 'Zoom out' : 'Zoom in');
  frame.classList.toggle('zoomed', active);
}
document.querySelectorAll('.enlarge').forEach(trigger => {
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', () => {
    const source = trigger.querySelector('img');
    setZoom(false);
    photo.src = source.currentSrc || source.src;
    photo.alt = source.alt;
    label.textContent = source.alt;
    viewer.showModal();
    frame.scrollTo(0,0);
  });
});
zoom.addEventListener('click', event => {
  const rect = photo.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
  setZoom(!frame.classList.contains('zoomed'));
  frame.scrollLeft = x * photo.clientWidth - frame.clientWidth / 2;
  frame.scrollTop = y * photo.clientHeight - frame.clientHeight / 2;
});
viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === frame || event.target === viewer) viewer.close();
});
