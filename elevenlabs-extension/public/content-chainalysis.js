/* global chrome */
// content-chainalysis.js - Chainalysis Specific Content Script for Ashby Forms (COMPLETE VERSION)

// Prevent multiple loads more aggressively
if (window.chainalysisScriptLoaded) {
  console.log("🔄 Chainalysis script already loaded, skipping...");
} else {
  window.chainalysisScriptLoaded = true;
  
  // Mark as loaded immediately
  if (typeof window.chainalysisAutofillLoaded === 'undefined') {
    window.chainalysisAutofillLoaded = true;
  }

  console.log("🎯 Chainalysis Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class (same as Kraken/Replit)
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Chainalysis');

      // Wait for DOM to be ready
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          this.applyProtection();
        });
      } else {
        this.applyProtection();
      }
    }

    applyProtection() {
      document.querySelectorAll('form').forEach(form => {
        form.setAttribute('autocomplete', 'off');
        form.setAttribute('novalidate', 'true');
      });

      try {
        const style = document.createElement('style');
        style.textContent = `
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus,
          input:-webkit-autofill:active {
            -webkit-box-shadow: 0 0 0 30px white inset !important;
            -webkit-text-fill-color: black !important;
            transition: background-color 5000s ease-in-out 0s !important;
            background: white !important;
          }
          
          input[data-lpignore="true"],
          input[data-extension-filling="true"] {
            background: white !important;
            background-color: white !important;
          }
          
          input::-webkit-contacts-auto-fill-button,
          input::-webkit-credentials-auto-fill-button {
            visibility: hidden;
            display: none !important;
            pointer-events: none;
            height: 0;
            width: 0;
            margin: 0;
          }
        `;
        document.head.appendChild(style);
        console.log('🎨 Added SUPER anti-autofill CSS for Chainalysis');
      } catch (error) {
        console.warn('Failed to add anti-autofill CSS:', error);
      }

      this.startContinuousMonitoring();
    }

    startContinuousMonitoring() {
      if (this.monitorInterval) return;
      
      this.monitorInterval = setInterval(() => {
        document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea').forEach(input => {
          if (!input.hasAttribute('data-lpignore')) {
            input.setAttribute('data-lpignore', 'true');
          }
          if (!input.hasAttribute('autocomplete')) {
            input.setAttribute('autocomplete', 'new-password');
          }
        });
      }, 2000);
    }

    async fillFieldWithProtection(field, value) {
      if (!field) return false;

      try {
        console.log(`🔒 AGGRESSIVELY disabling autofill for: ${field.name || field.id || 'unnamed'}`);

        const originalAttributes = {
          autocomplete: field.getAttribute('autocomplete'),
          name: field.getAttribute('name'),
          id: field.getAttribute('id')
        };

        field.setAttribute('autocomplete', 'new-password');
        field.setAttribute('data-lpignore', 'true');
        field.setAttribute('data-extension-filling', 'true');

        const randomSuffix = Math.random().toString(36).substring(7);
        const originalName = field.name;
        const originalId = field.id;
        
        if (field.name) field.name = `temp_${randomSuffix}`;
        if (field.id) field.id = `temp_${randomSuffix}`;

        field.focus();
        field.click();
        
        field.value = '';
        field.select();
        
        try {
          document.execCommand('selectAll', false, null);
          document.execCommand('delete', false, null);
        } catch (e) {
          // execCommand might not be available
        }
        
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor && descriptor.set) {
          descriptor.set.call(field, value);
        } else {
          field.value = value;
        }

        const events = [
          new Event('focusin', { bubbles: true }),
          new Event('input', { bubbles: true, inputType: 'insertText' }),
          new Event('change', { bubbles: true }),
          new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }),
          new KeyboardEvent('keyup', { bubbles: true, key: 'Tab' }),
          new Event('blur', { bubbles: true }),
          new Event('focusout', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            field.dispatchEvent(event);
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });

        await new Promise(r => setTimeout(r, 300));

        // Restore original attributes
        setTimeout(() => {
          if (originalName) field.name = originalName;
          if (originalId) field.id = originalId;
          if (originalAttributes.autocomplete) {
            field.setAttribute('autocomplete', originalAttributes.autocomplete);
          } else {
            field.removeAttribute('autocomplete');
          }
          field.removeAttribute('data-extension-filling');
        }, 2000);

        return field.value === value;

      } catch (error) {
        console.error('❌ Error in protected fill:', error);
        return false;
      }
    }

    destroy() {
      if (this.monitorInterval) {
        clearInterval(this.monitorInterval);
        this.monitorInterval = null;
      }
      this.isActive = false;
      console.log('🧹 AutofillBlocker destroyed');
    }
  }

  class ChainalysisFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.coverLetterFileData = null;
      this.companyConfig = null;
      this.observer = null;
      this.isReady = false;
      this.isCurrentlyFilling = false;
      this.initializationAttempts = 0;
      this.maxInitializationAttempts = 5;
      
      // Initialize AutofillBlocker
      this.autofillBlocker = new AutofillBlocker();
      this.autofillBlocker.initializeGlobalProtection();
      
      // Start initialization with retry logic
      this.initializeWithRetry();
    }

    async initializeWithRetry() {
      this.initializationAttempts++;
      console.log(`🔄 Chainalysis initialization attempt ${this.initializationAttempts}/${this.maxInitializationAttempts}`);
      
      try {
        await this.initialize();
        console.log("✅ Chainalysis form filler initialized successfully");
        return;
      } catch (error) {
        console.error(`❌ Chainalysis initialization attempt ${this.initializationAttempts} failed:`, error);
        
        if (this.initializationAttempts < this.maxInitializationAttempts) {
          const delay = Math.min(1000 * Math.pow(2, this.initializationAttempts - 1), 5000);
          console.log(`⏳ Retrying Chainalysis initialization in ${delay}ms...`);
          setTimeout(() => this.initializeWithRetry(), delay);
        } else {
          console.error("💥 Chainalysis initialization failed after all attempts");
          // Still try to set up message handlers as a fallback
          try {
            this.setupMessageHandlers();
          } catch (fallbackError) {
            console.error("❌ Even fallback initialization failed:", fallbackError);
          }
        }
      }
    }

    async initialize() {
      await this.loadCompanyConfig();
      await this.loadAutofillData();
      this.setupMessageHandlers();
      this.isReady = true;
      
      // Report ready to background script
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'chainalysis',
            url: window.location.href
          });
        }
      } catch (error) {
        console.warn("Could not report ready to background script:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
          const response = await fetch(chrome.runtime.getURL('company-config.json'));
          this.companyConfig = await response.json();
          console.log("📋 Loaded company config for Chainalysis");
        } else {
          throw new Error("Chrome API not available");
        }
      } catch (error) {
        console.warn("Could not load company config, using fallback:", error);
        this.companyConfig = { 
          companies: { 
            chainalysis: { 
              name: "Chainalysis",
              ashbyPatterns: ["jobs.ashbyhq.com/chainalysis-careers", "jobs.ashbyhq.com/chainalysis"]
            } 
          } 
        };
      }
    }

    setupMessageHandlers() {
      // Remove existing handler if it exists
      if (window.chainalysisMessageHandler) {
        try {
          chrome.runtime.onMessage.removeListener(window.chainalysisMessageHandler);
        } catch (error) {
          console.warn("Could not remove existing message handler:", error);
        }
      }

      // Create new handler
      window.chainalysisMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Chainalysis: Message received:", request.action, "Ready:", this.isReady);

        try {
          if (request.action === 'ping') {
            sendResponse({ 
              pong: true, 
              ready: this.isReady, 
              type: 'chainalysis',
              url: window.location.href,
              timestamp: Date.now()
            });
            return;
          }

          if (request.action === 'forceDataRefresh') {
            console.log("🔄 FORCE refreshing ALL data from storage...");
            this.autofillData = null;
            this.resumeFileData = null;
            this.coverLetterFileData = null;
            
            this.loadAutofillData()
              .then(() => {
                console.log("✅ All data force refreshed successfully");
                sendResponse({ 
                  success: true, 
                  message: "All data force refreshed",
                  resumeName: this.resumeFileData?.name,
                  resumeId: this.resumeFileData?.uniqueId,
                  coverLetterName: this.coverLetterFileData?.name
                });
              })
              .catch(error => {
                console.error("❌ Failed to force refresh data:", error);
                sendResponse({ success: false, error: error.message });
              });
            return true;
          }

          if (request.action === 'fillForm') {
            // Check if we're actually on a Chainalysis page
            const isChainalysisPage = this.isOnChainalysisPage();
            
            if (!isChainalysisPage) {
              console.log("📋 Not on Chainalysis page, skipping");
              sendResponse({ 
                success: false, 
                message: "Not on Chainalysis page",
                skip: true,
                currentUrl: window.location.href
              });
              return;
            }
            
            if (!this.isReady) {
              console.log("⏳ Chainalysis script not ready yet");
              sendResponse({ 
                success: false, 
                error: "Script not ready",
                ready: false
              });
              return;
            }
            
            console.log("📩 Chainalysis: Processing fill request");
            
            // Use timeout to prevent hanging
            const fillTimeout = setTimeout(() => {
              console.error("⏰ Fill operation timed out");
              sendResponse({ 
                success: false, 
                error: "Fill operation timed out",
                filledCount: 0,
                fileUploaded: false
              });
            }, 30000); // 30 second timeout
            
            this.loadAutofillData()
              .then(() => {
                console.log("✅ Chainalysis: Fresh data loaded, proceeding with fill");
                return this.fillForm(request.data, request.includeFileUpload || false);
              })
              .then(result => {
                clearTimeout(fillTimeout);
                console.log("📤 Chainalysis: Sending result back:", result);
                sendResponse(result);
              })
              .catch(error => {
                clearTimeout(fillTimeout);
                console.error("❌ Chainalysis: Error processing fill request:", error);
                sendResponse({ 
                  success: false, 
                  error: error.message,
                  filledCount: 0,
                  fileUploaded: false
                });
              });
            
            return true; // Keep message channel open for async response
          }

          // Default response for unknown actions
          sendResponse({ success: false, error: "Unknown action" });
          return false;
          
        } catch (error) {
          console.error("❌ Error in message handler:", error);
          sendResponse({ success: false, error: error.message });
          return false;
        }
      };

      // Add the message listener
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
          chrome.runtime.onMessage.addListener(window.chainalysisMessageHandler);
          console.log("✅ Chainalysis message handler registered");
        } else {
          console.warn("⚠️ Chrome runtime API not available for message handling");
        }
      } catch (error) {
        console.error("❌ Failed to register message handler:", error);
      }
    }

    isOnChainalysisPage() {
      const url = window.location.href.toLowerCase();
      const chainalysisPatterns = [
        'jobs.ashbyhq.com/chainalysis',
        'chainalysis-careers',
        'chainalysis.com/careers'
      ];
      
      const isMatch = chainalysisPatterns.some(pattern => url.includes(pattern));
      console.log(`🔍 Checking if on Chainalysis page: ${url} -> ${isMatch}`);
      return isMatch;
    }

    async loadAutofillData() {
      return new Promise((resolve, reject) => {
        try {
          if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
              }
              
              this.autofillData = result.autofillData || {};
              this.resumeFileData = result.resumeFileData || null;
              this.coverLetterFileData = result.coverLetterFileData || null;
              
              console.log("📊 Chainalysis: Loaded data:", {
                hasAutofillData: !!this.autofillData,
                hasResume: !!this.resumeFileData,
                hasCoverLetter: !!this.coverLetterFileData,
                availableFields: Object.keys(this.autofillData)
              });
              
              resolve();
            });
          } else {
            reject(new Error("Chrome storage API not available"));
          }
        } catch (error) {
          reject(error);
        }
      });
    }

    async fillForm(data = null, includeFileUpload = false) {
      if (this.isCurrentlyFilling) {
        console.log("🔄 Fill already in progress, skipping");
        return { success: false, error: "Fill already in progress" };
      }
      
      this.isCurrentlyFilling = true;
      console.group("🚀 Chainalysis Form Fill Starting");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Chainalysis form with RESUME-FIRST strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Upload files FIRST to trigger Ashby's autofill
        if (includeFileUpload) {
          console.log("📄 STEP 1: Uploading files FIRST to let Ashby autofill...");
          const fileResults = await this.handleFileUploads();
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
          
          if (fileUploaded) {
            console.log("⏳ Waiting for Chainalysis/Ashby resume parsing to complete...");
            await new Promise(r => setTimeout(r, 5000)); // Wait longer for autofill
          }
        }
        
        // ⭐ STEP 2: Now fill/override with OUR data
        console.log("📝 STEP 2: Filling with our data to override Ashby's autofill...");
        
        const fieldOrder = [
          'name', 'preferredFirstName', 'preferredLastName', 'preferredPronouns',
          'email', 'phoneNumber', 'linkedinLink',
          'workEligible', 'visaSponsorship', 'previousChainalysisEmployee'
        ];
        
        for (const fieldType of fieldOrder) {
          const value = this.autofillData[fieldType];
          if (!value) {
            console.log(`⏩ Skipping ${fieldType} (no value)`);
            continue;
          }
          
          console.log(`🔍 Looking for ${fieldType} field with value: "${value}"`);
          
          const field = this.findFieldByPurpose(fieldType);
          if (field) {
            // Check if field was auto-filled by Ashby
            const currentValue = field.value || '';
            if (currentValue && currentValue !== value && field.tagName) {
              console.log(`🔄 Overriding Ashby autofill: "${currentValue}" → "${value}"`);
            }
            
            console.log(`✅ Found ${fieldType} field:`, {
              tagName: field.tagName || 'CustomElement',
              id: field.id,
              name: field.name,
              type: field.type,
              currentValue: currentValue
            });
            
            const success = await this.fillField(field, value, fieldType);
            if (success) {
              filledCount++;
              results[fieldType] = 'success';
              console.log(`✅ Successfully filled ${fieldType}`);
            } else {
              results[fieldType] = 'failed';
              console.warn(`⚠️ Failed to fill ${fieldType}`);
            }
            
            await new Promise(r => setTimeout(r, 500));
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "Chainalysis",
          strategy: "resume-first"
        };
        
        console.log("🎉 Chainalysis fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Chainalysis fill error:", error);
        console.groupEnd();
        
        return {
          success: false,
          error: error.message,
          filledCount: 0,
          fileUploaded: false
        };
      } finally {
        this.isCurrentlyFilling = false;
      }
    }

    async waitForForm(timeout = 15000) {
      console.log("⏳ Waiting for Chainalysis form to load...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 3) {
          console.log(`✅ Form ready with ${visibleInputs.length} visible fields`);
          return true;
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ Form wait timeout");
      return false;
    }

    findFieldByPurpose(purpose) {
      console.log(`🔍 Looking for ${purpose} field...`);
      
      const strategies = {
        name: [
          () => this.findByLabel(['name', 'full name', 'legal name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'full_name', 'fullname'])
        ],
        
        preferredFirstName: [
          () => this.findByLabel(['preferred first name', 'first name preferred']),
          () => this.findByPlaceholder(['preferred first', 'first name']),
          () => this.findByName(['preferredFirstName', 'preferred_first_name', 'firstName'])
        ],
        
        preferredLastName: [
          () => this.findByLabel(['preferred last name', 'last name preferred']),
          () => this.findByPlaceholder(['preferred last', 'last name']),
          () => this.findByName(['preferredLastName', 'preferred_last_name', 'lastName'])
        ],
        
        preferredPronouns: [
          () => this.findByLabel(['preferred pronouns', 'pronouns']),
          () => this.findByPlaceholder(['pronouns', 'she/her', 'he/him']),
          () => this.findByName(['preferredPronouns', 'preferred_pronouns', 'pronouns'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email', 'e-mail', 'email address']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phoneNumber: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone', 'telephone', 'phone number']),
          () => this.findByPlaceholder(['phone', '+1']),
          () => this.findByName(['phone', 'phone_number', 'telephone'])
        ],
        
        linkedinLink: [
          () => this.findByLabel(['linkedin', 'linkedin profile', 'linkedin url']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'linkedin_profile'])
        ],
        
        workEligible: [
          () => this.findCustomButtonGroupByLabel(['legally authorized to work', 'authorized to work for any employer']),
          () => this.findAshbyRadioGroupByLabel(['legally authorized to work', 'authorized to work for any employer']),
          () => this.findCustomButtonGroupByText(['legally authorized to work for any employer in the united states'])
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['require sponsorship', 'sponsorship to maintain', 'future require sponsorship']),
          () => this.findAshbyRadioGroupByLabel(['require sponsorship', 'sponsorship to maintain', 'future require sponsorship']),
          () => this.findCustomButtonGroupByText(['will you now or in the future require sponsorship to maintain that work authorization'])
        ],
        
        previousChainalysisEmployee: [
          () => this.findCustomButtonGroupByLabel(['previously employed by chainalysis', 'employed by chainalysis']),
          () => this.findAshbyRadioGroupByLabel(['previously employed by chainalysis', 'employed by chainalysis']),
          () => this.findCustomButtonGroupByText(['have you been previously employed by chainalysis as an intern'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Special handling for custom elements
            if (field && (field.type === 'customButtons' || field.type === 'ashbyRadio')) {
              console.log(`✅ Found ${purpose} custom element:`, field.type);
              return field;
            }
            // Regular field visibility check
            else if (this.isFieldVisible(field)) {
              console.log(`✅ Found ${purpose} field:`, field);
              return field;
            }
          }
        } catch (error) {
          console.warn(`Strategy failed for ${purpose}:`, error);
        }
      }
      
      console.warn(`❌ Could not find ${purpose} field`);
      return null;
    }

    // Custom button group detection (for Yes/No questions) - COMPLETE IMPLEMENTATION
    findCustomButtonGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for custom button group by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          console.log(`🎯 Found matching label: "${text}"`);
          
          // Look for button container near this label
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            // Look for ANY buttons that might be options
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_pjyt6_1"], button[role="button"]');
            if (buttons.length > 0) {
              console.log(`✅ Found custom button group with ${buttons.length} buttons`);
              return { 
                type: 'customButtons', 
                buttons: Array.from(buttons), 
                container,
                hiddenCheckbox: container.querySelector('input[type="checkbox"]')
              };
            }
          }
        }
      }
      return null;
    }

    findCustomButtonGroupByText(searchTerms) {
      console.log(`🔍 Looking for custom button group by text with terms: ${searchTerms.join(', ')}`);
      
      // Look for text containing the search terms
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode;
      while (textNode = walker.nextNode()) {
        const text = textNode.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          console.log(`🎯 Found matching text: "${text}"`);
          
          // Found matching text, now look for buttons in the same container
          let container = textNode.parentElement;
          while (container && container !== document.body) {
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_pjyt6_1"], button[role="button"]');
            if (buttons.length > 0) {
              console.log(`✅ Found custom button group with ${buttons.length} buttons via text search`);
              return { 
                type: 'customButtons', 
                buttons: Array.from(buttons), 
                container,
                hiddenCheckbox: container.querySelector('input[type="checkbox"]')
              };
            }
            container = container.parentElement;
          }
        }
      }
      return null;
    }

    // Ashby radio group detection - COMPLETE IMPLEMENTATION
    findAshbyRadioGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for Ashby radio group by label with terms: ${searchTerms.join(', ')}`);
      
      const fieldsets = document.querySelectorAll('fieldset[class*="_container_1v5e2_29"], fieldset[class*="fieldEntry"], fieldset');
      
      for (const fieldset of fieldsets) {
        const labelElement = fieldset.querySelector('label[class*="ashby-application-form-question-title"], label[class*="label"], label[class*="_heading"], label');
        if (labelElement) {
          const text = labelElement.textContent.toLowerCase();
          if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
            console.log(`🎯 Found matching fieldset label: "${text}"`);
            
            const radioInputs = fieldset.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              console.log(`✅ Found Ashby radio group with ${radioInputs.length} options`);
              return {
                type: 'ashbyRadio',
                container: fieldset,
                radioInputs: Array.from(radioInputs),
                labels: Array.from(fieldset.querySelectorAll('label[class*="_label_1v5e2_43"], label[for^="650ad902"], label'))
              };
            }
          }
        }
      }
      return null;
    }

    // Basic field finder methods
    findByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          return this.findAssociatedInput(label);
        }
      }
      return null;
    }

    findByPlaceholder(searchTerms) {
      const inputs = document.querySelectorAll('input, textarea, select');
      for (const input of inputs) {
        const placeholder = (input.placeholder || '').toLowerCase();
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          return input;
        }
      }
      return null;
    }

    findByName(searchTerms) {
      const inputs = document.querySelectorAll('input, textarea, select');
      for (const input of inputs) {
        const name = (input.name || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        if (searchTerms.some(term => name.includes(term) || id.includes(term))) {
          return input;
        }
      }
      return null;
    }

    findByType(type) {
      const inputs = document.querySelectorAll(`input[type="${type}"]`);
      for (const input of inputs) {
        if (this.isFieldVisible(input)) {
          return input;
        }
      }
      return null;
    }

    findAssociatedInput(label) {
      if (label.getAttribute('for')) {
        const input = document.getElementById(label.getAttribute('for'));
        if (input) return input;
      }
      
      const nested = label.querySelector('input, textarea, select');
      if (nested) return nested;
      
      let sibling = label.nextElementSibling;
      while (sibling) {
        if (['input', 'textarea', 'select'].includes(sibling.tagName.toLowerCase())) {
          return sibling;
        }
        const nestedInSibling = sibling.querySelector('input, textarea, select');
        if (nestedInSibling) return nestedInSibling;
        sibling = sibling.nextElementSibling;
      }
      
      return null;
    }

    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        const isCustomButtonGroup = field && field.type === 'customButtons';
        const isAshbyRadio = field && field.type === 'ashbyRadio';
        
        if (!isCustomButtonGroup && !isAshbyRadio) {
          field.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 300));
        }
        
        const tagName = field.tagName ? field.tagName.toLowerCase() : '';
        const inputType = field.type?.toLowerCase();
        
        if (inputType === 'radio') {
          return await this.fillRadioField(field, value);
        } else if (isCustomButtonGroup) {
          return await this.fillCustomButtonGroup(field, value);
        } else if (isAshbyRadio) {
          return await this.fillAshbyRadioGroup(field, value);
        } else if (tagName === 'select') {
          return await this.fillSelectField(field, value);
        } else if (tagName === 'textarea') {
          return await this.fillTextareaField(field, value);
        } else {
          return await this.fillInputFieldWithBlocking(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    // Custom button group filling (for Yes/No questions) - COMPLETE IMPLEMENTATION
    async fillCustomButtonGroup(buttonGroup, value) {
      try {
        console.log(`🔘 Filling custom button group with: "${value}"`);
        console.log(`📋 Found ${buttonGroup.buttons.length} buttons to check`);
        
        const { buttons, container, hiddenCheckbox } = buttonGroup;
        
        // Scroll the first button into view
        if (buttons[0]) {
          buttons[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 500));
        }
        
        for (const button of buttons) {
          const buttonText = button.textContent.toLowerCase().trim();
          console.log(`🔍 Checking button: "${buttonText}"`);
          
          // Match button text with value
          let isMatch = this.isMatchingButton(button, value);
          
          if (isMatch) {
            console.log(`✅ Found matching button: "${buttonText}" for value: "${value}"`);
            
            // Clear all buttons in this group first
            buttons.forEach(btn => {
              btn.classList.remove('active');
              btn.classList.remove('_active_y2cw4_58');
              btn.classList.remove('selected');
              btn.removeAttribute('aria-pressed');
              btn.removeAttribute('data-selected');
            });
            
            await new Promise(r => setTimeout(r, 300));
            
            // Set the selected button
            button.setAttribute('aria-pressed', 'true');
            button.setAttribute('data-selected', 'true');
            button.classList.add('active');
            button.classList.add('_active_y2cw4_58');
            
            // Handle the hidden checkbox
            if (hiddenCheckbox) {
              hiddenCheckbox.checked = true;
              const checkboxValue = value.toLowerCase() === 'yes' ? 'true' : 
                                   value.toLowerCase() === 'no' ? 'false' : value;
              hiddenCheckbox.value = checkboxValue;
              
              hiddenCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
              hiddenCheckbox.dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            // Click and focus the button
            button.focus();
            button.click();
            
            // Dispatch events
            const events = [
              new MouseEvent('mousedown', { bubbles: true }),
              new MouseEvent('mouseup', { bubbles: true }),
              new MouseEvent('click', { bubbles: true }),
              new Event('change', { bubbles: true }),
              new Event('input', { bubbles: true })
            ];
            
            for (const event of events) {
              try {
                button.dispatchEvent(event);
                await new Promise(r => setTimeout(r, 50));
              } catch (e) {
                console.warn('Event dispatch failed:', e);
              }
            }
            
            await new Promise(r => setTimeout(r, 1000));
            
            // Verify selection
            const isSelected = button.getAttribute('aria-pressed') === 'true' || 
                              button.getAttribute('data-selected') === 'true' ||
                              button.classList.contains('active');
            
            console.log(`${isSelected ? '✅' : '❌'} Custom button selection ${isSelected ? 'successful' : 'failed'}: ${buttonText}`);
            
            return isSelected;
          }
        }
        
        console.warn(`❌ No matching button found for value: "${value}"`);
        return false;
        
      } catch (error) {
        console.error("❌ Error in custom button group filling:", error);
        return false;
      }
    }

    // Helper method for button matching
    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      // Exact match
      if (buttonText === valueToMatch) return true;
      
      // Yes/No matching
      if (valueToMatch === 'yes' && (buttonText.startsWith('yes') || buttonText === 'yes')) return true;
      if (valueToMatch === 'no' && (buttonText.startsWith('no') || buttonText === 'no')) return true;
      
      // Partial matching for other values
      if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) return true;
      if (valueToMatch.includes(buttonText) && buttonText.length > 2) return true;
      
      return false;
    }

    // Ashby radio group filling - COMPLETE IMPLEMENTATION
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        
        const { container, radioInputs } = radioGroup;
        
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Find the matching radio option
        const matchingRadio = this.findMatchingAshbyRadio(radioGroup, value);
        
        if (!matchingRadio) {
          console.warn(`❌ No matching radio option found for value: "${value}"`);
          return false;
        }
        
        // Clear all radio buttons first
        radioInputs.forEach(radio => {
          radio.checked = false;
        });
        
        await new Promise(r => setTimeout(r, 300));
        
        // Select the matching radio
        matchingRadio.checked = true;
        matchingRadio.focus();
        matchingRadio.click();
        
        // Get the label for clicking
        const label = container.querySelector(`label[for="${matchingRadio.id}"]`);
        if (label) {
          label.click();
        }
        
        // Dispatch events
        const events = [
          new Event('change', { bubbles: true }),
          new Event('input', { bubbles: true }),
          new MouseEvent('click', { bubbles: true })
        ];
        
        for (const event of events) {
          try {
            matchingRadio.dispatchEvent(event);
            await new Promise(r => setTimeout(r, 50));
          } catch (e) {
            console.warn(`Failed to dispatch ${event.type}:`, e);
          }
        }
        
        await new Promise(r => setTimeout(r, 1000));
        
        const finalResult = matchingRadio.checked;
        console.log(`${finalResult ? '✅' : '❌'} Ashby radio selection ${finalResult ? 'successful' : 'failed'}`);
        
        return finalResult;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // Helper: Find matching radio in Ashby radio group
    findMatchingAshbyRadio(radioGroup, value) {
      const { container, radioInputs } = radioGroup;
      
      for (const radio of radioInputs) {
        const label = container.querySelector(`label[for="${radio.id}"]`);
        const labelText = label ? label.textContent.toLowerCase().trim() : '';
        
        // Yes/No matching
        if (value.toLowerCase() === 'yes' && (labelText === 'yes' || labelText.startsWith('yes'))) return radio;
        if (value.toLowerCase() === 'no' && (labelText === 'no' || labelText.startsWith('no'))) return radio;
        
        // Generic matching
        if (labelText.includes(value.toLowerCase()) || value.toLowerCase().includes(labelText)) {
          return radio;
        }
      }
      
      return null;
    }

    async fillInputFieldWithBlocking(field, value) {
      try {
        const success = await this.autofillBlocker.fillFieldWithProtection(field, value);
        
        if (success) {
          console.log(`✅ Successfully filled field: ${field.name || field.id}`);
          return true;
        } else {
          console.warn(`⚠️ Enhanced fill failed for: ${field.name || field.id}`);
          return await this.basicFillMethod(field, value);
        }
        
      } catch (error) {
        console.error("❌ Error in enhanced fill, trying fallback:", error);
        return await this.basicFillMethod(field, value);
      }
    }

    async basicFillMethod(field, value) {
      try {
        console.log(`🔄 Using basic fill method for: ${field.name || field.id || 'unnamed'}`);
        
        field.focus();
        field.click();
        
        field.value = '';
        field.select();
        
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor && descriptor.set) {
          descriptor.set.call(field, value);
        } else {
          field.value = value;
        }
        
        const events = [
          new Event('input', { bubbles: true }),
          new Event('change', { bubbles: true }),
          new Event('blur', { bubbles: true })
        ];
        
        events.forEach(event => field.dispatchEvent(event));
        
        await new Promise(r => setTimeout(r, 200));
        
        const success = field.value === value;
        console.log(`${success ? '✅' : '❌'} Basic fill ${success ? 'successful' : 'failed'}: ${field.name || field.id}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Basic fill method failed:", error);
        return false;
      }
    }

    async fillRadioField(radio, value) {
      try {
        console.log(`🔘 Filling radio field with: "${value}"`);
        
        const radioGroup = document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`);
        
        for (const radioButton of radioGroup) {
          const label = this.findAssociatedLabel(radioButton);
          const labelText = label ? label.textContent.toLowerCase() : '';
          const radioValue = radioButton.value.toLowerCase();
          
          if (radioValue.includes(value.toLowerCase()) || 
              labelText.includes(value.toLowerCase()) ||
              (value.toLowerCase() === 'yes' && (radioValue === 'yes' || radioValue === 'true')) ||
              (value.toLowerCase() === 'no' && (radioValue === 'no' || radioValue === 'false'))) {
            
            radioButton.focus();
            radioButton.checked = true;
            
            radioButton.dispatchEvent(new Event('change', { bubbles: true }));
            radioButton.dispatchEvent(new Event('input', { bubbles: true }));
            
            console.log(`✅ Selected radio option: ${labelText || radioValue}`);
            return true;
          }
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error in radio field filling:", error);
        return false;
      }
    }

    async fillSelectField(select, value) {
      try {
        console.log(`🔍 Filling select field with: "${value}"`);
        
        const options = Array.from(select.options);
        
        let matchingOption = options.find(option => 
          option.textContent.trim().toLowerCase() === value.toLowerCase()
        );
        
        if (!matchingOption) {
          matchingOption = options.find(option => 
            option.textContent.toLowerCase().includes(value.toLowerCase()) ||
            value.toLowerCase().includes(option.textContent.toLowerCase())
          );
        }
        
        if (matchingOption) {
          select.focus();
          select.value = matchingOption.value;
          select.selectedIndex = matchingOption.index;
          
          select.dispatchEvent(new Event('change', { bubbles: true }));
          select.dispatchEvent(new Event('input', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 300));
          
          return select.value === matchingOption.value;
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error in select field filling:", error);
        return false;
      }
    }

    async fillTextareaField(textarea, value) {
      try {
        const success = await this.autofillBlocker.fillFieldWithProtection(textarea, value);
        
        if (!success) {
          textarea.focus();
          textarea.value = '';
          textarea.value = value;
          
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
          textarea.dispatchEvent(new Event('change', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 200));
          return textarea.value === value;
        }
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling textarea:", error);
        return false;
      }
    }

    async handleFileUploads() {
      let uploaded = false;
      const results = {};
      
      // Handle resume upload
      if (this.resumeFileData) {
        const resumeInputs = this.findFileInputs('resume');
        for (const input of resumeInputs) {
          const file = this.base64ToFile(
            this.resumeFileData.data,
            this.resumeFileData.name,
            this.resumeFileData.type
          );
          
          if (file) {
            const success = await this.uploadFileToInput(input, file);
            if (success) {
              uploaded = true;
              results.resume = 'success';
              console.log("✅ Resume uploaded successfully");
              break;
            }
          }
        }
      }

      // Handle cover letter upload
      if (this.coverLetterFileData) {
        const coverLetterInputs = this.findFileInputs('coverLetter');
        for (const input of coverLetterInputs) {
          const file = this.base64ToFile(
            this.coverLetterFileData.data,
            this.coverLetterFileData.name,
            this.coverLetterFileData.type
          );
          
          if (file) {
            const success = await this.uploadFileToInput(input, file);
            if (success) {
              results.coverLetter = 'success';
              console.log("✅ Cover letter uploaded successfully");
              break;
            }
          }
        }
      }
      
      return { uploaded, results };
    }

    findFileInputs(purpose) {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs for ${purpose}`);
      
      if (purpose === 'resume') {
        return allInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv') || 
                 (context.includes('upload') && !context.includes('cover'));
        });
      } else if (purpose === 'coverLetter') {
        return allInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('cover letter') || context.includes('cover');
        });
      }
      
      return allInputs;
    }

    getFileInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      const placeholder = (input.placeholder || '').toLowerCase();
      const parentText = input.parentElement ? input.parentElement.textContent.toLowerCase() : '';
      
      return `${labelText} ${placeholder} ${parentText}`;
    }

    async uploadFileToInput(input, file) {
      try {
        console.log(`📤 Uploading file "${file.name}" to input field...`);
        
        input.value = '';
        
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        input.files = dataTransfer.files;
        
        input.focus();
        
        const events = [
          new Event('change', { bubbles: true }),
          new Event('input', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            input.dispatchEvent(event);
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });
        
        await new Promise(r => setTimeout(r, 1500));
        
        const success = input.files && 
                       input.files.length > 0 && 
                       input.files[0].name === file.name &&
                       input.files[0].size === file.size;
        
        console.log(`${success ? '✅' : '❌'} File upload ${success ? 'successful' : 'failed'} for: ${file.name}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error uploading file:", error);
        return false;
      }
    }

    findAssociatedLabel(input) {
      if (input.id) {
        const label = document.querySelector(`label[for="${input.id}"]`);
        if (label) return label;
      }
      
      const parentLabel = input.closest('label');
      if (parentLabel) return parentLabel;
      
      let sibling = input.previousElementSibling;
      while (sibling) {
        if (sibling.tagName.toLowerCase() === 'label') {
          return sibling;
        }
        sibling = sibling.previousElementSibling;
      }
      
      return null;
    }

    base64ToFile(base64Data, filename, type) {
      try {
        const base64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        } 
        
        return new File([bytes], filename, { type: type });
      } catch (error) {
        console.error("❌ Error converting base64 to file:", error);
        return null;
      }
    }

    isFieldVisible(field) {
      if (!field) return false;
      
      const rect = field.getBoundingClientRect();
      const style = window.getComputedStyle(field);
      
      return field.offsetParent !== null && 
             !field.disabled && 
             !field.readOnly &&
             rect.width > 0 && 
             rect.height > 0 &&
             style.visibility !== 'hidden' &&
             style.display !== 'none';
    }

    destroy() {
      if (this.autofillBlocker) {
        this.autofillBlocker.destroy();
      }
      if (this.observer) {
        this.observer.disconnect();
      }
      if (window.chainalysisMessageHandler) {
        try {
          chrome.runtime.onMessage.removeListener(window.chainalysisMessageHandler);
        } catch (error) {
          console.warn("Could not remove message handler:", error);
        }
      }
    }
  }

  // Initialize the Chainalysis form filler with error handling
  let chainalysisFiller;
  
  try {
    chainalysisFiller = new ChainalysisFormFiller();
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
      if (chainalysisFiller) {
        chainalysisFiller.destroy();
      }
    });

    // Store reference globally
    window.chainalysisFiller = chainalysisFiller;
    
    console.log("✅ Chainalysis form filler setup completed");
    
  } catch (error) {
    console.error("💥 Failed to initialize Chainalysis form filler:", error);
    
    // Create minimal fallback
    window.chainalysisFiller = {
      isReady: false,
      error: error.message,
      destroy: () => {}
    };
  }
}