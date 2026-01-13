/* global chrome */
// content-snowflakes.js - Fixed Snowflakes Specific Content Script - SMART STRATEGY

if (window.snowflakesAutofillLoaded) {
  console.log("🔄 Snowflakes autofill script already loaded");
} else {
  window.snowflakesAutofillLoaded = true;

  console.log("🎯 Snowflakes Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class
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

  class SnowflakesFormFiller {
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
        console.log("✅ Snowflakes form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'snowflakes'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Snowflakes form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Snowflakes");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { snowflakes: { name: "Snowflakes" } } };
      }
    }

    setupMessageHandlers() {
      if (window.snowflakesMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.snowflakesMessageHandler);
      }

      window.snowflakesMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Snowflakes: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'snowflakes' });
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
          const isSnowflakes = window.location.href.includes('jobs.ashbyhq.com/snowflake') || 
                              window.location.href.includes('jobs.ashbyhq.com/Snowflake') ||
                              window.location.href.includes('snowflake.com') || 
                              window.location.href.includes('jobs.snowflake.com') ||
                              window.location.href.includes('careers.snowflake.com');
          
          if (!isSnowflakes) {
            console.log("📋 Not Snowflakes site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Snowflakes site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Snowflakes script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Snowflakes: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Snowflakes: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Snowflakes: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Snowflakes: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.snowflakesMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 Snowflakes: Loaded data:", {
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
      console.group("🚀 Snowflakes Form Fill Starting - SMART STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Snowflakes form with SMART strategy - Fields FIRST, then actual file upload");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Fill ALL fields FIRST (before any file upload)
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        const fieldOrder = [
          'name', 'email', 'phoneNumber', 'location', 'linkedinLink', 
          'visaSponsorship', 'currentWorkAuth', 'usPersonStatus', 'pwcEmployment',
          'previousSnowflakeWork', 'recentWorkplace', 'governmentRestrictions'
        ];
        
        // DEBUG: Log all available data values
        console.log("📊 DEBUG: All available autofill data:");
        Object.entries(this.autofillData).forEach(([key, value]) => {
          console.log(`   ${key}: "${value}"`);
        });
        
        for (const fieldType of fieldOrder) {
          const value = this.autofillData[fieldType];
          if (!value) {
            console.log(`⏩ Skipping ${fieldType} (no value)`);
            continue;
          }
          
          console.log(`🔍 Looking for ${fieldType} field with value: "${value}" (type: ${typeof value})`);
          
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
            
            await new Promise(r => setTimeout(r, 800)); // Slower for better reliability
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        // ⭐ STEP 2: Upload files to the ACTUAL file fields (avoid autofill field)
        if (includeFileUpload) {
          console.log("📄 STEP 2: Uploading files to the ACTUAL file fields (not autofill field)...");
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
          company: "Snowflakes",
          strategy: "smart-strategy"
        };
        
        console.log("🎉 Snowflakes fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Snowflakes fill error:", error);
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
      console.log("⏳ Waiting for Snowflakes form to load...");
      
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
          () => this.findByLabel(['full name', 'name', 'legal name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'full_name', 'fullname'])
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
        
        location: [
          () => this.findByLabel(['location', 'city', 'where', 'work location']),
          () => this.findByPlaceholder(['location', 'city']),
          () => this.findByName(['location', 'city', 'address']),
          () => this.findSelectByLabel(['location', 'work location'])
        ],
        
        linkedinLink: [
          () => this.findByLabel(['linkedin', 'linked in', 'profile']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'profile']),
          () => this.findByType('url')
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['sponsorship', 'visa sponsorship', 'work authorization', 'require sponsorship']),
          () => this.findCustomButtonGroupByText(['require sponsorship', 'visa sponsorship']),
          () => this.findAshbyRadioGroupByLabel(['sponsorship', 'visa sponsorship', 'work authorization', 'require sponsorship'])
        ],
        
        currentWorkAuth: [
          () => this.findCustomButtonGroupByLabel(['currently authorized', 'work authorization', 'authorized to work']),
          () => this.findCustomButtonGroupByText(['currently authorized to work']),
          () => this.findAshbyRadioGroupByLabel(['currently authorized', 'work authorization', 'authorized to work'])
        ],
        
        usPersonStatus: [
          () => this.findAshbyRadioGroupByLabel(['u.s. person', 'us person', 'person status']),
          () => this.findCustomButtonGroupByLabel(['u.s. person', 'us person', 'person status']),
          () => this.findCustomButtonGroupByText(['u.s. person status', 'citizen', 'permanent resident'])
        ],
        
        pwcEmployment: [
          () => this.findAshbyRadioGroupByLabel(['pricewaterhousecoopers', 'pwc', 'auditor']),
          () => this.findCustomButtonGroupByLabel(['pricewaterhousecoopers', 'pwc', 'auditor']),
          () => this.findCustomButtonGroupByText(['pricewaterhousecoopers', 'pwc'])
        ],
        
        previousSnowflakeWork: [
          () => this.findCustomButtonGroupByLabel(['worked at snowflake', 'snowflake in the past']),
          () => this.findCustomButtonGroupByText(['worked at snowflake']),
          () => this.findAshbyRadioGroupByLabel(['worked at snowflake', 'snowflake in the past'])
        ],
        
        recentWorkplace: [
          () => this.findByLabel(['recently worked', 'most recently worked']),
          () => this.findByPlaceholder(['company', 'employer']),
          () => this.findByName(['recent_work', 'company'])
        ],
        
        governmentRestrictions: [
          () => this.findCustomButtonGroupByLabel(['post-employment restrictions', 'government employee', 'government contractor']),
          () => this.findCustomButtonGroupByText(['post-employment restrictions', 'government procurement', 'representational restrictions']),
          () => this.findAshbyRadioGroupByLabel(['post-employment restrictions', 'government employee', 'government contractor'])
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

    // ENHANCED Button group detection (FROM MUX SCRIPT)
    findCustomButtonGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for custom button group by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          // Look for button container near this label
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            // Look for ANY buttons that might be options
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_pjyt6_1"], button[class*="_container_"]');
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
          // Found matching text, now look for buttons in the same container
          let container = textNode.parentElement;
          while (container && container !== document.body) {
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_pjyt6_1"], button[class*="_container_"]');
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

    // ENHANCED Ashby radio group detection (FROM MUX SCRIPT)
    findAshbyRadioGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for Ashby radio group by label with terms: ${searchTerms.join(', ')}`);
      
      const fieldsets = document.querySelectorAll('fieldset[class*="_container_1v5e2_29"], fieldset[class*="fieldEntry"], fieldset[class*="_container"]');
      
      for (const fieldset of fieldsets) {
        const labelElement = fieldset.querySelector('label[class*="ashby-application-form-question-title"], label[class*="label"], label[class*="_heading"], label[class*="question-title"]');
        if (labelElement) {
          const text = labelElement.textContent.toLowerCase();
          if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
            const radioInputs = fieldset.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              console.log(`✅ Found Ashby radio group with ${radioInputs.length} options`);
              return {
                type: 'ashbyRadio',
                container: fieldset,
                radioInputs: Array.from(radioInputs),
                labels: Array.from(fieldset.querySelectorAll('label[class*="_label_1v5e2_43"], label[for^="650ad902"], label[class*="_label"]'))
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
      const inputs = document.querySelectorAll(`input[type="${type}"]`);
      for (const input of inputs) {
        if (this.isFieldVisible(input)) {
          return input;
        }
      }
      return null;
    }

    findSelectByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const select = this.findAssociatedInput(label);
          if (select && select.tagName.toLowerCase() === 'select') {
            return select;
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

    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        // Handle different field types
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
        } else if (fieldType === 'location') {
          return await this.fillLocationField(field, value);
        } else {
          return await this.fillInputFieldWithBlocking(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    // ENHANCED Custom button group filling (FROM MUX SCRIPT)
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
          
          // Match button text with value using ENHANCED matching
          let isMatch = this.isMatchingButton(button, value);
          
          if (isMatch) {
            console.log(`✅ Found matching button: "${buttonText}" for value: "${value}"`);
            
            // Clear all buttons in this group first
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
            
            // Handle the hidden checkbox
            if (hiddenCheckbox) {
              hiddenCheckbox.checked = true;
              const checkboxValue = value.toLowerCase() === 'yes' ? 'true' : 
                                   value.toLowerCase() === 'no' ? 'false' : value;
              hiddenCheckbox.value = checkboxValue;
              
              hiddenCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
              hiddenCheckbox.dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            // Click and focus the button using multiple strategies
            const success = await this.clickButtonWithRetry(button);
            
            if (success) {
              console.log(`✅ Successfully selected button: ${buttonText}`);
              return true;
            } else {
              console.warn(`⚠️ Failed to select button, trying next option...`);
              continue;
            }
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

    // ENHANCED button clicking with retry (FROM MUX SCRIPT LOGIC)
    async clickButtonWithRetry(button, maxRetries = 3) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`🖱️ Button click attempt ${attempt + 1}`);
          
          // Focus first
          button.focus();
          await new Promise(r => setTimeout(r, 200));
          
          // Try different clicking strategies
          const strategies = [
            // Strategy 1: Simple click
            async () => {
              button.click();
              await new Promise(r => setTimeout(r, 300));
              return this.isButtonSelected(button);
            },
            
            // Strategy 2: Mouse events
            async () => {
              const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
              });
              button.dispatchEvent(clickEvent);
              await new Promise(r => setTimeout(r, 300));
              return this.isButtonSelected(button);
            },
            
            // Strategy 3: Manual state setting with events
            async () => {
              button.setAttribute('aria-pressed', 'true');
              button.classList.add('active', '_active_y2cw4_58');
              
              const events = [
                new Event('change', { bubbles: true }),
                new Event('input', { bubbles: true }),
                new MouseEvent('click', { bubbles: true })
              ];
              
              for (const event of events) {
                button.dispatchEvent(event);
                await new Promise(r => setTimeout(r, 50));
              }
              
              await new Promise(r => setTimeout(r, 300));
              return this.isButtonSelected(button);
            }
          ];
          
          // Try each strategy
          for (let i = 0; i < strategies.length; i++) {
            const success = await strategies[i]();
            if (success) {
              console.log(`✅ Button selection successful with strategy ${i + 1}`);
              return true;
            }
          }
          
          // If no strategy worked, wait and retry
          if (attempt < maxRetries - 1) {
            console.log(`⚠️ All strategies failed, retrying in 1 second...`);
            await new Promise(r => setTimeout(r, 1000));
          }
          
        } catch (error) {
          console.error(`❌ Button click attempt ${attempt + 1} failed:`, error);
          if (attempt < maxRetries - 1) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }
      
      console.error(`❌ All button click attempts failed`);
      return false;
    }

    // Helper to check if button is selected
    isButtonSelected(button) {
      return button.getAttribute('aria-pressed') === 'true' || 
             button.getAttribute('data-selected') === 'true' ||
             button.classList.contains('active') ||
             button.classList.contains('_active_y2cw4_58');
    }

    // ENHANCED Helper method for button matching (FROM MUX SCRIPT)
    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      console.log(`🔍 Matching "${buttonText}" against "${valueToMatch}"`);
      
      // EXACT text match first
      if (buttonText === valueToMatch) {
        console.log(`   ✅ EXACT match: "${buttonText}" === "${valueToMatch}"`);
        return true;
      }
      
      // PRECISE Yes/No matching
      if (valueToMatch === 'yes') {
        if (buttonText === 'yes' || buttonText.startsWith('yes')) {
          console.log(`   ✅ PRECISE Yes match: "${buttonText}"`);
          return true;
        }
      }
      
      if (valueToMatch === 'no') {
        if (buttonText === 'no' || buttonText.startsWith('no')) {
          console.log(`   ✅ PRECISE No match: "${buttonText}"`);
          return true;
        }
      }
      
      // Special matching for US person status
      if (valueToMatch === 'us_person') {
        if (buttonText.includes('u.s. person') || buttonText.includes('us person') || 
            (buttonText.includes('i am a u.s.') && !buttonText.includes('not'))) {
          console.log(`   ✅ US Person match: "${buttonText}" for value "us_person"`);
          return true;
        }
      }
      
      // Partial matching for other values (only for longer values)
      if (valueToMatch !== 'yes' && valueToMatch !== 'no' && valueToMatch.length > 3) {
        if (buttonText.includes(valueToMatch) || valueToMatch.includes(buttonText)) {
          console.log(`   ✅ PARTIAL match: "${buttonText}" contains "${valueToMatch}"`);
          return true;
        }
      }
      
      console.log(`   ❌ No match: "${buttonText}" does not match "${valueToMatch}"`);
      return false;
    }

    // ENHANCED Ashby radio group filling (FROM MUX SCRIPT)
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        // Scroll into view and wait
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        // Wait for radio inputs to be fully rendered and clickable
        await this.waitForRadioInputsReady(radioInputs);
        
        // Additional wait for any dynamic content
        await new Promise(r => setTimeout(r, 1000));
        
        for (const radio of radioInputs) {
          // Find the label with multiple strategies
          const label = this.findRadioLabel(radio, container);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          // Enhanced matching logic
          let isMatch = this.isRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Clear all radios first with proper waiting
            for (const r of radioInputs) {
              r.checked = false;
            }
            await new Promise(r => setTimeout(r, 300));
            
            // Try multiple click strategies
            const success = await this.clickRadioWithRetry(radio, label);
            
            if (success) {
              console.log(`✅ Successfully selected radio: ${labelText}`);
              return true;
            } else {
              console.warn(`⚠️ Failed to select radio, trying next option...`);
              continue;
            }
          }
        }
        
        console.warn(`❌ No matching radio found for value: "${value}"`);
        console.log(`🔍 Available options:`, radioInputs.map(r => {
          const label = this.findRadioLabel(r, container);
          return `"${label ? label.textContent.trim() : 'No label'}" (value: "${r.value}")`;
        }));
        return false;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // RADIO HELPER METHODS (FROM MUX SCRIPT)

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
      // Strategy 1: Direct for attribute
      if (radio.id) {
        const label = container.querySelector(`label[for="${radio.id}"]`);
        if (label) return label;
      }
      
      // Strategy 2: Parent label
      const parentLabel = radio.closest('label');
      if (parentLabel) return parentLabel;
      
      // Strategy 3: Next sibling label
      const nextLabel = radio.nextElementSibling;
      if (nextLabel && nextLabel.tagName.toLowerCase() === 'label') {
        return nextLabel;
      }
      
      // Strategy 4: Previous sibling label
      const prevLabel = radio.previousElementSibling;
      if (prevLabel && prevLabel.tagName.toLowerCase() === 'label') {
        return prevLabel;
      }
      
      // Strategy 5: Look in parent container for labels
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

    isRadioMatch(labelText, radioValue, value) {
      const valueToMatch = value.toLowerCase().trim();
      
      // Exact matches first
      if (labelText === valueToMatch || radioValue === valueToMatch) {
        return true;
      }
      
      // ENHANCED matching for US person status with more variations
      if (valueToMatch === 'us_person') {
        if (labelText.includes('u.s. person') || 
            labelText.includes('us person') || 
            labelText.includes('i am a u.s.') ||
            labelText.includes('citizen') && labelText.includes('permanent') && labelText.includes('resident')) {
          return true;
        }
      }
      
      // ENHANCED matching for Cuba/Iran/NK/Syria with multiple patterns
      if (valueToMatch === 'cuba_iran_nk_syria') {
        if (labelText.includes('cuba') || 
            labelText.includes('iran') || 
            labelText.includes('north korea') ||
            labelText.includes('syria') ||
            (labelText.includes('citizen') && labelText.includes('and') && labelText.includes('not'))) {
          return true;
        }
      }
      
      // ENHANCED matching for other country with multiple patterns
      if (valueToMatch === 'other_country') {
        if (labelText.includes('none of the above') || 
            labelText.includes('different country') ||
            labelText.includes('other country') ||
            labelText.includes('citizen of a different') ||
            (labelText.includes('none') && labelText.includes('above'))) {
          return true;
        }
      }
      
      // Yes/No specific matching
      if (valueToMatch === 'yes') {
        return labelText === 'yes' || 
               labelText.startsWith('yes') || 
               radioValue === 'yes' ||
               radioValue === 'true';
      }
      
      if (valueToMatch === 'no') {
        return labelText === 'no' || 
               labelText.startsWith('no') || 
               radioValue === 'no' ||
               radioValue === 'false';
      }
      
      // General partial matching (for longer values only)
      if (valueToMatch.length > 3) {
        return labelText.includes(valueToMatch) || valueToMatch.includes(labelText);
      }
      
      return false;
    }

    async clickRadioWithRetry(radio, label, maxRetries = 3) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`🖱️ Radio click attempt ${attempt + 1}`);
          
          // Focus first
          radio.focus();
          await new Promise(r => setTimeout(r, 200));
          
          // Try different clicking strategies
          const strategies = [
            // Strategy 1: Click the label (most reliable for custom radio buttons)
            async () => {
              if (label) {
                label.click();
                await new Promise(r => setTimeout(r, 200));
                return radio.checked;
              }
              return false;
            },
            
            // Strategy 2: Click the radio input
            async () => {
              radio.click();
              await new Promise(r => setTimeout(r, 200));
              return radio.checked;
            },
            
            // Strategy 3: Manual selection with events
            async () => {
              radio.checked = true;
              radio.dispatchEvent(new Event('change', { bubbles: true }));
              radio.dispatchEvent(new Event('input', { bubbles: true }));
              await new Promise(r => setTimeout(r, 200));
              return radio.checked;
            },
            
            // Strategy 4: Mouse events
            async () => {
              const target = label || radio;
              const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
              });
              target.dispatchEvent(clickEvent);
              await new Promise(r => setTimeout(r, 200));
              return radio.checked;
            }
          ];
          
          // Try each strategy
          for (let i = 0; i < strategies.length; i++) {
            const success = await strategies[i]();
            if (success) {
              console.log(`✅ Radio selection successful with strategy ${i + 1}`);
              await new Promise(r => setTimeout(r, 500));
              return true;
            }
          }
          
          // If no strategy worked, wait and retry
          if (attempt < maxRetries - 1) {
            console.log(`⚠️ All strategies failed, retrying in 1 second...`);
            await new Promise(r => setTimeout(r, 1000));
          }
          
        } catch (error) {
          console.error(`❌ Click attempt ${attempt + 1} failed:`, error);
          if (attempt < maxRetries - 1) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }
      
      console.error(`❌ All click attempts failed for radio`);
      return false;
    }

    // ENHANCED location field handling (FROM REPLIT FIXED SCRIPT)
    async fillLocationField(field, value) {
      try {
        console.log(`🌍 Filling location field with enhanced matching: "${value}"`);
        
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        // Check if it's a select field with options
        if (field.tagName.toLowerCase() === 'select') {
          return await this.fillLocationSelect(field, value);
        }
        
        // Check if it has a datalist
        const datalistId = field.getAttribute('list');
        if (datalistId) {
          const datalist = document.getElementById(datalistId);
          if (datalist) {
            return await this.fillLocationWithDatalist(field, value, datalist);
          }
        }
        
        // For regular input fields, use the enhanced fill method
        return await this.fillInputFieldWithBlocking(field, value);
        
      } catch (error) {
        console.error("❌ Error filling location field:", error);
        return false;
      }
    }

    async fillLocationSelect(select, value) {
      try {
        const options = Array.from(select.options);
        console.log(`🌍 Looking for location match among ${options.length} options`);
        
        // Strategy 1: Exact match
        let matchingOption = options.find(option => 
          option.textContent.trim().toLowerCase() === value.toLowerCase()
        );
        
        // Strategy 2: Contains match
        if (!matchingOption) {
          matchingOption = options.find(option => 
            option.textContent.toLowerCase().includes(value.toLowerCase()) ||
            value.toLowerCase().includes(option.textContent.toLowerCase())
          );
        }
        
        // Strategy 3: City/State partial matching
        if (!matchingOption && value.includes(',')) {
          const [city, state] = value.split(',').map(part => part.trim().toLowerCase());
          matchingOption = options.find(option => {
            const optionText = option.textContent.toLowerCase();
            return optionText.includes(city) || optionText.includes(state);
          });
        }
        
        if (matchingOption) {
          console.log(`✅ Found location match: "${matchingOption.textContent.trim()}" for "${value}"`);
          
          select.focus();
          select.value = matchingOption.value;
          select.selectedIndex = matchingOption.index;
          
          select.dispatchEvent(new Event('change', { bubbles: true }));
          select.dispatchEvent(new Event('input', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 300));
          return select.value === matchingOption.value;
        }
        
        console.warn(`❌ No location match found for: "${value}"`);
        console.log(`🔍 Available options:`, options.slice(0, 10).map(o => o.textContent.trim()));
        return false;
        
      } catch (error) {
        console.error("❌ Error filling location select:", error);
        return false;
      }
    }

    async fillLocationWithDatalist(field, value, datalist) {
      try {
        const options = Array.from(datalist.querySelectorAll('option'));
        console.log(`🌍 Looking for location match in datalist with ${options.length} options`);
        
        // Find best matching option
        let bestMatch = null;
        let bestScore = 0;
        
        options.forEach(option => {
          const optionValue = option.value.toLowerCase();
          const valueToMatch = value.toLowerCase();
          
          let score = 0;
          
          // Exact match gets highest score
          if (optionValue === valueToMatch) {
            score = 100;
          }
          // Contains match
          else if (optionValue.includes(valueToMatch) || valueToMatch.includes(optionValue)) {
            score = 80;
          }
          // City/State matching
          else if (value.includes(',')) {
            const [city, state] = value.split(',').map(part => part.trim().toLowerCase());
            if (optionValue.includes(city) || optionValue.includes(state)) {
              score = 60;
            }
          }
          
          if (score > bestScore) {
            bestScore = score;
            bestMatch = option;
          }
        });
        
        if (bestMatch && bestScore > 50) {
          console.log(`✅ Found location match: "${bestMatch.value}" for "${value}" (score: ${bestScore})`);
          
          field.focus();
          field.value = bestMatch.value;
          
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 300));
          return field.value === bestMatch.value;
        }
        
        // Fallback to regular fill if no good match
        console.log(`⚠️ No good location match found, using regular fill`);
        return await this.fillInputFieldWithBlocking(field, value);
        
      } catch (error) {
        console.error("❌ Error filling location with datalist:", error);
        return await this.fillInputFieldWithBlocking(field, value);
      }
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
        console.log(`📝 Filling textarea with: "${value}"`);
        
        // Try enhanced method first, but handle errors gracefully
        try {
          const success = await this.autofillBlocker.fillFieldWithProtection(textarea, value);
          if (success) {
            return true;
          }
        } catch (error) {
          console.warn("Enhanced textarea fill failed, using basic method:", error);
        }
        
        // Fallback to basic method
        textarea.focus();
        textarea.click();
        textarea.value = '';
        textarea.value = value;
        
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        textarea.dispatchEvent(new Event('blur', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 200));
        
        const success = textarea.value === value;
        console.log(`${success ? '✅' : '❌'} Textarea fill ${success ? 'successful' : 'failed'}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling textarea:", error);
        return false;
      }
    }

    // FIXED: Upload to ACTUAL file fields only (FROM MUX SCRIPT LOGIC)
    async handleActualFileUploads() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL file upload fields (avoiding autofill field)...");
      
      // Handle resume upload
      if (this.resumeFileData) {
        const resumeInputs = this.findActualResumeInputs();
        console.log(`📄 Found ${resumeInputs.length} actual resume input(s)`);
        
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
      
      // Handle cover letter/additional attachments upload  
      if (this.coverLetterFileData) {
        const coverLetterInputs = this.findActualCoverLetterInputs();
        console.log(`📄 Found ${coverLetterInputs.length} actual cover letter input(s)`);
        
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
              console.log("✅ Cover letter uploaded successfully to ACTUAL cover letter field");
              break;
            }
          }
        }
      }
      
      return { uploaded, results };
    }

    // ENHANCED: Find actual resume inputs (avoiding autofill field)
    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Strategy 1: Look for the SECOND file input (if there are exactly 2)
      // This is because the first is usually "autofill from resume" and second is actual resume
      if (allInputs.length === 2) {
        console.log("📄 Strategy 1: Using second file input (actual resume field)");
        return [allInputs[1]];
      }
      
      // Strategy 2: Filter out the "autofill" input and find the "resume" input
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || 
                          context.includes('auto-fill') ||
                          context.includes('autofill from resume');
        
        console.log(`📄 Input context: "${context.substring(0, 100)}..." - Is autofill: ${isAutofill}`);
        
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length > 0) {
        console.log(`📄 Strategy 2: Found ${nonAutofillInputs.length} non-autofill inputs`);
        
        // Prefer inputs that explicitly mention "resume"
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv');
        });
        
        if (resumeInputs.length > 0) {
          console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
          return resumeInputs;
        }
        
        // Return first non-autofill input as fallback
        return [nonAutofillInputs[0]];
      }
      
      // Strategy 3: Use the LAST file input as fallback (assuming autofill is first)
      if (allInputs.length > 0) {
        console.log("📄 Strategy 3: Using last file input as fallback");
        return [allInputs[allInputs.length - 1]];
      }
      
      console.log("📄 No file inputs found");
      return [];
    }

    // ENHANCED: Find actual cover letter inputs
    findActualCoverLetterInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      // Filter for cover letter/additional attachment inputs
      const coverInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isCover = context.includes('cover') || 
                       context.includes('letter') || 
                       context.includes('additional') || 
                       context.includes('attachments');
        
        console.log(`📄 Cover letter check for input: "${context.substring(0, 100)}..." -> ${isCover}`);
        return isCover && this.isFieldVisible(input);
      });
      
      // If no specific cover letter input found but there are multiple inputs, use the second one
      if (coverInputs.length === 0 && allInputs.length > 1) {
        console.log("📄 No specific cover letter input found, using second file input");
        return [allInputs[1]];
      }
      
      return coverInputs;
    }

    getFileInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      const placeholder = (input.placeholder || '').toLowerCase();
      
      let parentText = '';
      let currentElement = input.parentElement;
      let depth = 0;
      
      // Get text from parent elements (limited depth to avoid too much text)
      while (currentElement && depth < 3) {
        const elementText = currentElement.textContent || '';
        if (elementText.length < 200) { // Only include reasonable length text
          parentText += ' ' + elementText.toLowerCase();
        }
        currentElement = currentElement.parentElement;
        depth++;
      }
      
      const container = input.closest('div, section, fieldset');
      let containerText = '';
      if (container) {
        containerText = container.textContent.toLowerCase();
      }
      
      const fullContext = `${labelText} ${placeholder} ${parentText} ${containerText}`.toLowerCase();
      return fullContext;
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
      if (window.snowflakesMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.snowflakesMessageHandler);
      }
    }
  }

  // Initialize the Snowflakes form filler
  const snowflakesFiller = new SnowflakesFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    snowflakesFiller.destroy();
  });

  window.snowflakesFiller = snowflakesFiller;
  
  console.log("✅ Snowflakes form filler initialized and ready - FIXED VERSION");
}