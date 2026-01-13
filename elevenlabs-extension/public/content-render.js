/* global chrome */
// content-render.js - Render Content Script - Smart Resume Strategy

if (window.renderAutofillLoaded) {
  console.log("🔄 Render autofill script already loaded");
} else {
  window.renderAutofillLoaded = true;

  console.log("🎯 Render Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class (same as other scripts)
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Render');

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
        console.log('🎨 Added SUPER anti-autofill CSS for Render');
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

  class RenderFormFiller {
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
        console.log("✅ Render form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'render'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Render form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Render");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { render: { name: "Render" } } };
      }
    }

    setupMessageHandlers() {
      if (window.renderMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.renderMessageHandler);
      }

      window.renderMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Render: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'render' });
          return;
        }

        if (request.action === 'debugFileUpload') {
          console.log("🐛 DEBUG: File upload troubleshooting...");
          this.debugFileUpload();
          sendResponse({ success: true, message: "Debug info logged to console" });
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
          // Check for Render site
          const isRender = window.location.href.includes('jobs.ashbyhq.com/render');
          
          if (!isRender) {
            console.log("📋 Not Render site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Render site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Render script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Render: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Render: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Render: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Render: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.renderMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 Render: Loaded data:", {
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
      console.group("🚀 Render Form Fill Starting - SMART RESUME STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Render form with SMART RESUME strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ SMART STRATEGY: Fill fields FIRST, then upload resume to ACTUAL resume field
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        // Define field order for Render form
        const fieldOrder = [
          'name', 'email', 'phone', 'location', 'currentCompany', 'currentTitle',
          'website', 'pronouns', 'linkedinProfile', 'github', 'whyInterested',
          'willWorkInOffice', 'workEligible', 'visaSponsorship'
        ];
        
        // Fill ALL fields FIRST
        for (const fieldType of fieldOrder) {
          let value = this.autofillData[fieldType];
          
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
        
        // ⭐ STEP 2: Upload files to ACTUAL file fields (NOT autofill fields) - MUX STRATEGY
        if (includeFileUpload) {
          console.log("📄 STEP 2: Uploading files using MUX STRATEGY...");
          const fileResults = await this.handleFileUploadsLikeMux();
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "Render",
          strategy: "smart-resume-strategy"
        };
        
        console.log("🎉 Render fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Render fill error:", error);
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
      console.log("⏳ Waiting for Render form to load...");
      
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
          () => this.findByLabel(['name', 'full name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'fullname', 'full_name'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email address', 'email']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phone: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone', 'phone number']),
          () => this.findByPlaceholder(['phone']),
          () => this.findByName(['phone', 'phoneNumber'])
        ],
        
        location: [
          () => this.findByLabel(['location', 'current location']),
          () => this.findByPlaceholder(['location', 'city']),
          () => this.findByName(['location', 'currentLocation'])
        ],
        
        currentCompany: [
          () => this.findByLabel(['current or most recent company', 'current company', 'company']),
          () => this.findByPlaceholder(['company']),
          () => this.findByName(['currentCompany', 'company'])
        ],
        
        currentTitle: [
          () => this.findByLabel(['current or most recent title', 'current title', 'title']),
          () => this.findByPlaceholder(['title']),
          () => this.findByName(['currentTitle', 'title'])
        ],
        
        website: [
          () => this.findByLabel(['website', 'personal website']),
          () => this.findByPlaceholder(['website', 'http']),
          () => this.findByName(['website', 'personalWebsite'])
        ],
        
        pronouns: [
          () => this.findByLabel(['pronouns', 'share your pronouns']),
          () => this.findByPlaceholder(['pronouns', 'she/her', 'he/him']),
          () => this.findByName(['pronouns'])
        ],
        
        linkedinProfile: [
          () => this.findByLabel(['linkedin profile', 'linkedin']),
          () => this.findByPlaceholder(['linkedin', 'linkedin.com']),
          () => this.findByName(['linkedin', 'linkedinProfile'])
        ],
        
        github: [
          () => this.findByLabel(['github']),
          () => this.findByPlaceholder(['github', 'github.com']),
          () => this.findByName(['github', 'githubProfile'])
        ],
        
        whyInterested: [
          () => this.findByLabel(['why you are interested in render', 'why interested']),
          () => this.findByPlaceholder(['why interested', 'render']),
          () => this.findByName(['whyInterested', 'interest'])
        ],
        
        willWorkInOffice: [
          () => this.findAshbyRadioGroupByLabel(['willing to work in the san francisco office']),
          () => this.findCustomButtonGroupByLabel(['san francisco office', 'office']),
          () => this.findCustomButtonGroupByText(['office'])
        ],
        
        workEligible: [
          () => this.findAshbyRadioGroupByLabel(['legally authorized to work']),
          () => this.findCustomButtonGroupByLabel(['authorized to work', 'legally authorized']),
          () => this.findCustomButtonGroupByText(['authorized to work'])
        ],
        
        visaSponsorship: [
          () => this.findAshbyRadioGroupByLabel(['visa sponsorship', 'require visa sponsorship']),
          () => this.findCustomButtonGroupByLabel(['sponsorship', 'visa']),
          () => this.findCustomButtonGroupByText(['sponsorship', 'visa'])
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

    // Custom button group detection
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

    // Ashby radio group detection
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

    // Enhanced filling methods (same as mux.js)
    async fillCustomButtonGroup(buttonGroup, value) {
      try {
        console.log(`🔘 Filling custom button group with: "${value}"`);
        
        const { buttons, container, hiddenCheckbox } = buttonGroup;
        
        if (buttons[0]) {
          buttons[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 500));
        }
        
        for (const button of buttons) {
          const buttonText = button.textContent.toLowerCase().trim();
          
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

    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      // EXACT text match first
      if (buttonText === valueToMatch) {
        return true;
      }
      
      // PRECISE Yes/No matching
      if (valueToMatch === 'yes') {
        return buttonText.startsWith('yes') || buttonText === 'yes';
      }
      
      if (valueToMatch === 'no') {
        return buttonText.startsWith('no') || buttonText === 'no';
      }
      
      // Partial matching as fallback
      if (valueToMatch !== 'yes' && valueToMatch !== 'no') {
        if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) {
          return true;
        }
        if (valueToMatch.includes(buttonText) && buttonText.length > 2) {
          return true;
        }
      }
      
      return false;
    }

    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        
        const { container, radioInputs } = radioGroup;
        
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        for (const radio of radioInputs) {
          const label = this.findRadioLabel(radio, container);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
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
          radio.focus();
          await new Promise(r => setTimeout(r, 200));
          
          if (label) {
            label.click();
          } else {
            radio.click();
          }
          
          await new Promise(r => setTimeout(r, 500));
          
          if (radio.checked) {
            return true;
          }
          
        } catch (error) {
          console.error(`❌ Click attempt ${attempt + 1} failed:`, error);
        }
      }
      
      return false;
    }

    async fillInputFieldWithBlocking(field, value) {
      try {
        const success = await this.autofillBlocker.fillFieldWithProtection(field, value);
        return success || await this.basicFillMethod(field, value);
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

    // RENDER STRATEGY: Handle file uploads to hidden inputs (like Render uses)
    async handleFileUploadsLikeMux() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Using RENDER STRATEGY for hidden file inputs...");
      
      // Find the specific hidden inputs that Render uses
      const resumeInput = document.getElementById('_systemfield_resume');
      const coverLetterInput = document.getElementById('cover_letter');
      
      console.log(`📄 Render inputs found:`, {
        resume: resumeInput ? '✅ Found' : '❌ Missing',
        coverLetter: coverLetterInput ? '✅ Found' : '❌ Missing'
      });
      
      // Upload resume to hidden resume input
      if (this.resumeFileData && resumeInput) {
        console.log("📄 Uploading resume to hidden input: _systemfield_resume");
        const resumeFile = this.base64ToFile(
          this.resumeFileData.data,
          this.resumeFileData.name,
          this.resumeFileData.type
        );
        
        if (resumeFile) {
          const success = await this.uploadToHiddenInput(resumeInput, resumeFile, 'resume');
          if (success) {
            uploaded = true;
            results.resume = 'success';
            console.log("✅ Resume uploaded successfully to hidden input");
          } else {
            results.resume = 'failed';
            console.warn("⚠️ Resume upload failed");
          }
        }
      } else if (!this.resumeFileData) {
        console.log("📄 No resume data available");
        results.resume = 'no_data';
      } else if (!resumeInput) {
        console.warn("📄 Resume input not found");
        results.resume = 'input_not_found';
      }
      
      // Upload cover letter to hidden cover letter input
      if (this.coverLetterFileData && coverLetterInput) {
        console.log("📄 Uploading cover letter to hidden input: cover_letter");
        const coverLetterFile = this.base64ToFile(
          this.coverLetterFileData.data,
          this.coverLetterFileData.name,
          this.coverLetterFileData.type
        );
        
        if (coverLetterFile) {
          const success = await this.uploadToHiddenInput(coverLetterInput, coverLetterFile, 'cover letter');
          if (success) {
            results.coverLetter = 'success';
            console.log("✅ Cover letter uploaded successfully to hidden input");
          } else {
            results.coverLetter = 'failed';
            console.warn("⚠️ Cover letter upload failed");
          }
        }
      } else if (!this.coverLetterFileData) {
        console.log("📄 No cover letter data available");
        results.coverLetter = 'no_data';
      } else if (!coverLetterInput) {
        console.warn("📄 Cover letter input not found");
        results.coverLetter = 'input_not_found';
      }
      
      return { uploaded, results };
    }

    // Upload to hidden input (special method for Render)
    async uploadToHiddenInput(input, file, fileType) {
      try {
        console.log(`📤 Uploading ${fileType} to hidden input:`, {
          id: input.id,
          visible: input.offsetParent !== null,
          disabled: input.disabled
        });
        
        // Store original state
        const originalDisabled = input.disabled;
        const originalReadonly = input.readOnly;
        
        // Temporarily enable the input
        input.disabled = false;
        input.readOnly = false;
        
        // Clear existing files
        input.value = '';
        
        // Create file list and assign
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        input.files = dataTransfer.files;
        
        console.log(`📊 File set on hidden input:`, {
          fileCount: input.files?.length || 0,
          fileName: input.files?.[0]?.name || 'none',
          fileSize: input.files?.[0]?.size || 0
        });
        
        // Dispatch all relevant events
        const events = [
          new Event('focus', { bubbles: true }),
          new Event('input', { bubbles: true }),
          new Event('change', { bubbles: true }),
          new Event('blur', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            input.dispatchEvent(event);
            console.log(`📤 Dispatched ${event.type} on hidden input`);
          } catch (e) {
            console.warn(`Event ${event.type} failed:`, e);
          }
        });
        
        // Try clicking parent elements (might trigger custom UI updates)
        let parent = input.parentElement;
        let depth = 0;
        while (parent && depth < 3) {
          try {
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window
            });
            parent.dispatchEvent(clickEvent);
            console.log(`🖱️ Clicked parent level ${depth + 1} for ${fileType}`);
          } catch (e) {
            console.warn(`Parent click failed:`, e);
          }
          parent = parent.parentElement;
          depth++;
        }
        
        // Wait for processing
        await new Promise(r => setTimeout(r, 1500));
        
        // Restore original state
        input.disabled = originalDisabled;
        input.readOnly = originalReadonly;
        
        // Verify success
        const success = input.files && 
                       input.files.length > 0 && 
                       input.files[0].name === file.name &&
                       input.files[0].size === file.size;
        
        console.log(`📊 Hidden input upload verification for ${fileType}:`, {
          success,
          hasFiles: !!(input.files && input.files.length > 0),
          nameMatch: input.files?.[0]?.name === file.name,
          sizeMatch: input.files?.[0]?.size === file.size,
          finalFileName: input.files?.[0]?.name,
          finalFileSize: input.files?.[0]?.size
        });
        
        return success;
        
      } catch (error) {
        console.error(`❌ Error uploading ${fileType} to hidden input:`, error);
        return false;
      }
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
        console.log(`📤 Uploading file "${file.name}" (${file.size} bytes) to input field...`);
        
        // Scroll to the input to ensure it's visible
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Clear any existing files
        input.value = '';
        
        // Create new file list
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        
        // Set the files
        input.files = dataTransfer.files;
        
        // Focus the input
        input.focus();
        
        // Dispatch events
        const events = [
          new Event('change', { bubbles: true }),
          new Event('input', { bubbles: true }),
          new Event('blur', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            input.dispatchEvent(event);
            console.log(`📤 Dispatched ${event.type} event`);
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });
        
        // Wait for processing
        await new Promise(r => setTimeout(r, 2000));
        
        // Verify upload
        const success = input.files && 
                       input.files.length > 0 && 
                       input.files[0].name === file.name &&
                       input.files[0].size === file.size;
        
        console.log(`${success ? '✅' : '❌'} File upload verification:`, {
          success,
          fileName: file.name,
          fileSize: file.size,
          inputHasFiles: !!(input.files && input.files.length > 0),
          inputFileName: input.files?.[0]?.name,
          inputFileSize: input.files?.[0]?.size
        });
        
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

    debugFileUpload() {
      console.group("🐛 FILE UPLOAD DEBUG - MUX STRATEGY");
      
      // Check if we have file data
      console.log("📊 File Data Status:", {
        hasResumeData: !!this.resumeFileData,
        hasCoverLetterData: !!this.coverLetterFileData,
        resumeName: this.resumeFileData?.name,
        coverLetterName: this.coverLetterFileData?.name
      });
      
      // Find all file inputs
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      console.log(`📄 Found ${allInputs.length} file inputs on page:`);
      
      allInputs.forEach((input, index) => {
        const context = this.getFileInputContext(input);
        const label = this.findAssociatedLabel(input);
        
        console.log(`📄 Input ${index + 1}:`, {
          id: input.id,
          name: input.name,
          visible: this.isFieldVisible(input),
          labelText: label?.textContent?.trim(),
          context: context.substring(0, 100),
          hasFiles: input.files?.length > 0,
          currentFileName: input.files?.[0]?.name
        });
      });
      
      // Test MUX strategy detection
      const actualInputs = this.findActualFileInputs();
      
      console.log("🎯 MUX STRATEGY Results:", {
        totalInputs: allInputs.length,
        actualInputsFound: actualInputs.length,
        uploadPlan: {
          resume: actualInputs.length >= 1 ? 'Will upload to input 1' : 'No input available',
          coverLetter: actualInputs.length >= 2 ? 'Will upload to input 2' : 'No second input available'
        }
      });
      
      console.groupEnd();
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
      if (window.renderMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.renderMessageHandler);
      }
    }
  }

  // Initialize the Render form filler
  const renderFormFiller = new RenderFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    renderFormFiller.destroy();
  });

  window.renderFormFiller = renderFormFiller;
  
  console.log("✅ Render form filler initialized and ready");
}