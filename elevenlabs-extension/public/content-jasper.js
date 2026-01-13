/* global chrome */
// content-jasper.js - Jasper Specific Content Script - IMPROVED VERSION

if (window.jasperAutofillLoaded) {
  console.log("🔄 Jasper autofill script already loaded");
} else {
  window.jasperAutofillLoaded = true;

  console.log("🎯 Jasper Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class (reused from existing code)
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection');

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
        console.log('🎨 Added SUPER anti-autofill CSS');
      } catch (error) {
        console.warn('Failed to add anti-autofill CSS:', error);
      }

      this.startContinuousMonitoring();
    }

    startContinuousMonitoring() {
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
      }
      this.isActive = false;
      console.log('🧹 AutofillBlocker destroyed');
    }
  }

  class JasperFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.coverLetterFileData = null;
      this.companyConfig = null;
      this.observer = null;
      this.isReady = false;
      this.isCurrentlyFilling = false;
      
      // Initialize AutofillBlocker
      this.autofillBlocker = new AutofillBlocker();
      this.autofillBlocker.initializeGlobalProtection();
      
      this.initialize();
    }

    async initialize() {
      try {
        await this.loadCompanyConfig();
        await this.loadAutofillData();
        this.setupMessageHandlers();
        this.isReady = true;
        console.log("✅ Jasper form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'jasper'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Jasper form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Jasper");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { jasper: { name: "Jasper" } } };
      }
    }

    setupMessageHandlers() {
      if (window.jasperMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.jasperMessageHandler);
      }

      window.jasperMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Jasper: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'jasper' });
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
          const isJasper = window.location.href.includes('jobs.ashbyhq.com/Jasper') || 
                          window.location.href.includes('jobs.ashbyhq.com/Jasper%20AI');
          
          if (!isJasper) {
            console.log("📋 Not Jasper site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Jasper site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Jasper script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Jasper: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Jasper: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Jasper: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Jasper: Error processing fill request:", error);
              sendResponse({ 
                success: false, 
                error: error.message,
                filledCount: 0,
                fileUploaded: false
              });
            });
          
          return true;
        }

        return false;
      };

      chrome.runtime.onMessage.addListener(window.jasperMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 Jasper: Loaded data:", {
            hasAutofillData: !!this.autofillData,
            hasResume: !!this.resumeFileData,
            hasCoverLetter: !!this.coverLetterFileData,
            availableFields: Object.keys(this.autofillData)
          });
          
          resolve();
        });
      });
    }

    async fillForm(data = null, includeFileUpload = false) {
      if (this.isCurrentlyFilling) {
        console.log("🔄 Fill already in progress, skipping");
        return { success: false, error: "Fill already in progress" };
      }
      
      this.isCurrentlyFilling = true;
      console.group("🚀 Jasper Form Fill Starting - SMART STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Jasper form with SMART strategy (like Mux)");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Fill ALL fields FIRST (like Mux strategy)
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        const fieldOrder = [
          'name', 'preferredName', 'email', 'phoneNumber', 'location', 
          'linkedinLink', 'textConsent', 'workEligible', 'visaSponsorship'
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
            console.log(`✅ Found ${fieldType} field:`, {
              tagName: field.tagName || 'CustomElement',
              id: field.id,
              name: field.name,
              type: field.type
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
            
            await new Promise(r => setTimeout(r, 800));
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        // ⭐ STEP 2: Upload files to ACTUAL resume/cover letter fields (NOT autofill field)
        if (includeFileUpload) {
          console.log("📄 STEP 2: Uploading files to ACTUAL file fields...");
          const fileResults = await this.handleActualFileUploads();
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "Jasper",
          strategy: "smart-strategy"
        };
        
        console.log("🎉 Jasper fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Jasper fill error:", error);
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
      console.log("⏳ Waiting for Jasper form to load...");
      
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
          () => this.findByLabel(['legal name', 'full name', 'name']),
          () => this.findByPlaceholder(['first and last', 'name', 'full name']),
          () => this.findByName(['name', 'legal_name', 'full_name'])
        ],
        
        preferredName: [
          () => this.findByLabel(['preferred name', 'preferred']),
          () => this.findByPlaceholder(['preferred', 'first and last']),
          () => this.findByName(['preferred_name', 'preferred'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email', 'e-mail', 'email address']),
          () => this.findByPlaceholder(['email', '@', 'hello@example']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phoneNumber: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone', 'telephone', 'phone number']),
          () => this.findByPlaceholder(['phone', '1-415-555', '+1']),
          () => this.findByName(['phone', 'phone_number', 'telephone'])
        ],
        
        location: [
          () => this.findByLabel(['location', 'city', 'where', 'address']),
          () => this.findByPlaceholder(['location', 'city', 'where']),
          () => this.findByName(['location', 'city', 'address']),
          () => this.findByType('select') // Look for location dropdown
        ],
        
        linkedinLink: [
          () => this.findByLabel(['linkedin', 'linked in', 'profile']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'profile']),
          () => this.findByType('url')
        ],
        
        textConsent: [
          () => this.findCustomButtonGroupByLabel(['text message', 'text consent', 'messaging', 'sms']),
          () => this.findAshbyRadioGroupByLabel(['text message', 'text consent', 'messaging', 'sms']),
          () => this.findRadioGroupByLabel(['text message', 'text consent', 'messaging', 'sms']),
          () => this.findRadioGroupByText(['consent to receiving text', 'text messages'])
        ],
        
        workEligible: [
          () => this.findCustomButtonGroupByLabel(['legally eligible', 'work eligible', 'authorized to work']),
          () => this.findAshbyRadioGroupByLabel(['legally eligible', 'work eligible', 'authorized to work']),
          () => this.findRadioGroupByLabel(['legally eligible', 'work eligible', 'authorized to work']),
          () => this.findRadioGroupByText(['eligible to work in the united states'])
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['visa sponsorship', 'sponsorship', 'visa']),
          () => this.findAshbyRadioGroupByLabel(['visa sponsorship', 'sponsorship', 'visa']),
          () => this.findRadioGroupByLabel(['visa sponsorship', 'sponsorship', 'visa']),
          () => this.findRadioGroupByText(['require visa sponsorship', 'future require visa'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Handle different field types
            if (field.type === 'customButtons' || field.type === 'ashbyRadio') {
              // For custom button groups and Ashby radio groups, check if the container or first element is visible
              const isVisible = field.container && this.isFieldVisible(field.container) ||
                               field.buttons && field.buttons.length > 0 && this.isFieldVisible(field.buttons[0]) ||
                               field.radioInputs && field.radioInputs.length > 0 && this.isFieldVisible(field.radioInputs[0]);
              if (isVisible) {
                console.log(`✅ Found ${purpose} ${field.type}:`, field);
                return field;
              }
            } else {
              // For regular DOM elements
              if (this.isFieldVisible(field)) {
                console.log(`✅ Found ${purpose} field:`, field);
                return field;
              }
            }
          }
        } catch (error) {
          console.warn(`Strategy failed for ${purpose}:`, error);
        }
      }
      
      console.warn(`❌ Could not find ${purpose} field`);
      return null;
    }

    // ===== ENHANCED FIELD FINDING METHODS (from Mux) =====

    // Custom button group detection (from Mux)
    findCustomButtonGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for custom button group by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_"]');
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

    // Ashby radio group detection (from Mux)
    findAshbyRadioGroupByLabel(searchTerms) {
      const fieldsets = document.querySelectorAll('fieldset[class*="_container"], fieldset[class*="fieldEntry"]');
      
      for (const fieldset of fieldsets) {
        const labelElement = fieldset.querySelector('label[class*="question-title"], label[class*="label"], label[class*="_heading"]');
        if (labelElement) {
          const text = labelElement.textContent.toLowerCase();
          if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
            const radioInputs = fieldset.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              return {
                type: 'ashbyRadio',
                container: fieldset,
                radioInputs: Array.from(radioInputs),
                labels: Array.from(fieldset.querySelectorAll('label[class*="_label"]'))
              };
            }
          }
        }
      }
      return null;
    }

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
      const inputs = document.querySelectorAll(`input[type="${type}"], ${type === 'select' ? 'select' : ''}`);
      for (const input of inputs) {
        if (this.isFieldVisible(input)) {
          return input;
        }
      }
      return null;
    }

    findRadioGroupByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const container = label.closest('div, fieldset, section');
          if (container) {
            const radioButtons = container.querySelectorAll('input[type="radio"]');
            if (radioButtons.length > 0) {
              return radioButtons[0];
            }
          }
        }
      }
      return null;
    }

    findRadioGroupByText(searchTerms) {
      const allText = document.body.textContent.toLowerCase();
      for (const term of searchTerms) {
        if (allText.includes(term.toLowerCase())) {
          const radioButtons = document.querySelectorAll('input[type="radio"]');
          for (const radio of radioButtons) {
            const container = radio.closest('div, fieldset, section');
            if (container && container.textContent.toLowerCase().includes(term.toLowerCase())) {
              return radio;
            }
          }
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

    // ===== ENHANCED FIELD FILLING METHODS (from Mux) =====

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
          return await this.fillSelectFieldEnhanced(field, value); // Enhanced version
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

    // Enhanced select field filling with better matching (from Mux + improvements)
    async fillSelectFieldEnhanced(select, value) {
      try {
        console.log(`🔍 Enhanced select field filling with: "${value}"`);
        
        const options = Array.from(select.options);
        console.log(`📋 Found ${options.length} options:`, options.map(o => o.textContent.trim()));
        
        // Strategy 1: Exact match
        let matchingOption = options.find(option => 
          option.textContent.trim().toLowerCase() === value.toLowerCase()
        );
        
        if (matchingOption) {
          console.log(`✅ EXACT match found: "${matchingOption.textContent.trim()}"`);
        } else {
          // Strategy 2: Partial match (most matched option)
          let bestMatch = null;
          let bestScore = 0;
          
          for (const option of options) {
            const optionText = option.textContent.trim().toLowerCase();
            const searchValue = value.toLowerCase();
            
            // Skip empty options
            if (!optionText || optionText === 'select' || optionText === 'choose') continue;
            
            let score = 0;
            
            // Check if option contains search value
            if (optionText.includes(searchValue)) {
              score += searchValue.length / optionText.length * 100;
            }
            
            // Check if search value contains option text
            if (searchValue.includes(optionText)) {
              score += optionText.length / searchValue.length * 80;
            }
            
            // Word-by-word matching for locations like "San Francisco, CA"
            const searchWords = searchValue.split(/[\s,]+/);
            const optionWords = optionText.split(/[\s,]+/);
            
            let matchingWords = 0;
            for (const searchWord of searchWords) {
              if (searchWord.length > 2) { // Only consider meaningful words
                for (const optionWord of optionWords) {
                  if (optionWord.includes(searchWord) || searchWord.includes(optionWord)) {
                    matchingWords++;
                    break;
                  }
                }
              }
            }
            
            if (matchingWords > 0) {
              score += (matchingWords / Math.max(searchWords.length, optionWords.length)) * 60;
            }
            
            console.log(`🔍 Option "${optionText}" scored: ${score.toFixed(2)}`);
            
            if (score > bestScore && score > 10) { // Minimum threshold
              bestScore = score;
              bestMatch = option;
            }
          }
          
          if (bestMatch) {
            matchingOption = bestMatch;
            console.log(`✅ BEST MATCH found: "${matchingOption.textContent.trim()}" (score: ${bestScore.toFixed(2)})`);
          }
        }
        
        if (matchingOption) {
          select.focus();
          select.value = matchingOption.value;
          select.selectedIndex = matchingOption.index;
          
          select.dispatchEvent(new Event('change', { bubbles: true }));
          select.dispatchEvent(new Event('input', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 300));
          
          const success = select.value === matchingOption.value;
          console.log(`${success ? '✅' : '❌'} Select field filling: ${success ? 'successful' : 'failed'}`);
          return success;
        } else {
          console.warn(`❌ No matching option found for value: "${value}"`);
          return false;
        }
        
      } catch (error) {
        console.error("❌ Error in enhanced select field filling:", error);
        return false;
      }
    }

    // Custom button group filling (from Mux)
    async fillCustomButtonGroup(buttonGroup, value) {
      try {
        console.log(`🔘 Filling custom button group with: "${value}"`);
        console.log(`📋 Found ${buttonGroup.buttons.length} buttons to check`);
        
        const { buttons, container, hiddenCheckbox } = buttonGroup;
        
        if (buttons[0]) {
          buttons[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 500));
        }
        
        for (const button of buttons) {
          const buttonText = button.textContent.toLowerCase().trim();
          console.log(`🔍 Checking button: "${buttonText}"`);
          
          let isMatch = this.isMatchingButton(button, value);
          
          if (isMatch) {
            console.log(`✅ Found matching button: "${buttonText}" for value: "${value}"`);
            
            // Clear all buttons first
            buttons.forEach(btn => {
              btn.classList.remove('active', '_active_y2cw4_58', 'selected');
              btn.removeAttribute('aria-pressed');
              btn.removeAttribute('data-selected');
            });
            
            await new Promise(r => setTimeout(r, 300));
            
            // Set the selected button
            button.setAttribute('aria-pressed', 'true');
            button.setAttribute('data-selected', 'true');
            button.classList.add('active', '_active_y2cw4_58');
            
            if (hiddenCheckbox) {
              hiddenCheckbox.checked = true;
              const checkboxValue = value.toLowerCase() === 'yes' ? 'true' : 
                                   value.toLowerCase() === 'no' ? 'false' : value;
              hiddenCheckbox.value = checkboxValue;
              hiddenCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
            }
            
            button.focus();
            button.click();
            
            await new Promise(r => setTimeout(r, 1000));
            
            const isSelected = button.getAttribute('aria-pressed') === 'true' || 
                              button.classList.contains('active');
            
            console.log(`${isSelected ? '✅' : '❌'} Custom button selection: ${buttonText}`);
            return isSelected;
          }
        }
        
        console.warn(`❌ No matching button found for value: "${value}"`);
        console.log(`🔍 Available buttons:`, buttons.map(b => b.textContent.trim()));
        return false;
        
      } catch (error) {
        console.error("❌ Error in custom button group filling:", error);
        return false;
      }
    }

    // Enhanced Ashby radio group filling (from Mux)
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        // Scroll into view and wait
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        // Wait for radio inputs to be fully rendered
        await this.waitForRadioInputsReady(radioInputs);
        await new Promise(r => setTimeout(r, 1000));
        
        for (const radio of radioInputs) {
          const label = this.findRadioLabel(radio, container);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          let isMatch = this.isRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Clear all radios first
            for (const r of radioInputs) {
              r.checked = false;
            }
            await new Promise(r => setTimeout(r, 300));
            
            const success = await this.clickRadioWithRetry(radio, label);
            
            if (success) {
              console.log(`✅ Successfully selected radio: ${labelText}`);
              return true;
            }
          }
        }
        
        console.warn(`❌ No matching radio found for value: "${value}"`);
        return false;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // Helper methods from Mux
    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      // EXACT text match first
      if (buttonText === valueToMatch) return true;
      
      // PRECISE Yes/No matching
      if (valueToMatch === 'yes') {
        return buttonText.startsWith('yes') || buttonText === 'yes';
      }
      
      if (valueToMatch === 'no') {
        return buttonText.startsWith('no') || buttonText === 'no';
      }
      
      // Partial matching as fallback
      if (valueToMatch !== 'yes' && valueToMatch !== 'no') {
        if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) return true;
        if (valueToMatch.includes(buttonText) && buttonText.length > 2) return true;
      }
      
      return false;
    }

    isRadioMatch(labelText, radioValue, value) {
      const valueToMatch = value.toLowerCase().trim();
      
      // Exact matches first
      if (labelText === valueToMatch || radioValue === valueToMatch) return true;
      
      // Yes/No specific matching
      if (valueToMatch === 'yes') {
        return labelText === 'yes' || labelText.startsWith('yes') || 
               radioValue === 'yes' || radioValue === 'true';
      }
      
      if (valueToMatch === 'no') {
        return labelText === 'no' || labelText.startsWith('no') || 
               radioValue === 'no' || radioValue === 'false';
      }
      
      // General partial matching
      if (valueToMatch.length > 3) {
        return labelText.includes(valueToMatch) || valueToMatch.includes(labelText);
      }
      
      return false;
    }

    async waitForRadioInputsReady(radioInputs, timeout = 10000) {
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const allReady = radioInputs.every(radio => {
          return radio.offsetParent !== null && 
                 !radio.disabled && 
                 radio.getBoundingClientRect().width > 0;
        });
        
        if (allReady) {
          console.log('✅ All radio inputs are ready');
          return true;
        }
        
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      
      console.warn('⚠️ Radio inputs ready check timed out');
      return false;
    }

    findRadioLabel(radio, container) {
      // Multiple strategies to find the label
      if (radio.id) {
        const label = container.querySelector(`label[for="${radio.id}"]`);
        if (label) return label;
      }
      
      const parentLabel = radio.closest('label');
      if (parentLabel) return parentLabel;
      
      const nextLabel = radio.nextElementSibling;
      if (nextLabel && nextLabel.tagName.toLowerCase() === 'label') return nextLabel;
      
      const prevLabel = radio.previousElementSibling;
      if (prevLabel && prevLabel.tagName.toLowerCase() === 'label') return prevLabel;
      
      const parentContainer = radio.closest('div, fieldset');
      if (parentContainer) {
        const labels = parentContainer.querySelectorAll('label');
        for (const label of labels) {
          if (label.getAttribute('for') === radio.id || label.contains(radio)) {
            return label;
          }
        }
        if (labels.length > 0) return labels[0];
      }
      
      return null;
    }

    async clickRadioWithRetry(radio, label, maxRetries = 3) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          const strategies = [
            async () => {
              if (label) {
                label.click();
                await new Promise(r => setTimeout(r, 200));
                return radio.checked;
              }
              return false;
            },
            async () => {
              radio.click();
              await new Promise(r => setTimeout(r, 200));
              return radio.checked;
            },
            async () => {
              radio.checked = true;
              radio.dispatchEvent(new Event('change', { bubbles: true }));
              radio.dispatchEvent(new Event('input', { bubbles: true }));
              await new Promise(r => setTimeout(r, 200));
              return radio.checked;
            }
          ];
          
          for (let i = 0; i < strategies.length; i++) {
            const success = await strategies[i]();
            if (success) {
              await new Promise(r => setTimeout(r, 500));
              return true;
            }
          }
          
          if (attempt < maxRetries - 1) {
            await new Promise(r => setTimeout(r, 1000));
          }
          
        } catch (error) {
          console.error(`❌ Click attempt ${attempt + 1} failed:`, error);
          if (attempt < maxRetries - 1) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }
      
      return false;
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
          
          if (this.isRadioMatch(labelText, radioValue, value)) {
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

    // ===== IMPROVED FILE UPLOAD HANDLING (from Mux strategy) =====

    async handleActualFileUploads() {
      let uploaded = false;
      const results = {};
      
      // Handle resume upload to ACTUAL resume field
      if (this.resumeFileData) {
        console.log("📄 Looking for the ACTUAL resume upload field...");
        const resumeInputs = this.findActualResumeInputs();
        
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
              console.log("✅ Resume uploaded successfully to ACTUAL resume field");
              break;
            }
          }
        }
      }
      
      // Handle cover letter upload
      if (this.coverLetterFileData) {
        console.log("📄 Looking for cover letter upload field...");
        const coverLetterInputs = this.findCoverLetterInputs();
        
        for (const input of coverLetterInputs) {
          const file = this.base64ToFile(
            this.coverLetterFileData.data,
            this.coverLetterFileData.name,
            this.coverLetterFileData.type
          );
          
          if (file) {
            const success = await this.uploadFileToInput(input, file);
            if (success) {
              uploaded = true;
              results.coverLetter = 'success';
              console.log("✅ Cover letter uploaded successfully");
              break;
            }
          }
        }
      }
      
      return { uploaded, results };
    }

    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Strategy 1: Look for inputs that are NOT the "autofill from resume" field
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || 
                          context.includes('auto-fill') ||
                          context.includes('autofill from resume');
        
        console.log(`📄 Input context: "${context.substring(0, 100)}..." - isAutofill: ${isAutofill}`);
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length > 0) {
        console.log(`📄 Found ${nonAutofillInputs.length} non-autofill inputs`);
        
        // Look for resume-specific inputs
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') && !context.includes('cover');
        });
        
        if (resumeInputs.length > 0) {
          console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
          return resumeInputs;
        }
        
        // If we have exactly 2 non-autofill inputs, assume first is resume, second is cover letter
        if (nonAutofillInputs.length === 2) {
          console.log("📄 Using first of 2 non-autofill inputs as resume");
          return [nonAutofillInputs[0]];
        }
        
        return [nonAutofillInputs[0]];
      }
      
      // Fallback: If we have multiple inputs, skip the first one (likely autofill) and use the second
      if (allInputs.length >= 2) {
        console.log("📄 Fallback: Using second file input (skipping autofill)");
        return [allInputs[1]];
      }
      
      console.log("📄 No suitable resume inputs found");
      return [];
    }

    findCoverLetterInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      // Look for cover letter specific inputs
      const coverLetterInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        return context.includes('cover') && this.isFieldVisible(input);
      });
      
      if (coverLetterInputs.length > 0) {
        console.log(`📄 Found ${coverLetterInputs.length} cover letter inputs`);
        return coverLetterInputs;
      }
      
      // Fallback: If we have multiple non-autofill inputs, use the last one for cover letter
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || context.includes('auto-fill');
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length >= 2) {
        console.log("📄 Using last non-autofill input as cover letter");
        return [nonAutofillInputs[nonAutofillInputs.length - 1]];
      }
      
      return [];
    }

    getFileInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      const placeholder = (input.placeholder || '').toLowerCase();
      
      let parentText = '';
      let currentElement = input.parentElement;
      let depth = 0;
      
      while (currentElement && depth < 3) {
        const elementText = currentElement.textContent || '';
        if (elementText.length < 200) {
          parentText += ' ' + elementText.toLowerCase();
        }
        currentElement = currentElement.parentElement;
        depth++;
      }
      
      return `${labelText} ${placeholder} ${parentText}`.toLowerCase();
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
      if (window.jasperMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.jasperMessageHandler);
      }
    }
  }

  // Initialize the Jasper form filler
  const jasperFiller = new JasperFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    jasperFiller.destroy();
  });

  window.jasperFiller = jasperFiller;
  
  console.log("✅ Jasper form filler initialized and ready");
}