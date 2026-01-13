/* global chrome */
// content-paypal.js - PayPal Eightfold AI Content Script - FIXED VERSION

if (window.paypalAutofillLoaded) {
  console.log("🔄 PayPal autofill script already loaded");
} else {
  window.paypalAutofillLoaded = true;

  console.log("🎯 PayPal Eightfold AI Autofill Loaded on:", window.location.href);

  class PayPalFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.companyConfig = null;
      this.observer = null;
      this.isReady = false;
      this.isCurrentlyFilling = false;
      
      this.initialize();
    }

    async initialize() {
      try {
        await this.loadCompanyConfig();
        await this.loadAutofillData();
        this.setupMessageHandlers();
        this.isReady = true;
        console.log("✅ PayPal form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'paypal-eightfold'
          });
        } catch (error) {
          // Ignore - background script might not be ready
        }
      } catch (error) {
        console.error("❌ PayPal form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for PayPal");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { paypal: { name: "PayPal" } } };
      }
    }

    setupMessageHandlers() {
      if (window.paypalMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.paypalMessageHandler);
      }

      window.paypalMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 PayPal: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'paypal-eightfold' });
          return;
        }

        if (request.action === 'fillForm') {
          // Check for PayPal site
          const isPayPal = window.location.href.includes('paypal.eightfold.ai') || 
                           window.location.href.includes('eightfold.ai');
          
          if (!isPayPal) {
            console.log("📋 Not PayPal site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not PayPal site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ PayPal script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 PayPal: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ PayPal: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 PayPal: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ PayPal: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.paypalMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 PayPal: Loaded data:", {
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
      console.group("🚀 PayPal Eightfold AI Form Fill Starting");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling PayPal Eightfold AI form with INPUT-based dropdowns");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // Define field order for PayPal form
        const fieldOrder = [
          'firstName', 'lastName', 'email', 'phone', 'howDidYouHear',
          'previousEmployee', 'country', 'gender', 'relatedToPEP', 'isPEP',
          'relatedToEmployee', 'acknowledgementDate', 'resume'
        ];
        
        // DEBUG: Log all available data values
        console.log("📊 DEBUG: All available autofill data:");
        Object.entries(this.autofillData).forEach(([key, value]) => {
          console.log(`   ${key}: "${value}" (type: ${typeof value})`);
        });
        
        // Fill ALL fields
        for (const fieldType of fieldOrder) {
          let value = this.autofillData[fieldType];
          
          // Handle name mapping - PayPal uses firstName/lastName instead of name
          if (fieldType === 'firstName' && !value) {
            const fullName = this.autofillData.name || '';
            value = fullName.split(' ')[0] || '';
          }
          if (fieldType === 'lastName' && !value) {
            const fullName = this.autofillData.name || '';
            const nameParts = fullName.split(' ');
            value = nameParts.slice(1).join(' ') || '';
          }
          
          // Handle acknowledgement date - use today's date
          if (fieldType === 'acknowledgementDate' && !value) {
            value = new Date().toISOString().split('T')[0]; // Today's date in YYYY-MM-DD format
          }
          
          if (!value && fieldType !== 'resume') {
            console.log(`⏩ Skipping ${fieldType} (no value)`);
            continue;
          }
          
          if (fieldType === 'resume') {
            if (includeFileUpload && this.resumeFileData) {
              console.log("📄 Handling resume upload...");
              const fileResults = await this.handleFileUpload();
              fileUploaded = fileResults.uploaded;
              Object.assign(results, fileResults.results);
            }
            continue;
          }
          
          console.log(`🔍 Looking for ${fieldType} field with value: "${value}" (type: ${typeof value})`);
          
          // Special handling for country field - use typing method
          if (fieldType === 'country') {
            console.log(`🌍 Special handling for country field with value: "${value}"`);
            
            const field = await this.findFieldByPurpose(fieldType);
            if (field && field.type === 'eightfoldDropdown') {
              // For country, always use typing method first
              const success = await this.fillEightfoldDropdownWithTyping(field, value);
              if (success) {
                filledCount++;
                results[fieldType] = 'success';
                console.log(`✅ Successfully filled ${fieldType} with typing`);
              } else {
                // Fallback to regular dropdown filling
                const fallbackSuccess = await this.fillEightfoldDropdown(field, value);
                if (fallbackSuccess) {
                  filledCount++;
                  results[fieldType] = 'success';
                } else {
                  results[fieldType] = 'failed';
                }
              }
              await new Promise(r => setTimeout(r, 1200));
              continue; // Skip the regular processing
            }
          }
          
          const field = await this.findFieldByPurpose(fieldType);
          if (field) {
            console.log(`✅ Found ${fieldType} field:`, {
              type: field.type || 'standard',
              id: field.id || field.element?.id,
              tagName: field.tagName || field.element?.tagName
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
            
            await new Promise(r => setTimeout(r, 1200)); // Longer delay for dynamic components
          } else {
            results[fieldType] = 'not_found';
            console.warn(`❌ Field not found: ${fieldType}`);
          }
        }
        
        const result = {
          success: true,
          filledCount,
          fileUploaded,
          totalAttempted: fieldOrder.length,
          results,
          company: "PayPal",
          ats: "eightfold"
        };
        
        console.log("🎉 PayPal fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 PayPal fill error:", error);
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
      console.log("⏳ Waiting for PayPal Eightfold AI form to load...");
      
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeout) {
        const inputs = document.querySelectorAll('input, textarea, select');
        const visibleInputs = Array.from(inputs).filter(input => this.isElementVisible(input));
        
        if (visibleInputs.length >= 5) {
          console.log(`✅ Form ready with ${visibleInputs.length} visible fields`);
          return true;
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
      
      console.warn("⏰ Form wait timeout");
      return false;
    }

    async findFieldByPurpose(purpose) {
      console.log(`🔍 Looking for ${purpose} field...`);
      
      const strategies = {
        firstName: [
          () => this.findInputByDataTestId(['firstname', 'first_name']),
          () => this.findInputByLabel(['first name']),
          () => this.findInputByPlaceholder(['first name'])
        ],
        
        lastName: [
          () => this.findInputByDataTestId(['lastname', 'last_name']),
          () => this.findInputByLabel(['last name']),
          () => this.findInputByPlaceholder(['last name'])
        ],
        
        email: [
          () => this.findInputByDataTestId(['email']),
          () => this.findInputByType('email'),
          () => this.findInputByLabel(['email'])
        ],
        
        phone: [
          () => this.findInputByDataTestId(['phone']),
          () => this.findInputByLabel(['phone']),
          () => this.findInputByType('tel')
        ],
        
        howDidYouHear: [
          () => this.findEightfoldDropdownByLabelId('Application_questions_Q_HEAR_ABOUT_US_label'),
          () => this.findEightfoldDropdownByLabel(['how did you hear'])
        ],
        
        previousEmployee: [
          () => this.findEightfoldDropdownByLabelId('Application_questions_previous_employee_label'),
          () => this.findEightfoldDropdownByLabel(['previous employee']),
          () => this.findRadioGroupByLabel(['previous employee'])
        ],
        
        country: [
          // Try to find it as a dropdown first (it's actually a dropdown with typing support)
          () => this.findEightfoldDropdownByLabelId('Application_questions_Q_COUNTRY_label'),
          () => this.findEightfoldDropdownByLabel(['country']),
          () => this.findInputByDataTestId(['country']),
          () => this.findInputByLabel(['country']),
          () => this.findInputByPlaceholder(['country'])
        ],
        
        gender: [
          () => this.findEightfoldDropdownByLabelId('Application_questions_Q_GENDER_GLOBAL_label'),
          () => this.findEightfoldDropdownByLabel(['gender']),
          // Fallback for radio buttons if it's not a dropdown
          () => this.findRadioGroupByLabel(['gender'])
        ],
        
        relatedToPEP: [
          () => this.findEightfoldDropdownByLabelId('Application_Questions_QUESTION_SETUP_3_44_label'),
          () => this.findEightfoldDropdownByLabel(['politically exposed person', 'related to or associated']),
          () => this.findRadioGroupByLabel(['politically exposed person', 'related to or associated'])
        ],
        
        isPEP: [
          () => this.findEightfoldDropdownByLabelId('Application_Questions_QUESTION_SETUP_3_239_label'),
          () => this.findEightfoldDropdownByLabel(['current or former politically exposed']),
          () => this.findRadioGroupByLabel(['current or former politically exposed'])
        ],
        
        relatedToEmployee: [
          () => this.findEightfoldDropdownByLabelId('Application_Questions_QUESTION_SETUP_3_43_label'),
          () => this.findEightfoldDropdownByLabel(['close relationship', 'employee working in the paypal']),
          () => this.findRadioGroupByLabel(['close relationship', 'employee working in the paypal'])
        ],
        
        acknowledgementDate: [
          () => this.findSpecificPayPalDateField(),
          () => this.findEightfoldDatePickerByDataTestId('Application_Questions_QUESTION_SETUP_3_42'),
          () => this.findEightfoldComboboxDatePicker(['acknowledgement', 'declaration']),
          () => this.findComboboxByPlaceholder(['select date']),
          () => this.findAnyComboboxWithDialog(),
          () => this.debugAllInputsOnPage(),
        ],
        
        resume: [
          () => this.findFileInput()
        ]
      };

      const fieldStrategies = strategies[purpose] || [];
      
      for (const strategy of fieldStrategies) {
        try {
          const field = await strategy();
          if (field) {
            if (field.type && ['eightfoldDropdown', 'eightfoldDatePicker', 'radioGroup'].includes(field.type)) {
              console.log(`✅ Found ${purpose} Eightfold component:`, field.type);
              return field;
            } else if (this.isElementVisible(field)) {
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

    // Find Eightfold dropdown by specific aria-labelledby
    findEightfoldDropdownByLabelId(labelId) {
      console.log(`🔍 Looking for Eightfold dropdown with aria-labelledby="${labelId}"`);
      
      const dropdown = document.querySelector(`input[aria-labelledby="${labelId}"]`);
      
      if (dropdown && this.isElementVisible(dropdown)) {
        console.log(`✅ Found dropdown by labelId:`, dropdown);
        return {
          type: 'eightfoldDropdown',
          element: dropdown,
          labelId: labelId
        };
      }
      
      console.log(`❌ No dropdown found with labelId: ${labelId}`);
      return null;
    }

    // Find Eightfold dropdown by label text (fallback)
    findEightfoldDropdownByLabel(searchTerms) {
      console.log(`🔍 Looking for Eightfold dropdown by label: ${searchTerms.join(', ')}`);
      
      // Find all combobox inputs (PayPal's dropdown pattern)
      const dropdowns = document.querySelectorAll('input[role="combobox"].select-module_select-input__bO0s9');
      
      for (const dropdown of dropdowns) {
        const labelId = dropdown.getAttribute('aria-labelledby');
        if (labelId) {
          const label = document.getElementById(labelId);
          if (label) {
            const labelText = label.textContent.toLowerCase();
            if (searchTerms.some(term => labelText.includes(term.toLowerCase()))) {
              console.log(`✅ Found dropdown by label text:`, dropdown);
              return {
                type: 'eightfoldDropdown',
                element: dropdown,
                labelId: labelId
              };
            }
          }
        }
      }
      
      console.log(`❌ No dropdown found by label terms: ${searchTerms.join(', ')}`);
      return null;
    }

    // Find Eightfold date picker by data-test-id (it's a combobox, not input[type="date"])
    findEightfoldDatePickerByDataTestId(testId) {
      console.log(`🔍 Looking for Eightfold date picker with data-test-id="${testId}"`);
      
      // Try without role restriction first
      const datePicker = document.querySelector(`input[data-test-id="${testId}"]`);
      
      if (datePicker) {
        console.log(`✅ Found element with data-test-id="${testId}":`, datePicker);
        console.log("   Type:", datePicker.type);
        console.log("   Role:", datePicker.getAttribute('role'));
        console.log("   Readonly:", datePicker.readonly);
        console.log("   Visible:", this.isElementVisible(datePicker));
        
        if (this.isElementVisible(datePicker)) {
          return {
            type: 'eightfoldDatePicker',
            element: datePicker
          };
        }
      }
      
      console.log(`❌ No Eightfold date picker found with testId: ${testId}`);
      return null;
    }

    // Find the specific PayPal date field with exact matching
    findSpecificPayPalDateField() {
      console.log("🎯 Looking for specific PayPal acknowledgement date field...");
      
      // Try the exact data-test-id first
      const exactField = document.querySelector('input[data-test-id="Application_Questions_QUESTION_SETUP_3_42"]');
      if (exactField) {
        console.log("✅ Found exact PayPal date field by data-test-id:", exactField);
        console.log("   Role:", exactField.getAttribute('role'));
        console.log("   Placeholder:", exactField.placeholder);
        console.log("   Readonly:", exactField.readonly);
        console.log("   Visible:", this.isElementVisible(exactField));
        
        return {
          type: 'eightfoldDatePicker',
          element: exactField
        };
      }
      
      // Try finding by ID
      const byId = document.getElementById('Application_Questions_QUESTION_SETUP_3_42');
      if (byId) {
        console.log("✅ Found PayPal date field by ID:", byId);
        return {
          type: 'eightfoldDatePicker',
          element: byId
        };
      }
      
      // Try finding combobox with aria-controls="dp-dialog-1"
      const comboboxWithDialog = document.querySelector('input[role="combobox"][aria-controls="dp-dialog-1"]');
      if (comboboxWithDialog) {
        console.log("✅ Found combobox with dp-dialog-1:", comboboxWithDialog);
        return {
          type: 'eightfoldDatePicker',
          element: comboboxWithDialog
        };
      }
      
      // Try finding by placeholder "Select date"
      const byPlaceholder = document.querySelector('input[placeholder="Select date"][role="combobox"]');
      if (byPlaceholder) {
        console.log("✅ Found by placeholder 'Select date':", byPlaceholder);
        return {
          type: 'eightfoldDatePicker',
          element: byPlaceholder
        };
      }
      
      console.log("❌ Specific PayPal date field not found");
      return null;
    }

    // Find any combobox with dialog popup
    findAnyComboboxWithDialog() {
      console.log("🔍 Looking for any combobox with dialog popup...");
      
      const comboboxes = document.querySelectorAll('input[role="combobox"][aria-haspopup="dialog"]');
      console.log(`Found ${comboboxes.length} comboboxes with dialog popup`);
      
      for (const combobox of comboboxes) {
        console.log("📋 Combobox details:");
        console.log("   ID:", combobox.id);
        console.log("   data-test-id:", combobox.getAttribute('data-test-id'));
        console.log("   placeholder:", combobox.placeholder);
        console.log("   aria-controls:", combobox.getAttribute('aria-controls'));
        console.log("   visible:", this.isElementVisible(combobox));
        
        if (this.isElementVisible(combobox)) {
          console.log("✅ Found visible combobox with dialog:", combobox);
          return {
            type: 'eightfoldDatePicker',
            element: combobox
          };
        }
      }
      
      return null;
    }

    // Debug all inputs on the page
    debugAllInputsOnPage() {
      console.log("🔍 DEBUG: Listing ALL inputs on the page...");
      
      const allInputs = document.querySelectorAll('input');
      console.log(`📝 Found ${allInputs.length} total inputs on page:`);
      
      allInputs.forEach((input, index) => {
        const isVisible = this.isElementVisible(input);
        console.log(`${index + 1}. ${input.type} - ID: "${input.id}" - data-test-id: "${input.getAttribute('data-test-id')}" - placeholder: "${input.placeholder}" - role: "${input.getAttribute('role')}" - visible: ${isVisible}`);
        
        // If this looks like a date field, highlight it
        const looksLikeDate = 
          input.type === 'date' ||
          input.getAttribute('role') === 'combobox' ||
          (input.placeholder && input.placeholder.toLowerCase().includes('date')) ||
          (input.id && input.id.toLowerCase().includes('date')) ||
          (input.getAttribute('data-test-id') && input.getAttribute('data-test-id').includes('42'));
          
        if (looksLikeDate) {
          console.log(`   🎯 ^^^ This looks like a date field! ^^^`);
          
          if (isVisible) {
            console.log("   ✅ And it's visible! Using this as acknowledgement date field.");
            return {
              type: 'eightfoldDatePicker',
              element: input
            };
          }
        }
      });
      
      return null;
    }

    // Find Eightfold combobox date picker by aria-labelledby
    findEightfoldComboboxDatePicker(searchTerms) {
      console.log(`🔍 Looking for Eightfold combobox date picker by terms: ${searchTerms.join(', ')}`);
      
      const comboboxes = document.querySelectorAll('input[role="combobox"][aria-haspopup="dialog"]');
      
      for (const combobox of comboboxes) {
        const labelId = combobox.getAttribute('aria-labelledby');
        const placeholder = combobox.placeholder.toLowerCase();
        const id = combobox.id.toLowerCase();
        
        // Check placeholder
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          if (this.isElementVisible(combobox)) {
            console.log(`✅ Found combobox date picker by placeholder:`, combobox);
            return {
              type: 'eightfoldDatePicker',
              element: combobox
            };
          }
        }
        
        // Check ID
        if (searchTerms.some(term => id.includes(term.toLowerCase()))) {
          if (this.isElementVisible(combobox)) {
            console.log(`✅ Found combobox date picker by ID:`, combobox);
            return {
              type: 'eightfoldDatePicker',
              element: combobox
            };
          }
        }
        
        // Check aria-labelledby
        if (labelId) {
          const label = document.getElementById(labelId);
          if (label) {
            const labelText = label.textContent.toLowerCase();
            if (searchTerms.some(term => labelText.includes(term.toLowerCase()))) {
              if (this.isElementVisible(combobox)) {
                console.log(`✅ Found combobox date picker by label:`, combobox);
                return {
                  type: 'eightfoldDatePicker',
                  element: combobox
                };
              }
            }
          }
        }
      }
      
      return null;
    }

    // Find combobox by placeholder
    findComboboxByPlaceholder(searchTerms) {
      console.log(`🔍 Looking for combobox by placeholder: ${searchTerms.join(', ')}`);
      
      const comboboxes = document.querySelectorAll('input[role="combobox"]');
      
      for (const combobox of comboboxes) {
        const placeholder = (combobox.placeholder || '').toLowerCase();
        
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          if (this.isElementVisible(combobox)) {
            console.log(`✅ Found combobox by placeholder:`, combobox);
            return {
              type: 'eightfoldDatePicker',
              element: combobox
            };
          }
        }
      }
      
      return null;
    }

    // Find any combobox (fallback)
    findComboboxByRole(role) {
      console.log(`🔍 Looking for any visible ${role}...`);
      
      const elements = document.querySelectorAll(`input[role="${role}"]`);
      
      for (const element of elements) {
        if (this.isElementVisible(element)) {
          // Check if it looks like a date picker
          const placeholder = (element.placeholder || '').toLowerCase();
          const id = (element.id || '').toLowerCase();
          const ariaHasPopup = element.getAttribute('aria-haspopup');
          
          if (placeholder.includes('date') || id.includes('date') || ariaHasPopup === 'dialog') {
            console.log(`✅ Found ${role} that looks like a date picker:`, element);
            return {
              type: 'eightfoldDatePicker',
              element: element
            };
          }
        }
      }
      
      return null;
    }

    // Debug method to find acknowledgement date field
    debugAndFindAcknowledgementDate() {
      console.log("🔍 DEBUG: Searching for acknowledgement date field...");
      
      // Log all date inputs on the page
      const allDateInputs = document.querySelectorAll('input[type="date"]');
      console.log(`📅 Found ${allDateInputs.length} date inputs on page:`);
      allDateInputs.forEach((input, index) => {
        console.log(`   ${index + 1}. ID: "${input.id}", data-test-id: "${input.getAttribute('data-test-id')}", placeholder: "${input.placeholder}", aria-label: "${input.getAttribute('aria-label')}", aria-labelledby: "${input.getAttribute('aria-labelledby')}"`);
      });
      
      // Log all inputs with data-test-id containing "date"
      const dateTestInputs = document.querySelectorAll('input[data-test-id*="date"], input[data-test-id*="Date"], input[data-test-id*="DATE"]');
      console.log(`📅 Found ${dateTestInputs.length} inputs with "date" in data-test-id:`);
      dateTestInputs.forEach((input, index) => {
        console.log(`   ${index + 1}. data-test-id: "${input.getAttribute('data-test-id')}", type: "${input.type}", ID: "${input.id}"`);
      });
      
      // Look for text containing acknowledgement keywords
      const textElements = document.querySelectorAll('*');
      const acknowledgementTexts = [];
      textElements.forEach(el => {
        const text = el.textContent.toLowerCase();
        if (text.includes('positive declaration') || text.includes('false declaration') || text.includes('today\'s date') || text.includes('acknowledgement')) {
          acknowledgementTexts.push({
            element: el,
            text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
            tagName: el.tagName
          });
        }
      });
      
      console.log(`📝 Found ${acknowledgementTexts.length} elements with acknowledgement-related text:`);
      acknowledgementTexts.forEach((item, index) => {
        console.log(`   ${index + 1}. ${item.tagName}: "${item.text}"`);
        
        // Look for nearby date inputs
        const nearbyDateInputs = item.element.querySelectorAll('input[type="date"], input[data-test-id*="date"]');
        if (nearbyDateInputs.length > 0) {
          console.log(`      → Found ${nearbyDateInputs.length} nearby date inputs:`);
          nearbyDateInputs.forEach((input, i) => {
            console.log(`         ${i + 1}. data-test-id: "${input.getAttribute('data-test-id')}", ID: "${input.id}"`);
          });
        }
      });
      
      // Try to find the most likely candidate
      if (allDateInputs.length === 1) {
        console.log("✅ Only one date input found, using it as acknowledgement date");
        return {
          type: 'eightfoldDatePicker',
          element: allDateInputs[0]
        };
      }
      
      // Look for date input near acknowledgement text
      for (const item of acknowledgementTexts) {
        const container = item.element.closest('div, section, fieldset, form');
        if (container) {
          const dateInput = container.querySelector('input[type="date"]');
          if (dateInput && this.isElementVisible(dateInput)) {
            console.log("✅ Found date input near acknowledgement text");
            return {
              type: 'eightfoldDatePicker',
              element: dateInput
            };
          }
        }
      }
      
      return null;
    }

    // Fallback to find any date input
    findAnyDateInput() {
      console.log("🔍 FALLBACK: Looking for any visible date input...");
      
      const dateInputs = document.querySelectorAll('input[type="date"]');
      
      for (const input of dateInputs) {
        if (this.isElementVisible(input)) {
          console.log("✅ Found visible date input as fallback:", input);
          return {
            type: 'eightfoldDatePicker',
            element: input
          };
        }
      }
      
      // Also try inputs that might be date pickers but not type="date"
      const possibleDateInputs = document.querySelectorAll('input[data-test-id*="date"], input[placeholder*="date"], input[aria-label*="date"]');
      
      for (const input of possibleDateInputs) {
        if (this.isElementVisible(input)) {
          console.log("✅ Found possible date input as fallback:", input);
          return {
            type: 'eightfoldDatePicker',
            element: input
          };
        }
      }
      
      console.log("❌ No date inputs found as fallback");
      return null;
    }

    // Find date picker by nearby text content
    findDatePickerByText(searchTerms) {
      console.log(`🔍 Looking for date picker by nearby text: ${searchTerms.join(', ')}`);
      
      // Look for text elements that contain the search terms
      const textElements = document.querySelectorAll('p, div, span, label, legend');
      
      for (const textElement of textElements) {
        const text = textElement.textContent.toLowerCase();
        
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          console.log(`✅ Found text element with matching content: "${textElement.textContent.substring(0, 100)}..."`);
          
          // Look for date inputs near this text element
          const container = textElement.closest('div, fieldset, form');
          if (container) {
            const dateInputs = container.querySelectorAll('input[type="date"], input[data-test-id*="date"], input[placeholder*="date"]');
            
            for (const input of dateInputs) {
              if (this.isElementVisible(input)) {
                console.log(`✅ Found date input near text element:`, input);
                return {
                  type: 'eightfoldDatePicker',
                  element: input
                };
              }
            }
          }
          
          // Also check siblings
          let sibling = textElement.nextElementSibling;
          let attempts = 0;
          while (sibling && attempts < 5) {
            const dateInput = sibling.querySelector('input[type="date"], input[data-test-id*="date"]');
            if (dateInput && this.isElementVisible(dateInput)) {
              console.log(`✅ Found date input as sibling:`, dateInput);
              return {
                type: 'eightfoldDatePicker',
                element: dateInput
              };
            }
            sibling = sibling.nextElementSibling;
            attempts++;
          }
        }
      }
      
      return null;
    }

    // Find date picker by aria-label
    findDatePickerByAriaLabel(searchTerms) {
      console.log(`🔍 Looking for date picker by aria-label: ${searchTerms.join(', ')}`);
      
      const inputs = document.querySelectorAll('input[type="date"], input[data-test-id*="date"], input[aria-label]');
      
      for (const input of inputs) {
        const ariaLabel = (input.getAttribute('aria-label') || '').toLowerCase();
        const ariaLabelledBy = input.getAttribute('aria-labelledby');
        
        if (searchTerms.some(term => ariaLabel.includes(term.toLowerCase()))) {
          if (this.isElementVisible(input)) {
            console.log(`✅ Found date input by aria-label:`, input);
            return {
              type: 'eightfoldDatePicker',
              element: input
            };
          }
        }
        
        // Check aria-labelledby
        if (ariaLabelledBy) {
          const labelElement = document.getElementById(ariaLabelledBy);
          if (labelElement) {
            const labelText = labelElement.textContent.toLowerCase();
            if (searchTerms.some(term => labelText.includes(term.toLowerCase()))) {
              if (this.isElementVisible(input)) {
                console.log(`✅ Found date input by aria-labelledby:`, input);
                return {
                  type: 'eightfoldDatePicker',
                  element: input
                };
              }
            }
          }
        }
      }
      
      return null;
    }

    // Find radio button groups
    findRadioGroupByLabel(searchTerms) {
      console.log(`🔍 Looking for radio group by label: ${searchTerms.join(', ')}`);
      
      // Look for fieldset or div containing radio buttons
      const containers = document.querySelectorAll('fieldset, div[role="radiogroup"], div.radio-group, div[data-testid*="radio"], div[class*="radio"]');
      
      for (const container of containers) {
        // Check if container has a legend or label that matches
        const legend = container.querySelector('legend');
        const label = container.querySelector('label');
        const headingElements = container.querySelectorAll('h1, h2, h3, h4, h5, h6, p, span, div');
        
        let textToCheck = '';
        if (legend) textToCheck = legend.textContent.toLowerCase();
        else if (label) textToCheck = label.textContent.toLowerCase();
        else {
          // Check headings and text elements near radio buttons
          for (const elem of headingElements) {
            if (elem.textContent && elem.textContent.trim().length > 10) {
              textToCheck = elem.textContent.toLowerCase();
              break;
            }
          }
        }
        
        if (searchTerms.some(term => textToCheck.includes(term.toLowerCase()))) {
          const radios = container.querySelectorAll('input[type="radio"]');
          if (radios.length > 0) {
            console.log(`✅ Found radio group with ${radios.length} options`);
            return {
              type: 'radioGroup',
              container: container,
              radios: Array.from(radios)
            };
          }
        }
      }
      
      // Fallback: look for radio buttons globally and check their labels
      const allRadios = document.querySelectorAll('input[type="radio"]');
      const radioGroups = {};
      
      for (const radio of allRadios) {
        const name = radio.name;
        if (!name) continue;
        
        if (!radioGroups[name]) {
          radioGroups[name] = [];
        }
        radioGroups[name].push(radio);
      }
      
      for (const [groupName, radios] of Object.entries(radioGroups)) {
        if (radios.length < 2) continue;
        
        // Check labels of radios in this group
        for (const radio of radios) {
          const label = document.querySelector(`label[for="${radio.id}"]`) || radio.closest('label');
          const labelText = label ? label.textContent.toLowerCase() : '';
          
          if (searchTerms.some(term => labelText.includes(term.toLowerCase()))) {
            console.log(`✅ Found radio group by global search with ${radios.length} options`);
            return {
              type: 'radioGroup',
              container: radios[0].closest('div, fieldset') || document.body,
              radios: radios
            };
          }
        }
      }
      
      return null;
    }

    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        if (field.type === 'eightfoldDropdown') {
          return await this.fillEightfoldDropdown(field, value);
        } else if (field.type === 'eightfoldDatePicker') {
          return await this.fillEightfoldDatePicker(field, value);
        } else if (field.type === 'radioGroup') {
          return await this.fillRadioGroup(field, value);
        } else if (field.tagName && field.tagName.toLowerCase() === 'select') {
          return await this.fillSelectField(field, value);
        } else if (field.tagName && field.tagName.toLowerCase() === 'textarea') {
          return await this.fillTextareaField(field, value);
        } else {
          return await this.fillInputField(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    // Fill Eightfold dropdown (INPUT-based, with BUTTON options)
    async fillEightfoldDropdown(dropdown, value) {
      try {
        console.log(`📋 Filling Eightfold dropdown with: "${value}"`);
        
        const element = dropdown.element;
        
        // Scroll to dropdown
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Focus and click to open dropdown
        console.log("👆 Clicking dropdown input to open options...");
        element.focus();
        element.click();
        
        // Wait for options to appear
        await new Promise(r => setTimeout(r, 1200));
        
        // Look for options - PayPal uses aria-controls to reference the list
        const listId = element.getAttribute('aria-controls');
        console.log(`🔍 Looking for options list with ID: ${listId}`);
        
        let optionButtons = [];
        
        if (listId) {
          const optionsList = document.getElementById(listId);
          if (optionsList) {
            // Look specifically for BUTTON elements with role="option"
            optionButtons = optionsList.querySelectorAll('button[role="option"]');
            console.log(`📋 Found ${optionButtons.length} option buttons in controlled list`);
            
            // Debug: show all buttons found
            Array.from(optionButtons).forEach((btn, i) => {
              console.log(`   ${i+1}. "${btn.textContent.trim()}" - ID: ${btn.id}`);
            });
          }
        }
        
        // Fallback: look for any visible option buttons
        if (optionButtons.length === 0) {
          console.log("🔍 Fallback: Looking for visible option buttons globally...");
          optionButtons = document.querySelectorAll('button[role="option"]');
          optionButtons = Array.from(optionButtons).filter(btn => this.isElementVisible(btn));
          console.log(`📋 Found ${optionButtons.length} visible option buttons globally`);
        }
        
        if (optionButtons.length === 0) {
          console.warn("❌ No option buttons found after clicking");
          return false;
        }
        
        console.log(`📋 Available options:`, Array.from(optionButtons).map(btn => btn.textContent.trim()));
        
        // Find matching option button
        const matchingButton = this.findMatchingOption(Array.from(optionButtons), value);
        
        if (!matchingButton) {
          console.warn(`❌ No matching option found for: "${value}"`);
          console.log("Available options:", Array.from(optionButtons).map(btn => `"${btn.textContent.trim()}"`));
          return false;
        }
        
        console.log(`✅ Found matching option button: "${matchingButton.textContent.trim()}" (ID: ${matchingButton.id})`);
        
        // Try multiple click strategies for the button
        const success = await this.tryButtonClickStrategies(element, matchingButton, value);
        
        if (success) {
          console.log(`✅ Successfully selected: "${value}"`);
          return true;
        } else {
          // Fallback: manual value setting (we know this works from the test)
          console.log("🔄 Trying manual value setting as fallback...");
          return await this.manuallySetDropdownValue(element, matchingButton, value);
        }
        
      } catch (error) {
        console.error("❌ Error in Eightfold dropdown filling:", error);
        return false;
      }
    }

    // Fill Eightfold dropdown with typing method (IMPROVED for country field)
    async fillEightfoldDropdownWithTyping(dropdown, value) {
      try {
        console.log(`⌨️ Filling Eightfold dropdown with typing: "${value}"`);
        
        const element = dropdown.element;
        
        // Scroll to dropdown
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Focus and click to activate the dropdown
        element.focus();
        element.click();
        await new Promise(r => setTimeout(r, 300));
        
        // Clear existing value and focus
        element.value = '';
        element.select();
        
        // Clear again to make sure
        element.dispatchEvent(new KeyboardEvent('keydown', { 
          key: 'Backspace', 
          bubbles: true 
        }));
        element.dispatchEvent(new KeyboardEvent('keydown', { 
          key: 'Delete', 
          bubbles: true 
        }));
        
        await new Promise(r => setTimeout(r, 200));
        
        // Type the country name character by character with proper events
        for (let i = 0; i < value.length; i++) {
          const char = value[i];
          
          // Simulate keydown
          element.dispatchEvent(new KeyboardEvent('keydown', { 
            key: char, 
            bubbles: true,
            cancelable: true
          }));
          
          // Set the value progressively
          element.value = value.substring(0, i + 1);
          
          // Trigger input event (most important for dropdown filtering)
          element.dispatchEvent(new Event('input', { 
            bubbles: true,
            cancelable: true 
          }));
          
          // Simulate keyup
          element.dispatchEvent(new KeyboardEvent('keyup', { 
            key: char, 
            bubbles: true 
          }));
          
          await new Promise(r => setTimeout(r, 100)); // Small delay between characters
        }
        
        await new Promise(r => setTimeout(r, 1000)); // Wait for dropdown to show filtered results
        
        // Look for matching options after typing
        const listId = element.getAttribute('aria-controls');
        if (listId) {
          const optionsList = document.getElementById(listId);
          if (optionsList) {
            // Find visible options (not hidden by filtering)
            const visibleOptions = Array.from(optionsList.querySelectorAll('button[role="option"]'))
              .filter(btn => {
                const style = window.getComputedStyle(btn);
                return style.display !== 'none' && this.isElementVisible(btn);
              });
            
            console.log(`🎯 Found ${visibleOptions.length} visible options after typing`);
            
            if (visibleOptions.length > 0) {
              // Find the best match among visible options
              const bestMatch = this.findBestCountryMatch(visibleOptions, value);
              
              if (bestMatch) {
                console.log(`🎯 Selecting best match: "${bestMatch.textContent.trim()}"`);
                
                // Click the best matching option
                bestMatch.focus();
                bestMatch.click();
                
                await new Promise(r => setTimeout(r, 500));
                
                const success = this.verifyDropdownSelection(element, value);
                console.log(`⌨️ Typing method result: ${success ? 'SUCCESS' : 'FAILED'}`);
                
                return success;
              }
            }
          }
        }
        
        // If no specific option was found, just accept the typed value
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('blur', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 500));
        
        const finalValue = element.value;
        const success = finalValue.toLowerCase().includes(value.toLowerCase()) || 
                       value.toLowerCase().includes(finalValue.toLowerCase());
        
        console.log(`⌨️ Final typing result: "${finalValue}" - ${success ? 'SUCCESS' : 'FAILED'}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error in dropdown typing method:", error);
        return false;
      }
    }

    // Helper to find best country match
    findBestCountryMatch(options, value) {
      const valueLower = value.toLowerCase().trim();
      
      // Exact match first
      let match = options.find(opt => opt.textContent.toLowerCase().trim() === valueLower);
      if (match) {
        console.log(`✅ EXACT country match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // Check if the typed value starts with any option
      match = options.find(opt => {
        const optText = opt.textContent.toLowerCase().trim();
        return optText.startsWith(valueLower) || valueLower.startsWith(optText);
      });
      if (match) {
        console.log(`✅ STARTS_WITH country match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // Partial match (contains)
      match = options.find(opt => {
        const optText = opt.textContent.toLowerCase().trim();
        return optText.includes(valueLower) || valueLower.includes(optText);
      });
      if (match) {
        console.log(`✅ PARTIAL country match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // If only one option is visible, select it
      if (options.length === 1) {
        console.log(`✅ SINGLE option available: "${options[0].textContent.trim()}"`);
        return options[0];
      }
      
      return null;
    }

    // Try different button click strategies
    async tryButtonClickStrategies(dropdown, button, value) {
      console.log("🧪 Trying button click strategies...");
      
      // Strategy 1: Simple button click
      console.log("1. Simple button click...");
      button.click();
      await new Promise(r => setTimeout(r, 800));
      
      if (this.verifyDropdownSelection(dropdown, value)) {
        console.log("✅ Simple click worked!");
        return true;
      }
      
      // Strategy 2: Focus + click
      console.log("2. Focus + click...");
      button.focus();
      await new Promise(r => setTimeout(r, 200));
      button.click();
      await new Promise(r => setTimeout(r, 800));
      
      if (this.verifyDropdownSelection(dropdown, value)) {
        console.log("✅ Focus + click worked!");
        return true;
      }
      
      // Strategy 3: Mouse events
      console.log("3. Mouse events...");
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      await new Promise(r => setTimeout(r, 100));
      button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise(r => setTimeout(r, 800));
      
      if (this.verifyDropdownSelection(dropdown, value)) {
        console.log("✅ Mouse events worked!");
        return true;
      }
      
      // Strategy 4: Keyboard Enter
      console.log("4. Keyboard Enter...");
      button.focus();
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      button.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
      await new Promise(r => setTimeout(r, 800));
      
      if (this.verifyDropdownSelection(dropdown, value)) {
        console.log("✅ Keyboard Enter worked!");
        return true;
      }
      
      console.log("❌ All button click strategies failed");
      return false;
    }

    // Manually set dropdown value (fallback method that we know works)
    async manuallySetDropdownValue(dropdown, button, value) {
      console.log("🔧 Manually setting dropdown value...");
      
      try {
        // Set the button as selected
        button.setAttribute('aria-selected', 'true');
        
        // Set dropdown value to the button text
        const buttonText = button.textContent.trim();
        
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor && descriptor.set) {
          descriptor.set.call(dropdown, buttonText);
        } else {
          dropdown.value = buttonText;
        }
        
        // Trigger events
        dropdown.dispatchEvent(new Event('input', { bubbles: true }));
        dropdown.dispatchEvent(new Event('change', { bubbles: true }));
        dropdown.setAttribute('aria-expanded', 'false');
        
        await new Promise(r => setTimeout(r, 500));
        
        const success = this.verifyDropdownSelection(dropdown, value);
        console.log(`🔧 Manual setting result: ${success ? 'SUCCESS' : 'FAILED'}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error in manual value setting:", error);
        return false;
      }
    }

    // Verify dropdown selection
    verifyDropdownSelection(dropdown, expectedValue) {
      const currentValue = dropdown.value.toLowerCase().trim();
      const expectedLower = expectedValue.toLowerCase().trim();
      
      const success = currentValue.includes(expectedLower) || 
                     expectedLower.includes(currentValue) ||
                     currentValue === expectedLower;
      
      console.log(`📊 Verification: "${dropdown.value}" vs "${expectedValue}" = ${success ? 'SUCCESS' : 'FAILED'}`);
      
      return success;
    }

    async fillEightfoldDatePicker(datePicker, value) {
      try {
        console.log(`📅 Filling Eightfold date picker (combobox) with: "${value}"`);
        
        const element = datePicker.element;
        
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // For Eightfold combobox date picker, we need to handle it differently
        const isCombobox = element.getAttribute('role') === 'combobox';
        
        if (isCombobox) {
          console.log("📅 Detected Eightfold combobox date picker");
          
          // Focus and click to open the date picker dialog
          element.focus();
          element.click();
          
          await new Promise(r => setTimeout(r, 800)); // Wait for dialog to open
          
          // The combobox should open a date picker dialog
          // Look for the dialog that was opened
          const dialogId = element.getAttribute('aria-controls');
          
          if (dialogId) {
            const dialog = document.getElementById(dialogId);
            if (dialog) {
              console.log("✅ Found date picker dialog:", dialog);
              
              // Try to interact with the calendar in the dialog
              const success = await this.fillEightfoldCalendarDialog(dialog, element, value);
              if (success) {
                return true;
              }
            }
          }
          
          // Fallback: try to set the value directly on the combobox
          console.log("🔄 Fallback: Setting value directly on combobox");
          return await this.fillComboboxDirectly(element, value);
        } else {
          // Handle as regular input
          element.focus();
          element.click();
          
          await new Promise(r => setTimeout(r, 300));
          
          // Set the date value - ensure it's in YYYY-MM-DD format
          let dateValue = value;
          
          // If value is not in YYYY-MM-DD format, try to convert it
          if (!value.match(/^\d{4}-\d{2}-\d{2}$/)) {
            if (value.includes('-')) {
              dateValue = value;
            } else {
              // Try to parse as date and convert
              const parsedDate = new Date(value);
              if (!isNaN(parsedDate.getTime())) {
                dateValue = parsedDate.toISOString().split('T')[0];
              } else {
                // If all else fails, use today's date
                dateValue = new Date().toISOString().split('T')[0];
              }
            }
          }
          
          console.log(`📅 Using date value: "${dateValue}"`);
          
          // Clear and set value
          element.value = '';
          
          const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          if (descriptor && descriptor.set) {
            descriptor.set.call(element, dateValue);
          } else {
            element.value = dateValue;
          }
          
          const events = [
            new Event('focus', { bubbles: true }),
            new Event('input', { bubbles: true }),
            new Event('change', { bubbles: true }),
            new Event('blur', { bubbles: true })
          ];
          
          for (const event of events) {
            try {
              element.dispatchEvent(event);
              await new Promise(r => setTimeout(r, 100));
            } catch (e) {
              console.warn('Event dispatch failed:', e);
            }
          }
          
          await new Promise(r => setTimeout(r, 500));
          
          const finalValue = element.value;
          const success = finalValue === dateValue || finalValue === value;
          
          console.log(`📅 Date picker result: "${finalValue}" (expected: "${dateValue}") - ${success ? 'SUCCESS' : 'FAILED'}`);
          
          return success;
        }
        
      } catch (error) {
        console.error("❌ Error filling Eightfold date picker:", error);
        return false;
      }
    }

    // Fill Eightfold calendar dialog
    async fillEightfoldCalendarDialog(dialog, comboboxElement, value) {
      try {
        console.log("📅 Trying to fill Eightfold calendar dialog");
        
        // Convert value to date object
        let targetDate;
        if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
          targetDate = new Date(value);
        } else {
          targetDate = new Date(value);
        }
        
        if (isNaN(targetDate.getTime())) {
          targetDate = new Date(); // Use today's date as fallback
        }
        
        const targetDay = targetDate.getDate();
        const targetMonth = targetDate.getMonth();
        const targetYear = targetDate.getFullYear();
        
        console.log(`📅 Target date: ${targetYear}-${targetMonth + 1}-${targetDay}`);
        
        // Look for day buttons in the calendar
        const dayButtons = dialog.querySelectorAll('button, td[role="button"], div[role="button"]');
        
        for (const button of dayButtons) {
          const buttonText = button.textContent.trim();
          
          // Check if this button represents our target day
          if (buttonText === targetDay.toString()) {
            console.log(`✅ Found day button: ${buttonText}`);
            
            // Click the day
            button.focus();
            button.click();
            
            await new Promise(r => setTimeout(r, 500));
            
            // Check if the value was set
            const finalValue = comboboxElement.value;
            if (finalValue && finalValue.includes(targetDay.toString())) {
              console.log(`✅ Calendar selection successful: "${finalValue}"`);
              return true;
            }
          }
        }
        
        // If no day button worked, try other approaches
        console.log("🔄 Day button approach failed, trying input fields in dialog");
        
        // Look for input fields in the dialog
        const inputs = dialog.querySelectorAll('input[type="text"], input[type="number"]');
        
        if (inputs.length >= 3) {
          // Assume day, month, year inputs
          const dayInput = inputs[0];
          const monthInput = inputs[1];
          const yearInput = inputs[2];
          
          dayInput.value = targetDay;
          monthInput.value = targetMonth + 1;
          yearInput.value = targetYear;
          
          // Trigger events on all inputs
          inputs.forEach(input => {
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
          });
          
          await new Promise(r => setTimeout(r, 500));
          
          // Look for OK/Submit button
          const submitButton = dialog.querySelector('button[type="submit"], button:contains("OK"), button:contains("Apply")');
          if (submitButton) {
            submitButton.click();
            await new Promise(r => setTimeout(r, 500));
          }
          
          const finalValue = comboboxElement.value;
          if (finalValue) {
            console.log(`✅ Dialog input successful: "${finalValue}"`);
            return true;
          }
        }
        
        return false;
        
      } catch (error) {
        console.error("❌ Error filling calendar dialog:", error);
        return false;
      }
    }

    // Fill combobox directly (fallback method)
    async fillComboboxDirectly(element, value) {
      try {
        console.log("🔧 Filling combobox directly with:", value);
        
        // Convert to display format that might be expected
        let displayValue = value;
        
        // Try different date formats
        const dateFormats = [
          value, // Original value
          new Date(value).toLocaleDateString(), // Local format
          new Date(value).toLocaleDateString('en-US'), // US format
          new Date(value).toISOString().split('T')[0], // YYYY-MM-DD
          new Date(value).toLocaleDateString('en-GB') // DD/MM/YYYY
        ];
        
        for (const format of dateFormats) {
          try {
            // Clear and set value
            element.value = '';
            
            const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
            if (descriptor && descriptor.set) {
              descriptor.set.call(element, format);
            } else {
              element.value = format;
            }
            
            // Trigger events
            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
            element.dispatchEvent(new Event('blur', { bubbles: true }));
            
            await new Promise(r => setTimeout(r, 300));
            
            // Check if the value stuck
            if (element.value && element.value === format) {
              console.log(`✅ Direct combobox fill successful with format: "${format}"`);
              return true;
            }
          } catch (formatError) {
            console.warn(`Failed format: ${format}`, formatError);
          }
        }
        
        console.log("❌ All direct combobox fill attempts failed");
        return false;
        
      } catch (error) {
        console.error("❌ Error in direct combobox fill:", error);
        return false;
      }
    }

    // Fill radio button group
    async fillRadioGroup(radioGroup, value) {
      try {
        console.log(`📻 Filling radio group with: "${value}"`);
        
        const radios = radioGroup.radios;
        const valueLower = value.toLowerCase().trim();
        
        // Find matching radio button
        let matchingRadio = null;
        
        for (const radio of radios) {
          // Check the radio's value, label text, or nearby text
          const radioValue = (radio.value || '').toLowerCase();
          const radioId = radio.id;
          
          // Look for associated label
          let labelText = '';
          if (radioId) {
            const label = document.querySelector(`label[for="${radioId}"]`);
            if (label) {
              labelText = label.textContent.toLowerCase().trim();
            }
          }
          
          // Check for parent label
          if (!labelText) {
            const parentLabel = radio.closest('label');
            if (parentLabel) {
              labelText = parentLabel.textContent.toLowerCase().trim();
            }
          }
          
          // Check for sibling text
          if (!labelText && radio.nextSibling) {
            labelText = (radio.nextSibling.textContent || '').toLowerCase().trim();
          }
          
          // Check for nearby text elements
          if (!labelText) {
            const nearbySpan = radio.parentElement?.querySelector('span');
            if (nearbySpan) {
              labelText = nearbySpan.textContent.toLowerCase().trim();
            }
          }
          
          // Match against value or label text
          if (radioValue === valueLower || 
              labelText === valueLower || 
              labelText.includes(valueLower) || 
              valueLower.includes(labelText)) {
            matchingRadio = radio;
            break;
          }
        }
        
        if (!matchingRadio) {
          console.warn(`❌ No matching radio option found for: "${value}"`);
          console.log("Available options:", radios.map(r => {
            const label = document.querySelector(`label[for="${r.id}"]`) || r.closest('label');
            return `"${r.value}" (label: "${label?.textContent?.trim() || 'none'}")`;
          }));
          return false;
        }
        
        console.log(`✅ Found matching radio: "${matchingRadio.value}"`);
        
        // Click the radio button
        matchingRadio.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        matchingRadio.focus();
        matchingRadio.click();
        matchingRadio.checked = true;
        
        // Trigger events
        matchingRadio.dispatchEvent(new Event('change', { bubbles: true }));
        matchingRadio.dispatchEvent(new Event('input', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 500));
        
        const success = matchingRadio.checked;
        console.log(`📻 Radio selection result: ${success ? 'SUCCESS' : 'FAILED'}`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error filling radio group:", error);
        return false;
      }
    }

    // Helper: Find matching option from a list
    findMatchingOption(options, value) {
      const valueLower = value.toLowerCase().trim();
      
      // Exact match first
      let match = options.find(opt => opt.textContent.toLowerCase().trim() === valueLower);
      if (match) {
        console.log(`✅ EXACT match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // Partial match
      match = options.find(opt => opt.textContent.toLowerCase().includes(valueLower));
      if (match) {
        console.log(`✅ PARTIAL match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // Reverse partial match
      match = options.find(opt => valueLower.includes(opt.textContent.toLowerCase().trim()));
      if (match) {
        console.log(`✅ REVERSE match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      return null;
    }

    // Standard field finding methods
    findInputByLabel(searchTerms) {
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        const text = label.textContent.toLowerCase();
        if (searchTerms.some(term => text.includes(term.toLowerCase()))) {
          return this.findAssociatedInput(label);
        }
      }
      return null;
    }

    findInputByPlaceholder(searchTerms) {
      const inputs = document.querySelectorAll('input, textarea');
      for (const input of inputs) {
        const placeholder = (input.placeholder || '').toLowerCase();
        if (searchTerms.some(term => placeholder.includes(term.toLowerCase()))) {
          return input;
        }
      }
      return null;
    }

    findInputByDataTestId(searchTerms) {
      const inputs = document.querySelectorAll('input, textarea');
      for (const input of inputs) {
        const testId = (input.getAttribute('data-test-id') || '').toLowerCase();
        const id = (input.id || '').toLowerCase();
        if (searchTerms.some(term => testId.includes(term) || id.includes(term))) {
          return input;
        }
      }
      return null;
    }

    findInputByType(type) {
      const inputs = document.querySelectorAll(`input[type="${type}"]`);
      for (const input of inputs) {
        if (this.isElementVisible(input)) {
          return input;
        }
      }
      return null;
    }

    findFileInput() {
      const fileInputs = document.querySelectorAll('input[type="file"]');
      for (const input of fileInputs) {
        if (input.style.display !== 'none' || input.closest('label') || input.parentElement) {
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

    async fillInputField(field, value) {
      try {
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        field.focus();
        field.click();
        
        // Clear existing value
        field.value = '';
        field.select();
        
        await new Promise(r => setTimeout(r, 200));
        
        // Set the value
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor && descriptor.set) {
          descriptor.set.call(field, value);
        } else {
          field.value = value;
        }
        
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
        console.error("❌ Error in input field filling:", error);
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
        textarea.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        textarea.focus();
        textarea.value = '';
        textarea.value = value;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 200));
        return textarea.value === value;
        
      } catch (error) {
        console.error("❌ Error filling textarea:", error);
        return false;
      }
    }

    async handleFileUpload() {
      let uploaded = false;
      const results = {};
      
      console.log("📄 Looking for file upload input...");
      
      const fileInput = this.findFileInput();
      
      if (fileInput && this.resumeFileData) {
        const file = this.base64ToFile(
          this.resumeFileData.data,
          this.resumeFileData.name,
          this.resumeFileData.type
        );
        
        if (file) {
          const success = await this.uploadFileToInput(fileInput, file);
          if (success) {
            uploaded = true;
            results.resume = 'success';
            console.log("✅ Resume uploaded successfully");
          } else {
            results.resume = 'failed';
            console.log("❌ Resume upload failed");
          }
        }
      } else {
        results.resume = 'not_found';
        console.log("❌ File input not found or no resume data");
      }
      
      return { uploaded, results };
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

    isElementVisible(element) {
      if (!element) return false;
      
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      
      // For PayPal date fields, they might be readonly but still fillable
      const isReadonlyButFillable = element.readonly && element.getAttribute('role') === 'combobox';
      
      const isVisible = element.offsetParent !== null && 
                       !element.disabled && 
                       rect.width > 0 && 
                       rect.height > 0 &&
                       style.visibility !== 'hidden' &&
                       style.display !== 'none';
      
      // Log detailed visibility info for debugging
      if (element.getAttribute('data-test-id') === 'Application_Questions_QUESTION_SETUP_3_42') {
        console.log("🔍 Visibility check for PayPal date field:");
        console.log("   offsetParent:", element.offsetParent);
        console.log("   disabled:", element.disabled);
        console.log("   readonly:", element.readonly);
        console.log("   rect:", rect);
        console.log("   visibility:", style.visibility);
        console.log("   display:", style.display);
        console.log("   final result:", isVisible || isReadonlyButFillable);
      }
      
      return isVisible || isReadonlyButFillable;
    }

    destroy() {
      if (this.observer) {
        this.observer.disconnect();
      }
      if (window.paypalMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.paypalMessageHandler);
      }
    }
  }

  // Initialize the PayPal form filler
  const paypalFormFiller = new PayPalFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    paypalFormFiller.destroy();
  });

  window.paypalFormFiller = paypalFormFiller;
  
  console.log("✅ PayPal Eightfold AI form filler initialized and ready");
}