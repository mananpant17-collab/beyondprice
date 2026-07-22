import { initLayout } from '../layout.js';
import { showToast } from '../utils.js';
import { saveSettings, getSettings, FREE_DATA_APIS } from '../config.js';

function renderApiList() {
  const el = document.getElementById('apiList');
  if (!el) return;
  el.innerHTML = Object.entries(FREE_DATA_APIS)
    .map(([k, v]) => `<li><b>${k}</b> — ${v}</li>`)
    .join('');
}

function loadForm() {
  const s = getSettings();
  document.getElementById('fmpKey').value = s.fmpApiKey || '';
  document.getElementById('geminiKey').value = s.geminiApiKey || '';
  document.getElementById('groqKey').value = s.groqApiKey || '';
  document.getElementById('finnhubKey').value = s.finnhubApiKey || '';
  document.getElementById('defaultSheet').value = s.defaultSheetUrl || '';
}

function saveForm() {
  saveSettings({
    fmpApiKey: document.getElementById('fmpKey').value.trim(),
    geminiApiKey: document.getElementById('geminiKey').value.trim(),
    groqApiKey: document.getElementById('groqKey').value.trim(),
    finnhubApiKey: document.getElementById('finnhubKey').value.trim(),
    defaultSheetUrl: document.getElementById('defaultSheet').value.trim(),
  });
  showToast('Settings saved locally');
}

initLayout('settings');
renderApiList();
loadForm();
document.getElementById('btnSaveSettings')?.addEventListener('click', saveForm);
