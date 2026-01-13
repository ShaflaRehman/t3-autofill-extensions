/* global chrome */
// content-elevenlabs.js - Unified Script for Direct Forms and Iframe Support

if (window.elevenLabsAutofillLoaded) {
  console.log("🔄 ElevenLabs autofill script already loaded");
} else {
  window.elevenLabsAutofillLoaded = true;

  console.log("🎯 ElevenLabs Unified Script Loaded on:", window.location.href);

  // Detect the page type
  const hasAshbyJid = window.location.href.includes('ashby_jid=');
  const isElevenLabsDomain = window.location.href.includes('elevenlabs.io');
  const hasFormElements = () => document.querySelectorAll('input, textarea, select').length > 0;
  
  console.log("🔍 Page Analysis:", {
    hasAshbyJid,
    isElevenLabsDomain,
    url: window.location.href
  });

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

  class ElevenLabsUnifiedHandler {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.companyConfig = null;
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
        
        console.log("✅ ElevenLabs unified handler initialized and ready");
        console.log("🎯 Page type detected:", {
          hasAshbyJid,
          isDirectForm: hasAshbyJid && isElevenLabsDomain,
          willFillDirectly: hasAshbyJid
        });
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: hasAshbyJid ? 'elevenlabs-direct' : 'elevenlabs-iframe'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ ElevenLabs handler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for ElevenLabs");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { elevenlabs: { name: "ElevenLabs" } } };
      }
    }

    setupMessageHandlers() {
      if (window.elevenLabsMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.elevenLabsMessageHandler);
      }

      window.elevenLabsMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 ElevenLabs: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'elevenlabs-unified' });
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
          if (!isElevenLabsDomain) {
            console.log("📋 Not ElevenLabs site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not ElevenLabs site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ ElevenLabs script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 ElevenLabs: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ ElevenLabs: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 ElevenLabs: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ ElevenLabs: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.elevenLabsMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 ElevenLabs: Loaded data:", {
            hasAutofillData: !!this.autofillData,
            hasResume: !!this.resumeFileData,
            availableFields: Object.keys(this.autofillData)
          });
          
          resolve();
        });
      });
    }

    async fillForm(includeFileUpload = false) {
      if (this.isCurrentlyFilling) {
        console.log("🔄 Fill already in progress, skipping");
        return { success: false, error: "Fill already in progress" };
      }
      
      this.isCurrentlyFilling = true;
      
      try {
        // Determine fill strategy based on page type
        if (hasAshbyJid) {
          console.log("🎯 Detected direct Ashby form - filling directly like Mux");
          return await this.fillDirectForm(includeFileUpload);
        } else {
          console.log("🎯 Detected iframe setup - using postMessage approach");
          return await this.fillViaIframe(includeFileUpload);
        }
      } finally {
        this.isCurrentlyFilling = false;
      }
    }

    // Direct form filling (like Mux) for pages with ashby_jid
    async fillDirectForm(includeFileUpload = false) {
      console.group("🚀 ElevenLabs Direct Form Fill Starting - SMART STRATEGY");
      
      try {
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling ElevenLabs direct form with SMART strategy");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        // Wait for form to be ready
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Fill ALL fields FIRST
        console.log("📝 STEP 1: Filling ALL fields with our data FIRST...");
        
        const fieldOrder = [
          'name', 'email', 'location', 'githubLink', 'linkedinLink', 
          'howDidYouHear', 'excitedAboutMission', 'hardProblem'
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
        
        // ⭐ STEP 2: Upload resume to the ACTUAL resume field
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
          company: "ElevenLabs",
          strategy: "direct-smart-strategy"
        };
        
        console.log("🎉 ElevenLabs direct fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 ElevenLabs direct fill error:", error);
        console.groupEnd();
        
        return {
          success: false,
          error: error.message,
          filledCount: 0,
          fileUploaded: false
        };
      }
    }

    // Iframe approach for traditional setup
    async fillViaIframe(includeFileUpload) {
      console.group("🚀 ElevenLabs Iframe Fill Starting");
      
      try {
        // Your existing iframe logic here
        console.log("🎯 Using iframe approach - looking for Ashby iframe...");
        
        // Wait for iframe and send postMessage
        // (This is your existing iframe code)
        
        return {
          success: false,
          message: "Iframe approach not implemented yet - direct form should work"
        };
        
      } catch (error) {
        console.error("💥 ElevenLabs iframe fill error:", error);
        console.groupEnd();
        
        return {
          success: false,
          error: error.message,
          filledCount: 0,
          fileUploaded: false
        };
      }
    }

    async waitForForm(timeout = 15000) {
      console.log("⏳ Waiting for ElevenLabs form to load...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 3) {
          console.log(`✅ Form ready with ${visibleInputs.length} visible fields`);
          
          // Log first few fields for debugging
          console.log("🔍 First few form fields found:");
          visibleInputs.slice(0, 5).forEach((field, i) => {
            console.log(`  ${i + 1}. ${field.tagName} type="${field.type}" name="${field.name}" id="${field.id}" placeholder="${field.placeholder}"`);
          });
          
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
          () => this.findByPlaceholder(['name', 'full name', 'type here']),
          () => this.findByName(['name', 'full_name', 'applicant_name'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email', 'e-mail', 'email address']),
          () => this.findByPlaceholder(['email', '@', 'hello@example']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        location: [
          () => this.findByLabel(['location', 'city', 'country', 'residing']),
          () => this.findSelectByLabel(['location', 'country', 'residing']),
          () => this.findByPlaceholder(['location', 'city', 'start typing']),
          () => this.findByName(['location', 'city', 'country'])
        ],
        
        githubLink: [
          () => this.findByLabel(['github', 'git', 'portfolio', 'link to your github']),
          () => this.findByPlaceholder(['github', 'git', 'type here']),
          () => this.findByName(['github', 'portfolio', 'website'])
        ],
        
        linkedinLink: [
          () => this.findLinkedInTextInput(),
          () => this.findByLabel(['linkedin', 'linked in', 'profile']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'profile'])
        ],
        
        howDidYouHear: [
          () => this.findRadioGroupByLabel(['how did you hear', 'hear about elevenlabs']),
          () => this.findSelectByLabel(['how did you hear']),
          () => this.findRadioGroupByText(['how did you hear', 'elevenlabs'])
        ],
        
        excitedAboutMission: [
          () => this.findTextareaByLabel(['excited', 'mission', 'what makes you excited']),
          () => this.findTextareaByPlaceholder(['excited', 'mission']),
          () => this.findTextareaByPartialText(['excited', 'mission', 'elevenlabs mission']),
          () => this.findTextareaByIndex(0) // Often the first textarea
        ],
        
        hardProblem: [
          () => this.findTextareaByLabel(['hard problem', 'achievement', 'tell us about', 'finally', 'recent achievement', 'proud of']),
          () => this.findTextareaByPlaceholder(['problem', 'achievement', 'tell us about', 'type here']),
          () => this.findTextareaByPartialText(['finally', 'hard problem', 'achievement', 'proud of']),
          () => this.findLastTextarea() // Often the last textarea
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field && this.isFieldVisible(field)) {
            // Special validation for LinkedIn field
            if (purpose === 'linkedinLink') {
              if (field.type === 'radio' || field.type === 'checkbox') {
                console.warn(`⚠️ WRONG FIELD TYPE for LinkedIn: found ${field.type}, need text input - skipping`);
                continue;
              }
              console.log(`✅ CORRECT LinkedIn field type: ${field.type}`);
            }
            
            console.log(`✅ Found ${purpose} field:`, field);
            return field;
          }
        } catch (error) {
          console.warn(`Strategy failed for ${purpose}:`, error);
        }
      }
      
      console.warn(`❌ Could not find ${purpose} field`);
      return null;
    }

    // Field finding methods (same as your working scripts)
    findLinkedInTextInput() {
      console.log("🔍 Looking specifically for LinkedIn TEXT input field...");
      
      const textInputs = document.querySelectorAll('input[type="text"], input[type="url"]');
      
      for (const input of textInputs) {
        if (!this.isFieldVisible(input)) continue;
        
        const label = this.findAssociatedLabel(input);
        const labelText = label ? label.textContent.toLowerCase() : '';
        const placeholder = (input.placeholder || '').toLowerCase();
        const parentText = input.parentElement ? input.parentElement.textContent.toLowerCase() : '';
        const name = (input.name || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        
        const combinedText = `${labelText} ${placeholder} ${parentText} ${name} ${id}`;
        
        if (combinedText.includes('linkedin') || 
            combinedText.includes('linked in') ||
            combinedText.includes('profile url') ||
            placeholder.includes('linkedin') ||
            labelText.includes('linkedin')) {
          
          console.log(`✅ Found LinkedIn TEXT input: ${input.tagName} ${input.type}`);
          return input;
        }
      }
      
      return null;
    }

    findRadioGroupByText(searchTerms) {
      const walkElements = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode;
      while (textNode = walkElements.nextNode()) {
        const text = textNode.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const container = textNode.parentElement.closest('div, fieldset, section');
          if (container) {
            const radioButtons = container.querySelectorAll('input[type="radio"]');
            if (radioButtons.length > 0) {
              console.log(`✅ Found radio group by text search`);
              return radioButtons[0];
            }
          }
        }
      }
      return null;
    }

    findTextareaByPartialText(searchTerms) {
      const textareas = document.querySelectorAll('textarea');
      for (const textarea of textareas) {
        if (!this.isFieldVisible(textarea)) continue;
        
        let currentElement = textarea.parentElement;
        let depth = 0;
        
        while (currentElement && depth < 4) {
          const text = currentElement.textContent.toLowerCase();
          if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
            console.log(`✅ Found textarea by surrounding text containing: "${searchTerms.join(', ')}"`);
            return textarea;
          }
          currentElement = currentElement.parentElement;
          depth++;
        }
      }
      return null;
    }

    findTextareaByIndex(index) {
      const textareas = Array.from(document.querySelectorAll('textarea'))
        .filter(textarea => this.isFieldVisible(textarea));
      
      if (textareas.length > index) {
        console.log(`✅ Found textarea by index ${index} (${textareas.length} total)`);
        return textareas[index];
      }
      
      return null;
    }

    findLastTextarea() {
      const textareas = Array.from(document.querySelectorAll('textarea'))
        .filter(textarea => this.isFieldVisible(textarea));
      
      if (textareas.length > 0) {
        console.log(`✅ Found last textarea as fallback (${textareas.length} total textareas)`);
        return textareas[textareas.length - 1];
      }
      
      return null;
    }

    findByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const associatedInput = this.findAssociatedInput(label);
          if (associatedInput && searchTerms.includes('linkedin')) {
            if (associatedInput.type === 'radio' || associatedInput.type === 'checkbox') {
              console.log(`⚠️ Skipping ${associatedInput.type} for LinkedIn - need text input`);
              continue;
            }
          }
          return associatedInput;
        }
      }
      return null;
    }

    findByPlaceholder(searchTerms) {
      const inputs = document.querySelectorAll('input, textarea, select');
      for (const input of inputs) {
        const placeholder = (input.placeholder || '').toLowerCase();
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          if (searchTerms.includes('linkedin')) {
            if (input.type === 'radio' || input.type === 'checkbox') {
              console.log(`⚠️ Skipping ${input.type} for LinkedIn - need text input`);
              continue;
            }
          }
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
          if (searchTerms.includes('linkedin')) {
            if (input.type === 'radio' || input.type === 'checkbox') {
              console.log(`⚠️ Skipping ${input.type} for LinkedIn - need text input`);
              continue;
            }
          }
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

    findTextareaByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const textarea = this.findAssociatedInput(label);
          if (textarea && textarea.tagName.toLowerCase() === 'textarea') {
            return textarea;
          }
        }
      }
      return null;
    }

    findTextareaByPlaceholder(searchTerms) {
      const textareas = document.querySelectorAll('textarea');
      for (const textarea of textareas) {
        const placeholder = (textarea.placeholder || '').toLowerCase();
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          return textarea;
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
        
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        const tagName = field.tagName.toLowerCase();
        const inputType = field.type?.toLowerCase();
        
        if (inputType === 'radio') {
          return await this.fillRadioField(field, value);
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

    // Handle upload to ACTUAL resume field only (using Mux strategy)
    async handleActualResumeUpload() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for the ACTUAL resume upload field (using Mux strategy)...");
      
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
      const allInputs = Array.from(document.querySelectorAll('input[type="file"]'))
        .filter(input => !input.disabled && !input.readOnly);
      
      console.log(`🔍 Found ${allInputs.length} total file inputs`);
      
      if (allInputs.length === 2) {
        console.log("📄 Strategy 1: Using second file input (actual resume field)");
        return [allInputs[1]];
      }
      
      const nonAutofillInputs = allInputs.filter(input => {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill') || 
                          context.includes('auto-fill') ||
                          context.includes('autofill from resume');
        
        return !isAutofill && this.isFieldVisible(input);
      });
      
      if (nonAutofillInputs.length > 0) {
        const resumeInputs = nonAutofillInputs.filter(input => {
          const context = this.getFileInputContext(input);
          return context.includes('resume') || context.includes('cv');
        });
        
        if (resumeInputs.length > 0) {
          return resumeInputs;
        }
        
        return [nonAutofillInputs[0]];
      }
      
      if (allInputs.length > 0) {
        console.log("📄 Strategy 3: Using last file input as fallback");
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
      if (window.elevenLabsMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.elevenLabsMessageHandler);
      }
    }
  }

  // Initialize the unified handler
  const elevenLabsHandler = new ElevenLabsUnifiedHandler();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    elevenLabsHandler.destroy();
  });

  window.elevenLabsHandler = elevenLabsHandler;
  
  console.log("✅ ElevenLabs unified handler initialized and ready");
}