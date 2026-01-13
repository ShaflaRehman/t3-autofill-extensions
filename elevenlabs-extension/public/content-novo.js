/* global chrome */
// content-novo.js - Novo Content Script - Enhanced Smart Resume Strategy (Based on Mux)

if (window.novoAutofillLoaded) {
  console.log("🔄 Novo autofill script already loaded");
} else {
  window.novoAutofillLoaded = true;

  console.log("🎯 Novo Autofill Loaded on:", window.location.href);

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

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Novo');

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
        console.log('🎨 Added SUPER anti-autofill CSS for Novo');
      } catch (error) {
        console.warn('Failed to add anti-autofill CSS:', error);
      }

      this.startContinuousMonitoring();
    }

    startContinuousMonitoring() {
      this.monitorInterval = setInterval(() => {
        document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input[type="url"], textarea').forEach(input => {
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

  class NovoFormFiller {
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
        console.log("✅ Novo form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'novo'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Novo form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Novo");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { novo: { name: "Novo" } } };
      }
    }

    setupMessageHandlers() {
      if (window.novoMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.novoMessageHandler);
      }

      window.novoMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Novo: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'novo' });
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
                resumeId: this.resumeFileData?.uniqueId
              });
            })
            .catch(error => {
              console.error("❌ Failed to force refresh data:", error);
              sendResponse({ success: false, error: error.message });
            });
          return true;
        }

        if (request.action === 'fillForm') {
          // Check for Novo site
          const isNovo = window.location.href.includes('jobs.ashbyhq.com/novo');
          
          if (!isNovo) {
            console.log("📋 Not Novo site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Novo site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Novo script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Novo: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Novo: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Novo: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Novo: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.novoMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData", "coverLetterFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          this.coverLetterFileData = result.coverLetterFileData || null;
          
          console.log("📊 Novo: Loaded data:", {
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
      console.group("🚀 Novo Form Fill Starting - ENHANCED SMART RESUME STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Novo form with ENHANCED SMART RESUME strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ SMART STRATEGY: Fill fields FIRST, then upload files to ACTUAL file fields
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        // Define field order for Novo form
        const fieldOrder = [
          'name', 'email', 'phone', 'linkedinProfile', 'website', 'pronouns',
          'noticePeriod', 'noticePeriodNegotiable', 'workAuthorized', 'visaSponsorship'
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
        
        // ⭐ STEP 2: Upload files to the ACTUAL file fields (NOT autofill field)
        if (includeFileUpload) {
          console.log("📄 STEP 2: Uploading files to the ACTUAL file fields...");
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
          company: "Novo",
          strategy: "enhanced-smart-resume-strategy"
        };
        
        console.log("🎉 Novo fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Novo fill error:", error);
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
      console.log("⏳ Waiting for Novo form to load...");
      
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
          () => this.findByPlaceholder(['phone', 'mobile']),
          () => this.findByName(['phone', 'mobile', 'telephone'])
        ],
        
        linkedinProfile: [
          () => this.findByLabel(['linkedin profile', 'linkedin']),
          () => this.findByPlaceholder(['linkedin', 'linkedin.com']),
          () => this.findByName(['linkedin', 'linkedinProfile'])
        ],
        
        website: [
          () => this.findByLabel(['website', 'personal website']),
          () => this.findByPlaceholder(['website', 'portfolio']),
          () => this.findByName(['website', 'portfolio'])
        ],
        
        noticePeriod: [
          () => this.findAshbyRadioGroupByLabel(['notice period', 'notice period at your current organization']),
          () => this.findByLabel(['notice period', 'notice period at your current organization']),
          () => this.findRadioGroupByText(['notice period at your current organization'])
        ],
        
        noticePeriodNegotiable: [
          () => this.findNegotiableButtonGroup(),
          () => this.findCustomButtonGroupByLabel(['notice period negotiable', 'is your notice period negotiable']),
          () => this.findAshbyRadioGroupByLabel(['notice period negotiable'])
        ],
        
        workAuthorized: [
          () => this.findCustomButtonGroupByLabel(['authorized to work', 'work in the united states']),
          () => this.findAshbyRadioGroupByLabel(['authorized to work', 'work in the united states']),
          () => this.findCustomButtonGroupByText(['authorized to work', 'work in the united states'])
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['visa sponsorship', 'require visa sponsorship']),
          () => this.findAshbyRadioGroupByLabel(['visa sponsorship', 'require visa sponsorship']),
          () => this.findCustomButtonGroupByText(['visa sponsorship', 'require visa sponsorship'])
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

    // Enhanced Custom button group detection with value-specific validation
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
              console.log(`✅ Found custom button group with ${buttons.length} buttons for label: "${text}"`);
              
              // Log button contents for debugging
              const buttonTexts = Array.from(buttons).map(b => b.textContent.trim());
              console.log(`🔍 Button contents:`, buttonTexts);
              
              // ENHANCED: Validate that this is the RIGHT button group for negotiable notice period
              if (searchTerms.some(term => term.includes('notice period') && term.includes('negotiable'))) {
                // Looking for negotiable question - should have Yes/No buttons
                const hasYesNo = buttonTexts.some(btnText => 
                  btnText.toLowerCase() === 'yes' || btnText.toLowerCase() === 'no'
                );
                const hasTimeRanges = buttonTexts.some(btnText => 
                  btnText.includes('days') || btnText.includes('Days') ||
                  btnText.match(/\d+/)
                );
                
                if (!hasYesNo || hasTimeRanges) {
                  console.log(`⚠️ Skipping button group - not Yes/No for negotiable question`);
                  continue;
                }
                console.log(`✅ Validated negotiable notice period Yes/No button group`);
              }
              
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
              console.log(`✅ Found custom button group by text with ${buttons.length} buttons`);
              
              // Log button contents for debugging
              const buttonTexts = Array.from(buttons).map(b => b.textContent.trim());
              console.log(`🔍 Button contents:`, buttonTexts);
              
              // ENHANCED: Validate that this is the RIGHT button group for negotiable notice period
              if (searchTerms.some(term => term.includes('notice period') && term.includes('negotiable'))) {
                // Looking for negotiable question - should have Yes/No buttons
                const hasYesNo = buttonTexts.some(btnText => 
                  btnText.toLowerCase() === 'yes' || btnText.toLowerCase() === 'no'
                );
                const hasTimeRanges = buttonTexts.some(btnText => 
                  btnText.includes('days') || btnText.includes('Days') ||
                  btnText.match(/\d+/)
                );
                
                if (!hasYesNo || hasTimeRanges) {
                  console.log(`⚠️ Skipping button group - not Yes/No for negotiable question`);
                  container = container.parentElement;
                  continue;
                }
                console.log(`✅ Validated negotiable notice period Yes/No button group`);
              }
              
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

    // Method to find radio groups by text content
    findRadioGroupByText(searchTerms) {
      console.log(`🔍 Looking for radio group by text with terms: ${searchTerms.join(', ')}`);
      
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
          let container = textNode.parentElement;
          while (container && container !== document.body) {
            const radioInputs = container.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              console.log(`✅ Found radio group by text with ${radioInputs.length} radio options`);
              
              // Log radio option values for debugging
              const radioValues = Array.from(radioInputs).map(r => r.value || 'no value');
              console.log(`🔍 Radio values:`, radioValues);
              
              return {
                type: 'ashbyRadio',
                container: container,
                radioInputs: Array.from(radioInputs),
                labels: Array.from(container.querySelectorAll('label'))
              };
            }
            container = container.parentElement;
          }
        }
      }
      
      console.log(`❌ No radio group found by text`);
      return null;
    }

    // Specific method for finding notice period negotiable Yes/No button groups
    findNegotiableButtonGroup() {
      console.log(`🔍 Looking specifically for notice period negotiable Yes/No button group`);
      
      // Look for labels containing "negotiable"
      const labels = document.querySelectorAll('label');
      
      for (const label of labels) {
        const labelText = label.textContent.toLowerCase();
        
        // Check if this label is specifically about negotiable notice period
        if (labelText.includes('negotiable') && labelText.includes('notice period')) {
          console.log(`🎯 Found negotiable notice period label: "${label.textContent}"`);
          
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            const buttons = container.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_"]');
            
            if (buttons.length > 0) {
              // Check if these are Yes/No buttons (not time range buttons)
              const buttonTexts = Array.from(buttons).map(b => b.textContent.toLowerCase().trim());
              console.log(`🔍 Negotiable button contents:`, buttonTexts);
              
              const hasYesNo = buttonTexts.some(text => text === 'yes' || text === 'no');
              const hasTimeRanges = buttonTexts.some(text => text.includes('days') && text.match(/\d+/));
              
              if (hasYesNo && !hasTimeRanges) {
                console.log(`✅ Found negotiable notice period Yes/No button group`);
                return {
                  type: 'customButtons',
                  buttons: Array.from(buttons),
                  container,
                  hiddenCheckbox: container.querySelector('input[type="checkbox"]')
                };
              } else {
                console.log(`⚠️ Skipping - found buttons but not Yes/No format for negotiable`);
              }
            }
          }
        }
      }
      
      console.log(`❌ No specific negotiable notice period button group found`);
      return null;
    }

    // Specific method for finding notice period button groups
    findNoticePeriodButtonGroup() {
      console.log(`🔍 Looking specifically for notice period button group with time ranges`);
      
      // Look for buttons that contain time ranges (days, numbers)
      const allButtons = document.querySelectorAll('button');
      
      for (const button of allButtons) {
        const buttonText = button.textContent.toLowerCase();
        
        // Check if this button contains time range patterns
        if (buttonText.includes('days') && (buttonText.includes('30') || buttonText.includes('60') || buttonText.includes('90'))) {
          console.log(`🎯 Found notice period button: "${button.textContent}"`);
          
          // Find the container with all related buttons
          let container = button.parentElement;
          while (container && container !== document.body) {
            const siblingButtons = container.querySelectorAll('button');
            
            // Check if this container has multiple time range buttons
            const timeRangeButtons = Array.from(siblingButtons).filter(btn => {
              const text = btn.textContent.toLowerCase();
              return text.includes('days') && text.match(/\d+/);
            });
            
            if (timeRangeButtons.length >= 2) { // Should have multiple options
              console.log(`✅ Found notice period button group with ${timeRangeButtons.length} time range options`);
              console.log(`🔍 Time range buttons:`, timeRangeButtons.map(b => b.textContent.trim()));
              
              return {
                type: 'customButtons',
                buttons: timeRangeButtons,
                container,
                hiddenCheckbox: container.querySelector('input[type="checkbox"]')
              };
            }
            
            container = container.parentElement;
          }
        }
      }
      
      console.log(`❌ No specific notice period button group found`);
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

    // Enhanced Custom button group filling (Based on Mux logic)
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

    // Enhanced button matching logic (From Mux)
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
      
      // Notice period matching
      if (valueToMatch.includes('days') || buttonText.includes('days')) {
        if (buttonText.includes(valueToMatch) || valueToMatch.includes(buttonText)) {
          console.log(`   ✅ DAYS match: "${buttonText}" contains "${valueToMatch}"`);
          return true;
        }
      }
      
      // General partial matching as fallback (for longer values only)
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

    // Enhanced Ashby radio group filling (From Mux logic)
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

    // Helper methods for enhanced radio handling (From Mux)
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
        // Return the first label in the container as fallback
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
          console.log(`🖱️ Click attempt ${attempt + 1} for radio`);
          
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
              // Final wait to ensure selection is stable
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

    // Enhanced file upload handling (Based on Mux strategy)
    async handleActualFileUploads() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL file upload fields...");
      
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
      
      // Handle cover letter upload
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

    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Strategy 1: Look for the SECOND file input (if there are exactly 2)
      if (allInputs.length === 2) {
        console.log("📄 Strategy 1: Using second file input (actual resume field)");
        return [allInputs[1]];
      }
      
      // Strategy 2: Filter out the "autofill" input and find the "resume" input
      const resumeInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || 
                          context.includes('auto-fill') ||
                          context.includes('autofill from resume');
        
        const isResume = context.includes('resume') || context.includes('cv');
        
        return !isAutofill && isResume && this.isFieldVisible(input);
      });
      
      if (resumeInputs.length > 0) {
        console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
        return resumeInputs;
      }
      
      // Strategy 3: Use the LAST file input as fallback
      if (allInputs.length > 0) {
        console.log("📄 Strategy 3: Using last file input as fallback");
        return [allInputs[allInputs.length - 1]];
      }
      
      console.log("📄 No resume inputs found");
      return [];
    }

    findActualCoverLetterInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      // Strategy: Find inputs with "cover letter" context
      const coverLetterInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isCoverLetter = context.includes('cover letter') || 
                             context.includes('cover-letter') ||
                             context.includes('coverletter');
        
        return isCoverLetter && this.isFieldVisible(input);
      });
      
      console.log(`📄 Found ${coverLetterInputs.length} cover letter inputs`);
      return coverLetterInputs;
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
      if (window.novoMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.novoMessageHandler);
      }
    }
  }

  // Initialize the Novo form filler
  const novoFormFiller = new NovoFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    novoFormFiller.destroy();
  });

  window.novoFormFiller = novoFormFiller;
  
  console.log("✅ Novo form filler initialized and ready");
}