import { sections, siteFields, maxSiteImageBytes, imageFallbacks } from '/site-fields.js';

const byId = id => document.getElementById(id);
const login = byId('login');
const studio = byId('studio');
const loginForm = byId('login-form');
const blendiPasswordForm = byId('blendi-password-form');
const listingForm = byId('listing-form');
const photoInput = listingForm.elements.namedItem('image');
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
let loginMode = 'sign-in';
let listing = null;
let previewUrl = null;
let offset = 0;
let requestVersion = 0;

function message(id, text = '', error = false) {
  const element = byId(id);
  element.textContent = text;
  element.toggleAttribute('data-error', error);
}

async function api(path, options = {}) {
  const response = await fetch(`/api/${path}`, { cache: 'no-store', ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = new Error(body?.error ?? 'The studio is unavailable. Please try again.');
    error.status = response.status;
    throw error;
  }
  return body;
}

const auth = data => api('studio-auth', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});

function setLoginMode(mode) {
  loginMode = mode;
  const { email, password, confirmPassword, code } = loginForm.elements;
  email.readOnly = mode === 'reset-password';
  byId('recovery-code-field').hidden = mode !== 'reset-password';
  code.required = mode === 'reset-password';
  code.value = '';
  byId('password-field').hidden = mode === 'request-password-reset';
  password.required = mode !== 'request-password-reset';
  password.autocomplete = mode === 'reset-password' ? 'new-password' : 'current-password';
  password.minLength = mode === 'reset-password' ? 12 : 0;
  password.value = '';
  confirmPassword.value = '';
  confirmPassword.required = mode === 'reset-password';
  byId('confirm-password-field').hidden = mode !== 'reset-password';
  const copy = {
    'sign-in': ['Sign in', 'Enter your studio email and password.', 'Sign in ↗'],
    'request-password-reset': ['Set or reset password', 'We’ll email a recovery code to the studio administrator.', 'Send recovery code ↗'],
    'reset-password': ['Choose a password', 'Enter the recovery code and choose a password of at least 12 characters.', 'Save password ↗'],
  }[mode];
  byId('login-title').textContent = copy[0];
  byId('login-description').textContent = copy[1];
  byId('login-submit').textContent = copy[2];
  byId('password-help').textContent = mode === 'sign-in' ? 'Set or reset password'
    : mode === 'reset-password' ? 'Request a new code' : 'Back to sign in';
}

function showLogin() {
  requestVersion++;
  studio.hidden = true;
  byId('blendi-password-settings').open = false;
  blendiPasswordForm.reset();
  message('blendi-password-message');
  login.hidden = false;
  loginForm.reset();
  setLoginMode('sign-in');
  setPhoto('');
  byId('listing-rows').replaceChildren();
  listing = null;
  loginForm.elements.email.focus();
}

function showStudio({ canSetBlendiPassword }) {
  byId('blendi-password-settings').hidden = !canSetBlendiPassword;
  login.hidden = true;
  studio.hidden = false;
  showListings();
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = byId('login-submit');
  submit.disabled = true;
  message('login-message');
  try {
    const { email, password, confirmPassword, code } = loginForm.elements;
    if (loginMode === 'reset-password') {
      if (password.value !== confirmPassword.value) throw new Error('The two passwords must match.');
      await auth({ action: loginMode, email: email.value, code: code.value, password: password.value });
      setLoginMode('sign-in');
      message('login-message', 'Password saved. Sign in with your new password.');
      email.focus();
    } else if (loginMode === 'sign-in') {
      const session = await auth({ action: loginMode, email: email.value, password: password.value });
      password.value = '';
      showStudio(session);
    } else {
      await auth({ action: loginMode, email: email.value });
      setLoginMode('reset-password');
      message('login-message', 'If this email has access, a recovery code will arrive shortly.');
      code.focus();
    }
  } catch (error) {
    message('login-message', error.message, true);
  } finally {
    submit.disabled = false;
  }
});

blendiPasswordForm.addEventListener('submit', async event => {
  event.preventDefault();
  const { password, confirmPassword } = blendiPasswordForm.elements;
  if (password.value !== confirmPassword.value) {
    message('blendi-password-message', 'The two passwords must match.', true);
    return;
  }

  const submit = event.submitter;
  submit.disabled = true;
  message('blendi-password-message');
  try {
    await auth({ action: 'set-blendi-password', password: password.value });
    message('blendi-password-message', 'Password saved. Blendi can now sign in.');
  } catch (error) {
    message('blendi-password-message', error.message, true);
  } finally {
    blendiPasswordForm.reset();
    submit.disabled = false;
  }
});

byId('password-help').addEventListener('click', () => {
  setLoginMode(loginMode === 'request-password-reset' ? 'sign-in' : 'request-password-reset');
  message('login-message');
  loginForm.elements.email.focus();
});

byId('signout').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await auth({ action: 'sign-out' });
    showLogin();
  } catch (error) {
    message(byId('editor-panel').hidden ? 'studio-message' : 'editor-message', error.message, true);
  } finally {
    button.disabled = false;
  }
});

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function listingRow(item) {
  const row = element('li', null, 'listing-row');
  const artwork = element('article');
  const image = element('img');
  image.src = item.image;
  image.alt = '';
  image.loading = 'lazy';
  const info = element('div');
  info.append(element('h2', item.title), element('p', item.category === 'originals' ? 'Original painting' : 'Art print'));
  artwork.append(image, info);
  const edit = element('button', 'Edit', 'text-button');
  edit.type = 'button';
  edit.setAttribute('aria-label', `Edit ${item.title}`);
  edit.addEventListener('click', () => openEditor(item));
  row.append(artwork, element('span', item.price == null ? 'On request' : euro.format(item.price), 'row-price'),
    element('span', item.published ? 'Published' : 'Draft', item.published ? 'pill live' : 'pill'), edit);
  return row;
}

async function loadListings(notice = '') {
  const version = ++requestVersion;
  const more = byId('more-listings');
  const rows = byId('listing-rows');
  more.disabled = true;
  message('studio-message', offset ? '' : 'Loading listings…');
  try {
    const result = await api(`studio-listings?offset=${offset}`);
    if (version !== requestVersion) return;
    if (!offset) rows.replaceChildren();
    rows.append(...result.listings.map(listingRow));
    offset += result.listings.length;
    byId('listing-table').hidden = !offset;
    byId('empty').hidden = Boolean(offset);
    more.hidden = !result.hasMore;
    message('studio-message', notice);
  } catch (error) {
    if (version !== requestVersion) return;
    if (error.status === 401) {
      showLogin();
      message('login-message', 'Your session expired. Sign in again.');
    } else {
      message('studio-message', error.message, true);
    }
  } finally {
    if (version === requestVersion) more.disabled = false;
  }
}

function showListings(notice = '') {
  byId('website-panel').hidden = true;
  byId('show-website').removeAttribute('aria-current');
  byId('show-listings').setAttribute('aria-current', 'page');
  setPhoto('');
  byId('editor-panel').hidden = true;
  byId('listings-panel').hidden = false;
  byId('listing-table').hidden = true;
  byId('empty').hidden = true;
  byId('more-listings').hidden = true;
  offset = 0;
  loadListings(notice);
  byId('listing-title').focus();
}

function setPhoto(url) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = url.startsWith('blob:') ? url : null;
  const image = byId('image-preview');
  if (url) image.src = url;
  else image.removeAttribute('src');
  image.hidden = !url;
  byId('image-placeholder').hidden = Boolean(url);
}

function openEditor(item) {
  listing = item ?? { id: 'art-' + crypto.randomUUID(), revision: 0, published: false };
  listingForm.reset();
  for (const key of ['title', 'category', 'availability', 'price', 'year', 'medium', 'dimensions', 'description']) {
    if (listing[key] != null) listingForm.elements.namedItem(key).value = listing[key];
  }
  photoInput.required = !listing.revision;
  setPhoto(listing.image ?? '');
  message('editor-message');
  byId('editor-title').textContent = listing.revision ? 'Edit artwork' : 'Add artwork';
  byId('draft-button').textContent = listing.published ? 'Unpublish and save draft' : 'Save draft';
  byId('publish-button').textContent = listing.published ? 'Save changes ↗' : 'Publish artwork ↗';
  byId('listings-panel').hidden = true;
  byId('editor-panel').hidden = false;
  byId('editor-title').focus();
}

photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  setPhoto(file ? URL.createObjectURL(file) : listing.image ?? '');
});

async function optimize(file, maxBytes = 3 * 1024 * 1024) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 30 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG or WebP image smaller than 30 MB.');
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This image could not be opened. Try another file.'); });
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.72, 0.52]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob?.type === 'image/webp' && blob.size <= maxBytes) return blob;
    }
    throw new Error('This image is too large to prepare. Try a smaller photo.');
  } finally {
    bitmap.close();
  }
}

listingForm.addEventListener('submit', async event => {
  event.preventDefault();
  const published = event.submitter?.value === 'published';
  const form = new FormData(listingForm);
  const photo = photoInput.files[0];
  form.delete('image');
  form.set('id', listing.id);
  form.set('revision', String(listing.revision));
  form.set('published', String(published));
  const buttons = [byId('draft-button'), byId('publish-button'), byId('back-to-listings'), byId('show-listings')];
  buttons.forEach(button => { button.disabled = true; });
  message('editor-message', photo ? 'Preparing image…' : 'Saving artwork…');
  try {
    if (photo) form.set('image', await optimize(photo), 'artwork.webp');
    message('editor-message', 'Saving artwork…');
    await api('studio-listings', { method: 'POST', body: form });
    showListings(published ? 'Artwork published to the gallery.' : 'Draft saved.');
  } catch (error) {
    if (error.status === 401) {
      message('editor-message', 'Your session expired. Open the studio in another tab, sign in, then return here and save again.', true);
    } else {
      message('editor-message', error.message, true);
    }
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
});

byId('new-listing').addEventListener('click', () => openEditor());
byId('first-listing').addEventListener('click', () => openEditor());
byId('show-listings').addEventListener('click', () => showListings());
byId('back-to-listings').addEventListener('click', () => showListings());
byId('more-listings').addEventListener('click', () => loadListings());

const websiteForm = byId('website-form');
const imageEdits = new Map();
let websiteRevision;
let websiteRequest = 0;

function clearImageEdits() {
  for (const { preview } of imageEdits.values()) if (preview) URL.revokeObjectURL(preview);
  imageEdits.clear();
}

function websiteField([name, title, type, initial, limit], settings) {
  const label = element('label', title);
  if (type !== 'image') {
    const input = element(type === 'textarea' ? 'textarea' : 'input');
    input.name = name;
    input.maxLength = limit;
    if (type === 'textarea') input.rows = 3;
    input.value = settings.content[name] ?? initial;
    label.append(input);
    return label;
  }

  // What the site shows when this slot has no image of its own.
  const original = settings.images[imageFallbacks[name]] ?? initial;
  const card = element('div', null, 'website-image');
  const image = element('img');
  image.alt = title + ' preview';
  image.src = settings.images[name] ?? original;
  const input = element('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  const reset = element('button', 'Use original image', 'text-button');
  reset.type = 'button';
  reset.disabled = !settings.images[name];
  function changeImage(file, useOriginal) {
    const old = imageEdits.get(name)?.preview;
    if (old) URL.revokeObjectURL(old);
    const preview = file ? URL.createObjectURL(file) : null;
    if (file || useOriginal) imageEdits.set(name, { file, preview, useOriginal });
    else imageEdits.delete(name);
    image.src = preview ?? (useOriginal ? original : settings.images[name] ?? original);
    reset.disabled = useOriginal || (!file && !settings.images[name]);
  }
  input.addEventListener('change', () => changeImage(input.files[0], false));
  reset.addEventListener('click', () => {
    input.value = '';
    changeImage(null, Boolean(settings.images[name]));
  });
  label.append(input);
  card.append(image, label, reset, element('small', 'Choose a JPG, PNG or WebP image.'));
  return card;
}

function renderWebsite(settings) {
  clearImageEdits();
  websiteRevision = settings.revision;
  byId('website-fields').replaceChildren(...sections.map(({ title, fields }, index) => {
    const group = element('details', null, 'website-group');
    group.open = index === 0;
    const body = element('div', null, 'website-fields');
    body.append(...fields.map(field => websiteField(field, settings)));
    group.append(element('summary', title), body);
    return group;
  }));
}

async function openWebsite() {
  const version = ++websiteRequest;
  requestVersion++;
  byId('listings-panel').hidden = true;
  byId('editor-panel').hidden = true;
  byId('website-panel').hidden = false;
  byId('show-listings').removeAttribute('aria-current');
  byId('show-website').setAttribute('aria-current', 'page');
  byId('website-title').focus();
  websiteForm.hidden = true;
  message('website-message', 'Loading website settings…');
  try {
    const settings = await api('site-content');
    if (version !== websiteRequest || byId('website-panel').hidden) return;
    renderWebsite(settings);
    websiteForm.hidden = false;
    message('website-message');
  } catch (error) {
    if (version === websiteRequest) message('website-message', error.message + ' Select Website to retry.', true);
  }
}

websiteForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(websiteForm);
  const content = Object.fromEntries(Object.entries(siteFields)
    .filter(([, field]) => field.type !== 'image')
    .map(([name]) => [name, String(form.get(name) ?? '').replace(/\r\n/g, '\n').trim()]));
  const edits = [...imageEdits];
  const controls = [...websiteForm.querySelectorAll('input, textarea, button'), byId('show-listings'), byId('show-website')];
  const enabled = controls.filter(control => !control.disabled);
  enabled.forEach(control => { control.disabled = true; });
  message('website-message', 'Publishing website…');
  try {
    const payload = new FormData();
    payload.set('revision', String(websiteRevision));
    payload.set('content', JSON.stringify(content));
    payload.set('resets', JSON.stringify(edits.filter(([, edit]) => edit.useOriginal).map(([name]) => name)));
    for (const [name, { file }] of edits) {
      if (file) payload.set(name, await optimize(file, maxSiteImageBytes), name + '.webp');
    }
    const settings = await api('site-content', { method: 'POST', body: payload });
    renderWebsite(settings);
    message('website-message', 'Website published. Refresh the live site to see your changes.');
  } catch (error) {
    message('website-message', error.status === 401 ? 'Sign in again in another tab, then return here to publish.' : error.message, true);
  } finally {
    enabled.forEach(control => { control.disabled = false; });
  }
});

byId('show-website').addEventListener('click', () => {
  if (byId('website-panel').hidden || websiteForm.hidden) openWebsite();
});
byId('reload-website').addEventListener('click', openWebsite);

api('studio-auth').then(session => {
  if (session.signedIn && loginMode === 'sign-in') showStudio(session);
}).catch(error => message('login-message', error.message, true));
