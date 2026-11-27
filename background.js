const rule = {
  id: 1,
  priority: 1,
  action: {
    type: 'redirect',
    redirect: {
      regexSubstitution: '\\1'
    }
  },
  condition: {
    regexFilter: '^https://click\\.redditmail\\.com/CL0/(.+)$',
    resourceTypes: ['main_frame']
  }
};

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: [rule]
  });
});
