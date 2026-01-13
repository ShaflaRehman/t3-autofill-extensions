/* global chrome */
// content-ashby-elevenlabs.js - ONLY runs on ElevenLabs Ashby iframe URLs

if (window.ashbyElevenLabsLoaded) {
  console.log("🔄 Ashby ElevenLabs script already loaded");
} else {
  window.ashbyElevenLabsLoaded = true;

  console.log("🎯 Ashby ElevenLabs iframe script loaded on:", window.location.href);

  class AshbyElevenLabsHandler {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.isReady = false;
      
      this.initialize();
    }

    initialize() {
      this.setupMessageHandlers();
      this.isReady = true;
      console.log("✅ Ashby ElevenLabs iframe handler ready");
    }

    setupMessageHandlers() {
      // Listen for postMessage from parent ElevenLabs page
      window.addEventListener('message', (event) => {
        // Only accept messages from ElevenLabs domain
        if (!event.origin.includes('elevenlabs.io')) {
          return;
        }

        if (event.data && event.data.type === 'ELEVENLABS_AUTOFILL' && event.data.action === 'fillForm') {
          console.log("📩 Ashby ElevenLabs iframe: Received fill request from parent");
          
          this.autofillData = event.data.data;
          this.resumeFileData = event.data.resumeFileData;
          
          console.log("📊 Received ElevenLabs data:", {
            hasAutofillData: !!this.autofillData,
            hasResumeData: !!this.resumeFileData,
            includeFileUpload: event.data.includeFileUpload,
            fields: Object.keys(this.autofillData || {})
          });
          
          this.fillElevenLabsForm(event.data.includeFileUpload || false)
            .then(result => {
              // Send result back to parent
              try {
                event.source.postMessage({
                  type: 'ASHBY_AUTOFILL_RESULT',
                  ...result
                }, event.origin);
                console.log("📤 Sent ElevenLabs result back to parent:", result);
              } catch (error) {
                console.warn("Could not send result to parent:", error);
              }
            })
            .catch(error => {
              try {
                event.source.postMessage({
                  type: 'ASHBY_AUTOFILL_RESULT',
                  success: false,
                  error: error.message,
                  filledCount: 0,
                  fileUploaded: false
                }, event.origin);
              } catch (sendError) {
                console.warn("Could not send error to parent:", sendError);
              }
            });
        }
      });
    }

    async fillElevenLabsForm(includeFileUpload = false) {
      console.group("🚀 Ashby ElevenLabs Iframe Fill Starting");
      
      try {
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling ElevenLabs form in Ashby iframe with RESUME-FIRST strategy");
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // ⭐ STEP 1: Upload resume FIRST to trigger Ashby's autofill
        if (includeFileUpload && this.resumeFileData) {
          console.log("📄 STEP 1: Uploading resume FIRST to let Ashby autofill...");
          
          const fileInputs = this.findFileInputs();
          
          for (const input of fileInputs) {
            console.log(`📤 Attempting to upload resume to file field...`);
            
            const file = this.base64ToFile(
              this.resumeFileData.data,
              this.resumeFileData.name,
              this.resumeFileData.type
            );
            
            if (file) {
              const uploadSuccess = await this.uploadFileToInput(input, file);
              if (uploadSuccess) {
                fileUploaded = true;
                results.fileUpload = 'success';
                console.log("✅ Resume file uploaded successfully in ElevenLabs iframe");
                
                console.log("⏳ Waiting for Ashby's resume parsing to complete...");
                await new Promise(r => setTimeout(r, 4000)); // Wait for Ashby's autofill
                break;
              } else {
                results.fileUpload = 'failed';
                console.warn("⚠️ Resume file upload failed in ElevenLabs iframe");
              }
            } else {
              results.fileUpload = 'conversion_failed';
              console.error("❌ Failed to convert resume data to file in ElevenLabs iframe");
            }
          }
        }
        
        // ⭐ STEP 2: Now fill/override with OUR data
        console.log("📝 STEP 2: Filling with our data to override Ashby's autofill...");
        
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
            // Check if field was auto-filled by Ashby
            const currentValue = field.value || '';
            if (currentValue && currentValue !== value) {
              console.log(`🔄 Overriding Ashby autofill: "${currentValue}" → "${value}"`);
            }
            
            console.log(`✅ Found ${fieldType} field:`, {
              tagName: field.tagName,
              id: field.id,
              name: field.name,
              type: field.type,
              currentValue: currentValue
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
            
            // ⭐ SPECIAL: Extra protection for LinkedIn field (gets overwritten most)
            if (fieldType === 'linkedinLink') {
              console.log("🛡️ EXTRA LinkedIn protection - filling 3 more times...");
              
              for (let i = 0; i < 3; i++) {
                await new Promise(r => setTimeout(r, 800)); // Wait longer between attempts
                
                if (field.value !== value) {
                  console.log(`🔄 LinkedIn attempt ${i + 2}: "${field.value}" → "${value}"`);
                  
                  field.focus();
                  field.click();
                  field.value = '';
                  field.value = value;
                  field.dispatchEvent(new Event('input', { bubbles: true }));
                  field.dispatchEvent(new Event('change', { bubbles: true }));
                  field.dispatchEvent(new Event('blur', { bubbles: true }));
                } else {
                  console.log(`✅ LinkedIn stable after attempt ${i + 2}`);
                  break;
                }
              }
            }
            
            await new Promise(r => setTimeout(r, fieldType === 'linkedinLink' ? 800 : 400));
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        // ⭐ STEP 3: Monitor for any additional Ashby interference and re-correct
        console.log("👀 STEP 3: Setting up monitoring for Ashby interference...");
        this.setupAshbyInterferenceMonitoring(fieldOrder);
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: 'ElevenLabs',
          strategy: 'resume-first'
        };
        
        console.log("🎉 Ashby ElevenLabs iframe fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Ashby ElevenLabs iframe fill error:", error);
        console.groupEnd();
        
        return {
          success: false,
          error: error.message,
          filledCount: 0,
          fileUploaded: false
        };
      }
    }

    // Monitor and correct any Ashby interference after our fill
    setupAshbyInterferenceMonitoring(fieldOrder) {
      console.log("👀 Setting up 30-second monitoring for Ashby interference...");
      
      const monitoringData = {};
      
      // Store our intended values
      fieldOrder.forEach(fieldType => {
        const value = this.autofillData[fieldType];
        if (value) {
          const field = this.findFieldByPurpose(fieldType);
          if (field) {
            monitoringData[fieldType] = { field, value };
          }
        }
      });
      
      // Check every 1.5 seconds for 30 seconds (more frequent for LinkedIn)
      let checkCount = 0;
      const maxChecks = 20;
      
      const interferenceCheck = setInterval(() => {
        checkCount++;
        let correctionsMade = 0;
        
        Object.entries(monitoringData).forEach(([fieldType, { field, value }]) => {
          if (field && document.contains(field)) {
            const currentValue = field.value || '';
            
            if (currentValue !== value) {
              console.log(`🛡️ CORRECTING Ashby interference on ${fieldType}: "${currentValue}" → "${value}"`);
              
              // Re-fill the field with extra aggression for LinkedIn
              field.focus();
              field.click();
              
              if (fieldType === 'linkedinLink') {
                // Extra aggressive for LinkedIn
                field.select();
                field.value = '';
                setTimeout(() => {
                  field.value = value;
                  field.dispatchEvent(new Event('input', { bubbles: true }));
                  field.dispatchEvent(new Event('change', { bubbles: true }));
                  field.dispatchEvent(new Event('blur', { bubbles: true }));
                }, 100);
              } else {
                field.value = value;
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(new Event('change', { bubbles: true }));
              }
              
              correctionsMade++;
            }
          }
        });
        
        if (correctionsMade > 0) {
          console.log(`🛡️ Made ${correctionsMade} corrections against Ashby interference`);
        }
        
        // Stop monitoring after 30 seconds
        if (checkCount >= maxChecks) {
          clearInterval(interferenceCheck);
          console.log("✅ Monitoring completed - Ashby interference protection ended");
        }
      }, 1500); // Check every 1.5 seconds instead of 2 seconds
    }

    async waitForForm(timeout = 10000) {
      console.log("⏳ Waiting for ElevenLabs form to load in Ashby iframe...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isFieldVisible(input));
        
        if (visibleInputs.length >= 2) {
          console.log(`✅ ElevenLabs iframe form ready with ${visibleInputs.length} visible fields`);
          return true;
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ ElevenLabs iframe form wait timeout");
      return false;
    }

    findFieldByPurpose(purpose) {
      console.log(`🔍 Looking for ${purpose} field in ElevenLabs iframe...`);
      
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
          () => this.findLinkedInTextInput(), // NEW: Specific LinkedIn text input finder
          () => this.findLinkedInByType(), // NEW: Type-based finder for LinkedIn
          () => this.findByLabel(['linkedin', 'linked in', 'profile']),
          () => this.findByPlaceholder(['linkedin', 'profile']),
          () => this.findByName(['linkedin', 'linkedinUrl', 'profile'])
        ],
        
        howDidYouHear: [
          () => this.findRadioGroupByLabel(['how did you hear', 'hear about elevenlabs']),
          () => this.findSelectByLabel(['how did you hear'])
        ],
        
        excitedAboutMission: [
          () => this.findTextareaByLabel(['excited', 'mission', 'what makes you excited']),
          () => this.findTextareaByPlaceholder(['excited', 'mission'])
        ],
        
        hardProblem: [
          () => this.findTextareaByLabel(['hard problem', 'achievement', 'tell us about', 'finally']),
          () => this.findTextareaByPlaceholder(['problem', 'achievement'])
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
            
            console.log(`✅ Found ${purpose} field in ElevenLabs iframe:`, field);
            return field;
          }
        } catch (error) {
          console.warn(`Strategy failed for ${purpose}:`, error);
        }
      }
      
      console.warn(`❌ Could not find ${purpose} field in ElevenLabs iframe`);
      return null;
    }

    // Specific finder for LinkedIn text input (not radio buttons)
    findLinkedInTextInput() {
      console.log("🔍 Looking specifically for LinkedIn TEXT input field...");
      
      // Look for text/url inputs that might be LinkedIn fields
      const textInputs = document.querySelectorAll('input[type="text"], input[type="url"]');
      
      for (const input of textInputs) {
        if (!this.isFieldVisible(input)) continue;
        
        // Check label
        const label = this.findAssociatedLabel(input);
        const labelText = label ? label.textContent.toLowerCase() : '';
        
        // Check placeholder
        const placeholder = (input.placeholder || '').toLowerCase();
        
        // Check nearby text (parent element)
        const parentText = input.parentElement ? input.parentElement.textContent.toLowerCase() : '';
        
        // Check name/id
        const name = (input.name || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        
        const combinedText = `${labelText} ${placeholder} ${parentText} ${name} ${id}`;
        
        // Look for LinkedIn indicators
        if (combinedText.includes('linkedin') || 
            combinedText.includes('linked in') ||
            combinedText.includes('profile url') ||
            placeholder.includes('linkedin') ||
            labelText.includes('linkedin')) {
          
          console.log(`✅ Found LinkedIn TEXT input: ${input.tagName} ${input.type}`);
          console.log(`📋 Context: label="${labelText}", placeholder="${placeholder}"`);
          return input;
        }
      }
      
      console.log("❌ No LinkedIn TEXT input found");
      return null;
    }

    findByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          const associatedInput = this.findAssociatedInput(label);
          // For LinkedIn, make sure we get a text input, not a radio button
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
          // For LinkedIn, make sure we get a text input, not a radio button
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
          // For LinkedIn, make sure we get a text input, not a radio button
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

    // Special type finder for LinkedIn (only text/url inputs)
    findLinkedInByType() {
      const inputs = document.querySelectorAll('input[type="text"], input[type="url"]');
      for (const input of inputs) {
        if (this.isFieldVisible(input)) {
          const context = this.getInputContext(input);
          if (context.includes('linkedin') || context.includes('profile')) {
            return input;
          }
        }
      }
      return null;
    }

    // Get context text for an input field
    getInputContext(input) {
      const label = this.findAssociatedLabel(input);
      const labelText = label ? label.textContent.toLowerCase() : '';
      const placeholder = (input.placeholder || '').toLowerCase();
      const parentText = input.parentElement ? input.parentElement.textContent.toLowerCase() : '';
      
      return `${labelText} ${placeholder} ${parentText}`;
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
        console.log(`🖊️ Filling ${fieldType} in ElevenLabs iframe with: "${value}"`);
        
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 200));
        
        const tagName = field.tagName.toLowerCase();
        const inputType = field.type?.toLowerCase();
        
        if (inputType === 'radio') {
          return await this.fillRadioField(field, value);
        } else if (tagName === 'select') {
          return await this.fillSelectField(field, value);
        } else if (tagName === 'textarea') {
          return await this.fillTextareaField(field, value);
        } else {
          return await this.fillInputField(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType} in ElevenLabs iframe:`, error);
        return false;
      }
    }

    async fillInputField(field, value) {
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
        
        events.forEach(event => {
          try {
            field.dispatchEvent(event);
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });

        await new Promise(r => setTimeout(r, 200));
        
        const success = field.value === value;
        console.log(`${success ? '✅' : '❌'} Input fill ${success ? 'successful' : 'failed'}: ${field.name || field.id}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error in ElevenLabs iframe input field:", error);
        return false;
      }
    }

    async fillRadioField(radio, value) {
      try {
        console.log(`🔘 Filling radio field in ElevenLabs iframe with: "${value}"`);
        
        const radioGroup = document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`);
        
        for (const radioButton of radioGroup) {
          const label = this.findAssociatedLabel(radioButton);
          const labelText = label ? label.textContent.toLowerCase() : '';
          const radioValue = radioButton.value.toLowerCase();
          
          if (radioValue.includes(value.toLowerCase()) || 
              labelText.includes(value.toLowerCase())) {
            
            radioButton.focus();
            radioButton.checked = true;
            
            radioButton.dispatchEvent(new Event('change', { bubbles: true }));
            radioButton.dispatchEvent(new Event('input', { bubbles: true }));
            
            console.log(`✅ Selected radio option in ElevenLabs iframe: ${labelText || radioValue}`);
            return true;
          }
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error in ElevenLabs iframe radio field filling:", error);
        return false;
      }
    }

    async fillSelectField(select, value) {
      try {
        console.log(`🔍 Filling select field in ElevenLabs iframe with: "${value}"`);
        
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
          
          const success = select.value === matchingOption.value;
          console.log(`${success ? '✅' : '❌'} Select fill ${success ? 'successful' : 'failed'} in ElevenLabs iframe`);
          
          return success;
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error in ElevenLabs iframe select field filling:", error);
        return false;
      }
    }

    async fillTextareaField(textarea, value) {
      try {
        textarea.focus();
        textarea.click();
        
        textarea.value = '';
        textarea.value = value;
        
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 200));
        
        const success = textarea.value === value;
        console.log(`${success ? '✅' : '❌'} Textarea fill ${success ? 'successful' : 'failed'} in ElevenLabs iframe`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling textarea in ElevenLabs iframe:", error);
        return false;
      }
    }

    findFileInputs() {
      return Array.from(document.querySelectorAll('input[type="file"]'))
        .filter(input => !input.disabled && !input.readOnly);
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
        console.error("❌ Error converting base64 to file in ElevenLabs iframe:", error);
        return null;
      }
    }

    async uploadFileToInput(input, file) {
      try {
        console.log(`📤 ElevenLabs IFRAME: Uploading file "${file.name}" to input field...`);
        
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
            console.warn('Event dispatch failed in ElevenLabs iframe:', e);
          }
        });
        
        await new Promise(r => setTimeout(r, 2000));
        
        const success = input.files && 
                       input.files.length > 0 && 
                       input.files[0].name === file.name;
        
        console.log(`${success ? '✅' : '❌'} ElevenLabs IFRAME: File upload ${success ? 'successful' : 'failed'} for: ${file.name}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error uploading file in ElevenLabs iframe:", error);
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
  }

  // Initialize the Ashby ElevenLabs iframe handler
  const elevenLabsIframeHandler = new AshbyElevenLabsHandler();
  
  window.ashbyElevenLabsHandler = elevenLabsIframeHandler;
  
  console.log("✅ Ashby ElevenLabs iframe handler initialized and ready");
}