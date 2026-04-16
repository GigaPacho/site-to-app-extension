// background.js
chrome.runtime.onMessage.addListener(function (msg, sender) {
  if (msg.type === 'INSTALL_PROMPT_READY' && sender.tab) {
    chrome.action.setBadgeText({ text: '↓', tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#7cffd4', tabId: sender.tab.id });
  }
  if (msg.type === 'APP_INSTALLED' && sender.tab) {
    chrome.action.setBadgeText({ text: '✓', tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#7cffd4', tabId: sender.tab.id });
    setTimeout(() => chrome.action.setBadgeText({ text: '', tabId: sender.tab.id }), 3000);
  }
});
chrome.runtime.onInstalled.addListener(() => console.log('Site to App v6 installed.'));
