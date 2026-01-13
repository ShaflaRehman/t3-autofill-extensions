/* global chrome */
// content-qualcomm.js - Fixed Version for ACTUAL Qualcomm Form Structure

if (window.qualcommAutofillLoaded) {
  console.log("🔄 Qualcomm autofill script already loaded");
} else {
  window.qualcommAutofillLoaded = true;

  console.log("🎯 Qualcomm Careers Autofill Loaded on:", window.location.href);

  class QualcommFormFiller {
    constructor() {
      this.autofillData = null;
      this.resumeFileData = null;
      this.companyConfig = null;
      this.observer = null;
      this.isReady = false;
      this.isCurrentlyFilling = false;
      
      // Enhanced field mappings with better strategies
      this.fieldMappings = {
        // Basic text input fields
        firstName: {
          strategies: [
            () => document.getElementById('first-name-input'),
            () => document.querySelector('[data-testid="common-text-input-first-name-input"]'),
            () => document.querySelector('input[name*="firstName"], input[name*="first-name"], input[name*="first_name"]')
          ]
        },
        lastName: {
          strategies: [
            () => document.getElementById('last-name-input'),
            () => document.querySelector('[data-testid="common-text-input-last-name-input"]'),
            () => document.querySelector('input[name*="lastName"], input[name*="last-name"], input[name*="last_name"]')
          ]
        },
        email: {
          strategies: [
            () => document.getElementById('postion-apply-input-email'),
            () => document.querySelector('[data-testid="common-text-input-postion-apply-input-email"]'),
            () => document.querySelector('input[type="email"]'),
            () => document.querySelector('input[name*="email"]')
          ]
        },
        phone: {
          strategies: [
            () => document.getElementById('phone-input'),
            () => document.querySelector('[data-testid="common-text-input-phone-input"]'),
            () => document.querySelector('input[name*="phone"], input[placeholder*="phone"]')
          ]
        },
        
        // Country code field (separate from phone) - FIXED ID
        countryCode: {
          strategies: [
            () => document.getElementById('phone-country-code-dropdown'),
            () => document.querySelector('[id*="phone-country-code"]'),
            () => document.querySelector('input[role="combobox"][id*="country"]')
          ]
        },
        
        // Enhanced dropdown fields with multiple strategies
        country: {
          strategies: [
            () => document.getElementById('0-0-additional-questions-dropdown'),
            () => document.querySelector('[data-testid*="country"]'),
            () => this.findDropdownByLabel('country', 'location', 'residence')
          ]
        },
        previousEmployee: {
          strategies: [
            () => document.getElementById('1-0-additional-questions-dropdown'),
            () => this.findDropdownByLabel('previously employed', 'former employee', 'worked before')
          ]
        },
        gender: {
          strategies: [
            // Radio buttons for gender (Male/Female)
            () => this.findGenderRadioButton(),
            () => document.getElementById('2-1-additional-questions-dropdown'), // Fallback if dropdown exists
            () => this.findDropdownByLabel('gender', 'sex')
          ]
        },
        race: {
          strategies: [
            () => document.getElementById('2-2-additional-questions-dropdown'),
            () => this.findDropdownByLabel('race', 'ethnicity', 'racial')
          ]
        },
        veteranStatus: {
          strategies: [
            () => document.getElementById('2-3-additional-questions-dropdown'),
            () => this.findVeteranRadioButton(), // Handle radio buttons if dropdown not found
            () => this.findDropdownByLabel('veteran', 'military')
          ]
        },
        disabilityStatus: {
          strategies: [
            () => document.getElementById('3-1-additional-questions-dropdown'),
            () => this.findDropdownByLabel('disability', 'disabled')
          ]
        },
        positionLocation: {
          strategies: [
            () => document.getElementById('4-0-additional-questions-dropdown'),
            () => this.findDropdownByLabel('position location', 'work location', 'job location')
          ]
        },
        workAuthorization: {
          strategies: [
            () => document.getElementById('4-1-additional-questions-dropdown'),
            () => this.findDropdownByLabel('work authorization', 'authorized to work', 'employment authorization')
          ]
        },
        closeRelativeEmployed: {
          strategies: [
            () => document.getElementById('4-2-additional-questions-dropdown'),
            () => this.findDropdownByLabel('close relative', 'immediate family', 'family member employed')
          ]
        },
        extendedRelativeEmployed: {
          strategies: [
            () => document.getElementById('4-3-additional-questions-dropdown'),
            () => this.findDropdownByLabel('extended relative', 'extended family', 'relatives employed'),
            // Try alternate IDs if structure changed
            () => document.getElementById('4-4-additional-questions-dropdown'),
            () => document.getElementById('5-0-additional-questions-dropdown')
          ]
        },
        
        // Enhanced resume upload strategies - NO FILE INPUT, uses button click
        resume: {
          strategies: [
            () => document.getElementById('resume-upload'), // The actual upload button
            () => document.querySelector('.resume_upload_button'),
            () => document.querySelector('button[id*="resume"]'),
            () => document.querySelector('input[type="file"]'), // Fallback
            () => this.findResumeUploadArea()
          ]
        }
      };
      
      this.initialize();
    }

    // Helper method to find gender radio buttons - FIXED for dynamic IDs and proper structure
    findGenderRadioButton() {
      console.log('🔍 Finding gender radio buttons...');
      
      // Strategy 1: Look for labels with "Male" and "Female" text that point to radio buttons
      const maleLabels = Array.from(document.querySelectorAll('label')).filter(label => 
        label.textContent.toLowerCase().trim() === 'male'
      );
      const femaleLabels = Array.from(document.querySelectorAll('label')).filter(label => 
        label.textContent.toLowerCase().trim() === 'female'
      );
      
      if (maleLabels.length > 0 && femaleLabels.length > 0) {
        // Check if these labels point to radio buttons
        for (const maleLabel of maleLabels) {
          const forAttr = maleLabel.getAttribute('for');
          if (forAttr) {
            const maleRadio = document.getElementById(forAttr);
            if (maleRadio && maleRadio.type === 'radio') {
              console.log(`✅ Found gender radios via labels - Male: ${maleRadio.id}`);
              return maleRadio; // Return first one, we'll find both in fillGenderRadioSpecific
            }
          }
        }
      }
      
      // Strategy 2: Look for fieldset or container with "gender" text containing 2 radio buttons
      const genderContainers = Array.from(document.querySelectorAll('fieldset, div')).filter(el => {
        const text = el.textContent.toLowerCase();
        return text.includes('please select your gender') || 
               (text.includes('gender') && text.includes('male') && text.includes('female'));
      });
      
      for (const container of genderContainers) {
        const radios = container.querySelectorAll('input[type="radio"]');
        if (radios.length === 2) {
          console.log(`✅ Found gender radios in container - First ID: ${radios[0].id}`);
          return radios[0];
        }
      }
      
      // Strategy 3: Find all radio buttons and look for ones in gender context
      const allRadios = document.querySelectorAll('input[type="radio"]');
      for (const radio of allRadios) {
        // Check if this radio has a Male or Female label
        const label = document.querySelector(`label[for="${radio.id}"]`);
        if (label) {
          const labelText = label.textContent.toLowerCase().trim();
          if (labelText === 'male' || labelText === 'female') {
            console.log(`✅ Found gender radio by label association - ID: ${radio.id}, Label: ${labelText}`);
            return radio;
          }
        }
      }
      
      console.warn('❌ No gender radio buttons found');
      return null;
    }

    // Helper method to find veteran radio buttons  
    findVeteranRadioButton() {
      const veteranTexts = Array.from(document.querySelectorAll('*')).filter(el => 
        el.textContent.toLowerCase().includes('veteran') && 
        el.textContent.includes('*')
      );
      
      for (const veteranText of veteranTexts) {
        const radioButtons = veteranText.parentElement?.querySelectorAll('input[type="radio"]') || [];
        if (radioButtons.length > 0) {
          return radioButtons[0];
        }
      }
      return null;
    }

    // Helper method to find dropdowns by associated label text
    findDropdownByLabel(...keywords) {
      const allElements = document.querySelectorAll('*');
      for (const element of allElements) {
        const text = element.textContent?.toLowerCase() || '';
        if (keywords.some(keyword => text.includes(keyword.toLowerCase()))) {
          // Look for nearby dropdowns
          const nearby = element.parentElement?.querySelector('[role="combobox"], select, input[type="text"][role="combobox"]') ||
                        element.nextElementSibling?.querySelector('[role="combobox"], select, input[type="text"][role="combobox"]') ||
                        element.querySelector('[role="combobox"], select, input[type="text"][role="combobox"]');
          if (nearby) return nearby;
        }
      }
      return null;
    }

    async initialize() {
      try {
        await this.loadCompanyConfig();
        await this.loadAutofillData();
        this.setupMessageHandlers();
        this.setupFormObserver();
        this.isReady = true;
        console.log("✅ Qualcomm form filler initialized and ready");
        
        try {
          chrome.runtime.sendMessage({
            action: 'contentScriptReady',
            scriptType: 'qualcomm-careers'
          });
        } catch (error) {
          console.warn("Could not notify background script:", error);
        }
      } catch (error) {
        console.error("❌ Qualcomm form filler initialization failed:", error);
      }
    }

    async loadCompanyConfig() {
      try {
        const response = await fetch(chrome.runtime.getURL('company-config.json'));
        this.companyConfig = await response.json();
        console.log("📋 Loaded company config for Qualcomm");
      } catch (error) {
        console.warn("Could not load company config, using fallback");
        this.companyConfig = { companies: { qualcomm: { name: "Qualcomm" } } };
      }
    }

    setupFormObserver() {
      this.observer = new MutationObserver((mutations) => {
        const hasNewFormElements = mutations.some(mutation => 
          Array.from(mutation.addedNodes).some(node => 
            node.nodeType === 1 && (
              node.querySelector && 
              (node.querySelector('input, select, textarea') || 
               node.tagName === 'INPUT' || 
               node.tagName === 'SELECT' || 
               node.tagName === 'TEXTAREA')
            )
          )
        );
        
        if (hasNewFormElements) {
          console.log("🔄 New form elements detected");
        }
      });

      this.observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }

    setupMessageHandlers() {
      if (window.qualcommMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.qualcommMessageHandler);
      }

      window.qualcommMessageHandler = (request, sender, sendResponse) => {
        console.log("📩 Qualcomm: Message received:", request.action, "Ready:", this.isReady);

        if (request.action === 'ping') {
          sendResponse({ pong: true, ready: this.isReady, type: 'qualcomm-careers' });
          return;
        }

        if (request.action === 'fillForm') {
          const isQualcomm = window.location.href.includes('careers.qualcomm.com') || 
                            window.location.href.includes('qualcomm.com');
          
          if (!isQualcomm) {
            console.log("📋 Not Qualcomm site, skipping");
            sendResponse({ 
              success: false, 
              message: "Not Qualcomm site",
              skip: true
            });
            return;
          }
          
          if (!this.isReady) {
            console.log("⏳ Qualcomm script not ready yet");
            sendResponse({ 
              success: false, 
              error: "Script not ready",
              ready: false
            });
            return;
          }
          
          console.log("📩 Qualcomm: Processing fill request");
          
          this.loadAutofillData()
            .then(() => {
              console.log("✅ Qualcomm: Fresh data loaded, proceeding with fill");
              return this.fillForm(request.data, request.includeFileUpload || false);
            })
            .then(result => {
              console.log("📤 Qualcomm: Sending result back:", result);
              sendResponse(result);
            })
            .catch(error => {
              console.error("❌ Qualcomm: Error processing fill request:", error);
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

      chrome.runtime.onMessage.addListener(window.qualcommMessageHandler);
    }

    async loadAutofillData() {
      return new Promise((resolve) => {
        chrome.storage.local.get(["autofillData", "resumeFileData"], (result) => {
          this.autofillData = result.autofillData || {};
          this.resumeFileData = result.resumeFileData || null;
          
          console.log("📊 Qualcomm: Loaded data:", {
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
      console.group("🚀 Qualcomm Careers Form Fill Starting");
      
      try {
        if (data) {
          this.autofillData = data;
        } else {
          await this.loadAutofillData();
        }
        
        if (!this.autofillData) {
          throw new Error("No autofill data available");
        }
        
        console.log("🎯 Filling Qualcomm careers form with enhanced field detection");
        console.log("📊 Available data:", Object.keys(this.autofillData));
        console.log("⚠️  IMPORTANT: Resume upload moved to LAST because page reloads after upload");
        
        const formReady = await this.waitForForm();
        if (!formReady) {
          console.warn("⚠️ Form not ready, proceeding anyway...");
        }
        
        let filledCount = 0;
        let fileUploaded = false;
        const results = {};
        
        // Enhanced field order - RESUME LAST to avoid page reload clearing other fields
        const fieldOrder = [
          'firstName', 'lastName', 'email', 'phone', 'countryCode', 'country',
          'previousEmployee', 'gender', 'race', 'veteranStatus',
          'disabilityStatus', 'positionLocation', 'workAuthorization',
          'closeRelativeEmployed', 'extendedRelativeEmployed',
          'resume' // MOVED TO LAST - page reloads after upload
        ];
        
        // Debug: Log all available data values
        console.log("📊 DEBUG: All available autofill data:");
        Object.entries(this.autofillData).forEach(([key, value]) => {
          console.log(`   ${key}: "${value}" (type: ${typeof value})`);
        });
        
        // Fill ALL fields
        for (const fieldType of fieldOrder) {
          let value = this.autofillData[fieldType];
          
          // Enhanced phone number processing
          if (fieldType === 'phone' && this.autofillData.phone) {
            value = this.processPhoneNumber(this.autofillData.phone);
          }
          
          // Handle country code separately
          if (fieldType === 'countryCode' && this.autofillData.phone) {
            value = this.extractCountryCode(this.autofillData.phone);
          }
          
          // Enhanced country matching
          if (fieldType === 'country' && this.autofillData.country) {
            value = this.normalizeCountryName(this.autofillData.country);
          }
          
          // Handle name mapping
          if (fieldType === 'firstName' && !value) {
            const fullName = this.autofillData.name || '';
            value = fullName.split(' ')[0] || '';
          }
          if (fieldType === 'lastName' && !value) {
            const fullName = this.autofillData.name || '';
            const nameParts = fullName.split(' ');
            value = nameParts.slice(1).join(' ') || '';
          }
          
          // Set default values for missing fields
          if (!value) {
            value = this.getDefaultValue(fieldType);
          }
          
          if (!value && fieldType !== 'resume') {
            console.log(`⏩ Skipping ${fieldType} (no value)`);
            continue;
          }
          
          if (fieldType === 'resume') {
            if (includeFileUpload && this.resumeFileData) {
              console.log("📄 Processing resume upload (LAST to avoid page reload issues)...");
              const fileResults = await this.handleFileUpload();
              fileUploaded = fileResults.uploaded;
              Object.assign(results, fileResults.results);
              
              // Note: Page may reload after resume upload, so this should be last
              if (fileResults.uploaded) {
                console.log("✅ Resume uploaded successfully - page may reload now");
              }
            } else {
              console.log("📄 Skipping resume upload (not requested or no file data)");
              results.resume = 'skipped';
            }
            continue;
          }
          
          console.log(`🔍 Looking for ${fieldType} field with value: "${value}"`);
          
          const field = await this.findFieldByPurpose(fieldType);
          if (field) {
            console.log(`✅ Found ${fieldType} field:`, {
              id: field.id,
              type: field.type || 'input',
              role: field.getAttribute?.('role'),
              tagName: field.tagName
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
            
            // Longer delay for dropdowns to avoid confusion, especially for relative questions
            if (field.getAttribute('role') === 'combobox') {
              await new Promise(r => setTimeout(r, 2000)); // Extra delay for dropdowns
            } else {
              await new Promise(r => setTimeout(r, 1200));
            }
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
          company: "Qualcomm",
          ats: "qualcomm-custom"
        };
        
        console.log("🎉 Qualcomm fill completed:", result);
        console.groupEnd();
        
        return result;
        
      } catch (error) {
        console.error("💥 Qualcomm fill error:", error);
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

    // Enhanced phone number processing
    processPhoneNumber(phoneNumber) {
      if (!phoneNumber) return '';
      
      // Remove country code and formatting, keep only digits
      let cleaned = phoneNumber.replace(/^\+\d{1,3}\s*/, '').trim();
      cleaned = cleaned.replace(/[^\d]/g, '');
      
      // Format for US numbers if 10 digits
      if (cleaned.length === 10) {
        return `${cleaned.substring(0, 3)}-${cleaned.substring(3, 6)}-${cleaned.substring(6)}`;
      }
      
      return cleaned;
    }

    // Extract country code from phone number
    extractCountryCode(phoneNumber) {
      if (!phoneNumber) return '+1'; // Default to US
      
      // Handle different formats
      let match = phoneNumber.match(/^\+(\d{1,3})/);
      if (match) {
        return `+${match[1]}`;
      }
      
      // Handle formats like "1-555-123-4567" (US without +)
      if (phoneNumber.match(/^1[^\d]/)) {
        return '+1';
      }
      
      // Handle Pakistan numbers
      if (phoneNumber.match(/^92/) || phoneNumber.includes('pakistan') || phoneNumber.includes('🇵🇰')) {
        return '+92';
      }
      
      // Handle other common country codes
      const commonCodes = {
        '44': '+44', // UK
        '33': '+33', // France
        '49': '+49', // Germany
        '91': '+91', // India
        '86': '+86', // China
        '81': '+81', // Japan
      };
      
      for (const [code, full] of Object.entries(commonCodes)) {
        if (phoneNumber.startsWith(code)) {
          return full;
        }
      }
      
      return '+1'; // Default fallback
    }

    // Enhanced country name normalization
    normalizeCountryName(countryName) {
      if (!countryName) return 'United States';
      
      const countryMappings = {
        'usa': 'United States',
        'us': 'United States',
        'america': 'United States',
        'united states of america': 'United States',
        'uk': 'United Kingdom',
        'britain': 'United Kingdom',
        'great britain': 'United Kingdom',
        'canada': 'Canada',
        'india': 'India',
        'china': 'China',
        'japan': 'Japan',
        'germany': 'Germany',
        'france': 'France',
        'australia': 'Australia',
        'brazil': 'Brazil',
        'mexico': 'Mexico'
      };
      
      const normalized = countryName.toLowerCase().trim();
      return countryMappings[normalized] || countryName;
    }

    getDefaultValue(fieldType) {
      const defaults = {
        country: 'United States',
        countryCode: '+1', // Default to US, but will be extracted from phone number
        previousEmployee: 'No',
        gender: 'Male', // For radio buttons
        race: 'I do not wish to answer.',
        veteranStatus: 'I am not a veteran', // For both radio and dropdown
        disabilityStatus: 'No, I do not have a disability and have not had one in the past',
        positionLocation: 'I am applying for a position in the United States only.',
        workAuthorization: 'Yes',
        closeRelativeEmployed: 'No',
        extendedRelativeEmployed: 'No'
      };
      
      return defaults[fieldType] || '';
    }

    async waitForForm(timeout = 15000) {
      console.log("⏳ Waiting for Qualcomm form to load...");
      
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
      
      const mapping = this.fieldMappings[purpose];
      if (!mapping) {
        console.warn(`❌ No field mapping found for: ${purpose}`);
        return null;
      }

      for (const strategy of mapping.strategies) {
        try {
          const field = await strategy();
          if (field && this.isElementVisible(field)) {
            console.log(`✅ Found ${purpose} field using strategy`);
            return field;
          }
        } catch (error) {
          console.warn(`Strategy failed for ${purpose}:`, error);
        }
      }
      
      console.warn(`❌ Could not find ${purpose} field`);
      return null;
    }

    findResumeUploadArea() {
      // Enhanced resume upload detection
      const uploadSelectors = [
        'input[type="file"]',
        '[class*="upload"]',
        '[class*="resume"]',
        '[data-testid*="file"]',
        '[data-testid*="resume"]',
        '[data-testid*="upload"]',
        'input[accept*=".pdf"]',
        'input[accept*=".doc"]',
        'input[accept*="application"]'
      ];
      
      for (const selector of uploadSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
          if (element.tagName === 'INPUT' && element.type === 'file') {
            return element;
          }
          const fileInput = element.querySelector('input[type="file"]');
          if (fileInput) {
            return fileInput;
          }
        }
      }
      
      return null;
    }

    async fillField(field, value, fieldType) {
      try {
        console.log(`🖊️ Filling ${fieldType} with: "${value}"`);
        
        // Handle radio buttons for gender and veteran status
        if (field && field.type === 'radio') {
          return await this.fillRadioButton(field, value, fieldType);
        }
        
        // Handle resume upload button (not file input)
        if (fieldType === 'resume' && field && field.tagName === 'BUTTON') {
          return await this.handleResumeUploadButton(field);
        }
        
        // Handle country code dropdown (also a combobox)
        if (fieldType === 'countryCode' && (field.getAttribute('role') === 'combobox' || field.tagName === 'SELECT')) {
          if (field.getAttribute('role') === 'combobox') {
            return await this.fillCustomCombobox(field, value, fieldType);
          } else {
            return await this.fillSelectField(field, value);
          }
        }
        
        // Check if this is a custom dropdown (combobox)
        if (field.getAttribute('role') === 'combobox' || field.classList.contains('select-module_select-input__bO0s9')) {
          return await this.fillCustomCombobox(field, value, fieldType);
        } else if (field.tagName && field.tagName.toLowerCase() === 'textarea') {
          return await this.fillTextareaField(field, value);
        } else if (field.tagName && field.tagName.toLowerCase() === 'select') {
          return await this.fillSelectField(field, value);
        } else {
          return await this.fillInputField(field, value);
        }
        
      } catch (error) {
        console.error(`❌ Error filling ${fieldType}:`, error);
        return false;
      }
    }

    async fillRadioButton(radioButton, value, fieldType) {
      try {
        console.log(`📻 Filling radio button ${fieldType} with: "${value}"`);
        
        if (fieldType === 'gender') {
          return await this.fillGenderRadioSpecific(radioButton, value);
        }
        
        // Find all radio buttons in the same group
        const allRadios = document.querySelectorAll(`input[type="radio"][name="${radioButton.name}"]`);
        
        if (allRadios.length === 0) {
          // If no name attribute, find by proximity
          const parent = radioButton.parentElement;
          const siblingRadios = parent?.querySelectorAll('input[type="radio"]') || [];
          
          if (fieldType === 'veteranStatus') { 
            return await this.selectVeteranRadio(Array.from(siblingRadios), value);
          }
        } else {
          if (fieldType === 'veteranStatus') {
            return await this.selectVeteranRadio(Array.from(allRadios), value);  
          }
        }
        
        return false;
        
      } catch (error) {
        console.error(`❌ Error filling radio button:`, error);
        return false;
      }
    }

    async fillGenderRadioSpecific(firstRadio, value) {
      try {
        console.log(`👫 Filling gender radio with value: "${value}"`);
        
        // Find both gender radio buttons using the enhanced detection
        let allGenderRadios = [];
        
        // Strategy 1: Find by Male/Female labels (most reliable for this form)
        const maleLabels = Array.from(document.querySelectorAll('label')).filter(label => 
          label.textContent.toLowerCase().trim() === 'male'
        );
        const femaleLabels = Array.from(document.querySelectorAll('label')).filter(label => 
          label.textContent.toLowerCase().trim() === 'female'
        );
        
        // Get radios from labels
        maleLabels.forEach(label => {
          const forAttr = label.getAttribute('for');
          if (forAttr) {
            const radio = document.getElementById(forAttr);
            if (radio && radio.type === 'radio') {
              allGenderRadios.push({radio, label: 'Male'});
            }
          }
        });
        
        femaleLabels.forEach(label => {
          const forAttr = label.getAttribute('for');
          if (forAttr) {
            const radio = document.getElementById(forAttr);
            if (radio && radio.type === 'radio') {
              allGenderRadios.push({radio, label: 'Female'});
            }
          }
        });
        
        // Strategy 2: If label method didn't work, use container method
        if (allGenderRadios.length === 0) {
          const genderContainers = Array.from(document.querySelectorAll('fieldset, div')).filter(el => {
            const text = el.textContent.toLowerCase();
            return text.includes('please select your gender') || 
                   (text.includes('gender') && text.includes('male') && text.includes('female'));
          });
          
          for (const container of genderContainers) {
            const radios = container.querySelectorAll('input[type="radio"]');
            if (radios.length === 2) {
              allGenderRadios = [
                {radio: radios[0], label: 'Male'}, // Assume first is Male
                {radio: radios[1], label: 'Female'} // Assume second is Female
              ];
              break;
            }
          }
        }
        
        console.log(`📻 Found ${allGenderRadios.length} gender radio buttons:`);
        allGenderRadios.forEach((item, index) => {
          console.log(`   ${index + 1}. ID: ${item.radio.id}, Label: ${item.label}`);
        });
        
        if (allGenderRadios.length === 0) {
          console.warn('❌ No gender radio buttons found');
          return false;
        }
        
        const valueLower = value.toLowerCase().trim();
        const isMale = valueLower.includes('male') && !valueLower.includes('female');
        const isFemale = valueLower.includes('female');
        
        console.log(`🎯 Looking for ${isMale ? 'Male' : isFemale ? 'Female' : 'Unknown'} option`);
        
        // Find the target radio
        let targetRadio = null;
        let targetLabel = '';
        
        for (const item of allGenderRadios) {
          const isThisMale = item.label.toLowerCase() === 'male';
          const isThisFemale = item.label.toLowerCase() === 'female';
          
          if ((isMale && isThisMale) || (isFemale && isThisFemale)) {
            targetRadio = item.radio;
            targetLabel = item.label;
            break;
          }
        }
        
        // Fallback: if no specific match, default to Male (first radio)
        if (!targetRadio && allGenderRadios.length > 0) {
          const fallbackIndex = isFemale ? 1 : 0;
          if (allGenderRadios[fallbackIndex]) {
            targetRadio = allGenderRadios[fallbackIndex].radio;
            targetLabel = allGenderRadios[fallbackIndex].label;
            console.log(`🔄 Using fallback selection: ${targetLabel}`);
          }
        }
        
        if (!targetRadio) {
          console.warn(`❌ Could not find target gender radio for: "${value}"`);
          return false;
        }
        
        console.log(`✅ Found target gender radio: ${targetLabel} (ID: ${targetRadio.id})`);
        return await this.clickRadioButton(targetRadio, targetLabel);
        
      } catch (error) {
        console.error('❌ Error in gender radio filling:', error);
        return false;
      }
    }

    getRadioLabelText(radio) {
      // Try multiple ways to get the label text
      
      // 1. Label with 'for' attribute
      if (radio.id) {
        const label = document.querySelector(`label[for="${radio.id}"]`);
        if (label) return label.textContent.trim();
      }
      
      // 2. Parent label
      const parentLabel = radio.closest('label');
      if (parentLabel) return parentLabel.textContent.trim();
      
      // 3. Next sibling text
      let sibling = radio.nextSibling;
      while (sibling) {
        if (sibling.nodeType === Node.TEXT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            return text;
          }
        } else if (sibling.nodeType === Node.ELEMENT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            return text;
          }
        }
        sibling = sibling.nextSibling;
      }
      
      // 4. Previous sibling text  
      sibling = radio.previousSibling;
      while (sibling) {
        if (sibling.nodeType === Node.TEXT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            return text;
          }
        } else if (sibling.nodeType === Node.ELEMENT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            return text;
          }
        }
        sibling = sibling.previousSibling;
      }
      
      // 5. Check parent container for Male/Female text
      const parent = radio.parentElement;
      if (parent) {
        const parentText = parent.textContent.toLowerCase();
        if (parentText.includes('male') && parentText.includes('female')) {
          // Use position to determine - this is common pattern
          const allRadios = parent.querySelectorAll('input[type="radio"]');
          const radioIndex = Array.from(allRadios).indexOf(radio);
          return radioIndex === 0 ? 'Male' : 'Female';
        }
      }
      
      return 'Unknown';
    }

    async clickRadioButton(radio, labelText) {
      try {
        console.log(`👆 Clicking radio button: "${labelText}" (ID: ${radio.id})`);
        
        // Check if radio is hidden but functional
        const rect = radio.getBoundingClientRect();
        const isHidden = rect.width === 0 || rect.height === 0 || radio.offsetParent === null;
        
        if (isHidden) {
          console.log(`📍 Radio button is hidden (common for styled radios), proceeding with direct interaction`);
        } else {
          // Scroll to radio button if it's visible
          radio.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 300));
        }
        
        // Focus and select (works even for hidden radios)
        try {
          radio.focus();
        } catch (e) {
          console.log('Focus failed (expected for hidden radios)');
        }
        
        // Clear any existing selection in the group first
        const parent = radio.parentElement || radio.closest('div, section, fieldset');
        if (parent) {
          const groupRadios = parent.querySelectorAll('input[type="radio"]');
          groupRadios.forEach(r => {
            r.checked = false;
          });
        }
        
        // Select this radio
        radio.checked = true;
        
        // Click to ensure UI updates (most important for hidden styled radios)
        radio.click();
        
        // Dispatch comprehensive events
        const events = [
          new Event('change', { bubbles: true }),
          new Event('input', { bubbles: true }),
          new Event('click', { bubbles: true }),
          new MouseEvent('mousedown', { bubbles: true }),
          new MouseEvent('mouseup', { bubbles: true })
        ];
        
        events.forEach(event => {
          try {
            radio.dispatchEvent(event);
          } catch (e) {
            console.warn(`Event ${event.type} dispatch failed:`, e);
          }
        });
        
        await new Promise(r => setTimeout(r, 800)); // Longer delay for UI updates
        
        const success = radio.checked;
        console.log(`${success ? '✅' : '❌'} Radio button "${labelText}" ${success ? 'selected' : 'selection failed'} (Checked: ${radio.checked})`);
        
        // Also check if any visible indicator changed (for hidden radios with visible labels)
        if (success && isHidden) {
          console.log(`✅ Hidden radio selected successfully - checking for visual feedback`);
          
          // Look for any visual changes in labels or parent elements
          const labelElement = document.querySelector(`label[for="${radio.id}"]`) || 
                              radio.closest('label') || 
                              radio.parentElement;
          
          if (labelElement) {
            const isActive = labelElement.classList.contains('active') || 
                            labelElement.classList.contains('selected') ||
                            labelElement.classList.contains('checked');
            console.log(`📍 Visual indicator active: ${isActive}`);
          }
        }
        
        return success;
        
      } catch (error) {
        console.error('❌ Error clicking radio button:', error);
        return false;
      }
    }

    async selectGenderRadio(radioButtons, value) {
      const valueLower = value.toLowerCase();
      console.log(`📻 Selecting gender from ${radioButtons.length} radio buttons for value: "${value}"`);
      
      // Log all radio buttons for debugging
      radioButtons.forEach((radio, index) => {
        const label = this.findRadioLabel(radio);
        console.log(`   Radio ${index + 1}: ID="${radio.id}" Label="${label?.textContent.trim() || 'No label'}"`);
      });
      
      for (let i = 0; i < radioButtons.length; i++) {
        const radio = radioButtons[i];
        const label = this.findRadioLabel(radio);
        const labelText = label ? label.textContent.toLowerCase().trim() : '';
        
        console.log(`🔍 Checking radio ${i + 1}: Label="${labelText}"`);
        
        // Enhanced matching logic
        const isMaleMatch = (valueLower.includes('male') && !valueLower.includes('female')) && 
                           (labelText === 'male' || labelText.includes('male') && !labelText.includes('female'));
        
        const isFemaleMatch = valueLower.includes('female') && 
                             (labelText === 'female' || labelText.includes('female'));
        
        if (isMaleMatch || isFemaleMatch) {
          console.log(`✅ Found matching gender radio: "${labelText}"`);
          
          radio.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 500));
          
          // Ensure radio is not already selected to avoid issues
          if (!radio.checked) {
            radio.focus();
            radio.checked = true;
            radio.click();
            
            // Dispatch events
            radio.dispatchEvent(new Event('change', { bubbles: true }));
            radio.dispatchEvent(new Event('input', { bubbles: true }));
            
            await new Promise(r => setTimeout(r, 500));
            
            console.log(`✅ Successfully selected gender radio: "${labelText}" (Checked: ${radio.checked})`);
            return true;
          } else {
            console.log(`✅ Gender radio already selected: "${labelText}"`);
            return true;
          }
        }
      }
      
      // Fallback: if no exact match, try first radio for male, second for female
      if (radioButtons.length >= 2) {
        const targetIndex = valueLower.includes('female') ? 1 : 0;
        const radio = radioButtons[targetIndex];
        
        console.log(`🔄 Using fallback selection: index ${targetIndex}`);
        
        radio.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        radio.focus();
        radio.checked = true;
        radio.click();
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        
        await new Promise(r => setTimeout(r, 500));
        console.log(`✅ Fallback gender selection completed (Checked: ${radio.checked})`);
        return true;
      }
      
      console.warn(`❌ No matching gender radio found for: "${value}"`);
      return false;
    }

    async selectVeteranRadio(radioButtons, value) {
      const valueLower = value.toLowerCase();
      const isNotVeteran = valueLower.includes('not') || valueLower.includes('no');
      
      for (const radio of radioButtons) {
        const label = this.findRadioLabel(radio);
        const labelText = label ? label.textContent.toLowerCase() : '';
        
        if ((isNotVeteran && (labelText.includes('not') || labelText.includes('no'))) ||
            (!isNotVeteran && (labelText.includes('yes') || labelText.includes('veteran')))) {
          
          radio.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await new Promise(r => setTimeout(r, 300));
          
          radio.focus();
          radio.checked = true;
          radio.click();
          
          radio.dispatchEvent(new Event('change', { bubbles: true }));
          await new Promise(r => setTimeout(r, 300));
          
          console.log(`✅ Selected veteran radio: ${labelText}`);
          return true;
        }
      }
      
      console.warn(`❌ No matching veteran radio found for: "${value}"`);
      return false;
    }

    findRadioLabel(radioButton) {
      // Strategy 1: Look for associated label by 'for' attribute
      if (radioButton.id) {
        const label = document.querySelector(`label[for="${radioButton.id}"]`);
        if (label) {
          console.log(`Found label by 'for' attribute: "${label.textContent.trim()}"`);
          return label;
        }
      }
      
      // Strategy 2: Look for parent label
      const parentLabel = radioButton.closest('label');
      if (parentLabel) {
        console.log(`Found parent label: "${parentLabel.textContent.trim()}"`);
        return parentLabel;
      }
      
      // Strategy 3: Look for next sibling text/label
      let sibling = radioButton.nextSibling;
      while (sibling) {
        if (sibling.nodeType === Node.TEXT_NODE && sibling.textContent.trim()) {
          console.log(`Found sibling text: "${sibling.textContent.trim()}"`);
          return { textContent: sibling.textContent.trim() };
        }
        if (sibling.nodeType === Node.ELEMENT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            console.log(`Found sibling element: "${text}"`);
            return sibling;
          }
        }
        sibling = sibling.nextSibling;
      }
      
      // Strategy 4: Look for previous sibling
      sibling = radioButton.previousSibling;
      while (sibling) {
        if (sibling.nodeType === Node.TEXT_NODE && sibling.textContent.trim()) {
          console.log(`Found previous sibling text: "${sibling.textContent.trim()}"`);
          return { textContent: sibling.textContent.trim() };
        }
        if (sibling.nodeType === Node.ELEMENT_NODE) {
          const text = sibling.textContent.trim();
          if (text && (text.toLowerCase() === 'male' || text.toLowerCase() === 'female')) {
            console.log(`Found previous sibling element: "${text}"`);
            return sibling;
          }
        }
        sibling = sibling.previousSibling;
      }
      
      // Strategy 5: Look in parent container for Male/Female text
      const parent = radioButton.parentElement;
      if (parent) {
        const allText = parent.textContent.toLowerCase();
        if (allText.includes('male') && allText.includes('female')) {
          // This is likely a gender container, determine position
          const allRadios = parent.querySelectorAll('input[type="radio"]');
          const radioIndex = Array.from(allRadios).indexOf(radioButton);
          
          // Common pattern: first radio is Male, second is Female
          if (radioIndex === 0) {
            console.log(`Assuming first radio is Male based on position`);
            return { textContent: 'Male' };
          } else if (radioIndex === 1) {
            console.log(`Assuming second radio is Female based on position`);
            return { textContent: 'Female' };
          }
        }
      }
      
      console.log(`No label found for radio button ID: ${radioButton.id}`);
      return null;
    }

    async handleResumeUploadButton(button) {
      try {
        console.log(`📄 Clicking resume upload button...`);
        
        if (!this.resumeFileData) {
          console.warn('❌ No resume file data available');
          return false;
        }
        
        button.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Click the upload button to trigger file dialog
        button.focus();
        button.click();
        
        await new Promise(r => setTimeout(r, 1000));
        
        // After clicking, look for a file input that may have appeared
        let fileInput = document.querySelector('input[type="file"]');
        let attempts = 0;
        
        while (!fileInput && attempts < 5) {
          await new Promise(r => setTimeout(r, 500));
          fileInput = document.querySelector('input[type="file"]');
          attempts++;
        }
        
        if (fileInput) {
          console.log('✅ File input appeared after button click');
          const file = this.base64ToFile(
            this.resumeFileData.data,
            this.resumeFileData.name,
            this.resumeFileData.type
          );
          
          if (file) {
            return await this.uploadFileToInput(fileInput, file);
          }
        } else {
          console.warn('❌ No file input appeared after button click');
          return false;
        }
        
        return false;
        
      } catch (error) {
        console.error('❌ Error handling resume upload button:', error);
        return false;
      }
    }

    async fillSelectField(select, value) {
      try {
        console.log(`📋 Filling select field with: "${value}"`);
        
        select.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        
        select.focus();
        
        // Find matching option
        const options = Array.from(select.options);
        let matchingOption = options.find(opt => opt.value === value || opt.text === value);
        
        if (!matchingOption) {
          // Try partial matching
          matchingOption = options.find(opt => 
            opt.text.toLowerCase().includes(value.toLowerCase()) ||
            value.toLowerCase().includes(opt.text.toLowerCase())
          );
        }
        
        if (matchingOption) {
          select.value = matchingOption.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          await new Promise(r => setTimeout(r, 300));
          return true;
        }
        
        console.warn(`❌ No matching option found for: "${value}"`);
        return false;
        
      } catch (error) {
        console.error(`❌ Error filling select field:`, error);
        return false;
      }
    }

    async fillCustomCombobox(combobox, value, fieldType) {
      try {
        console.log(`📋 Filling custom combobox ${fieldType} with: "${value}"`);
        
        // Scroll to combobox
        combobox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Focus and click to open dropdown
        console.log("👆 Clicking combobox to open options...");
        combobox.focus();
        await new Promise(r => setTimeout(r, 300));
        combobox.click();
        await new Promise(r => setTimeout(r, 800));
        
        // Enhanced option detection
        let optionElements = this.findDropdownOptions();
        
        console.log(`📋 Found ${optionElements.length} potential dropdown options`);
        
        if (optionElements.length === 0) {
          // Try clicking again
          combobox.click();
          await new Promise(r => setTimeout(r, 1000));
          optionElements = this.findDropdownOptions();
        }
        
        if (optionElements.length === 0) {
          console.warn("❌ No dropdown options found after clicking");
          return false;
        }
        
        // Find matching option with enhanced matching
        const matchingOption = this.findMatchingDropdownOption(Array.from(optionElements), value, fieldType);
        
        if (!matchingOption) {
          console.warn(`❌ No matching option found for: "${value}"`);
          console.log("Available options:", Array.from(optionElements).slice(0, 10).map(opt => `"${opt.textContent.trim()}"`));
          return false;
        }
        
        console.log(`✅ Found matching option: "${matchingOption.textContent.trim()}"`);
        
        // Click the matching option
        matchingOption.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 300));
        matchingOption.focus();
        matchingOption.click();
        
        await new Promise(r => setTimeout(r, 800));
        
        // Verify selection
        const success = combobox.value.toLowerCase().includes(value.toLowerCase()) || 
                       value.toLowerCase().includes(combobox.value.toLowerCase()) ||
                       combobox.value.trim().length > 0;
        
        console.log(`📋 Custom combobox result: ${success ? 'SUCCESS' : 'FAILED'} - Final value: "${combobox.value}"`);
        
        return success;
        
      } catch (error) {
        console.error("❌ Error in custom combobox filling:", error);
        return false;
      }
    }

    findDropdownOptions() {
      // Multiple strategies to find dropdown options
      let optionElements = [];
      
      // Strategy 1: Look for elements with role="option"
      optionElements = document.querySelectorAll('[role="option"]:not([style*="display: none"])');
      
      if (optionElements.length === 0) {
        // Strategy 2: Look for list elements
        optionElements = document.querySelectorAll('ul li, ol li, [class*="option"], [class*="item"], [class*="dropdown"] li');
      }
      
      if (optionElements.length === 0) {
        // Strategy 3: Look for recently visible elements
        const allElements = document.querySelectorAll('div, span, li, p');
        optionElements = Array.from(allElements).filter(el => {
          const rect = el.getBoundingClientRect();
          const text = el.textContent.trim();
          return rect.width > 0 && rect.height > 0 && 
                 text.length > 0 && text.length < 200 &&
                 this.isElementVisible(el) &&
                 !el.querySelector('input, select, textarea'); // Avoid form containers
        });
      }
      
      return Array.from(optionElements).filter(el => this.isElementVisible(el));
    }

    findMatchingDropdownOption(options, value, fieldType) {
      const valueLower = value.toLowerCase().trim();
      
      // Exact match first
      let match = options.find(opt => opt.textContent.toLowerCase().trim() === valueLower);
      if (match) {
        console.log(`✅ EXACT match found: "${match.textContent.trim()}"`);
        return match;
      }
      
      // Enhanced matching for specific field types
      if (fieldType === 'country') {
        match = this.findCountryMatch(options, value);
        if (match) return match;
      }
      
      if (fieldType === 'countryCode') {
        match = this.findCountryCodeMatch(options, value);
        if (match) return match;
      }
      
      if (fieldType === 'extendedRelativeEmployed') {
        match = this.findRelativeMatch(options, value, 'extended');
        if (match) return match;
      }
      
      if (fieldType === 'closeRelativeEmployed') {
        match = this.findRelativeMatch(options, value, 'close');
        if (match) return match;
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
      
      // General special matching
      const specialMatches = {
        'no': ['no', 'none', 'not', 'never'],
        'yes': ['yes', 'y', 'true'],
        'male': ['male', 'm'],
        'female': ['female', 'f'],
        'i do not wish to answer': ['do not wish', 'prefer not', 'decline', 'not answer'],
        'i am not a veteran': ['not a veteran', 'no veteran', 'not veteran'],
        'no, i do not have a disability': ['no disability', 'not disabled', 'no, i do not have']
      };
      
      const specialKey = Object.keys(specialMatches).find(key => 
        specialMatches[key].some(term => valueLower.includes(term))
      );
      
      if (specialKey) {
        match = options.find(opt => {
          const optText = opt.textContent.toLowerCase().trim();
          return specialMatches[specialKey].some(term => optText.includes(term));
        });
        
        if (match) {
          console.log(`✅ SPECIAL match found: "${match.textContent.trim()}"`);
          return match;
        }
      }
      
      return null;
    }

    findCountryMatch(options, value) {
      const countryVariations = {
        'united states': ['united states', 'usa', 'us', 'america', 'u.s.', 'u.s.a.'],
        'united kingdom': ['united kingdom', 'uk', 'britain', 'great britain', 'u.k.'],
        'canada': ['canada'],
        'india': ['india'],
        'china': ['china', 'peoples republic of china', 'prc'],
        'japan': ['japan'],
        'germany': ['germany', 'deutschland'],
        'france': ['france'],
        'australia': ['australia'],
        'brazil': ['brazil'],
        'mexico': ['mexico']
      };
      
      const valueLower = value.toLowerCase();
      
      for (const [country, variations] of Object.entries(countryVariations)) {
        if (variations.some(variation => valueLower.includes(variation))) {
          const match = options.find(opt => {
            const optText = opt.textContent.toLowerCase();
            return variations.some(variation => optText.includes(variation));
          });
          if (match) {
            console.log(`✅ COUNTRY match found: "${match.textContent.trim()}"`);
            return match;
          }
        }
      }
      
      return null;
    }

    findCountryCodeMatch(options, value) {
      const countryCodeMappings = {
        '+1': ['🇺🇸 +1', '+1', 'united states', 'usa', 'us'],
        '+92': ['🇵🇰 +92', '+92', 'pakistan', 'pk'],
        '+44': ['🇬🇧 +44', '+44', 'united kingdom', 'uk'],
        '+91': ['🇮🇳 +91', '+91', 'india'],
        '+86': ['🇨🇳 +86', '+86', 'china'],
        '+81': ['🇯🇵 +81', '+81', 'japan'],
        '+49': ['🇩🇪 +49', '+49', 'germany'],
        '+33': ['🇫🇷 +33', '+33', 'france'],
        '+61': ['🇦🇺 +61', '+61', 'australia'],
        '+55': ['🇧🇷 +55', '+55', 'brazil']
      };
      
      const valueLower = value.toLowerCase().replace(/[^\w+]/g, '');
      
      for (const [code, variations] of Object.entries(countryCodeMappings)) {
        if (variations.some(variation => valueLower.includes(variation.toLowerCase().replace(/[^\w+]/g, '')))) {
          const match = options.find(opt => {
            const optText = opt.textContent.toLowerCase();
            return variations.some(variation => optText.includes(variation.toLowerCase()));
          });
          if (match) {
            console.log(`✅ COUNTRY CODE match found: "${match.textContent.trim()}"`);
            return match;
          }
        }
      }
      
      return null;
    }

    findRelativeMatch(options, value, relativeType = 'any') {
      console.log(`🔍 Finding relative match for "${value}" (type: ${relativeType})`);
      
      const relativeTerms = {
        'no': ['no', 'none', 'do not have', 'not have', 'don\'t have', 'i do not have'],
        'yes': ['yes', 'have', 'do have', 'i have', 'i do have']
      };
      
      const valueLower = value.toLowerCase();
      let targetAnswer = null;
      
      // Determine if it's yes or no based on the value
      for (const [answer, terms] of Object.entries(relativeTerms)) {
        if (terms.some(term => valueLower.includes(term))) {
          targetAnswer = answer;
          break;
        }
      }
      
      if (!targetAnswer) {
        console.warn(`Could not determine yes/no for relative question: "${value}"`);
        return null;
      }
      
      console.log(`🎯 Looking for "${targetAnswer}" option for ${relativeType} relative`);
      
      // Look for matching options
      const matchingOptions = options.filter(opt => {
        const optText = opt.textContent.toLowerCase();
        return relativeTerms[targetAnswer].some(term => optText.includes(term));
      });
      
      console.log(`Found ${matchingOptions.length} potential matches:`, 
        matchingOptions.map(opt => `"${opt.textContent.trim()}"`));
      
      if (matchingOptions.length > 0) {
        // If we have multiple matches, try to pick the most appropriate one
        let bestMatch = matchingOptions[0];
        
        // For extended relative, prefer options that don't mention "close" or "immediate"
        if (relativeType === 'extended') {
          const extendedMatch = matchingOptions.find(opt => {
            const optText = opt.textContent.toLowerCase();
            return !optText.includes('close') && !optText.includes('immediate');
          });
          if (extendedMatch) bestMatch = extendedMatch;
        }
        
        // For close relative, prefer options that mention "close" or "immediate"
        if (relativeType === 'close') {
          const closeMatch = matchingOptions.find(opt => {
            const optText = opt.textContent.toLowerCase();
            return optText.includes('close') || optText.includes('immediate');
          });
          if (closeMatch) bestMatch = closeMatch;
        }
        
        console.log(`✅ Selected ${relativeType} relative match: "${bestMatch.textContent.trim()}"`);
        return bestMatch;
      }
      
      console.warn(`❌ No ${relativeType} relative match found`);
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
      
      console.log("📄 Looking for resume upload button...");
      
      const uploadButton = await this.findFieldByPurpose('resume');
      
      if (uploadButton && this.resumeFileData) {
        console.log("📄 Found upload button, attempting upload...");
        
        if (uploadButton.tagName === 'BUTTON' || uploadButton.classList.contains('resume_upload_button')) {
          const success = await this.handleResumeUploadButton(uploadButton);
          if (success) {
            uploaded = true;
            results.resume = 'success';
            console.log("✅ Resume uploaded successfully");
          } else {
            results.resume = 'failed';
            console.log("❌ Resume upload failed");
          }
        } else {
          // Fallback to direct file input if found
          const file = this.base64ToFile(
            this.resumeFileData.data,
            this.resumeFileData.name,
            this.resumeFileData.type
          );
          
          if (file) {
            const success = await this.uploadFileToInput(uploadButton, file);
            if (success) {
              uploaded = true;
              results.resume = 'success';
              console.log("✅ Resume uploaded successfully");
            } else {
              results.resume = 'failed';
              console.log("❌ Resume upload failed");
            }
          } else {
            results.resume = 'file_conversion_failed';
            console.log("❌ Failed to convert resume file");
          }
        }
      } else {
        results.resume = 'not_found';
        console.log("❌ Upload button not found or no resume data");
        console.log("   Upload button found:", !!uploadButton);
        console.log("   Resume data available:", !!this.resumeFileData);
      }
      
      return { uploaded, results };
    }

    async uploadFileToInput(input, file) {
      try {
        console.log(`📤 Uploading file "${file.name}" to input field...`);
        
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await new Promise(r => setTimeout(r, 500));
        
        // Clear existing files
        input.value = '';
        
        // Create file list
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        
        // Set files
        input.files = dataTransfer.files;
        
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
          } catch (e) {
            console.warn('Event dispatch failed:', e);
          }
        });
        
        await new Promise(r => setTimeout(r, 2000)); // Wait longer for upload processing
        
        const success = input.files && 
                       input.files.length > 0 && 
                       input.files[0].name === file.name &&
                       input.files[0].size === file.size;
        
        console.log(`${success ? '✅' : '❌'} File upload ${success ? 'successful' : 'failed'} for: ${file.name}`);
        console.log(`   Files count: ${input.files ? input.files.length : 0}`);
        if (input.files && input.files.length > 0) {
          console.log(`   First file: ${input.files[0].name} (${input.files[0].size} bytes)`);
        }
        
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
      
      // Special case for hidden radio buttons - they might be hidden but still functional
      if (element.type === 'radio') {
        return !element.disabled && 
               style.display !== 'none' &&
               !(style.visibility === 'hidden' && rect.width === 0 && rect.height === 0);
      }
      
      return element.offsetParent !== null && 
             !element.disabled && 
             rect.width > 0 && 
             rect.height > 0 &&
             style.visibility !== 'hidden' &&
             style.display !== 'none' &&
             style.opacity !== '0';
    }

    destroy() {
      if (this.observer) {
        this.observer.disconnect();
      }
      if (window.qualcommMessageHandler) {
        chrome.runtime.onMessage.removeListener(window.qualcommMessageHandler);
      }
    }
  }

  // Initialize the Qualcomm form filler
  const qualcommFormFiller = new QualcommFormFiller();
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    qualcommFormFiller.destroy();
  });

  window.qualcommFormFiller = qualcommFormFiller;
  
  console.log("✅ Qualcomm careers form filler initialized and ready");
}