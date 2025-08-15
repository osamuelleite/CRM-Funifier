// background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'crmLogin') {
    const { email, password, service } = request.data;
    // ...existing code...
    fetch(`${service}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        chrome.storage.local.set({ crmUser: data.user });
        sendResponse({ success: true, data: data.user });
      } else {
        sendResponse({ success: false, error: data.message });
      }
    })
    .catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true; // Importante para respostas assíncronas
  }

  // Injeção do Funifier.js usando scripting API
  if (request.action === 'injectFunifier') {
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      files: ['funifier.js']
    }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
});