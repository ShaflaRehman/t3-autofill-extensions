/* global chrome */
// content-docker.js - Docker Specific Content Script for Ashby Forms - FIXED VERSION

if (window.dockerAutofillLoaded) {
  console.log("🔄 Docker autofill script already loaded");
} else {
  window.dockerAutofillLoaded = true;

  console.log("🎯 Docker Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class (same as Deel)
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Docker');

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
        console.log('🎨 Added SUPER anti-autofill CSS for Docker');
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

  class DockerFormFiller {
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
        console.log("✅ Docker form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'docker'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Docker form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Docker");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { docker: { name: "Docker" } } };
      }
    }

    setupMessageHandlers() {
      if (window.dockerMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.dockerMessageHandler);
      }

      window.dockerMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Docker: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'docker' });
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
          const isDocker = window.location.href.includes('jobs.ashbyhq.com/docker');
          
          if (!isDocker) {
            console.log("📋 Not Docker site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Docker site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Docker script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Docker: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Docker: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Docker: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Docker: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.dockerMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 Docker: Loaded data:", {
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
      console.group("🚀 Docker Form Fill Starting - SMART CLEAN STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Docker form with CLEAN strategy (fields first, then actual resume upload)");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Fill ALL fields FIRST (avoiding autofill field)
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        const fieldOrder = [
          'name', 'email', 'phoneNumber', 'linkedinLink', 'location', 
          'physicalMailingAddress', 'portfolioUrl', 'portfolioPassword', 
          'comments', 'workAuthorization'
        ];
        
        // DEBUG: Log all available data values
        console.log("📊 DEBUG: All available autofill data:");
        Object.entries(this.autofillData).forEach(([key, value]) => {
          console.log(`   ${key}: "${value}" (type: ${typeof value})`);
        });
        
        // Fill ALL fields FIRST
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
            
            await new Promise(r => setTimeout(r, 800)); // Reasonable delay
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        // ⭐ STEP 2: Upload resume to the ACTUAL resume field (NOT autofill field)
        if (includeFileUpload && this.resumeFileData) {
          console.log("📄 STEP 2: Uploading resume to the ACTUAL resume field (NOT autofill field)...");
          const fileResults = await this.handleActualResumeUpload();
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "Docker",
          strategy: "clean-strategy"
        };
        
        console.log("🎉 Docker fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Docker fill error:", error);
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
      console.log("⏳ Waiting for Docker form to load...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 5) {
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
          () => this.findByLabel(['linkedin', 'linked in', 'linkedin profile']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'linkedin_profile'])
        ],
        
        location: [
          () => this.findByLabel(['location']),
          () => this.findByPlaceholder(['location']),
          () => this.findByName(['location', 'country', 'city'])
        ],
        
        physicalMailingAddress: [
          () => this.findByLabel(['physical mailing address', 'mailing address', 'physical address', 'address']),
          () => this.findByPlaceholder(['physical mailing', 'mailing address', 'address', 'type here']),
          () => this.findByName(['physicalMailingAddress', 'mailing_address', 'physical_address', 'address']),
          () => this.findTextareaByLabel(['physical mailing address', 'mailing address']),
          () => this.findAddressTextareaAfterLocation()
        ],
        
        portfolioUrl: [
          () => this.findByLabel(['portfolio', 'portfolio url']),
          () => this.findByPlaceholder(['portfolio', 'website']),
          () => this.findByName(['portfolio', 'portfolioUrl', 'portfolio_url'])
        ],
        
        portfolioPassword: [
          () => this.findByLabel(['portfolio password', 'password']),
          () => this.findByPlaceholder(['password', 'applicable']),
          () => this.findByName(['portfolioPassword', 'password'])
        ],
        
        comments: [
          () => this.findByLabel(['comments', 'additional information']),
          () => this.findByPlaceholder(['comments', 'notes']),
          () => this.findByName(['comments', 'additional_info'])
        ],
        
        workAuthorization: [
          () => this.findCustomButtonGroupByLabel(['legally authorized to work', 'authorized to work']),
          () => this.findAshbyRadioGroupByLabel(['legally authorized to work', 'authorized to work']),
          () => this.findCustomButtonGroupByText(['legally authorized to work for any employer'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            if (field && (field.type === 'customButtons' || field.type === 'ashbyRadio')) {
              console.log(`✅ Found ${purpose} custom element:`, field.type);
              return field;
            } else if (this.isFieldVisible(field)) {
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

    // Custom button group detection (copied from Deel - IMPROVED)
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

    findCustomButtonGroupByText(searchTerms) {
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
          let container = textNode.parentElement;
          while (container && container !== document.body) {
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_"]');
            if (buttons.length > 0) {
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

    // Ashby radio group detection (from Deel)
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
      const inputs = document.querySelectorAll(`input[type="${type}"]`);
      for (const input of inputs) {
        if (this.isFieldVisible(input)) {
          return input;
        }
      }
      return null;
    }

    // Helper methods from Deel
    findTextareaByLabel(searchTerms) {
      console.log(`🔍 Looking for textarea by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const textarea = this.findAssociatedTextarea(label);
          if (textarea) {
            console.log(`✅ Found textarea by label: "${text}"`);
            return textarea;
          }
        }
      }
      return null;
    }

    findAssociatedTextarea(label) {
      if (label.getAttribute('for')) {
        const textarea = document.getElementById(label.getAttribute('for'));
        if (textarea && textarea.tagName.toLowerCase() === 'textarea') return textarea;
      }
      
      const nested = label.querySelector('textarea');
      if (nested) return nested;
      
      let sibling = label.nextElementSibling;
      while (sibling) {
        if (sibling.tagName.toLowerCase() === 'textarea') {
          return sibling;
        }
        const nestedInSibling = sibling.querySelector('textarea');
        if (nestedInSibling) return nestedInSibling;
        sibling = sibling.nextElementSibling;
      }
      
      return null;
    }

    findAddressTextareaAfterLocation() {
      console.log("🔍 Looking for address textarea after location field...");
      
      const locationField = this.findByLabel(['location']) || 
                           this.findByPlaceholder(['location']) || 
                           this.findByName(['location']);
      
      if (!locationField) {
        console.log("❌ Could not find location field for reference");
        return null;
      }
      
      let currentElement = locationField.parentElement;
      while (currentElement) {
        currentElement = currentElement.nextElementSibling;
        if (!currentElement) break;
        
        const textarea = currentElement.querySelector('textarea');
        if (textarea && this.isFieldVisible(textarea)) {
          console.log("✅ Found textarea after location:", textarea);
          return textarea;
        }
      }
      
      console.log("❌ Could not find address textarea after location");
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

    // Custom button group filling (using Deel's improved logic)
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

    // Helper method for button matching (from Deel)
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
        if (buttonText.startsWith('yes') || buttonText === 'yes') {
          console.log(`   ✅ PRECISE Yes match: "${buttonText}" starts with "yes"`);
          return true;
        }
      }
      
      if (valueToMatch === 'no') {
        if (buttonText.startsWith('no') || buttonText === 'no') {
          console.log(`   ✅ PRECISE No match: "${buttonText}" starts with "no"`);
          return true;
        }
      }
      
      // Partial matching as fallback
      if (valueToMatch !== 'yes' && valueToMatch !== 'no') {
        if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) {
          console.log(`   ✅ PARTIAL match: "${buttonText}" contains "${valueToMatch}"`);
          return true;
        }
        if (valueToMatch.includes(buttonText) && buttonText.length > 2) {
          console.log(`   ✅ PARTIAL match: "${valueToMatch}" contains "${buttonText}"`);
          return true;
        }
      }
      
      console.log(`   ❌ No match: "${buttonText}" does not match "${valueToMatch}"`);
      return false;
    }

    // Ashby radio group filling (from Deel)
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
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
            
            for (const r of radioInputs) {
              r.checked = false;
            }
            await new Promise(r => setTimeout(r, 300));
            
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
        return false;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // Enhanced radio handling methods (from Deel)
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
      if (radio.id) {
        const label = container.querySelector(`label[for="${radio.id}"]`);
        if (label) return label;
      }
      
      const parentLabel = radio.closest('label');
      if (parentLabel) return parentLabel;
      
      const nextLabel = radio.nextElementSibling;
      if (nextLabel && nextLabel.tagName.toLowerCase() === 'label') {
        return nextLabel;
      }
      
      const prevLabel = radio.previousElementSibling;
      if (prevLabel && prevLabel.tagName.toLowerCase() === 'label') {
        return prevLabel;
      }
      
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
      
      if (labelText === valueToMatch || radioValue === valueToMatch) {
        return true;
      }
      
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
      
      if (valueToMatch.length > 3) {
        return labelText.includes(valueToMatch) || valueToMatch.includes(labelText);
      }
      
      return false;
    }

    async clickRadioWithRetry(radio, label, maxRetries = 3) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`🖱️ Click attempt ${attempt + 1} for radio`);
          
          radio.focus();
          await new Promise(r => setTimeout(r, 200));
          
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
              console.log(`✅ Radio selection successful with strategy ${i + 1}`);
              await new Promise(r => setTimeout(r, 500));
              return true;
            }
          }
          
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

    async fillInputFieldWithBlocking(field, value) {
      try {
        const success = await this.autofillBlocker.fillFieldWithProtection(field, value);
        
        if (success) {
          return true;
        } else {
          return await this.basicFillMethod(field, value);
        }
        
      } catch (error) {
        console.error("❌ Error in enhanced fill, trying fallback:", error);
        return await this.basicFillMethod(field, value);
      }
    }

    async basicFillMethod(field, value) {
      try {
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
        
        return field.value === value;
        
      } catch (error) {
        console.error("❌ Basic fill method failed:", error);
        return false;
      }
    }

    async fillRadioField(radio, value) {
      try {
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

    // NEW METHOD: Handle upload to ACTUAL resume field only (from Deel)
    async handleActualResumeUpload() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL resume upload field (avoiding autofill field)...");
      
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
      
      return { uploaded, results };
    }

    // NEW METHOD: Find ACTUAL resume inputs (from Deel's smart detection)
    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Log all file inputs for debugging
      allInputs.forEach((input, index) => {
        const context = this.getFileInputContext(input);
        console.log(`📄 File input ${index + 1}: "${context.substring(0, 100)}..."`);
      });
      
      // Strategy 1: Look for the SECOND file input (if there are exactly 2)
      if (allInputs.length === 2) {
        console.log("📄 Strategy 1: Using second file input (actual resume field)");
        return [allInputs[1]]; // Return the second one (actual resume field)
      }
      
      // Strategy 2: Filter out the "autofill" input and find the "resume" input
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || 
                          context.includes('auto-fill') ||
                          context.includes('autofill from resume');
        
        console.log(`📄 Input context check: "${context.substring(0, 50)}..." -> isAutofill: ${isAutofill}`);
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length > 0) {
        console.log(`📄 Strategy 2: Found ${nonAutofillInputs.length} non-autofill inputs`);
        
        // Among non-autofill inputs, find one that mentions "resume" or "cv"
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv') || context.includes('your resume');
        });
        
        if (resumeInputs.length > 0) {
          console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
          return resumeInputs;
        }
        
        // If no specific resume input found, use the first non-autofill input
        console.log("📄 No specific resume input found, using first non-autofill input");
        return [nonAutofillInputs[0]];
      }
      
      // Strategy 3: If we can't distinguish, prefer the LAST file input
      if (allInputs.length > 0) {
        console.log("📄 Strategy 3: Using last file input as fallback");
        return [allInputs[allInputs.length - 1]];
      }
      
      console.log("📄 No file inputs found");
      return [];
    }

    // IMPROVED method to get file input context (from Deel)
    getFileInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      const placeholder = (input.placeholder || '').toLowerCase();
      
      // Look at parent elements for context
      let parentText = '';
      let currentElement = input.parentElement;
      let depth = 0;
      
      while (currentElement && depth < 3) {
        const elementText = currentElement.textContent || '';
        if (elementText.length < 200) { // Avoid huge text blocks
          parentText += ' ' + elementText.toLowerCase();
        }
        currentElement = currentElement.parentElement;
        depth++;
      }
      
      // Also check for specific autofill indicators in the surrounding area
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
      if (window.dockerMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.dockerMessageHandler);
      }
    }
  }

  // Initialize the Docker form filler
  const dockerFiller = new DockerFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    dockerFiller.destroy();
  });

  window.dockerFiller = dockerFiller;
  
  console.log("✅ Docker form filler initialized and ready");
}