const state = {
  assessment: JSON.parse(localStorage.getItem('lifelink-assessment') || 'null'),
  location: null,
  locationRequested: false
};

const views = [...document.querySelectorAll('[data-view]')];
const navItems = [...document.querySelectorAll('.nav-item')];
const assessmentForm = document.querySelector('#assessment-form');

function showView(route) {
  const targetRoute = route === 'accident' ? 'assessment' : route;
  const target = document.querySelector(`[data-view="${targetRoute}"]`) || document.querySelector('[data-view="home"]');
  views.forEach((view) => view.classList.toggle('active', view === target));
  navItems.forEach((item) => item.classList.toggle('active', item.dataset.route === route));
  document.querySelector('#app-main').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (target.dataset.view === 'summary') updateSummary();
  if (target.dataset.view === 'recommendation') updateRecommendation();
}

document.addEventListener('click', (event) => {
  const routeTarget = event.target.closest('[data-route]');
  if (!routeTarget) return;
  event.preventDefault();
  showView(routeTarget.dataset.route);
});

const mapSearch = document.querySelector('#hospital-search');
const mapDirections = document.querySelector('#hospital-directions');

function updateMapLinks(latitude, longitude) {
  const query = `hospitals near ${latitude},${longitude}`;
  const searchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  mapSearch.href = searchUrl;
  mapDirections.href = searchUrl;
}

function requestLocation(onSuccess, onError) {
  state.locationRequested = true;
  const status = document.querySelector('#location-state');
  const title = document.querySelector('#location-title');
  const message = document.querySelector('#location-message');
  const locateButton = document.querySelector('#locate-button');
  status.textContent = 'Checking';
  title.textContent = 'Requesting approximate location';
  message.textContent = 'Your browser will ask once for permission. LifeLink does not continuously track you.';
  locateButton.disabled = true;
  if (!navigator.geolocation) {
    showLocationFallback('Location is unavailable in this browser.');
    if (onError) onError();
    return;
  }
  navigator.geolocation.getCurrentPosition((position) => {
    const { latitude, longitude } = position.coords;
    state.location = { latitude, longitude };
    updateMapLinks(latitude, longitude);
    status.textContent = 'Location ready';
    title.textContent = 'Hospitals near your location';
    message.textContent = 'No live place data is connected, so use the map search to view current names, addresses, phone numbers, and directions.';
    mapDirections.hidden = false;
    locateButton.disabled = false;
    locateButton.textContent = 'Refresh location';
    updateReportLocation();
    if (onSuccess) onSuccess();
  }, () => {
    showLocationFallback('Location permission was denied or unavailable.');
    if (onError) onError();
  });
}

function showLocationFallback(reason) {
  document.querySelector('#location-state').textContent = 'Map search';
  document.querySelector('#location-title').textContent = 'Search hospitals on a map';
  document.querySelector('#location-message').textContent = `${reason} Open the map search to find current hospitals, addresses, phone numbers, and directions yourself.`;
  document.querySelector('#locate-button').disabled = false;
  document.querySelector('#locate-button').textContent = 'Try location again';
}

document.querySelector('#locate-button').addEventListener('click', requestLocation);

function getFormData() {
  const formData = new FormData(assessmentForm);
  return {
    conscious: formData.get('conscious') || 'Not recorded',
    breathing: formData.get('breathing') || 'Not recorded',
    bleeding: formData.get('bleeding') || 'Not recorded',
    event: formData.get('event') || 'Not sure / unknown',
    danger: formData.get('danger') || 'Not recorded'
  };
}

function recommendationFor(data) {
  const incident = data.event === 'Not sure / unknown' ? 'the incident' : data.event.toLowerCase();
  const sharedAvoid = ['Do not diagnose or give food, drink, or medication.', 'Do not move the person unless staying puts them in immediate danger.'];
  const sharedMonitor = ['Keep checking for changes in response and breathing.', 'Tell emergency professionals exactly what you observed and when.'];
  if (data.danger === 'Yes') return {
    priority: 'Critical', title: 'Protect yourself first', copy: `The scene may be unsafe around ${incident}. Get clear and call for professional help from a safe place.`,
    next: ['Move away from traffic, fire, electricity, violence, or other visible danger.', `Call 112 from a safe location and describe the danger, location, and ${incident}.`, 'Follow the dispatcher’s instructions; only approach when they say it is safe.'],
    avoid: ['Do not enter or return to an unsafe scene, even to help.', 'Do not move the person while the hazard remains.', ...sharedAvoid],
    monitor: ['From a safe position, note whether the person responds or breathes normally.', 'Watch for changing hazards and tell the dispatcher immediately.']
  };
  if (data.breathing === 'No' || data.conscious === 'No') return {
    priority: 'Critical', title: 'Call 112 and follow instructions', copy: `The person is not responding normally or breathing normally after ${incident}. Treat this as an emergency without trying to identify a cause.`,
    next: ['Call 112 now, put the phone on speaker, and clearly share your location.', 'Follow the dispatcher’s instructions for checking and helping the person.', 'Ask someone nearby to meet responders and keep the area clear.'],
    avoid: ['Do not leave the person alone unless you must get help.', 'Do not give anything by mouth or attempt a procedure you are not trained to perform.', ...sharedAvoid],
    monitor: ['Keep observing response and breathing and report any change to the dispatcher.', 'If the dispatcher gives instructions, continue until professional help takes over.']
  };
  if (data.bleeding === 'Yes') return {
    priority: 'Urgent', title: 'Call 112 and control bleeding', copy: `Severe bleeding has been reported after ${incident}. Get professional help while giving only safe, basic assistance.`,
    next: ['Call 112 and tell them where the bleeding is and how severe it appears.', 'If the scene is safe, use gloves or a clean cloth and apply firm, direct pressure.', 'Keep the person still and reassure them while waiting for responders.'],
    avoid: ['Do not remove an embedded object or lift the first dressing to check the wound.', 'Do not use a tourniquet unless directed by emergency professionals or trained to do so.', ...sharedAvoid],
    monitor: ['Watch response, breathing, skin colour, and whether bleeding increases.', 'Keep pressure in place and update the dispatcher if the person worsens.']
  };
  if (data.conscious === 'Unsure' || data.breathing === 'Unsure' || data.bleeding === 'Unsure') return {
    priority: 'Urgent', title: 'Check again and call for help', copy: `Some observations are uncertain after ${incident}. Ask emergency professionals for guidance rather than guessing.`,
    next: ['Call 112 if you cannot quickly confirm normal response and breathing.', 'Speak calmly, check whether the person responds, and observe their breathing.', 'Keep the person comfortable and stay with them if the scene is safe.'],
    avoid: ['Do not assume the person is fine because the signs are unclear.', 'Do not move them or give food, drink, or medication without professional guidance.', ...sharedAvoid],
    monitor: sharedMonitor
  };
  const incidentGuidance = {
    'A fall or injury': 'Support the person in the position found and look for pain or worsening symptoms without moving them.',
    'A road incident': 'Keep away from traffic, make the area visible to responders, and do not move anyone unless there is immediate danger.',
    'A sudden illness': 'Keep the person comfortable, note when changes began, and share their observations with emergency professionals.',
    'A burn or poisoning': 'Move away from the source if safe, avoid contact with any substance, and tell 112 what may be involved.',
    'Not sure / unknown': 'Stay nearby if safe, gather clear observations, and share what you know with emergency professionals.'
  };
  return {
    priority: 'Lower Urgency', title: 'Stay with them and monitor', copy: `The person is currently reported as conscious and breathing normally after ${incident}. This is not a diagnosis; continue watching for change.`,
    next: ['Keep the scene safe and contact appropriate help if the person needs care.', incidentGuidance[data.event] || incidentGuidance['Not sure / unknown'], 'Call 112 immediately if response, breathing, or bleeding changes.'],
    avoid: ['Do not leave them alone if their condition may change.', ...sharedAvoid],
    monitor: ['Keep checking response, breathing, pain, and bleeding.', 'Note the incident type and any changes so you can brief responders.']
  };
}

function priorityFor(data) {
  return recommendationFor(data).priority;
}

assessmentForm.addEventListener('submit', (event) => {
  event.preventDefault();
  state.assessment = { ...getFormData(), savedAt: new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) };
  localStorage.setItem('lifelink-assessment', JSON.stringify(state.assessment));
  updateRecommendation();
  showView('recommendation');
});

function updateRecommendation() {
  if (!state.assessment) return;
  const recommendation = recommendationFor(state.assessment);
  document.querySelector('#recommendation-priority').textContent = recommendation.priority;
  document.querySelector('#recommendation-action').textContent = recommendation.title;
  document.querySelector('#recommendation-copy').textContent = recommendation.copy;
  ['next', 'avoid', 'monitor'].forEach((section) => {
    document.querySelector(`#recommendation-${section}`).innerHTML = recommendation[section].map((item) => `<li>${item}</li>`).join('');
  });
}

function updateSummary() {
  const summary = state.assessment;
  const condition = document.querySelector('#summary-condition');
  const action = document.querySelector('#summary-action');
  const time = document.querySelector('#summary-time');
  if (!summary) return;
  const recommendation = recommendationFor(summary);
  condition.textContent = `${recommendation.priority} · Conscious: ${summary.conscious} · Breathing: ${summary.breathing}`;
  document.querySelector('#report-incident').textContent = summary.event;
  document.querySelector('#report-conscious').textContent = summary.conscious;
  document.querySelector('#report-breathing').textContent = summary.breathing;
  document.querySelector('#report-bleeding').textContent = summary.bleeding;
  document.querySelector('#report-danger').textContent = summary.danger;
  action.textContent = recommendation.next.join(' ');
  time.textContent = summary.savedAt;
  updateReportLocation();
}

function updateReportLocation() {
  const location = document.querySelector('#report-location');
  if (!location) return;
  location.textContent = state.location ? `${state.location.latitude.toFixed(4)}, ${state.location.longitude.toFixed(4)} (approx.)` : 'Not shared';
}

function reportText(includeLocation = true) {
  const summary = state.assessment;
  const recommendation = summary ? recommendationFor(summary) : null;
  if (!summary) return 'LifeLink Emergency Report\nNo assessment recorded.';
  const location = includeLocation && state.location ? `${state.location.latitude.toFixed(4)}, ${state.location.longitude.toFixed(4)} (approx.)` : 'Not shared';
  return `LifeLink Emergency Report\nDate and time: ${summary.savedAt}\nIncident type: ${summary.event}\nConsciousness: ${summary.conscious}\nBreathing: ${summary.breathing}\nSevere bleeding: ${summary.bleeding}\nNearby danger: ${summary.danger}\nPriority: ${recommendation.priority}\nApproximate location: ${location}\nKey recommended actions: ${recommendation.next.join(' ')}\n\nLifeLink prepares information for the user to share. It does not send information directly to hospitals or ambulance services.`;
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove('visible'), 2200);
}

document.querySelector('#share-button').addEventListener('click', async () => {
  const text = reportText();
  const status = document.querySelector('#share-status');
  try {
    if (navigator.share) await navigator.share({ title: 'LifeLink Emergency Report', text });
    else throw new Error('Share unavailable');
    status.textContent = 'Emergency report ready to share.';
  } catch (error) {
    if (error.name === 'AbortError') return;
    try { await navigator.clipboard.writeText(text); status.textContent = 'Emergency report copied to clipboard.'; showToast('Copied'); }
    catch { status.textContent = 'Sharing is unavailable on this device.'; }
  }
});

document.querySelector('#copy-report').addEventListener('click', async () => {
  const status = document.querySelector('#share-status');
  try { await navigator.clipboard.writeText(reportText()); status.textContent = 'Emergency report copied to clipboard.'; showToast('Copied'); }
  catch { status.textContent = 'Copy is unavailable on this device.'; }
});

document.querySelector('#share-location').addEventListener('click', async () => {
  const status = document.querySelector('#share-status');
  const shareLocation = () => {
    const { latitude, longitude } = state.location;
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
    const text = `LifeLink approximate location: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}\nMap: ${mapUrl}`;
    if (navigator.share) return navigator.share({ title: 'LifeLink Approximate Location', text });
    return navigator.clipboard.writeText(text).then(() => { status.textContent = 'Approximate location copied to clipboard.'; });
  };
  if (state.location) {
    try { await shareLocation(); status.textContent = 'Approximate location ready to share.'; }
    catch { status.textContent = 'Location sharing is unavailable on this device.'; }
    return;
  }
  requestLocation(async () => {
    try { await shareLocation(); status.textContent = 'Approximate location ready to share.'; }
    catch { status.textContent = 'Location sharing is unavailable on this device.'; }
  }, () => { status.textContent = 'Location permission is needed before sharing.'; });
});

let deferredInstallPrompt;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const installButton = document.createElement('button');
  installButton.className = 'status-pill';
  installButton.id = 'install-button';
  installButton.type = 'button';
  installButton.textContent = 'Install LifeLink';
  document.querySelector('.topbar').append(installButton);
  installButton.addEventListener('click', async () => {
    installButton.disabled = true;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.remove();
  }, { once: true });
});

window.addEventListener('appinstalled', () => {
  document.querySelector('#install-button')?.remove();
  deferredInstallPrompt = null;
});

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(() => {}));
