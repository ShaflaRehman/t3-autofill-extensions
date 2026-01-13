/* global chrome */
// content-ironclad.js - Ironclad Content Script - Enhanced Version with Jasper Improvements

if (window.ironcladAutofillLoaded) {
  console.log("🔄 Ironclad autofill script already loaded");
} else {
  window.ironcladAutofillLoaded = true;

  console.log("🎯 Enhanced Ironclad Autofill Loaded on:", window.location.href);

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

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Ironclad');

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
        console.log('🎨 Added SUPER anti-autofill CSS for Ironclad');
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

  class IroncladFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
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
        console.log("✅ Enhanced Ironclad form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'ironclad'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Ironclad form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Ironclad");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { ironclad: { name: "Ironclad" } } };
      }
    }

    setupMessageHandlers() {
      if (window.ironcladMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.ironcladMessageHandler);
      }

      window.ironcladMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Ironclad: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'ironclad' });
          return;
        }

        if (request.action === 'forceDataRefresh') {
          console.log("🔄 FORCE refreshing ALL data from storage...");
          this.autofillData = null;
          this.resumeFileData = null;
          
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
          // Check for Ironclad site
          const isIronclad = window.location.href.includes('jobs.ashbyhq.com/ironcladhq') || 
                           window.location.href.includes('jobs.ashbyhq.com/Ironcladhq');
          
          if (!isIronclad) {
            console.log("📋 Not Ironclad site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Ironclad site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Ironclad script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Ironclad: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Ironclad: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Ironclad: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Ironclad: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.ironcladMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 Ironclad: Loaded data:", {
            hasAutofillData: !!this.autofillData,
            hasResume: !!this.resumeFileData,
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
      console.group("🚀 Enhanced Ironclad Form Fill Starting");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Ironclad form with ENHANCED strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Fill ALL fields FIRST, then upload resume to ACTUAL resume field
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        // Define field order for Ironclad form
        const fieldOrder = [
          'name', 'email', 'phoneNumber', 'location', 'currentCompany', 
          'linkedinLink', 'portfolioUrl', 'portfolioPassword', 'pronouns', 'pronounsOther',
          'textConsent', 'visaSponsorship'
        ];
        
        // Fill ALL fields FIRST
        for (const fieldType of fieldOrder) {
          let value = this.autofillData[fieldType];
          
          // Skip pronounsOther if pronouns is not "Other"
          if (fieldType === 'pronounsOther' && this.autofillData.pronouns !== 'Other') {
            console.log(`⏩ Skipping ${fieldType} (pronouns is not 'Other')`);
            continue;
          }
          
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
        
        // ⭐ STEP 2: Upload resume to the ACTUAL resume field (NOT autofill field)
        if (includeFileUpload && this.resumeFileData) {
          console.log("📄 STEP 2: Uploading resume to the ACTUAL resume field...");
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
          company: "Ironclad",
          strategy: "enhanced-strategy"
        };
        
        console.log("🎉 Enhanced Ironclad fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Ironclad fill error:", error);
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
      console.log("⏳ Waiting for Ironclad form to load...");
      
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
      console.log(`📄 Current page has ${document.querySelectorAll('input, textarea, select').length} total form fields`);
      console.log(`📄 Current page has ${document.querySelectorAll('input[type="radio"]').length} radio buttons`);
      console.log(`📄 Current page has ${document.querySelectorAll('select').length} select dropdowns`);
      
      const strategies = {
        name: [
          () => this.findByLabel(['full name', 'name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'fullname', 'full_name'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email address', 'email']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phoneNumber: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone number', 'phone']),
          () => this.findByPlaceholder(['phone', 'number']),
          () => this.findByName(['phone', 'phoneNumber', 'phone_number'])
        ],
        
        location: [
          () => this.findByLabel(['location', 'city of residence']),
          () => this.findByPlaceholder(['location', 'city', 'state']),
          () => this.findByName(['location', 'city'])
        ],
        
        currentCompany: [
          () => this.findByLabel(['current company', 'company']),
          () => this.findByPlaceholder(['company', 'current company']),
          () => this.findByName(['currentCompany', 'company'])
        ],
        
        linkedinLink: [
          () => this.findByLabel(['linkedin']),
          () => this.findByPlaceholder(['linkedin', 'linkedin.com']),
          () => this.findByName(['linkedin', 'linkedinLink'])
        ],
        
        portfolioUrl: [
          () => this.findByLabel(['additional portfolio', 'website', 'portfolio']),
          () => this.findByPlaceholder(['portfolio', 'website']),
          () => this.findByName(['portfolio', 'website', 'portfolioUrl'])
        ],
        
        portfolioPassword: [
          () => this.findByLabel(['portfolio password', 'website password', 'password if applicable', 'portfolio/website password']),
          () => this.findByPlaceholder(['password', 'portfolio password', 'website password']),
          () => this.findByName(['portfolioPassword', 'portfolio_password', 'password', 'websitePassword']),
          () => this.findByType('password'),
          () => this.findInputNearText(['password', 'portfolio', 'website'])
        ],
        
        pronouns: [
          () => this.findEnhancedSelectByLabel(['pronouns']),
          () => this.findByLabel(['pronouns']),
          () => this.findCustomButtonGroupByLabel(['pronouns']),
          () => this.findAshbyRadioGroupByLabel(['pronouns']),
          () => this.findRegularRadioGroupByLabel(['pronouns']),
          () => this.findByName(['pronouns']),
          () => this.findRegularRadioGroupByText(['she/her', 'he/him', 'they/them'])
        ],
        
        pronounsOther: [
          () => this.findByLabel(['other', 'please let us know your pronouns', 'if other']),
          () => this.findByPlaceholder(['pronouns', 'other pronouns']),
          () => this.findByName(['pronounsOther', 'other_pronouns'])
        ],
        
        textConsent: [
          () => this.findCustomButtonGroupByLabel(['text message', 'consent to receiving text messages', 'agreement to receive text message', 'check yes or no to indicate your agreement']),
          () => this.findAshbyRadioGroupByLabel(['text message', 'consent to receiving text messages', 'text message updates']),
          () => this.findRegularRadioGroupByLabel(['text message', 'consent to receiving text messages', 'agreement to receive text message', 'check yes or no to indicate your agreement']),
          () => this.findRegularRadioGroupByText(['yes - i consent to receiving text messages', 'no - i do not consent to receiving text messages']),
          () => this.findYesNoButtonsByContext(['text message', 'consent', 'receiving text'])
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['sponsor', 'immigration', 'h-1b', 'employment-based immigration']),
          () => this.findAshbyRadioGroupByLabel(['sponsor', 'immigration', 'h-1b', 'employment-based immigration']),
          () => this.findYesNoButtonsByContext(['sponsor', 'immigration', 'visa'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Handle different field types
            if (field.type === 'customButtons' || field.type === 'ashbyRadio') {
              // For custom button groups and Ashby radio groups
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

    // ===== ENHANCED FIELD FINDING METHODS (from Jasper improvements) =====

    // Enhanced select field finding with better matching
    findEnhancedSelectByLabel(searchTerms) {
      console.log(`🔍 Looking for enhanced select by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          console.log(`🔍 Found potential label: "${text}"`);
          const select = this.findAssociatedSelect(label);
          if (select) {
            console.log(`✅ Found associated select with ${select.options.length} options`);
            return select;
          }
        }
      }
      return null;
    }

    findAssociatedSelect(label) {
      if (label.getAttribute('for')) {
        const select = document.getElementById(label.getAttribute('for'));
        if (select && select.tagName.toLowerCase() === 'select') return select;
      }
      
      const nested = label.querySelector('select');
      if (nested) return nested;
      
      let sibling = label.nextElementSibling;
      while (sibling) {
        if (sibling.tagName.toLowerCase() === 'select') {
          return sibling;
        }
        const nestedInSibling = sibling.querySelector('select');
        if (nestedInSibling) return nestedInSibling;
        sibling = sibling.nextElementSibling;
      }
      
      return null;
    }

    // Enhanced Yes/No button detection by context
    findYesNoButtonsByContext(searchTerms) {
      console.log(`🔍 Looking for Yes/No buttons by context: ${searchTerms.join(', ')}`);
      
      // Look for text nodes containing our search terms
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
          console.log(`🔍 Found relevant text: "${text.substring(0, 100)}..."`);
          
          // Look for buttons near this text
          let parent = textNode.parentElement;
          let depth = 0;
          
          while (parent && depth < 5) {
            const buttons = parent.querySelectorAll('button');
            const yesNoButtons = Array.from(buttons).filter(btn => {
              const btnText = btn.textContent.toLowerCase().trim();
              return btnText.includes('yes') || btnText.includes('no') || 
                     btnText.startsWith('yes') || btnText.startsWith('no');
            });
            
            if (yesNoButtons.length >= 2) {
              console.log(`✅ Found ${yesNoButtons.length} Yes/No buttons near relevant text`);
              return {
                type: 'customButtons',
                buttons: yesNoButtons,
                container: parent
              };
            }
            
            parent = parent.parentElement;
            depth++;
          }
        }
      }
      
      return null;
    }

    // Regular radio group detection (for standard HTML radio buttons)
    findRegularRadioGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for regular radio group by label with terms: ${searchTerms.join(', ')}`);
      
      // Strategy 1: Look for labels that contain the search terms
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          console.log(`🔍 Found potential label: "${text}"`);
          
          // Look for radio buttons near this label
          const container = label.closest('div, fieldset, section, form') || label.parentElement;
          if (container) {
            const radioInputs = container.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              console.log(`✅ Found regular radio group with ${radioInputs.length} options`);
              return {
                type: 'regularRadio',
                container: container,
                radioInputs: Array.from(radioInputs),
                parentLabel: label
              };
            }
          }
        }
      }
      
      // Strategy 2: Look for fieldsets or containers with radio buttons that have related text
      const containers = document.querySelectorAll('fieldset, div[class*="radio"], div[class*="group"]');
      for (const container of containers) {
        const containerText = container.textContent.toLowerCase();
        if (searchTerms.some(term => containerText.includes(term.toLowerCase()))) {
          const radioInputs = container.querySelectorAll('input[type="radio"]');
          if (radioInputs.length > 0) {
            console.log(`✅ Found regular radio group in container with ${radioInputs.length} options`);
            return {
              type: 'regularRadio',
              container: container,
              radioInputs: Array.from(radioInputs)
            };
          }
        }
      }
      
      console.log(`❌ No regular radio group found for terms: ${searchTerms.join(', ')}`);
      return null;
    }

    // Find regular radio groups by looking at the actual radio button label text
    findRegularRadioGroupByText(searchTerms) {
      console.log(`🔍 Looking for regular radio group by button text with terms: ${searchTerms.join(', ')}`);
      
      const radioInputs = document.querySelectorAll('input[type="radio"]');
      const groupedRadios = new Map();
      
      // Group radios by their name attribute
      for (const radio of radioInputs) {
        const groupName = radio.name;
        if (groupName) {
          if (!groupedRadios.has(groupName)) {
            groupedRadios.set(groupName, []);
          }
          groupedRadios.get(groupName).push(radio);
        }
      }
      
      // Check each group to see if any labels match our search terms
      for (const [groupName, radios] of groupedRadios) {
        for (const radio of radios) {
          const label = this.findRadioLabel(radio, radio.closest('form, div, fieldset') || document.body);
          if (label) {
            const labelText = label.textContent.toLowerCase().trim();
            console.log(`🔍 Checking radio label: "${labelText}"`);
            
            if (searchTerms.some(term => labelText.includes(term.toLowerCase()))) {
              console.log(`✅ Found regular radio group by text match with ${radios.length} options`);
              return {
                type: 'regularRadio',
                container: radio.closest('form, div, fieldset') || radio.parentElement,
                radioInputs: radios
              };
            }
          }
        }
      }
      
      console.log(`❌ No regular radio group found by text for terms: ${searchTerms.join(', ')}`);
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

    // Custom button group detection (enhanced)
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
            // Look for various button patterns
            const buttons = container.querySelectorAll(
              'button[class*="option"], button[class*="_option"], button[class*="choice"], ' +
              'button[class*="_container_"], button[aria-pressed], button[data-selected], ' +
              'div[class*="button"][role="button"], div[class*="option"][role="button"]'
            );
            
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

    // Standard field finding methods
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

    findInputNearText(searchTerms) {
      console.log(`🔍 Looking for input near text: ${searchTerms.join(', ')}`);
      
      // Find all text nodes that contain our search terms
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
          console.log(`🔍 Found text node: "${text.substring(0, 100)}..."`);
          
          // Look for input fields near this text node
          let parent = textNode.parentElement;
          let depth = 0;
          
          while (parent && depth < 3) {
            const inputs = parent.querySelectorAll('input[type="text"], input[type="password"], input');
            for (const input of inputs) {
              if (this.isFieldVisible(input)) {
                console.log(`✅ Found input field near text: "${input.name || input.id || input.type}"`);
                return input;
              }
            }
            parent = parent.parentElement;
            depth++;
          }
        }
      }
      
      console.log(`❌ No input found near text: ${searchTerms.join(', ')}`);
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

    // ===== ENHANCED FIELD FILLING METHODS =====

    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        const isCustomButtonGroup = field && field.type === 'customButtons';
        const isAshbyRadio = field && field.type === 'ashbyRadio';
        const isRegularRadio = field && field.type === 'regularRadio';
        
        if (!isCustomButtonGroup && !isAshbyRadio && !isRegularRadio) {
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
        } else if (isRegularRadio) {
          return await this.fillRegularRadioGroup(field, value);
        } else if (tagName === 'select') {
          return await this.fillSelectFieldEnhanced(field, value);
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

    // Enhanced select field filling with better matching (from Jasper)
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
          // Strategy 2: Enhanced partial matching with scoring
          let bestMatch = null;
          let bestScore = 0;
          
          for (const option of options) {
            const optionText = option.textContent.trim().toLowerCase();
            const searchValue = value.toLowerCase();
            
            // Skip empty options and placeholders
            if (!optionText || optionText === 'select' || optionText === 'choose' || optionText === '--') continue;
            
            let score = 0;
            
            // Exact match gets highest score
            if (optionText === searchValue) {
              score = 1000;
            }
            // Contains exact match
            else if (optionText.includes(searchValue)) {
              score += (searchValue.length / optionText.length) * 100;
            }
            // Search value contains option text
            else if (searchValue.includes(optionText)) {
              score += (optionText.length / searchValue.length) * 80;
            }
            
            // Word-by-word matching for complex values
            const searchWords = searchValue.split(/[\s,\/]+/);
            const optionWords = optionText.split(/[\s,\/]+/);
            
            let matchingWords = 0;
            for (const searchWord of searchWords) {
              if (searchWord.length > 1) { // Consider all meaningful words
                for (const optionWord of optionWords) {
                  if (optionWord === searchWord) {
                    matchingWords += 2; // Exact word match
                  } else if (optionWord.includes(searchWord) || searchWord.includes(optionWord)) {
                    matchingWords += 1; // Partial word match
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
          console.log(`${success ? '✅' : '❌'} Enhanced select field filling: ${success ? 'successful' : 'failed'}`);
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

    // Enhanced Custom button group filling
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

    // Enhanced regular radio group filling
    async fillRegularRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling regular radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        // Scroll into view and wait
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        for (const radio of radioInputs) {
          const label = this.findRadioLabel(radio, container);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          // Enhanced matching logic for Yes/No questions
          let isMatch = this.isRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Clear all radios first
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
        return false;
        
      } catch (error) {
        console.error("❌ Error in regular radio group filling:", error);
        return false;
      }
    }

    // Enhanced Ashby radio group filling
    async fillAshbyRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling Ashby radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        // Scroll into view and wait
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        for (const radio of radioInputs) {
          const label = this.findRadioLabel(radio, container);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          // Enhanced matching logic for Yes/No questions
          let isMatch = this.isRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Clear all radios first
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
        return false;
        
      } catch (error) {
        console.error("❌ Error in Ashby radio group filling:", error);
        return false;
      }
    }

    // Helper methods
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
      
      // Exact matches first
      if (labelText === valueToMatch || radioValue === valueToMatch) {
        return true;
      }
      
      // Yes/No specific matching with enhanced patterns
      if (valueToMatch === 'yes') {
        return labelText === 'yes' || 
               labelText.startsWith('yes') || 
               labelText.includes('yes - i consent') ||
               labelText.includes('i consent') ||
               radioValue === 'yes' ||
               radioValue === 'true';
      }
      
      if (valueToMatch === 'no') {
        return labelText === 'no' || 
               labelText.startsWith('no') || 
               labelText.includes('no - i do not consent') ||
               labelText.includes('do not consent') ||
               radioValue === 'no' ||
               radioValue === 'false';
      }
      
      // General partial matching
      if (valueToMatch.length > 3) {
        return labelText.includes(valueToMatch) || valueToMatch.includes(labelText);
      }
      
      return false;
    }

    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      // EXACT text match first
      if (buttonText === valueToMatch) return true;
      
      // PRECISE Yes/No matching with enhanced patterns
      if (valueToMatch === 'yes') {
        return buttonText === 'yes' ||
               buttonText.startsWith('yes') || 
               buttonText.includes('yes - i consent') ||
               buttonText.includes('i consent');
      }
      
      if (valueToMatch === 'no') {
        return buttonText === 'no' ||
               buttonText.startsWith('no') || 
               buttonText.includes('no - i do not consent') ||
               buttonText.includes('do not consent');
      }
      
      // Partial matching as fallback for non-Yes/No values
      if (valueToMatch !== 'yes' && valueToMatch !== 'no') {
        if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) return true;
        if (valueToMatch.includes(buttonText) && buttonText.length > 2) return true;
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
          
          if (this.isRadioMatch(labelText, radioValue, value)) {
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

    // Handle upload to ACTUAL resume field only
    async handleActualResumeUpload() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL resume upload field...");
      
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

    findActualResumeInputs() {
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      // Strategy 1: Look for the SECOND file input (if there are exactly 2)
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
        
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length > 0) {
        console.log(`📄 Strategy 2: Found ${nonAutofillInputs.length} non-autofill inputs`);
        
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv');
        });
        
        if (resumeInputs.length > 0) {
          console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
          return resumeInputs;
        }
        
        return [nonAutofillInputs[0]];
      }
      
      // Strategy 3: Use the LAST file input as fallback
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
      if (window.ironcladMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.ironcladMessageHandler);
      }
    }
  }

  // Initialize the Ironclad form filler
  const ironcladFormFiller = new IroncladFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    ironcladFormFiller.destroy();
  });

  window.ironcladFormFiller = ironcladFormFiller;
  
  console.log("✅ Enhanced Ironclad form filler initialized and ready");
}