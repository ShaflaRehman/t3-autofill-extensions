/* global chrome */
// Vercel Content Script - Using Mux-style semantic field detection

if (window.vercelAutofillLoaded) {
  console.log("🔄 Vercel script already loaded");
} else {
  window.vercelAutofillLoaded = true;
  console.log("🎯 Semantic Vercel Autofill Loaded");

  class SemanticVercelFiller {
    constructor() {
      this.isReady = false;
      this.autofillData = {};
      this.resumeFileData = null;
      this.initialize();
    }

    async initialize() {
      console.log("🚀 Initializing Semantic Vercel Filler");
      await this.loadData();
      this.setupMessageHandlers();
      this.isReady = true;
      console.log("✅ Semantic Vercel Filler ready");
      
      try {
        chrome.runtime.sendMessage({
          action: 'contentScriptReady',
          scriptType: 'vercel-semantic'
        });
      } catch (error) {
        // Ignore
      }
    }

    async loadData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          console.log("📊 Loaded data:", {
            hasData: !!this.autofillData,
            hasResume: !!this.resumeFileData,
            fields: Object.keys(this.autofillData),
            genderIdentity: this.autofillData.genderIdentity,
            racialBackground: this.autofillData.racialBackground,
            sexualOrientation: this.autofillData.sexualOrientation
          });
          resolve();
        });
      });
    }

    setupMessageHandlers() {
      if (window.vercelMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.vercelMessageHandler);
      }

      window.vercelMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Message:", request.action);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'vercel-semantic' });
          return;
        }

        if (request.action === 'fillForm') {
          if (!window.location.href.includes('vercel.com/careers')) {
            sendResponse({ success: false, skip: true });
            return;
          }

          this.loadData().then(() => {
            if (request.data) {
              this.autofillData = request.data;
            }
            return this.fillForm(request.includeFileUpload);
          }).then(result => {
            sendResponse(result);
          }).catch(error => {
            sendResponse({ success: false, error: error.message });
          });
          return true;
        }
      };

      chrome.runtime.onMessage.addListener(window.vercelMessageHandler);
    }

    async fillForm(includeFileUpload = false) {
      console.log("🚀 Starting Semantic Vercel form fill");
      
      // Wait for form to be ready
      await this.waitForForm();
      
      let filledCount = 0;
      const results = {};
      
      // Define field order for Vercel form using semantic detection
      const fieldOrder = [
        'firstName', 'lastName', 'email', 'phone',
        'linkedinUrl', 'twitterUrl', 'githubUrl', 'portfolioUrl',
        'visaSponsorship', 'liveInSpecificStates', 
        'genderIdentity', 'racialBackground', 'sexualOrientation',
        'transgenderIdentity', 'disability', 'veteranStatus'
      ];
      
      // Fill ALL fields using semantic detection
      for (const fieldType of fieldOrder) {
        let value = this.autofillData[fieldType];
        
        if (!value || (Array.isArray(value) && value.length === 0)) {
          console.log(`⏩ Skipping ${fieldType} (no value)`);
          continue;
        }
        
        console.log(`🔍 Looking for ${fieldType} field with value:`, value);
        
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
          
          await this.wait(800);
        } else {
          results[fieldType] = 'not_found';
          console.warn(`❌ Field not found: ${fieldType}`);
        }
      }
      
      // Handle file upload
      if (includeFileUpload && this.resumeFileData) {
        console.log("📄 Uploading resume");
        const fileSuccess = await this.uploadResume();
        if (fileSuccess) {
          results.resume = 'success';
          console.log("✅ Resume uploaded");
        }
      }

      const result = {
        success: true,
        filledCount,
        results,
        company: "Vercel",
        strategy: "semantic-field-detection"
      };

      console.log("🎉 Semantic Vercel fill completed:", result);
      return result;
    }

    async waitForForm(timeout = 15000) {
      console.log("⏳ Waiting for Vercel form to load...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 5) {
          console.log(`✅ Form ready with ${visibleInputs.length} visible fields`);
          return true;
        }
        
        await this.wait(500);
      }
      
      console.warn("⏰ Form wait timeout");
      return false;
    }

    // SEMANTIC FIELD DETECTION - Adapted from Mux script
    findFieldByPurpose(purpose) {
      console.log(`🔍 Looking for ${purpose} field...`);
      
      const strategies = {
        firstName: [
          () => this.findByLabel(['first name', 'firstname']),
          () => this.findByPlaceholder(['first name', 'firstname']),
          () => this.findByName(['first_name', 'firstname', 'fname'])
        ],
        
        lastName: [
          () => this.findByLabel(['last name', 'lastname', 'surname']),
          () => this.findByPlaceholder(['last name', 'lastname']),
          () => this.findByName(['last_name', 'lastname', 'lname'])
        ],
        
        email: [
          () => this.findByType('email'),
          () => this.findByLabel(['email address', 'email']),
          () => this.findByPlaceholder(['email', '@']),
          () => this.findByName(['email', 'email_address'])
        ],
        
        phone: [
          () => this.findByType('tel'),
          () => this.findByLabel(['phone number', 'phone', 'mobile']),
          () => this.findByPlaceholder(['phone', 'mobile', '+1']),
          () => this.findByName(['phone', 'mobile', 'telephone'])
        ],
        
        linkedinUrl: [
          () => this.findByLabel(['linkedin', 'linkedin profile']),
          () => this.findByPlaceholder(['linkedin', 'linkedin.com', 'handle']),
          () => this.findByName(['linkedin', 'linkedinUrl'])
        ],
        
        twitterUrl: [
          () => this.findByLabel(['twitter', 'x (twitter)', 'x twitter']),
          () => this.findByPlaceholder(['twitter', 'x.com', 'handle']),
          () => this.findByName(['twitter', 'twitterUrl'])
        ],
        
        githubUrl: [
          () => this.findByLabel(['github', 'github profile']),
          () => this.findByPlaceholder(['github', 'github.com', 'handle']),
          () => this.findByName(['github', 'githubUrl'])
        ],
        
        portfolioUrl: [
          () => this.findByLabel(['portfolio', 'website', 'personal website']),
          () => this.findByPlaceholder(['portfolio', 'https://', 'website']),
          () => this.findByName(['portfolio', 'portfolioUrl', 'website'])
        ],
        
        visaSponsorship: [
          () => this.findRadioGroupByLabel(['visa sponsorship', 'require visa', 'sponsorship']),
          () => this.findRadioGroupByText(['visa sponsorship', 'sponsorship'])
        ],
        
        liveInSpecificStates: [
          () => this.findRadioGroupByLabel(['live in one of the following states', 'specific states']),
          () => this.findRadioGroupByText(['alabama', 'alaska', 'delaware', 'kansas'])
        ],
        
        genderIdentity: [
          () => this.findCheckboxGroupByLabel(['gender identity', 'describe your gender']),
          () => this.findCheckboxGroupByText(['man', 'woman', 'non-binary'])
        ],
        
        racialBackground: [
          () => this.findCheckboxGroupByLabel(['racial', 'ethnic background', 'race']),
          () => this.findCheckboxGroupByText(['black or of african', 'east asian', 'hispanic'])
        ],
        
        sexualOrientation: [
          () => this.findCheckboxGroupByLabel(['sexual orientation', 'orientation']),
          () => this.findCheckboxGroupByText(['asexual', 'bisexual', 'gay', 'heterosexual'])
        ],
        
        transgenderIdentity: [
          () => this.findRadioGroupByLabel(['identify as transgender', 'transgender']),
          () => this.findRadioGroupByText(['transgender'])
        ],
        
        disability: [
          () => this.findRadioGroupByLabel(['disability', 'chronic condition']),
          () => this.findRadioGroupByText(['disability', 'substantially limits'])
        ],
        
        veteranStatus: [
          () => this.findRadioGroupByLabel(['veteran', 'armed forces']),
          () => this.findRadioGroupByText(['veteran', 'active member'])
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = strategy();
          if (field) {
            // Handle different field types
            if (field.type === 'radioGroup' || field.type === 'checkboxGroup') {
              // For radio/checkbox groups, check if container or first element is visible
              const isVisible = field.container && this.isFieldVisible(field.container) ||
                               field.radios && field.radios.length > 0 && this.isFieldVisible(field.radios[0]) ||
                               field.checkboxes && field.checkboxes.length > 0 && this.isFieldVisible(field.checkboxes[0]);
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

    // HELPER METHODS - Adapted from Mux script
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

    findRadioGroupByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            const radios = container.querySelectorAll('input[type="radio"]');
            if (radios.length > 0) {
              console.log(`✅ Found radio group with ${radios.length} options`);
              return { 
                type: 'radioGroup', 
                radios: Array.from(radios), 
                container
              };
            }
          }
        }
      }
      return null;
    }

    findRadioGroupByText(searchTerms) {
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
            const radios = container.querySelectorAll('input[type="radio"]');
            if (radios.length > 0) {
              return { 
                type: 'radioGroup', 
                radios: Array.from(radios), 
                container
              };
            }
            container = container.parentElement;
          }
        }
      }
      return null;
    }

    findCheckboxGroupByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const container = label.closest('div, fieldset, section') || 
                           label.parentElement?.nextElementSibling ||
                           label.nextElementSibling;
          
          if (container) {
            const checkboxes = container.querySelectorAll('input[type="checkbox"]');
            if (checkboxes.length > 0) {
              console.log(`✅ Found checkbox group with ${checkboxes.length} options`);
              return { 
                type: 'checkboxGroup', 
                checkboxes: Array.from(checkboxes), 
                container
              };
            }
          }
        }
      }
      return null;
    }

    findCheckboxGroupByText(searchTerms) {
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
            const checkboxes = container.querySelectorAll('input[type="checkbox"]');
            if (checkboxes.length > 0) {
              return { 
                type: 'checkboxGroup', 
                checkboxes: Array.from(checkboxes), 
                container
              };
            }
            container = container.parentElement;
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
        console.log(`🖊️ Filling ${fieldType} with:`, value);
        
        const isRadioGroup = field && field.type === 'radioGroup';
        const isCheckboxGroup = field && field.type === 'checkboxGroup';
        
        if (!isRadioGroup && !isCheckboxGroup) {
          field.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await this.wait(300);
        }
        
        const tagName = field.tagName ? field.tagName.toLowerCase() : '';
        const inputType = field.type?.toLowerCase();
        
        if (inputType === 'radio') {
          return await this.fillRadioField(field, value);
        } else if (isRadioGroup) {
          return await this.fillRadioGroup(field, value);
        } else if (isCheckboxGroup) {
          return await this.fillCheckboxGroup(field, value);
        } else if (tagName === 'select') {
          return await this.fillSelectField(field, value);
        } else if (tagName === 'textarea') {
          return await this.fillTextareaField(field, value);
        } else {
          return await this.fillInputField(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    async fillRadioGroup(radioGroup, value) {
      try {
        console.log(`🔘 Filling radio group with: "${value}"`);
        const { radios, container } = radioGroup;
        
        if (radios[0]) {
          radios[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          await this.wait(500);
        }
        
        for (const radio of radios) {
          const label = this.findLabelForRadio(radio);
          const labelText = label ? label.textContent.toLowerCase().trim() : '';
          const radioValue = radio.value.toLowerCase();
          
          console.log(`🔍 Checking radio: "${labelText}" (value: "${radioValue}")`);
          
          let isMatch = this.isRadioMatch(labelText, radioValue, value);
          
          if (isMatch) {
            console.log(`✅ Found matching radio: "${labelText}" for value: "${value}"`);
            
            // Use robust clicking strategy from Mux script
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
        console.log(`🔍 Available options:`, radios.map(r => {
          const label = this.findLabelForRadio(r);
          return `"${label ? label.textContent.trim() : 'No label'}" (value: "${r.value}")`;
        }));
        return false;
        
      } catch (error) {
        console.error("❌ Error in radio group filling:", error);
        return false;
      }
    }

    async fillCheckboxGroup(checkboxGroup, values) {
      try {
        console.log(`☑️ Filling checkbox group with:`, values);
        const { checkboxes, container } = checkboxGroup;
        
        if (checkboxes[0]) {
          checkboxes[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          await this.wait(500);
        }
        
        let successCount = 0;
        
        // Clear all checkboxes first
        for (const checkbox of checkboxes) {
          checkbox.checked = false;
        }
        
        // Select matching checkboxes
        for (const targetValue of values) {
          for (const checkbox of checkboxes) {
            const label = this.findLabelForCheckbox(checkbox);
            const labelText = label ? label.textContent.toLowerCase().trim() : '';
            const checkboxValue = checkbox.value.toLowerCase();
            
            console.log(`🔍 Checkbox option: "${labelText}" (value: "${checkboxValue}") vs target: "${targetValue}"`);
            
            let isMatch = this.isCheckboxMatch(labelText, checkboxValue, targetValue);
            
            if (isMatch && !checkbox.checked) {
              console.log(`✅ Selecting checkbox: "${labelText}" for value: "${targetValue}"`);
              
              // Use robust clicking strategy for checkboxes too
              const success = await this.clickCheckboxWithRetry(checkbox, label);
              
              if (success) {
                successCount++;
                break;
              }
            }
          }
        }
        
        await this.wait(500);
        
        console.log(`☑️ Selected ${successCount}/${values.length} checkbox options`);
        return successCount > 0;
        
      } catch (error) {
        console.error("❌ Error filling checkbox group:", error);
        return false;
      }
    }

    async clickCheckboxWithRetry(checkbox, label, maxRetries = 2) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`🖱️ Checkbox click attempt ${attempt + 1}`);
          
          // Focus first
          checkbox.focus();
          await this.wait(100);
          
          // Try different clicking strategies
          const strategies = [
            // Strategy 1: Click the label (most reliable)
            async () => {
              if (label && label.click) {
                label.click();
                await this.wait(100);
                return checkbox.checked;
              }
              return false;
            },
            
            // Strategy 2: Click the checkbox directly
            async () => {
              checkbox.click();
              await this.wait(100);
              return checkbox.checked;
            },
            
            // Strategy 3: Manual selection with events
            async () => {
              checkbox.checked = true;
              
              const events = [
                new Event('change', { bubbles: true }),
                new Event('input', { bubbles: true }),
                new Event('click', { bubbles: true })
              ];
              
              events.forEach(event => {
                try {
                  checkbox.dispatchEvent(event);
                } catch (e) {
                  console.warn('Event dispatch failed:', e);
                }
              });
              
              await this.wait(100);
              return checkbox.checked;
            }
          ];
          
          // Try each strategy
          for (let i = 0; i < strategies.length; i++) {
            const success = await strategies[i]();
            if (success) {
              console.log(`✅ Checkbox selection successful with strategy ${i + 1}`);
              await this.wait(200);
              return true;
            }
          }
          
          // If no strategy worked, wait and retry
          if (attempt < maxRetries - 1) {
            console.log(`⚠️ Checkbox strategies failed, retrying...`);
            await this.wait(500);
          }
          
        } catch (error) {
          console.error(`❌ Checkbox click attempt ${attempt + 1} failed:`, error);
          if (attempt < maxRetries - 1) {
            await this.wait(500);
          }
        }
      }
      
      console.error(`❌ All checkbox click attempts failed`);
      return false;
    }

    isRadioMatch(labelText, radioValue, targetValue) {
      const target = targetValue.toLowerCase().trim();
      
      // Exact matches
      if (labelText === target || radioValue === target) {
        return true;
      }
      
      // Yes/No specific matching
      if (target === 'yes') {
        return labelText === 'yes' || labelText.startsWith('yes') || radioValue === 'yes' || radioValue === '1';
      }
      
      if (target === 'no') {
        return labelText === 'no' || labelText.startsWith('no') || radioValue === 'no' || radioValue === '2';
      }
      
      // Partial matching for longer phrases
      if (target.length > 3) {
        return labelText.includes(target) || target.includes(labelText) || 
               radioValue.includes(target) || target.includes(radioValue);
      }
      
      return false;
    }

    isCheckboxMatch(labelText, checkboxValue, targetValue) {
      const target = targetValue.toLowerCase().trim();
      
      // Exact matches
      if (labelText === target || checkboxValue === target) {
        return true;
      }
      
      // Partial matching
      if (target.length > 2) {
        return labelText.includes(target) || target.includes(labelText) ||
               checkboxValue.includes(target) || target.includes(checkboxValue);
      }
      
      // Special cases for common diversity options
      const specialMatches = {
        'woman': ['female', 'woman'],
        'man': ['male', 'man'],
        'non-binary': ['non-binary', 'nonbinary', 'non binary'],
        'white or european': ['white', 'european', 'caucasian'],
        'hispanic': ['hispanic', 'latino', 'latina', 'latinx'],
        'asian': ['asian', 'east asian', 'south asian', 'southeast asian'],
        'black': ['black', 'african american', 'african descent'],
        'heterosexual': ['heterosexual', 'straight'],
        'gay': ['gay', 'homosexual'],
        'lesbian': ['lesbian'],
        'bisexual': ['bisexual', 'pansexual', 'bi']
      };
      
      for (const [key, synonyms] of Object.entries(specialMatches)) {
        if (target.includes(key) || synonyms.some(syn => target.includes(syn))) {
          return synonyms.some(syn => labelText.includes(syn) || checkboxValue.includes(syn));
        }
      }
      
      return false;
    }

    async clickRadioWithRetry(radio, label, maxRetries = 3) {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`🖱️ Radio click attempt ${attempt + 1}`);
          
          // Focus first
          radio.focus();
          await this.wait(200);
          
          // Try different clicking strategies
          const strategies = [
            // Strategy 1: Click the label (most reliable for custom radio buttons)
            async () => {
              if (label && label.click) {
                label.click();
                await this.wait(200);
                return radio.checked;
              }
              return false;
            },
            
            // Strategy 2: Click the radio input directly
            async () => {
              radio.click();
              await this.wait(200);
              return radio.checked;
            },
            
            // Strategy 3: Manual selection with comprehensive events
            async () => {
              // Clear all other radios in the group first
              const groupRadios = document.querySelectorAll(`input[name="${radio.name}"]`);
              for (const r of groupRadios) {
                r.checked = false;
              }
              
              // Set this radio as checked
              radio.checked = true;
              
              // Dispatch comprehensive events
              const events = [
                new Event('focus', { bubbles: true }),
                new Event('click', { bubbles: true }),
                new Event('change', { bubbles: true }),
                new Event('input', { bubbles: true }),
                new Event('blur', { bubbles: true })
              ];
              
              events.forEach(event => {
                try {
                  radio.dispatchEvent(event);
                } catch (e) {
                  console.warn('Event dispatch failed:', e);
                }
              });
              
              await this.wait(200);
              return radio.checked;
            },
            
            // Strategy 4: Mouse events simulation
            async () => {
              const target = label || radio;
              const rect = target.getBoundingClientRect();
              const x = rect.left + rect.width / 2;
              const y = rect.top + rect.height / 2;
              
              const mouseEvents = [
                new MouseEvent('mousedown', {
                  bubbles: true,
                  cancelable: true,
                  view: window,
                  clientX: x,
                  clientY: y
                }),
                new MouseEvent('mouseup', {
                  bubbles: true,
                  cancelable: true,
                  view: window,
                  clientX: x,
                  clientY: y
                }),
                new MouseEvent('click', {
                  bubbles: true,
                  cancelable: true,
                  view: window,
                  clientX: x,
                  clientY: y
                })
              ];
              
              mouseEvents.forEach(event => target.dispatchEvent(event));
              await this.wait(200);
              return radio.checked;
            }
          ];
          
          // Try each strategy
          for (let i = 0; i < strategies.length; i++) {
            const success = await strategies[i]();
            if (success) {
              console.log(`✅ Radio selection successful with strategy ${i + 1}`);
              // Final wait to ensure selection is stable
              await this.wait(500);
              return true;
            }
          }
          
          // If no strategy worked, wait and retry
          if (attempt < maxRetries - 1) {
            console.log(`⚠️ All strategies failed, retrying in 1 second...`);
            await this.wait(1000);
          }
          
        } catch (error) {
          console.error(`❌ Click attempt ${attempt + 1} failed:`, error);
          if (attempt < maxRetries - 1) {
            await this.wait(1000);
          }
        }
      }
      
      console.error(`❌ All radio click attempts failed`);
      return false;
    }

    findLabelForRadio(radio) {
      // Check if radio is nested in label
      const parentLabel = radio.closest('label');
      if (parentLabel) return parentLabel;
      
      // Look for associated label
      if (radio.id) {
        const label = document.querySelector(`label[for="${radio.id}"]`);
        if (label) return label;
      }
      
      // Look in parent container
      const container = radio.closest('div');
      if (container) {
        const label = container.querySelector('label');
        if (label) return label;
        
        // Look for text content in the container
        const textContent = container.textContent.trim();
        if (textContent && textContent.length < 200) {
          return { textContent };
        }
      }
      
      return null;
    }

    findLabelForCheckbox(checkbox) {
      return this.findLabelForRadio(checkbox); // Same logic
    }

    async fillInputField(field, value) {
      try {
        // Clean URLs for social media fields
        if (field.name?.includes('question_1336488')) { // LinkedIn
          value = this.cleanLinkedInUrl(value);
        } else if (field.name?.includes('question_1336488')) { // Twitter  
          value = this.cleanTwitterUrl(value);
        } else if (field.name?.includes('question_1336488')) { // GitHub
          value = this.cleanGitHubUrl(value);
        } else if (field.name?.includes('question_1336488')) { // Portfolio
          value = this.cleanPortfolioUrl(value);
        }
        
        field.focus();
        field.select();
        
        // Set value using multiple methods for React compatibility
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor && descriptor.set) {
          descriptor.set.call(field, value);
        }
        field.value = value;
        
        // Trigger React events
        const events = [
          new Event('focusin', { bubbles: true }),
          new Event('input', { bubbles: true, inputType: 'insertText' }),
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
        
        await this.wait(300);
        
        const success = field.value === value;
        console.log(`${success ? '✅' : '❌'} Fill ${success ? 'successful' : 'failed'} for: ${value}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling input field:", error);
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
          
          await this.wait(300);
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
        textarea.focus();
        textarea.value = '';
        textarea.value = value;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        
        await this.wait(200);
        return textarea.value === value;
        
      } catch (error) {
        console.error("❌ Error filling textarea:", error);
        return false;
      }
    }

    async uploadResume() {
      try {
        console.log("📄 Looking for resume upload field");
        
        const fileInput = document.querySelector('#resume') || 
                         document.querySelector('input[type="file"]') ||
                         document.querySelector('input[name*="resume"]');
        
        if (!fileInput) {
          console.log("❌ Resume input not found");
          return false;
        }
        
        console.log("📤 Converting and uploading resume file");
        
        const file = this.base64ToFile(
          this.resumeFileData.data,
          this.resumeFileData.name,
          this.resumeFileData.type
        );
        
        if (!file) {
          console.log("❌ Failed to convert resume file");
          return false;
        }
        
        // Create file list and assign to input
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        fileInput.files = dataTransfer.files;
        
        // Trigger events
        fileInput.dispatchEvent(new Event('change', { bubbles: true }));
        fileInput.dispatchEvent(new Event('input', { bubbles: true }));
        
        await this.wait(1000);
        
        const success = fileInput.files && fileInput.files.length > 0;
        console.log(`${success ? '✅' : '❌'} Resume upload ${success ? 'successful' : 'failed'}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error uploading resume:", error);
        return false;
      }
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

    cleanLinkedInUrl(url) {
      if (!url) return '';
      const match = url.match(/linkedin\.com\/in\/([^\/\?]+)/i);
      return match ? match[1] : url.replace(/https?:\/\/(www\.)?linkedin\.com\/in\//i, '');
    }

    cleanTwitterUrl(url) {
      if (!url) return '';
      const match = url.match(/(?:twitter\.com|x\.com)\/([^\/\?]+)/i);
      return match ? match[1] : url.replace(/https?:\/\/(www\.)?(twitter\.com|x\.com)\//i, '');
    }

    cleanGitHubUrl(url) {
      if (!url) return '';
      const match = url.match(/github\.com\/([^\/\?]+)/i);
      return match ? match[1] : url.replace(/https?:\/\/(www\.)?github\.com\//i, '');
    }

    cleanPortfolioUrl(url) {
      if (!url) return '';
      return url.replace(/^https?:\/\//i, '');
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

    wait(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }
  }

  // Initialize the semantic filler
  const vercelFiller = new SemanticVercelFiller();
  window.vercelFiller = vercelFiller;
  
  console.log("✅ Semantic Vercel autofill ready with robust field detection");
}