/* global chrome */
// content-linear.js - Linear Content Script with Iframe Support

if (window.linearAutofillLoaded) {
  console.log("🔄 Linear autofill script already loaded");
} else {
  window.linearAutofillLoaded = true;

  console.log("🎯 Linear Autofill Loaded on:", window.location.href);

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

      console.log('🔒 Initializing autofill protection for Linear iframe');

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
        `;
        document.head.appendChild(style);
        console.log('🎨 Added anti-autofill CSS');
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
        console.log(`🔒 Filling field: ${field.name || field.id || 'unnamed'}`);

        field.setAttribute('autocomplete', 'new-password');
        field.setAttribute('data-lpignore', 'true');

        field.focus();
        field.click();
        
        field.value = '';
        field.select();
        
        field.value = value;

        const events = [
          new Event('focusin', { bubbles: true }),
          new Event('input', { bubbles: true }),
          new Event('change', { bubbles: true }),
          new Event('blur', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            field.dispatchEvent(event);
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });

        await new Promise(r => setTimeout(r, 300));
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
    }
  }

  class LinearFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.isReady = false;
      this.isCurrentlyFilling = false;
      this.iframe = null;
      this.iframeDoc = null;
      this.autofillBlocker = new AutofillBlocker();
      
      this.initialize();
    }

    async initialize() {
      try {
        console.log("🚀 Initializing Linear form filler...");
        
        // Check if we're in the main page or iframe
        if (this.isInIframe()) {
          console.log("📄 Running inside Ashby iframe");
          await this.initializeIframeMode();
        } else {
          console.log("🌐 Running on main Linear page");
          await this.initializeMainPageMode();
        }
        
        await this.loadAutofillData();
        this.setupMessageHandlers();
        this.isReady = true;
        
        console.log("✅ Linear form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'linear'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ Linear form filler initialization failed:", error);
      }
    }

    isInIframe() {
      return window.self !== window.top;
    }

    async initializeIframeMode() {
      console.log("🖼️ Initializing iframe mode...");
      this.autofillBlocker.initializeGlobalProtection();
      
      // Wait for iframe content to load
      await this.waitForIframeContent();
    }

    async initializeMainPageMode() {
      console.log("🌐 Initializing main page mode...");
      
      // Look for the Ashby iframe
      await this.findAndWaitForIframe();
    }

    async findAndWaitForIframe(timeout = 15000) {
      console.log("🔍 Looking for Ashby iframe...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        // Look for iframe container
        const iframeContainer = document.querySelector('#ashby_embed, [class*="ashby"], [class*="application-form"]');
        
        if (iframeContainer) {
          console.log("📦 Found iframe container:", iframeContainer);
          
          // Look for iframe inside container
          const iframe = iframeContainer.querySelector('iframe') || 
                        document.querySelector('iframe[src*="ashby"]') ||
                        document.querySelector('iframe[src*="jobs.ashbyhq.com"]');
          
          if (iframe) {
            console.log("🖼️ Found Ashby iframe:", iframe.src);
            this.iframe = iframe;
            
            // Try to access iframe content
            try {
              await this.waitForIframeLoad(iframe);
              return true;
            } catch (error) {
              console.warn("⚠️ Cannot access iframe content (cross-origin):", error);
              // For cross-origin iframes, we'll need a different approach
              return false;
            }
          }
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ Iframe search timeout");
      return false;
    }

    async waitForIframeLoad(iframe) {
      return new Promise((resolve, reject) => {
        if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete') {
          this.iframeDoc = iframe.contentDocument;
          resolve();
          return;
        }
        
        iframe.onload = () => {
          try {
            this.iframeDoc = iframe.contentDocument;
            if (this.iframeDoc) {
              console.log("✅ Iframe loaded and accessible");
              resolve();
            } else {
              reject(new Error("Cannot access iframe content"));
            }
          } catch (error) {
            reject(error);
          }
        };
        
        iframe.onerror = () => {
          reject(new Error("Iframe failed to load"));
        };
        
        // Timeout
        setTimeout(() => {
          reject(new Error("Iframe load timeout"));
        }, 10000);
      });
    }

    async waitForIframeContent() {
      console.log("⏳ Waiting for iframe content to load...");
      
      const startTime = Date.now();
      const timeout = 15000;
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        if (inputs.length >= 3) {
          console.log(`✅ Iframe content ready with ${inputs.length} form elements`);
          return true;
        }
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ Iframe content timeout");
      return false;
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 Linear: Loaded data:", {
            hasAutofillData: !!this.autofillData,
            hasResume: !!this.resumeFileData,
            availableFields: Object.keys(this.autofillData)
          });
          
          resolve();
        });
      });
    }

    setupMessageHandlers() {
      if (window.linearMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.linearMessageHandler);
      }

      window.linearMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Linear: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'linear' });
          return;
        }

        if (request.action === 'debugTimezoneField') {
          this.debugTimezoneField();
          sendResponse({ success: true, message: "Timezone field debug complete - check console" });
          return;
        }

        if (request.action === 'fillForm') {
          // Check for Linear site
          const isLinear = window.location.href.includes('linear.app/careers') || 
                          window.location.href.includes('ashby');
          
          if (!isLinear) {
            console.log("📋 Not Linear site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Linear site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Linear script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Linear: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Linear: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Linear: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Linear: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.linearMessageHandler);
    }

    async fillForm(data = null, includeFileUpload = false) {
      if (this.isCurrentlyFilling) {
        console.log("🔄 Fill already in progress, skipping");
        return { success: false, error: "Fill already in progress" };
      }
      
      this.isCurrentlyFilling = true;
      console.group("🚀 Linear Form Fill Starting");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Linear form");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        // Determine which document to use (main page or iframe)
        const targetDoc = this.iframeDoc || document;
        console.log("📄 Using document:", this.iframeDoc ? "iframe" : "main page");
        
        await this.waitForFormElements(targetDoc);
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // Field order for Linear form
        const fieldOrder = [
          'name', 'email', 'linkedinProfile', 'twitterHandle', 
          'coverLetter', 'usTimezone', 'country'
        ];
        
        // Fill all fields
        for (const fieldType of fieldOrder) {
          let value = this.autofillData[fieldType];
          
          if (!value) {
            console.log(`⏩ Skipping ${fieldType} (no value)`);
            continue;
          }
          
          console.log(`🔍 Looking for ${fieldType} field with value: "${value}"`);
          
          const field = this.findFieldByPurpose(fieldType, targetDoc);
          if (field) {
            console.log(`✅ Found ${fieldType} field:`, field);
            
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
        
        // Handle file upload
        if (includeFileUpload && this.resumeFileData) {
          console.log("📄 Handling resume upload...");
          const fileResults = await this.handleResumeUpload(targetDoc);
          fileUploaded = fileResults.uploaded;
          Object.assign(results, fileResults.results);
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "Linear",
          mode: this.iframeDoc ? "iframe" : "main-page"
        };
        
        console.log("🎉 Linear fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Linear fill error:", error);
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

    async waitForFormElements(doc, timeout = 15000) {
      console.log("⏳ Waiting for form elements...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = doc.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 3) {
          console.log(`✅ Form ready with ${visibleInputs.length} visible fields`);
          return true;
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ Form elements wait timeout");
      return false;
    }

    findFieldByPurpose(purpose, doc = document) {
      console.log(`🔍 Looking for ${purpose} field in ${doc === document ? 'main page' : 'iframe'}...`);
      
      const strategies = {
        name: [
          () => this.findByLabel(['name', 'full name'], doc),
          () => this.findByPlaceholder(['name', 'full name', 'type here'], doc),
          () => this.findByName(['name', 'fullname', 'full_name'], doc)
        ],
        
        email: [
          () => this.findByType('email', doc),
          () => this.findByLabel(['email address', 'email'], doc),
          () => this.findByPlaceholder(['email', '@', 'hello@example'], doc)
        ],
        
        linkedinProfile: [
          () => this.findByLabel(['linkedin profile', 'linkedin'], doc),
          () => this.findByPlaceholder(['linkedin'], doc)
        ],
        
        twitterHandle: [
          () => this.findByLabel(['twitter handle', 'twitter'], doc),
          () => this.findByPlaceholder(['twitter'], doc)
        ],
        
        coverLetter: [
          () => this.findByLabel(['tell us why you want to join', 'cover letter'], doc),
          () => this.findByPlaceholder(['why you want to join', 'type here'], doc)
        ],
        
        usTimezone: [
          () => this.findCustomButtonGroupByLabel(['us or eu equivalent timezone', 'us equivalent timezone', 'based in a us'], doc),
          () => this.findCustomButtonGroupByText(['us or eu equivalent timezone', 'timezone'], doc),
          () => this.findAshbyRadioGroupByLabel(['us or eu equivalent timezone', 'timezone'], doc),
          () => this.findButtonGroupByContext(['yes', 'no'], 'timezone', doc)
        ],
        
        country: [
          () => this.findByLabel(['country', 'what country'], doc),
          () => this.findByPlaceholder(['country'], doc)
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Handle different field types
            if (field.type === 'customButtons' || field.type === 'ashbyRadio') {
              // For custom button groups and Ashby radio groups, check if the container is visible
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

    findByLabel(searchTerms, doc = document) {
      const labels = doc.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          return this.findAssociatedInput(label);
        }
      }
      return null;
    }

    findByPlaceholder(searchTerms, doc = document) {
      const inputs = doc.querySelectorAll('input, textarea, select');
      for (const input of inputs) {
        const placeholder = (input.placeholder || '').toLowerCase();
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          return input;
        }
      }
      return null;
    }

    findByName(searchTerms, doc = document) {
      const inputs = doc.querySelectorAll('input, textarea, select');
      for (const input of inputs) {
        const name = (input.name || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        if (searchTerms.some(term => name.includes(term) || id.includes(term))) {
          return input;
        }
      }
      return null;
    }

    findByType(type, doc = document) {
      const inputs = doc.querySelectorAll(`input[type="${type}"]`);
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
        
        if (isCustomButtonGroup) {
          return await this.fillCustomButtonGroup(field, value);
        } else if (isAshbyRadio) {
          return await this.fillAshbyRadioGroup(field, value);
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

    // Custom button group detection methods (EXACT same as Mux)
    findCustomButtonGroupByLabel(searchTerms, doc = document) {
      console.log(`🔍 Looking for custom button group by label with terms: ${searchTerms.join(', ')}`);
      
      const labels = doc.querySelectorAll('label');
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

    findCustomButtonGroupByText(searchTerms, doc = document) {
      const walker = doc.createTreeWalker(
        doc.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode;
      while (textNode = walker.nextNode()) {
        const text = textNode.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          let container = textNode.parentElement;
          while (container && container !== doc.body) {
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

    findAshbyRadioGroupByLabel(searchTerms, doc = document) {
      const fieldsets = doc.querySelectorAll('fieldset[class*="_container"], fieldset[class*="fieldEntry"]');
      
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

    findButtonGroupByContext(buttonValues, contextKeyword, doc = document) {
      console.log(`🔍 Looking for button group with values [${buttonValues.join(', ')}] near "${contextKeyword}"`);
      
      // Look for all button groups that have the expected values
      const allButtons = doc.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_"]');
      const buttonGroups = new Map();
      
      allButtons.forEach(button => {
        const parent = button.closest('div, fieldset, section');
        if (parent) {
          if (!buttonGroups.has(parent)) {
            buttonGroups.set(parent, []);
          }
          buttonGroups.get(parent).push(button);
        }
      });
      
      for (const [container, buttons] of buttonGroups) {
        if (buttons.length >= 2 && buttons.length <= 4) {
          const buttonTexts = buttons.map(b => b.textContent.trim().toLowerCase());
          const hasAllValues = buttonValues.every(val => 
            buttonTexts.some(text => text.includes(val.toLowerCase()))
          );
          
          if (hasAllValues) {
            // Check if the context keyword appears near this button group
            const containerText = container.textContent.toLowerCase();
            if (containerText.includes(contextKeyword.toLowerCase())) {
              console.log(`✅ Found contextual button group:`, buttonTexts);
              return { 
                type: 'customButtons', 
                buttons: buttons, 
                container,
                hiddenCheckbox: container.querySelector('input[type="checkbox"]')
              };
            }
          }
        }
      }
      
      return null;
    }

    // Custom button group filling (EXACT same as Mux)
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

    // Helper method for button matching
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
      
      // Partial matching as fallback
      if (valueToMatch !== 'yes' && valueToMatch !== 'no') {
        if (buttonText.includes(valueToMatch) && valueToMatch.length > 2) {
          console.log(`   ✅ PARTIAL match: "${buttonText}" contains "${valueToMatch}"`);
          return true;
        }
      }
      
      console.log(`   ❌ No match: "${buttonText}" does not match "${valueToMatch}"`);
      return false;
    }

    // ENHANCED Ashby radio group filling (same as Mux)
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

    // Radio helper methods (same as Mux)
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
      const success = await this.autofillBlocker.fillFieldWithProtection(field, value);
      
      if (!success) {
        // Fallback method
        field.focus();
        field.value = '';
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 200));
        return field.value === value;
      }
      
      return success;
    }

    async fillTextareaField(textarea, value) {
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
    }

    async handleResumeUpload(doc = document) {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for resume upload field...");
      
      const fileInputs = doc.querySelectorAll('input[type="file"]');
      console.log(`📄 Found ${fileInputs.length} file input(s)`);
      
      // Look for the actual resume field (not autofill)
      for (const input of fileInputs) {
        const context = this.getFileInputContext(input);
        const isAutofill = context.includes('autofill');
        const isResume = context.includes('resume') || !isAutofill;
        
        console.log(`📁 File input context: "${context}", isResume: ${isResume}, isAutofill: ${isAutofill}`);
        
        if (isResume && !isAutofill) {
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
      
      return { uploaded, results };
    }

    getFileInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      
      let parentText = '';
      let currentElement = input.parentElement;
      let depth = 0;
      
      while (currentElement && depth < 2) {
        const elementText = currentElement.textContent || '';
        if (elementText.length < 200) {
          parentText += ' ' + elementText.toLowerCase();
        }
        currentElement = currentElement.parentElement;
        depth++;
      }
      
      return `${labelText} ${parentText}`.toLowerCase();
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

    async uploadFileToInput(input, file) {
      try {
        console.log(`📤 Uploading file "${file.name}" to input...`);
        
        input.value = '';
        
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        input.files = dataTransfer.files;
        
        input.focus();
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 1500));
        
        const success = input.files && input.files.length > 0;
        
        console.log(`${success ? '✅' : '❌'} File upload ${success ? 'successful' : 'failed'}`);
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
        if (sibling.tagName && sibling.tagName.toLowerCase() === 'label') {
          return sibling;
        }
        sibling = sibling.previousElementSibling;
      }
      
      return null;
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
      if (window.linearMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.linearMessageHandler);
      }
    }

    // Debug helper for timezone field (updated to match Mux patterns)
    debugTimezoneField() {
      console.group("🐛 DEBUGGING TIMEZONE FIELD (Mux-style Ashby patterns)");
      
      const targetDoc = this.iframeDoc || document;
      console.log("📄 Using document:", this.iframeDoc ? "iframe" : "main page");
      
      // Look for all text containing timezone
      console.log("\n🔍 SEARCHING FOR TIMEZONE TEXT:");
      const walker = targetDoc.createTreeWalker(
        targetDoc.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode;
      const timezoneTexts = [];
      while (textNode = walker.nextNode()) {
        const text = textNode.textContent.toLowerCase();
        if (text.includes('timezone') || text.includes('us') || text.includes('eu')) {
          timezoneTexts.push({
            text: textNode.textContent.trim(),
            element: textNode.parentElement
          });
        }
      }
      
      console.log("Found timezone-related texts:", timezoneTexts);
      
      // Look for Ashby-style button groups (with specific classes)
      console.log("\n🔘 ASHBY-STYLE BUTTON GROUPS:");
      const ashbyButtons = targetDoc.querySelectorAll('button[class*="option"], button[class*="_option"], button[class*="choice"], button[class*="_container_"]');
      console.log(`Found ${ashbyButtons.length} Ashby-style buttons:`, ashbyButtons);
      
      const buttonGroups = new Map();
      ashbyButtons.forEach(button => {
        const parent = button.closest('div, fieldset, section');
        if (parent) {
          if (!buttonGroups.has(parent)) {
            buttonGroups.set(parent, []);
          }
          buttonGroups.get(parent).push(button);
        }
      });
      
      let groupIndex = 1;
      for (const [container, buttons] of buttonGroups) {
        const buttonTexts = buttons.map(b => b.textContent.trim());
        const containerText = container.textContent.toLowerCase();
        const hasYesNo = buttonTexts.some(t => t.toLowerCase() === 'yes') && 
                        buttonTexts.some(t => t.toLowerCase() === 'no');
        
        console.log(`\n📋 ASHBY BUTTON GROUP ${groupIndex}:`);
        console.log("  - Buttons:", buttonTexts);
        console.log("  - Button classes:", buttons.map(b => b.className));
        console.log("  - Has Yes/No:", hasYesNo);
        console.log("  - Container text (first 200 chars):", containerText.substring(0, 200));
        console.log("  - Contains 'timezone':", containerText.includes('timezone'));
        console.log("  - Contains 'us':", containerText.includes('us'));
        console.log("  - Container element:", container);
        
        groupIndex++;
      }
      
      // Look for regular buttons (fallback)
      console.log("\n🔘 ALL BUTTON GROUPS (fallback):");
      const allButtons = targetDoc.querySelectorAll('button');
      console.log(`Found ${allButtons.length} total buttons`);
      
      // Also look for fieldsets (Ashby radio groups)
      console.log("\n📋 ASHBY FIELDSETS:");
      const fieldsets = targetDoc.querySelectorAll('fieldset[class*="_container"], fieldset[class*="fieldEntry"]');
      console.log(`Found ${fieldsets.length} Ashby fieldsets:`, fieldsets);
      
      fieldsets.forEach((fieldset, index) => {
        const labelElement = fieldset.querySelector('label[class*="question-title"], label[class*="label"], label[class*="_heading"]');
        const radioInputs = fieldset.querySelectorAll('input[type="radio"]');
        const fieldsetText = fieldset.textContent.toLowerCase();
        
        console.log(`\n📋 FIELDSET ${index + 1}:`);
        console.log("  - Label text:", labelElement ? labelElement.textContent.trim() : "No label");
        console.log("  - Radio inputs:", radioInputs.length);
        console.log("  - Contains timezone:", fieldsetText.includes('timezone'));
        console.log("  - Contains us:", fieldsetText.includes('us'));
        console.log("  - Element:", fieldset);
      });
      
      // Try to find the timezone field using our strategies (same as Mux)
      console.log("\n🎯 TESTING TIMEZONE FIELD STRATEGIES (Mux-style):");
      const strategies = [
        () => this.findCustomButtonGroupByLabel(['us or eu equivalent timezone', 'us equivalent timezone', 'based in a us'], targetDoc),
        () => this.findCustomButtonGroupByText(['us or eu equivalent timezone', 'timezone'], targetDoc),
        () => this.findAshbyRadioGroupByLabel(['us or eu equivalent timezone', 'timezone'], targetDoc),
        () => this.findButtonGroupByContext(['yes', 'no'], 'timezone', targetDoc)
      ];
      
      strategies.forEach((strategy, index) => {
        try {
          console.log(`\n🔍 Strategy ${index + 1}:`);
          const result = strategy();
          console.log("  - Result:", result ? "FOUND" : "NOT FOUND");
          if (result) {
            console.log("  - Type:", result.type);
            console.log("  - Buttons:", result.buttons ? result.buttons.map(b => b.textContent.trim()) : "No buttons");
            console.log("  - Container:", result.container);
          }
        } catch (error) {
          console.log(`  - Error:`, error);
        }
      });
      
      console.groupEnd();
    }
  }

  // Initialize the Linear form filler
  const linearFormFiller = new LinearFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    linearFormFiller.destroy();
  });

  window.linearFormFiller = linearFormFiller;
  
  console.log("✅ Linear form filler with iframe support initialized");
}