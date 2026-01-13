/* global chrome */
// Enhanced background.js with Complete Company Support Including Relay
console.log("🎯 Enhanced Autofill Background Script with Full Company Support + Relay Loaded");

// Track content script readiness
const contentScriptStatus = new Map();

// Badge updates for supported sites
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // Clear status when page loads
    contentScriptStatus.delete(tabId);
    
    if (tab.url.includes('vercel.com/careers')) {
      chrome.action.setBadgeText({ text: 'Vercel', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#000000' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('careers.confluent.io')) {
      chrome.action.setBadgeText({ text: 'Conf', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#0073e6' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('careers.qualcomm.com')) {
      chrome.action.setBadgeText({ text: 'QCom', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#d62d20' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('elevenlabs.io/careers')) {
      chrome.action.setBadgeText({ text: '11L', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#0066cc' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('linear.app/careers')) {
      chrome.action.setBadgeText({ text: 'Linear', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#5e6ad2' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('paypal.eightfold.ai') || tab.url.includes('eightfold.ai')) {
      chrome.action.setBadgeText({ text: 'PayPal', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#0070ba' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('ashbyhq.com') || tab.url.includes('jobs.ashbyhq.com')) {
      // Determine which company based on URL
      let badgeText = 'Ashby';
      let badgeColor = '#ff6600';
      
      if (tab.url.includes('jasper')) {
        badgeText = 'Jasper';
        badgeColor = '#6366f1';
      } else if (tab.url.includes('snowflake')) {
        badgeText = 'Snow';
        badgeColor = '#0ea5e9';
      } else if (tab.url.includes('replit')) {
        badgeText = 'Repl';
        badgeColor = '#f59e0b';
      } else if (tab.url.includes('docker')) {
        badgeText = 'Docker';
        badgeColor = '#2563eb';
      } else if (tab.url.includes('wistia')) {
        badgeText = 'Wistia';
        badgeColor = '#54D0FF';
      } else if (tab.url.includes('kraken.com')) {
        badgeText = 'Kraken';
        badgeColor = '#5b21b6';
      } else if (tab.url.includes('chainalysis')) {
        badgeText = 'Chain';
        badgeColor = '#059669';
      } else if (tab.url.includes('openai')) {
        badgeText = 'OpenAI';
        badgeColor = '#10a37f';
      } else if (tab.url.includes('cohere')) {
        badgeText = 'Cohere';
        badgeColor = '#39C5BB';
      } else if (tab.url.includes('ramp')) {
        badgeText = 'Ramp';
        badgeColor = '#8B5CF6';
      } else if (tab.url.includes('deel')) {
        badgeText = 'Deel';
        badgeColor = '#6366F1';
      } else if (tab.url.includes('render')) {
        badgeText = 'Render';
        badgeColor = '#ff6b6b';
      } else if (tab.url.includes('mux')) {
        badgeText = 'Mux';
        badgeColor = '#FF6B6B';
      } else if (tab.url.includes('hubstaff')) {
        badgeText = 'Hub';
        badgeColor = '#4A90E2';
      } else if (tab.url.includes('novo')) {
        badgeText = 'Novo';
        badgeColor = '#00D4AA';
      } else if (tab.url.includes('relayfi')) {
        badgeText = 'Relay';
        badgeColor = '#FF6B9D';
      } else if (tab.url.includes('ironclad') || tab.url.includes('ironcladhq')) {
        badgeText = 'Iron';
        badgeColor = '#4C1D95';
      } else if (tab.url.includes('craftdocs')) {
        badgeText = 'Craft';
        badgeColor = '#FF6B35';
      } else if (tab.url.includes('elevenlabs')) {
        badgeText = '11L';
        badgeColor = '#0066cc';
      }
      
      chrome.action.setBadgeText({ text: badgeText, tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: badgeColor });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('snowflake.com') || tab.url.includes('jobs.snowflake.com') || 
               tab.url.includes('careers.snowflake.com')) {
      chrome.action.setBadgeText({ text: 'Snow', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#0ea5e9' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('replit.com')) {
      chrome.action.setBadgeText({ text: 'Repl', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#f59e0b' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('kraken.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Kraken', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#5b21b6' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('chainalysis.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Chain', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#059669' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('openai.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'OpenAI', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#10a37f' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('cohere.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Cohere', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#39C5BB' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('ramp.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Ramp', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#8B5CF6' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('deel.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Deel', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#6366F1' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('wistia.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Wistia', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#54D0FF' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('mux.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Mux', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#FF6B6B' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('render.com') && tab.url.includes('careers')) {
      chrome.action.setBadgeText({ text: 'Render', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#ff6b6b' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else if (tab.url.includes('ashby_jid=') || tab.url.includes('ashby_job_id=') || 
               (tab.url.includes('job') && (tab.url.includes('application') || tab.url.includes('apply')))) {
      chrome.action.setBadgeText({ text: 'Job', tabId: tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#00cc66' });
      
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }, 3000);
    } else {
      chrome.action.setBadgeText({ text: '', tabId: tabId });
    }
  }
});

// Clean up when tabs close
chrome.tabs.onRemoved.addListener((tabId) => {
  contentScriptStatus.delete(tabId);
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Background received:', request.action);
  
  // Content script ready notifications
  if (request.action === 'contentScriptReady') {
    const tabId = sender.tab?.id;
    if (tabId) {
      contentScriptStatus.set(tabId, {
        ready: true,
        type: request.scriptType || 'unknown',
        timestamp: Date.now()
      });
      console.log(`✅ Content script ready: ${request.scriptType} on tab ${tabId}`);
    }
    sendResponse({ received: true });
    return;
  }
  
  // Enhanced error reporting
  if (request.action === 'reportError') {
    console.error('Content script error:', request.error);
    // Could send to analytics or error reporting service
    sendResponse({ received: true });
    return;
  }
  
  // Performance monitoring
  if (request.action === 'reportPerformance') {
    console.log('Performance metrics:', request.metrics);
    sendResponse({ received: true });
    return;
  }
  
  sendResponse({ received: true });
  return true;
});

// Context menu for right-click
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'fillForm',
    title: 'Auto Fill Application Form',
    contexts: ['page'],
    documentUrlPatterns: [
      '*://vercel.com/*',
      '*://*.vercel.com/*',
      '*://careers.qualcomm.com/*',
      '*://*.qualcomm.com/*',
      '*://*.elevenlabs.io/*', 
      '*://*.ashbyhq.com/*', 
      '*://*.jobs.ashbyhq.com/*',
      '*://*.snowflake.com/*',
      '*://jobs.snowflake.com/*',
      '*://careers.snowflake.com/*',
      '*://*.replit.com/*',
      '*://*.docker.com/*',
      '*://*.kraken.com/*',
      '*://*.chainalysis.com/*',
      '*://*.openai.com/*',
      '*://*.cohere.com/*',
      '*://*.ramp.com/*',
      '*://*.deel.com/*',
      '*://*.wistia.com/*',
      '*://*.mux.com/*',
      '*://*.render.com/*',
      '*://*.linear.app/*',
      '*://*.eightfold.ai/*',
      '*://paypal.eightfold.ai/*',
      '*://careers.confluent.io/*',
      '*://*.confluent.io/*',
      'https://*/*',
      'http://*/*'
    ]
  });
  
  // Debug context menu (remove in production)
  chrome.contextMenus.create({
    id: 'debugAutofill',
    title: '🔍 Debug Autofill Protection',
    contexts: ['page'],
    documentUrlPatterns: [
      '*://vercel.com/*',
      '*://*.vercel.com/*',
      '*://careers.qualcomm.com/*',
      '*://*.qualcomm.com/*',
      '*://*.elevenlabs.io/*', 
      '*://*.ashbyhq.com/*', 
      '*://*.jobs.ashbyhq.com/*',
      '*://*.snowflake.com/*',
      '*://jobs.snowflake.com/*',
      '*://careers.snowflake.com/*',
      '*://*.replit.com/*',
      '*://*.docker.com/*',
      '*://*.kraken.com/*',
      '*://*.chainalysis.com/*',
      '*://*.openai.com/*',
      '*://*.cohere.com/*',
      '*://*.ramp.com/*',
      '*://*.deel.com/*',
      '*://*.wistia.com/*',
      '*://*.mux.com/*',
      '*://*.render.com/*',
      '*://*.linear.app/*',
      '*://*.eightfold.ai/*',
      '*://paypal.eightfold.ai/*',
      '*://careers.confluent.io/*',
      '*://*.confluent.io/*',
      'https://*/*',
      'http://*/*'
    ]
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'fillForm') {
    chrome.storage.local.get(['autofillData', 'resumeFileData'], (result) => {
      if (result.autofillData) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'fillForm',
          data: result.autofillData,
          includeFileUpload: true
        }).catch(error => {
          console.log('Context menu failed:', error);
          chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icon.png',
            title: 'AutoFill Assistant',
            message: 'Could not fill form. Please refresh and try again.'
          });
        });
      } else {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icon.png',
          title: 'AutoFill Assistant',
          message: 'Please set up your information first.'
        });
      }
    });
  }
  
  if (info.menuItemId === 'debugAutofill') {
    chrome.tabs.sendMessage(tab.id, {
      action: 'debugAutofillProtection'
    }).catch(error => {
      console.log('Debug context menu failed:', error);
    });
  }
});

// Keyboard shortcut support (if you have commands in manifest.json)
chrome.commands?.onCommand?.addListener?.((command) => {
  if (command === 'fill-form') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (tab && (tab.url.includes('vercel.com/careers') ||
                  tab.url.includes('careers.qualcomm.com') ||
                  tab.url.includes('qualcomm.com') ||
                  tab.url.includes('elevenlabs.io') || 
                  tab.url.includes('ashbyhq.com') || 
                  tab.url.includes('jobs.ashbyhq.com') ||
                  tab.url.includes('snowflake.com') ||
                  tab.url.includes('jobs.snowflake.com') ||
                  tab.url.includes('careers.snowflake.com') ||
                  tab.url.includes('replit.com') ||
                  tab.url.includes('docker.com') ||
                  tab.url.includes('kraken.com') ||
                  tab.url.includes('chainalysis.com') ||
                  tab.url.includes('openai.com') ||
                  tab.url.includes('cohere.com') ||
                  tab.url.includes('ramp.com') ||
                  tab.url.includes('deel.com') ||
                  tab.url.includes('wistia.com') ||
                  tab.url.includes('mux.com') ||
                  tab.url.includes('render.com') ||
                  tab.url.includes('linear.app') ||
                  tab.url.includes('ironclad') ||
                  tab.url.includes('ironcladhq') ||
                  tab.url.includes('craftdocs') ||
                  tab.url.includes('hubstaff') ||
                  tab.url.includes('novo') ||
                  tab.url.includes('relayfi') ||
                  tab.url.includes('paypal.eightfold.ai') ||
                  tab.url.includes('eightfold.ai') ||
                  tab.url.includes('careers.confluent.io') ||
                  tab.url.includes('confluent.io') ||
                  tab.url.includes('ashby_jid=') ||
                  tab.url.includes('ashby_job_id=') ||
                  tab.url.includes('job') ||
                  tab.url.includes('career'))) {
        
        chrome.storage.local.get(['autofillData', 'resumeFileData'], (result) => {
          if (result.autofillData) {
            chrome.tabs.sendMessage(tab.id, {
              action: 'fillForm',
              data: result.autofillData,
              includeFileUpload: true
            }).catch(error => {
              console.log('Keyboard shortcut message failed:', error);
            });
          }
        });
      }
    });
  }
});

// Enhanced storage monitoring for debugging
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local') {
    for (let [key, { oldValue, newValue }] of Object.entries(changes)) {
      if (key === 'resumeFileData') {
        console.log('🔄 Resume data updated:', {
          oldName: oldValue?.name,
          newName: newValue?.name,
          oldId: oldValue?.uniqueId,
          newId: newValue?.uniqueId
        });
      } else if (key === 'autofillData') {
        console.log('🔄 Autofill data updated');
      }
    }
  }
});

// Keep service worker alive (for Manifest V3)
if (chrome.runtime.getManifest().manifest_version === 3) {
  // Set up periodic keep-alive
  setInterval(() => {
    chrome.storage.local.get('keepAlive', () => {
      // This operation keeps the service worker alive
    });
  }, 20000);
}

// Extension installation/update handling
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('✅ AutoFill Assistant Extension with Full Company Support + Relay installed');
  } else if (details.reason === 'update') {
    console.log('🔄 Extension updated to version', chrome.runtime.getManifest().version);
    
    // Clear any cached content script status on update
    contentScriptStatus.clear();
  }
});

// Tab activation handling - refresh content script status
chrome.tabs.onActivated.addListener((activeInfo) => {
  // Could use this to refresh content script status when switching tabs
  console.log('Tab activated:', activeInfo.tabId);
});

console.log('🚀 Enhanced background script with Full Company Support (including Relay) loaded successfully');