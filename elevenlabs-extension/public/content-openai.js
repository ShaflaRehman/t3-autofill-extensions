/* global chrome */
// content-openai.js - SIMPLIFIED OpenAI Content Script - Direct Fill Strategy

if (window.openaiAutofillLoaded) {
  console.log("🔄 OpenAI autofill script already loaded");
} else {
  window.openaiAutofillLoaded = true;

  console.log("🎯 OpenAI Autofill Loaded on:", window.location.href);

  // Enhanced AutofillBlocker class (same as Snowflakes)
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for OpenAI');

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
        console.log('🎨 Added SUPER anti-autofill CSS for OpenAI');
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

  class OpenAIFormFiller {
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
        console.log("✅ OpenAI form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'openai'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ OpenAI form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for OpenAI");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { openai: { name: "OpenAI" } } };
      }
    }

    setupMessageHandlers() {
      if (window.openaiMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.openaiMessageHandler);
      }

      window.openaiMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 OpenAI: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'openai' });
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
          // Check for OpenAI site
          const isOpenAI = window.location.href.includes('jobs.ashbyhq.com/openai');
          
          if (!isOpenAI) {
            console.log("📋 Not OpenAI site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not OpenAI site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ OpenAI script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 OpenAI: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ OpenAI: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 OpenAI: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ OpenAI: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.openaiMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 OpenAI: Loaded data:", {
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
      console.group("🚀 OpenAI Form Fill Starting - SIMPLIFIED DIRECT STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling OpenAI form with SIMPLIFIED DIRECT strategy (no override needed)");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ SIMPLIFIED STRATEGY: Fill fields directly with our data
        console.log("📝 STEP 1: Filling fields directly with our data...");
        
        // Define field order for OpenAI form
        const fieldOrder = [
          'name', 'email', 'phoneNumber', 'location', 
          'startDate', 'visaSponsorship', 'workFromOffice',
          'additionalInformation', 'yearsExperience', 'ageConfirmation'
        ];
        
        // DEBUG: Log all available data values
        console.log("📊 DEBUG: All available autofill data:");
        Object.entries(this.autofillData).forEach(([key, value]) => {
          console.log(`   ${key}: "${value}" (type: ${typeof value})`);
        });
        
        // Fill regular fields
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
        
        // ⭐ STEP 2: Upload resume to the SECOND resume field (the actual submission field)
        if (includeFileUpload && this.resumeFileData) {
          console.log("📄 STEP 2: Uploading resume to the SECOND resume field (actual submission)...");
          const fileResults = await this.handleFileUploads();
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "OpenAI",
          strategy: "simplified-direct"
        };
        
        console.log("🎉 OpenAI fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 OpenAI fill error:", error);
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
      console.log("⏳ Waiting for OpenAI form to load...");
      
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
          () => this.findByLabel(['name', 'full name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'fullname', 'full_name'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email', 'e-mail']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phoneNumber: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone', 'phone number']),
          () => this.findByPlaceholder(['phone', 'number']),
          () => this.findByName(['phone', 'phoneNumber', 'phone_number'])
        ],
        
        location: [
          () => this.findByLabel(['location']),
          () => this.findByPlaceholder(['location', 'city']),
          () => this.findByName(['location', 'city'])
        ],
        
        startDate: [
          () => this.findByLabel(['when can you start', 'start date']),
          () => this.findByPlaceholder(['start', 'date']),
          () => this.findByName(['startDate', 'start_date']),
          () => this.findByType('date')
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['visa sponsorship', 'require sponsorship']),
          () => this.findAshbyRadioGroupByLabel(['visa sponsorship', 'require sponsorship']),
          () => this.findCustomButtonGroupByText(['employment visa status'])
        ],
        
        workFromOffice: [
          () => this.findCustomButtonGroupByLabel(['work from our us office', 'work from our office']),
          () => this.findAshbyRadioGroupByLabel(['work from our us office', 'work from our office']),
          () => this.findCustomButtonGroupByText(['three days per week'])
        ],
        
        additionalInformation: [
          () => this.findByLabel(['additional information']),
          () => this.findByPlaceholder(['motivation', 'additional']),
          () => this.findByName(['additionalInformation', 'additional_info'])
        ],
        
        yearsExperience: [
          () => this.findByLabel(['years of industry experience', 'industry experience']),
          () => this.findByName(['yearsExperience', 'years_experience']),
          () => this.findSelectByOptions(['7+', '5-7', '2-4', '0-1'])
        ],
        
        ageConfirmation: [
          () => this.findCustomButtonGroupByLabel(['over the age of 18', 'age of 18']),
          () => this.findAshbyRadioGroupByLabel(['over the age of 18', 'age of 18'])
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

    // Custom button group detection (same as before)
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

    findSelectByOptions(options) {
      const selects = document.querySelectorAll('select');
      for (const select of selects) {
        const selectOptions = Array.from(select.options).map(opt => opt.textContent.trim());
        const hasAllOptions = options.every(option => 
          selectOptions.some(selectOpt => selectOpt.includes(option))
        );
        if (hasAllOptions && this.isFieldVisible(select)) {
          return select;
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
        } else if (fieldType === 'startDate') {
          return await this.fillDateField(field, value);
        } else {
          return await this.fillInputFieldWithBlocking(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    // Custom button group filling (using Kraken's working logic)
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
            
            // Set the selected button (using Kraken's working approach)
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

    // Helper method for button matching (using Kraken's working logic)
    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      console.log(`🔍 Matching "${buttonText}" against "${valueToMatch}"`);
      
      // EXACT text match first
      if (buttonText === valueToMatch) {
        console.log(`   ✅ EXACT match: "${buttonText}" === "${valueToMatch}"`);
        return true;
      }
      
      // PRECISE Yes/No matching (using Kraken's working logic)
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
      
      // Partial matching as fallback (using Kraken's working logic)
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

    // Ashby radio group filling (using Kraken's working logic)
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        for (const radio of radioInputs) {
          const label = container.querySelector(`label[for="${radio.id}"]`);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          
          if ((value.toLowerCase() === 'yes' && (labelText === 'yes' || labelText.startsWith('yes'))) ||
              (value.toLowerCase() === 'no' && (labelText === 'no' || labelText.startsWith('no'))) ||
              (labelText.includes(value.toLowerCase()) || value.toLowerCase().includes(labelText))) {
            
            radioInputs.forEach(r => r.checked = false);
            await new Promise(r => setTimeout(r, 300));
            
            radio.checked = true;
            radio.focus();
            radio.click();
            
            if (label) label.click();
            
            radio.dispatchEvent(new Event('change', { bubbles: true }));
            
            await new Promise(r => setTimeout(r, 1000));
            
            const isSelected = radio.checked;
            console.log(`${isSelected ? '✅' : '❌'} Ashby radio selection: ${labelText}`);
            return isSelected;
          }
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // Enhanced date field filling with better persistence
    async fillDateField(field, value) {
      try {
        console.log(`📅 Filling date field with: "${value}"`);
        
        // Scroll field into view
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Focus and clear the field
        field.focus();
        field.click();
        
        // Clear existing value
        field.value = '';
        field.select();
        
        // Try to clear with execCommand (if available)
        try {
          document.execCommand('selectAll', false, null);
          document.execCommand('delete', false, null);
        } catch (e) {
          // execCommand might not be available in newer browsers
        }
        
        // Wait a bit for clearing
        await new Promise(r => setTimeout(r, 200));
        
        // Set the new value using multiple methods for better persistence
        if (field.type === 'date') {
          // For date input, ensure format is YYYY-MM-DD
          let dateValue = value;
          if (value && !value.match(/^\d{4}-\d{2}-\d{2}$/)) {
            // Try to convert to proper format if needed
            const date = new Date(value);
            if (!isNaN(date.getTime())) {
              dateValue = date.toISOString().split('T')[0];
            }
          }
          
          // Set value using property descriptor for better persistence
          const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          if (descriptor && descriptor.set) {
            descriptor.set.call(field, dateValue);
          } else {
            field.value = dateValue;
          }
          
          console.log(`📅 Set date value: "${dateValue}"`);
        } else {
          // For text inputs that might be date fields
          field.value = value;
        }
        
        // Comprehensive event dispatch for better persistence
        const events = [
          new Event('focus', { bubbles: true }),
          new Event('input', { bubbles: true, inputType: 'insertText' }),
          new Event('change', { bubbles: true }),
          new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
          new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }),
          new Event('blur', { bubbles: true }),
          new Event('focusout', { bubbles: true })
        ];
        
        for (const event of events) {
          try {
            field.dispatchEvent(event);
            await new Promise(r => setTimeout(r, 100));
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        }
        
        // Additional wait for form processing
        await new Promise(r => setTimeout(r, 800));
        
        // Verify the value was set and persisted
        const finalValue = field.value;
        const success = finalValue === value || 
                       (field.type === 'date' && finalValue && value);
        
        console.log(`📅 Date field result: "${finalValue}" (expected: "${value}") - ${success ? 'SUCCESS' : 'FAILED'}`);
        
        // If still not set, try one more aggressive approach
        if (!success && field.type === 'date') {
          console.log(`🔄 Trying aggressive date fill...`);
          
          // Focus again
          field.focus();
          
          // Try setting again
          field.value = value;
          
          // Simulate typing the date
          const typeEvent = new Event('input', { 
            bubbles: true, 
            cancelable: true,
            inputType: 'insertText',
            data: value
          });
          
          field.dispatchEvent(typeEvent);
          field.dispatchEvent(new Event('change', { bubbles: true }));
          
          await new Promise(r => setTimeout(r, 500));
          
          const retrySuccess = field.value === value;
          console.log(`🔄 Aggressive date fill result: ${retrySuccess ? 'SUCCESS' : 'FAILED'}`);
          
          return retrySuccess;
        }
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling date field:", error);
        return false;
      }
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

    // SIMPLIFIED file upload handling - only upload to the SECOND resume field
    async handleFileUploads() {
      let uploaded = false;
      const results = {};
      
      // Handle resume upload to the SECOND/ACTUAL resume field
      if (this.resumeFileData) {
        console.log("📄 Looking for the ACTUAL resume upload field (not autofill field)...");
        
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
      
      return { uploaded, results };
    }

    // IMPROVED method to find the ACTUAL resume field (not the autofill one)
    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Log all file inputs for debugging
      allInputs.forEach((input, index) => {
        const context = this.getFileInputContext(input);
        console.log(`📄 File input ${index + 1}: ${context}`);
      });
      
      // Strategy 1: Look for the SECOND file input (if there are exactly 2)
      if (allInputs.length === 2) {
        console.log("📄 Strategy 1: Using second file input (actual resume field)");
        return [allInputs[1]]; // Return the second one
      }
      
      // Strategy 2: Filter out the "autofill" input and find the "resume" input
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || context.includes('auto-fill');
        
        console.log(`📄 Input context check: "${context.substring(0, 50)}..." -> isAutofill: ${isAutofill}`);
        return !isAutofill;
      });
      
      if (nonAutofillInputs.length > 0) {
        console.log(`📄 Strategy 2: Found ${nonAutofillInputs.length} non-autofill inputs`);
        
        // Among non-autofill inputs, find one that mentions "resume"
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv');
        });
        
        if (resumeInputs.length > 0) {
          console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
          return resumeInputs;
        }
        
        // If no specific resume input found, use the first non-autofill input
        console.log("📄 No specific resume input found, using first non-autofill input");
        return [nonAutofillInputs[0]];
      }
      
      // Strategy 3: Fallback - use the last file input (assuming autofill is first)
      if (allInputs.length > 0) {
        console.log("📄 Strategy 3: Using last file input as fallback");
        return [allInputs[allInputs.length - 1]];
      }
      
      console.log("📄 No file inputs found");
      return [];
    }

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
      
      const fullContext = `${labelText} ${placeholder} ${parentText}`.toLowerCase();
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
      if (window.openaiMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.openaiMessageHandler);
      }
    }
  }

  // Initialize the OpenAI form filler
  const openaiFormFiller = new OpenAIFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    openaiFormFiller.destroy();
  });

  window.openaiFormFiller = openaiFormFiller;
  
  console.log("✅ OpenAI form filler initialized and ready");
}