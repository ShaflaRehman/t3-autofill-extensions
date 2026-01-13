/* global chrome */
// content-confluent-complete-fixed.js - Complete Fixed Version

if (window.confluentCompleteFixed) {
  console.log("🔄 Confluent Complete Fixed script already loaded");
} else {
  window.confluentCompleteFixed = true;

  console.log("🎯 Confluent Complete Fixed Script Loaded on:", window.location.href);

  // IDENTICAL AutofillBlocker class from Mux
  class AutofillBlocker {
    constructor() {
      this.protectedFields = new Map();
      this.isActive = false;
      this.monitorInterval = null;
    }

    initializeGlobalProtection() {
      if (this.isActive) return;
      this.isActive = true;

      console.log('🔒 Initializing SUPER AGGRESSIVE autofill protection for Confluent');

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
        console.log('🎨 Added SUPER anti-autofill CSS for Confluent');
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

  class ConfluentFormFiller {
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
        console.log("✅ Confluent form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'confluent-complete-fixed'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Confluent form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Confluent");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { confluent: { name: "Confluent" } } };
      }
    }

    setupMessageHandlers() {
      if (window.confluentCompleteFixedMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.confluentCompleteFixedMessageHandler);
      }

      window.confluentCompleteFixedMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Confluent: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'confluent-complete-fixed' });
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
          // Check for Confluent site
          const isConfluent = window.location.href.includes('careers.confluent.io') || 
                             window.location.href.includes('jobs.ashbyhq.com/confluent');
          
          if (!isConfluent) {
            console.log("📋 Not Confluent site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Confluent site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Confluent script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Confluent: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Confluent: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Confluent: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Confluent: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.confluentCompleteFixedMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 Confluent: Loaded data:", {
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
      console.group("🚀 Confluent Form Fill - COMPLETE FIXED STRATEGY");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Confluent form with COMPLETE FIXED strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ FIXED STRATEGY: Complete field order with all Confluent fields
        console.log("📝 Using COMPLETE FIXED field order for Confluent!");
        
        const fieldOrder = [
          'name',                    // Preferred Full Name
          'legalName',              // ← FIX: Legal Full Name
          'email', 
          'phone',                  // Mobile Phone
          'mobileTextConsent',      // ← FIX: Text message consent for mobile
          'altPhone',               // Alt. Phone
          'altTextConsent',         // ← FIX: Text message consent for alt phone
          'city',                   // Location - City, State
          'zip',                    // Location - Zip Code
          'currentCompany',
          'workEligible',           // Work authorization (custom buttons)
          'visaSponsorship',        // Visa sponsorship (custom buttons)
          'howDidYouHear',          // ← FIX: How did you hear (radio button)
          'previousEmployee',       // Previously employed (radio button)
          'linkedinLink',           // LinkedIn Profile URL
          'githubLink',             // GitHub Profile URL
          'portfolioUrl',           // Portfolio URL
          'otherUrl'                // Other URL
        ];
        
        // Fill ALL fields FIRST
        for (const fieldType of fieldOrder) {
          let value = this.getMuxStyleFieldValue(fieldType);
          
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
        
        // ⭐ FIX: Upload resume to the ACTUAL resume field (NOT autofill field)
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
          company: "Confluent (Complete Fixed)",
          strategy: "complete-fixed-strategy"
        };
        
        console.log("🎉 Confluent fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Confluent fill error:", error);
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

    // FIX: Enhanced field value mapping with text consent support
    getMuxStyleFieldValue(fieldType) {
      if (!this.autofillData) return null;
      
      switch (fieldType) {
        case 'name':
          return this.autofillData.preferredName || this.autofillData.legalName || this.autofillData.name;
        case 'legalName':  // ← FIX: Add legal name specifically
          return this.autofillData.legalName || this.autofillData.name;
        case 'email':
          return this.autofillData.email;
        case 'phone':
          return this.autofillData.mobilePhone || this.autofillData.phone;
        case 'mobileTextConsent':  // ← FIX: Text consent for mobile phone
          return this.autofillData.mobileTextConsent || 'No';
        case 'altPhone':
          return this.autofillData.altPhone;
        case 'altTextConsent':     // ← FIX: Text consent for alt phone
          return this.autofillData.altTextConsent || 'No';
        case 'city':
          return this.autofillData.locationCity || this.autofillData.city;
        case 'zip':
          return this.autofillData.locationZip || this.autofillData.zip;
        case 'currentCompany':
          return this.autofillData.currentCompany;
        case 'workEligible':
          return this.autofillData.workAuthorized || this.autofillData.workEligible;
        case 'visaSponsorship':
          return this.autofillData.visaSponsorship;
        case 'howDidYouHear':      // ← FIX: How did you hear
          return this.autofillData.howDidYouHear;
        case 'previousEmployee':
          return this.autofillData.previousEmployee;
        case 'linkedinLink':
          return this.autofillData.linkedinProfile || this.autofillData.linkedinLink || this.autofillData.linkedin;
        case 'githubLink':
          return this.autofillData.githubProfile || this.autofillData.githubLink || this.autofillData.github;
        case 'portfolioUrl':
          return this.autofillData.portfolioUrl;
        case 'otherUrl':
          return this.autofillData.otherUrl;
        default:
          return this.autofillData[fieldType];
      }
    }

    async waitForForm(timeout = 15000) {
      console.log("⏳ Waiting for Confluent form to load...");
      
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

    // FIX: Enhanced field finding with text consent and radio button support
    findFieldByPurpose(purpose) {
      console.log(`🔍 Looking for ${purpose} field...`);
      
      const strategies = {
        name: [
          () => this.findByLabel(['preferred full name', 'preferred name']),
          () => this.findByPlaceholder(['name', 'full name']),
          () => this.findByName(['name', 'fullname', 'full_name', 'preferredName'])
        ],
        
        legalName: [  // ← FIX: Add legal name detection
          () => this.findByLabel(['legal full name', 'legal name']),
          () => this.findByPlaceholder(['legal name']),
          () => this.findByName(['legalName', 'legal_name', 'legal_full_name'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email address', 'email']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phone: [
          () => this.findByLabel(['mobile phone', 'phone']),
          () => this.findByType('tel'),
          () => this.findByPlaceholder(['phone', 'mobile']),
          () => this.findByName(['phone', 'mobilePhone', 'mobile_phone'])
        ],
        
        mobileTextConsent: [  // ← FIX: Text consent for mobile phone
          () => this.findRadioGroupByContext(['text message updates', 'mobile phone'], ['consent to receiving text messages']),
          () => this.findAshbyRadioGroupByLabel(['consent to receiving text messages']),
          () => this.findRadioGroupByProximity('mobile phone', ['yes', 'no'])
        ],
        
        altPhone: [
          () => this.findByLabel(['alt. phone', 'alternate phone', 'alternative phone']),
          () => this.findByPlaceholder(['alt phone', 'alternate']),
          () => this.findByName(['altPhone', 'alt_phone'])
        ],
        
        altTextConsent: [     // ← FIX: Text consent for alt phone
          () => this.findRadioGroupByContext(['text message updates', 'alt. phone'], ['consent to receiving text messages']),
          () => this.findRadioGroupByProximity('alt. phone', ['yes', 'no'])
        ],
        
        city: [
          () => this.findByLabel(['location - city', 'city, state', 'city']),
          () => this.findByPlaceholder(['city', 'location']),
          () => this.findByName(['city', 'locationCity', 'location_city'])
        ],
        
        zip: [
          () => this.findByLabel(['location - zip', 'zip code']),
          () => this.findByPlaceholder(['zip', 'postal']),
          () => this.findByName(['zip', 'zipCode', 'locationZip'])
        ],
        
        currentCompany: [
          () => this.findByLabel(['current company']),
          () => this.findByPlaceholder(['company', 'employer']),
          () => this.findByName(['currentCompany', 'company'])
        ],
        
        workEligible: [
          () => this.findCustomButtonGroupByLabel(['legally authorized to work', 'eligible to work']),
          () => this.findAshbyRadioGroupByLabel(['legally authorized to work', 'eligible to work']),
          () => this.findCustomButtonGroupByText(['legally authorized'])
        ],
        
        visaSponsorship: [
          () => this.findCustomButtonGroupByLabel(['sponsorship', 'visa status', 'require sponsorship']),
          () => this.findAshbyRadioGroupByLabel(['sponsorship', 'visa status', 'require sponsorship']),
          () => this.findCustomButtonGroupByText(['sponsorship', 'visa status'])
        ],
        
        howDidYouHear: [      // ← FIX: Enhanced detection for "How did you hear"
          () => this.findRadioGroupByLabel(['how did you hear about confluent']),
          () => this.findAshbyRadioGroupByLabel(['how did you hear']),
          () => this.findSelectByLabel(['how did you hear']),
          () => this.findByName(['howDidYouHear'])
        ],
        
        previousEmployee: [
          () => this.findAshbyRadioGroupByLabel(['previously been employed', 'previously employed']),
          () => this.findRadioGroupByLabel(['previously been employed']),
          () => this.findCustomButtonGroupByLabel(['previously been employed'])
        ],
        
        linkedinLink: [
          () => this.findByLabel(['linkedin profile url', 'linkedin profile', 'linkedin']),
          () => this.findByPlaceholder(['linkedin', 'linkedin.com']),
          () => this.findByName(['linkedin', 'linkedinLink', 'linkedinProfile'])
        ],
        
        githubLink: [
          () => this.findByLabel(['github profile url', 'github profile', 'github']),
          () => this.findByPlaceholder(['github', 'github.com']),
          () => this.findByName(['github', 'githubLink', 'githubProfile'])
        ],
        
        portfolioUrl: [
          () => this.findByLabel(['portfolio url', 'portfolio']),
          () => this.findByPlaceholder(['portfolio']),
          () => this.findByName(['portfolioUrl', 'portfolio'])
        ],
        
        otherUrl: [
          () => this.findByLabel(['other']),
          () => this.findByPlaceholder(['other url', 'website']),
          () => this.findByName(['otherUrl', 'other'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Handle different field types
            if (field.type === 'customButtons' || field.type === 'ashbyRadio' || field.type === 'regularRadio') {
              const isVisible = field.container && this.isFieldVisible(field.container) ||
                               field.buttons && field.buttons.length > 0 && this.isFieldVisible(field.buttons[0]) ||
                               field.radioInputs && field.radioInputs.length > 0 && this.isFieldVisible(field.radioInputs[0]);
              if (isVisible) {
                console.log(`✅ Found ${purpose} ${field.type}:`, field);
                return field;
              }
            } else {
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

    // FIX: New method to find radio groups by context and proximity
    findRadioGroupByContext(contextTerms, radioTerms) {
      console.log(`🔍 Looking for radio group by context: ${contextTerms.join(', ')} and radio terms: ${radioTerms.join(', ')}`);
      
      // Find sections that contain the context terms
      const allElements = document.querySelectorAll('div, section, fieldset, label');
      
      for (const element of allElements) {
        const text = element.textContent.toLowerCase();
        
        // Check if this element contains context terms
        const hasContext = contextTerms.some(term => text.includes(term.toLowerCase()));
        
        if (hasContext) {
          console.log(`📍 Found context element: "${text.substring(0, 100)}..."`);
          
          // Look for radio buttons in this context
          const radioInputs = element.querySelectorAll('input[type="radio"]');
          
          if (radioInputs.length > 0) {
            // Check if radio buttons match our terms
            const matchingRadios = Array.from(radioInputs).filter(radio => {
              const label = this.findAssociatedLabel(radio);
              const labelText = label ? label.textContent.toLowerCase() : '';
              const value = radio.value.toLowerCase();
              
              return radioTerms.some(term => 
                labelText.includes(term.toLowerCase()) || 
                value.includes(term.toLowerCase())
              );
            });
            
            if (matchingRadios.length > 0) {
              console.log(`✅ Found radio group with context matching`);
              return {
                type: 'regularRadio',
                container: element,
                radioInputs: matchingRadios,
                labels: matchingRadios.map(radio => this.findAssociatedLabel(radio))
              };
            }
          }
        }
      }
      
      return null;
    }

    // FIX: New method to find radio groups by proximity to specific text
    findRadioGroupByProximity(proximityText, radioTerms) {
      console.log(`🔍 Looking for radio group near: "${proximityText}"`);
      
      // Find text nodes containing proximity text
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode;
      while (textNode = walker.nextNode()) {
        const text = textNode.textContent.toLowerCase();
        if (text.includes(proximityText.toLowerCase())) {
          console.log(`📍 Found proximity text: "${text.trim()}"`);
          
          // Look for radio buttons in parent containers
          let container = textNode.parentElement;
          let depth = 0;
          
          while (container && depth < 5) {
            const radioInputs = container.querySelectorAll('input[type="radio"]');
            
            if (radioInputs.length > 0) {
              const matchingRadios = Array.from(radioInputs).filter(radio => {
                const label = this.findAssociatedLabel(radio);
                const labelText = label ? label.textContent.toLowerCase() : '';
                const value = radio.value.toLowerCase();
                
                return radioTerms.some(term => 
                  labelText.includes(term.toLowerCase()) || 
                  value.includes(term.toLowerCase())
                );
              });
              
              if (matchingRadios.length > 0) {
                console.log(`✅ Found radio group by proximity`);
                return {
                  type: 'regularRadio',
                  container: container,
                  radioInputs: matchingRadios,
                  labels: matchingRadios.map(radio => this.findAssociatedLabel(radio))
                };
              }
            }
            
            container = container.parentElement;
            depth++;
          }
        }
      }
      
      return null;
    }

    // FIX: Enhanced radio group detection by label
    findRadioGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for radio group by label: ${searchTerms.join(', ')}`);
      
      // Strategy 1: Look for labels containing the search terms
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          // Look for radio buttons associated with this label or nearby
          const container = label.closest('div, section, fieldset') || label.parentElement;
          if (container) {
            const radioInputs = container.querySelectorAll('input[type="radio"]');
            if (radioInputs.length > 0) {
              console.log(`✅ Found radio group by label`);
              return {
                type: 'regularRadio',
                container: container,
                radioInputs: Array.from(radioInputs),
                labels: Array.from(radioInputs).map(radio => this.findAssociatedLabel(radio))
              };
            }
          }
        }
      }
      
      // Strategy 2: Look for fieldsets or divs containing the text
      const containers = document.querySelectorAll('fieldset, div[class*="question"], div[class*="field"]');
      for (const container of containers) {
        const text = container.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const radioInputs = container.querySelectorAll('input[type="radio"]');
          if (radioInputs.length > 0) {
            console.log(`✅ Found radio group by container text`);
            return {
              type: 'regularRadio',
              container: container,
              radioInputs: Array.from(radioInputs),
              labels: Array.from(radioInputs).map(radio => this.findAssociatedLabel(radio))
            };
          }
        }
      }
      
      return null;
    }

    // IDENTICAL methods from Mux for custom button groups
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

    findSelectByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          return this.findAssociatedSelect(label);
        }
      }
      return null;
    }

    findAssociatedInput(label) {
      if (label.getAttribute('for')) {
        const input = document.getElementById(label.getAttribute('for'));
        if (input) return input;
      }
      
      const nested = label.querySelector('input, textarea');
      if (nested) return nested;
      
      let sibling = label.nextElementSibling;
      while (sibling) {
        if (['input', 'textarea'].includes(sibling.tagName.toLowerCase())) {
          return sibling;
        }
        const nestedInSibling = sibling.querySelector('input, textarea');
        if (nestedInSibling) return nestedInSibling;
        sibling = sibling.nextElementSibling;
      }
      
      return null;
    }

    findAssociatedSelect(label) {
      if (label.getAttribute('for')) {
        const select = document.getElementById(label.getAttribute('for'));
        if (select) return select;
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

    // FIX: Enhanced fillField method with regularRadio support
    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        const isCustomButtonGroup = field && field.type === 'customButtons';
        const isAshbyRadio = field && field.type === 'ashbyRadio';
        const isRegularRadio = field && field.type === 'regularRadio';  // ← FIX: Add regular radio support
        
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
        } else if (isRegularRadio) {  // ← FIX: Add regular radio group handling
          return await this.fillRegularRadioGroup(field, value);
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

    // FIX: New method to fill regular radio groups (like text consent questions)
    async fillRegularRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling regular radio group with: "${value}"`);
        console.log(`📋 Found ${radioGroup.radioInputs.length} radio options`);
        
        const { container, radioInputs } = radioGroup;
        
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 800));
        
        for (const radio of radioInputs) {
          const label = this.findAssociatedLabel(radio);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          // Enhanced matching for regular radio buttons
          let isMatch = this.isRegularRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Clear all radios in this group first
            const groupName = radio.name;
            if (groupName) {
              const allGroupRadios = document.querySelectorAll(`input[type="radio"][name="${groupName}"]`);
              allGroupRadios.forEach(r => r.checked = false);
            } else {
              radioInputs.forEach(r => r.checked = false);
            }
            
            await new Promise(r => setTimeout(r, 300));
            
            // Select the target radio
            const success = await this.clickRadioWithRetry(radio, label);
            
            if (success) {
              console.log(`✅ Successfully selected regular radio: ${labelText}`);
              return true;
            } else {
              console.warn(`⚠️ Failed to select radio, trying next option...`);
              continue;
            }
          }
        }
        
        console.warn(`❌ No matching radio found for value: "${value}"`);
        console.log(`🔍 Available options:`, radioInputs.map(r => {
          const label = this.findAssociatedLabel(r);
          return `"${label ? label.textContent.trim() : 'No label'}" (value: "${r.value}")`;
        }));
        return false;
        
      } catch (error) {
        console.error("❌ Error in regular radio group filling:", error);
        return false;
      }
    }

    // FIX: Enhanced matching for regular radio buttons
    isRegularRadioMatch(labelText, radioValue, value) {
      const valueToMatch = value.toLowerCase().trim();
      
      console.log(`🔍 Regular radio matching "${labelText}" or "${radioValue}" against "${valueToMatch}"`);
      
      // Exact matches first
      if (labelText === valueToMatch || radioValue === valueToMatch) {
        console.log(`   ✅ EXACT match found`);
        return true;
      }
      
      // Yes/No specific matching (enhanced)
      if (valueToMatch === 'yes') {
        if (labelText.includes('yes') || labelText.includes('consent') || 
            radioValue === 'yes' || radioValue === 'true' ||
            labelText.includes('i consent')) {
          console.log(`   ✅ YES match found`);
          return true;
        }
      }
      
      if (valueToMatch === 'no') {
        if (labelText.includes('no') || labelText.includes('do not consent') || 
            radioValue === 'no' || radioValue === 'false' ||
            labelText.includes('i do not consent')) {
          console.log(`   ✅ NO match found`);
          return true;
        }
      }
      
      // For "How did you hear" type questions - check for option matching
      if (valueToMatch.length > 3) {
        // Check for partial matches in label or value
        if (labelText.includes(valueToMatch) || valueToMatch.includes(labelText)) {
          console.log(`   ✅ PARTIAL match found`);
          return true;
        }
        
        // Check for common mappings
        const commonMappings = {
          'career site': ['career site', 'careers page', 'company website'],
          'employee referral': ['employee referral', 'referral', 'referred by employee'],
          'job board': ['job board', 'indeed', 'linkedin jobs'],
          'job fair': ['job fair', 'career fair'],
          'previously employed': ['previously employed', 'former employee']
        };
        
        for (const [key, variations] of Object.entries(commonMappings)) {
          if (valueToMatch.includes(key) || key.includes(valueToMatch)) {
            if (variations.some(variation => 
              labelText.includes(variation) || radioValue.includes(variation))) {
              console.log(`   ✅ MAPPING match found: ${key}`);
              return true;
            }
          }
        }
      }
      
      console.log(`   ❌ No match found`);
      return false;
    }

    // IDENTICAL methods from Mux (keeping the working ones)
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

    // Helper methods (keeping the working ones from Mux)
    isMatchingButton(button, value) {
      const buttonText = button.textContent.toLowerCase().trim();
      const valueToMatch = value.toLowerCase().trim();
      
      console.log(`🔍 Matching "${buttonText}" against "${valueToMatch}"`);
      
      if (buttonText === valueToMatch) {
        console.log(`   ✅ EXACT match: "${buttonText}" === "${valueToMatch}"`);
        return true;
      }
      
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
            },
            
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

    // FIX: Use the ACTUAL resume upload method from Mux
    async handleActualResumeUpload() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL resume upload field (NOT autofill)...");
      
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
      
      // Strategy 1: Find the "Resume" field (NOT "Autofill from resume")
      const resumeInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        console.log(`📄 File input context: "${context}"`);
        
        // EXCLUDE autofill inputs
        if (context.includes('autofill from resume') || 
            context.includes('autofill') || 
            context.includes('auto-fill')) {
          console.log("❌ Skipping autofill input");
          return false;
        }
        
        // INCLUDE actual resume inputs
        if (context.includes('resume') && !context.includes('autofill')) {
          console.log("✅ Found actual resume input");
          return true;
        }
        
        return false;
      });
      
      if (resumeInputs.length > 0) {
        console.log(`📄 Found ${resumeInputs.length} actual resume inputs`);
        return resumeInputs;
      }
      
      // Strategy 2: If we have exactly 2 inputs, use the SECOND one (like Mux)
      if (allInputs.length === 2) {
        console.log("📄 Using second file input (actual resume field)");
        return [allInputs[1]];
      }
      
      // Strategy 3: Use the LAST file input as fallback
      if (allInputs.length > 0) {
        console.log("📄 Using last file input as fallback");
        return [allInputs[allInputs.length - 1]];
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
      if (window.confluentCompleteFixedMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.confluentCompleteFixedMessageHandler);
      }
    }
  }

  // Initialize the Confluent form filler with complete fixes
  const confluentFormFiller = new ConfluentFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    confluentFormFiller.destroy();
  });

  window.confluentFormFiller = confluentFormFiller;
  
  console.log("✅ Confluent form filler (COMPLETE FIXED) initialized and ready");
}