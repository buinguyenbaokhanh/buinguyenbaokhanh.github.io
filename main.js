const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');
const resumes = document.querySelector('.resume-picker');
function toggleMenu(state) {
  menu.setAttribute('aria-expanded', String(state));
  menu.setAttribute('aria-label', state ? 'Close Menu' : 'Open Menu');
  navigation.classList.toggle('open', state);
}
menu.addEventListener('click', () => toggleMenu(!navigation.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleMenu(false);
  if (!resumes.contains(e.target) || e.target.closest('.resume-options a')) resumes.open = false;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && resumes.open) {
    resumes.open = false;
    resumes.querySelector('summary').focus();
  }
  if (e.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('.site-header')) toggleMenu(false);
  if (!resumes.contains(e.target)) resumes.open = false;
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
const gallery = [...document.querySelectorAll('.photos .enlarge')];
const galleryNav = viewer.querySelector('.gallery-nav');
const photoNumber = document.querySelector('#photo-number');
let galleryIndex = -1;
function setZoom(active) {
  zoom.setAttribute('aria-pressed', String(active));
  zoom.setAttribute('aria-label', active ? 'Zoom Out' : 'Zoom In');
  frame.classList.toggle('zoomed', active);
}
function displayImage(trigger) {
  const source = trigger.querySelector('img');
  const caption = trigger.closest('figure')?.querySelector('figcaption');
  galleryIndex = gallery.indexOf(trigger);
  galleryNav.hidden = galleryIndex < 0;
  viewer.classList.toggle('gallery-open', galleryIndex >= 0);
  setZoom(false);
  photo.src = source.currentSrc || source.src;
  photo.alt = source.alt;
  label.textContent = caption ? caption.innerText.trim().replace(/\s*\n+\s*/g, ' · ') : trigger.dataset.title || source.alt;
  photoNumber.textContent = galleryIndex < 0 ? '' : `${galleryIndex + 1} / ${gallery.length}`;
  frame.scrollTo(0,0);
}
function changePhoto(step) {
  if (galleryIndex < 0) return;
  displayImage(gallery[(galleryIndex + step + gallery.length) % gallery.length]);
}
document.querySelectorAll('.enlarge').forEach(trigger => {
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', () => {
    displayImage(trigger);
    viewer.showModal();
  });
});
document.querySelector('#previous-photo').addEventListener('click', () => changePhoto(-1));
document.querySelector('#next-photo').addEventListener('click', () => changePhoto(1));
viewer.addEventListener('keydown', event => {
  if (galleryIndex < 0 || event.altKey || event.ctrlKey || event.metaKey || frame.classList.contains('zoomed')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    changePhoto(event.key === 'ArrowRight' ? 1 : -1);
  }
});
let swipeStart;
frame.addEventListener('touchstart', event => {
  swipeStart = galleryIndex >= 0 && event.touches.length === 1 && !frame.classList.contains('zoomed')
    ? event.touches[0] : null;
}, {passive:true});
frame.addEventListener('touchcancel', () => { swipeStart = null; });
frame.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const dx = event.changedTouches[0].clientX - swipeStart.clientX;
  const dy = event.changedTouches[0].clientY - swipeStart.clientY;
  swipeStart = null;
  if (Math.abs(dx) > Math.max(44, 1.5 * Math.abs(dy))) {
    if (event.cancelable) event.preventDefault();
    changePhoto(dx < 0 ? 1 : -1);
  }
}, {passive:false});
viewer.addEventListener('close', () => {
  galleryIndex = -1;
  swipeStart = null;
  viewer.classList.remove('gallery-open');
});
zoom.addEventListener('click', event => {
  if (frame.classList.contains('zoomed')) {
    setZoom(false);
    return;
  }
  const rect = photo.getBoundingClientRect();
  if (!photo.naturalWidth || !photo.naturalHeight) return;
  // Exclude the margins around a contained portrait when locating the zoom point.
  const scale = Math.min(rect.width / photo.naturalWidth, rect.height / photo.naturalHeight);
  const x = event.detail ? .5 + (event.clientX - rect.left - rect.width / 2) / (photo.naturalWidth * scale) : .5;
  const y = event.detail ? .5 + (event.clientY - rect.top - rect.height / 2) / (photo.naturalHeight * scale) : .5;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  setZoom(true);
  frame.scrollLeft = x * photo.clientWidth - frame.clientWidth / 2;
  frame.scrollTop = y * photo.clientHeight - frame.clientHeight / 2;
});
viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === frame || event.target === viewer) viewer.close();
});
