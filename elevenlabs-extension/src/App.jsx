// src/App.jsx - Complete version with Relay support
import React, { useState, useEffect } from 'react';
import './App.css';

const DynamicPopup = () => {
  const [config, setConfig] = useState(null);
  const [currentCompany, setCurrentCompany] = useState(null);
  const [autofillData, setAutofillData] = useState({});
  const [resumeFile, setResumeFile] = useState(null);
  const [coverLetterFile, setCoverLetterFile] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [currentTab, setCurrentTab] = useState(null);
  const [contentScriptStatus, setContentScriptStatus] = useState('checking');
  const [configLoadError, setConfigLoadError] = useState(false);

  useEffect(() => {
    initialize();
  }, []);

  // Auto-fill acknowledgement date when PayPal is detected
  useEffect(() => {
    if (currentCompany?.key === 'paypal') {
      // Auto-fill acknowledgement date with today's date for PayPal
      const today = new Date().toISOString().split('T')[0];
      if (!autofillData.acknowledgementDate) {
        setAutofillData(prev => ({
          ...prev,
          acknowledgementDate: today
        }));
      }
    }
  }, [currentCompany]);

  const initialize = async () => {
    try {
      console.log("🚀 Starting popup initialization...");
      
      // Load configuration
      const configData = await loadConfig();
      if (!configData) {
        setConfigLoadError(true);
        showMessage("Failed to load company configuration", "error");
        return;
      }
      
      setConfig(configData);
      console.log("✅ Config loaded successfully:", {
        companiesCount: Object.keys(configData.companies || {}).length,
        hasQualcomm: !!configData.companies?.qualcomm,
        hasRender: !!configData.companies?.render,
        hasVercel: !!configData.companies?.vercel,
        hasIronclad: !!configData.companies?.ironclad,
        hasCraftdocs: !!configData.companies?.craftdocs,
        hasLinear: !!configData.companies?.linear,
        hasHubstaff: !!configData.companies?.hubstaff,
        hasNovo: !!configData.companies?.novo,
        hasRelay: !!configData.companies?.relay,
        relayConfig: configData.companies?.relay ? {
          name: configData.companies.relay.name,
          domains: configData.companies.relay.domains,
          useCommonFields: configData.companies.relay.useCommonFields,
          ashbyPatterns: configData.companies.relay.ashbyPatterns
        } : 'Not found'
      });

      // Get current tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      setCurrentTab(tabs[0]);
      console.log("📍 Current tab URL:", tabs[0]?.url);

      // Detect current company
      const company = detectCurrentCompany(tabs[0].url, configData);
      setCurrentCompany(company);
      console.log("🏢 Detected company:", company ? {
        key: company.key,
        name: company.name,
        useCommonFields: company.useCommonFields
      } : 'None detected');

      // Load saved data
      await loadSavedData();

      // Check content script status
      if (company && tabs[0]) {
        await checkContentScriptStatus(tabs[0].id);
      }

      console.log("✅ React popup initialized for:", company?.name || 'Universal');
    } catch (error) {
      console.error("❌ Popup initialization failed:", error);
      showMessage("Failed to initialize popup", "error");
      setConfigLoadError(true);
    }
  };

  const loadConfig = async () => {
    try {
      console.log("📋 Attempting to load company-config.json...");
      const configUrl = chrome.runtime.getURL('company-config.json');
      console.log("📍 Config URL:", configUrl);
      
      const response = await fetch(configUrl);
      console.log("📡 Fetch response status:", response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const configData = await response.json();
      console.log("✅ Successfully loaded company-config.json");
      console.log("📊 Config structure:", {
        hasCompanies: !!configData.companies,
        companiesCount: Object.keys(configData.companies || {}).length,
        companyKeys: Object.keys(configData.companies || {}),
        hasCommonQuestions: !!configData.commonQuestions,
        commonQuestionsCount: (configData.commonQuestions || []).length
      });
      
      return configData;
    } catch (error) {
      console.error("❌ Failed to load company-config.json:", error);
      console.error("📍 Error details:", {
        message: error.message,
        stack: error.stack
      });
      
      // Minimal fallback - only basic structure for emergency use
      console.warn("⚠️ Using minimal emergency fallback config");
      return {
        companies: {},
        commonQuestions: [
          {"field": "name", "type": "text", "label": "Full Name", "placeholder": "First and Last Name", "required": true},
          {"field": "email", "type": "email", "label": "Email", "placeholder": "your.email@example.com", "required": true},
          {"field": "resume", "type": "file", "label": "Resume", "accept": ".pdf,.doc,.docx", "required": false}
        ]
      };
    }
  };

  const checkContentScriptStatus = async (tabId) => {
    try {
      console.log("🔍 Checking content script status on tab:", tabId);
      setContentScriptStatus('checking');

      // Try to ping the content script
      const response = await chrome.tabs.sendMessage(tabId, {
        action: 'ping'
      });

      if (response && response.pong) {
        console.log("✅ Content script is ready:", response.type);
        setContentScriptStatus('ready');
        return true;
      } else {
        console.warn("⚠️ Content script responded but no pong");
        setContentScriptStatus('not_ready');
        return false;
      }
    } catch (error) {
      console.warn("❌ Content script not ready:", error.message);
      setContentScriptStatus('not_ready');
      
      // Try to inject the content script manually if needed
      if (currentCompany && shouldInjectContentScript()) {
        await tryInjectContentScript(tabId);
      }
      
      return false;
    }
  };

  const shouldInjectContentScript = () => {
    if (!currentTab || !currentCompany) return false;
    
    const url = currentTab.url.toLowerCase();
    
    // Check if this is a supported site that should have a content script
    const supportedPatterns = [
      'careers.qualcomm.com',
      'qualcomm.com/careers',
      'vercel.com/careers',
      'jobs.ashbyhq.com/replit',
      'jobs.ashbyhq.com/jasper',
      'jobs.ashbyhq.com/snowflake',
      'jobs.ashbyhq.com/elevenlabs',
      'jobs.ashbyhq.com/docker',
      'jobs.ashbyhq.com/kraken',
      'jobs.ashbyhq.com/chainalysis',
      'jobs.ashbyhq.com/openai',
      'jobs.ashbyhq.com/cohere',
      'jobs.ashbyhq.com/ramp',
      'jobs.ashbyhq.com/deel',
      'jobs.ashbyhq.com/render',
      'jobs.ashbyhq.com/ironclad',
      'jobs.ashbyhq.com/ironcladhq',
      'jobs.ashbyhq.com/craftdocs',
      'jobs.ashbyhq.com/mux',
      'jobs.ashbyhq.com/hubstaff',
      'jobs.ashbyhq.com/novo',
      'jobs.ashbyhq.com/relayfi',
      'linear.app/careers',
      'elevenlabs.io/careers',
      'snowflake.com',
      'jobs.snowflake.com',
      'careers.snowflake.com',
      'paypal.eightfold.ai',
      'eightfold.ai'
    ];
    
    return supportedPatterns.some(pattern => url.includes(pattern.toLowerCase()));
  };

  const tryInjectContentScript = async (tabId) => {
    try {
      console.log("🔄 Attempting to inject content script...");
      
      let scriptFile = null;
      const url = currentTab.url.toLowerCase();
      
      // Determine which content script to inject based on URL
      if (url.includes('vercel.com/careers')) {
        scriptFile = 'content-vercel.js';
      } else if (url.includes('careers.qualcomm.com') || url.includes('qualcomm.com/careers')) {
        scriptFile = 'content-qualcomm.js';
      } else if (url.includes('paypal.eightfold.ai') || url.includes('eightfold.ai')) {
        scriptFile = 'content-paypal.js';
      } else if (url.includes('linear.app/careers')) {
        scriptFile = 'content-linear.js';
      } else if (url.includes('jobs.ashbyhq.com/replit')) {
        scriptFile = 'content-replit.js';
      } else if (url.includes('jobs.ashbyhq.com/jasper')) {
        scriptFile = 'content-jasper.js';
      } else if (url.includes('jobs.ashbyhq.com/snowflake')) {
        scriptFile = 'content-snowflakes.js';
      } else if (url.includes('jobs.ashbyhq.com/docker')) {
        scriptFile = 'content-docker.js';
      } else if (url.includes('jobs.ashbyhq.com/kraken')) {
        scriptFile = 'content-kraken.js';
      } else if (url.includes('jobs.ashbyhq.com/chainalysis')) {
        scriptFile = 'content-chainalysis.js';
      } else if (url.includes('jobs.ashbyhq.com/openai')) {
        scriptFile = 'content-openai.js';
      } else if (url.includes('jobs.ashbyhq.com/cohere')) {
        scriptFile = 'content-cohere.js';
      } else if (url.includes('jobs.ashbyhq.com/ramp')) {
        scriptFile = 'content-ramp.js';
      } else if (url.includes('jobs.ashbyhq.com/deel')) {
        scriptFile = 'content-deel.js';
      } else if (url.includes('jobs.ashbyhq.com/render')) {
        scriptFile = 'content-render.js';
      } else if (url.includes('jobs.ashbyhq.com/ironclad') || url.includes('jobs.ashbyhq.com/ironcladhq')) {
        scriptFile = 'content-ironclad.js';
      } else if (url.includes('jobs.ashbyhq.com/craftdocs')) {
        scriptFile = 'content-craftdocs.js';
      } else if (url.includes('jobs.ashbyhq.com/mux')) {
        scriptFile = 'content-mux.js';
      } else if (url.includes('jobs.ashbyhq.com/hubstaff')) {
        scriptFile = 'content-hubstaff.js';
      } else if (url.includes('jobs.ashbyhq.com/novo')) {
        scriptFile = 'content-novo.js';
      } else if (url.includes('jobs.ashbyhq.com/relayfi')) {
        scriptFile = 'content-relay.js';
      } else if (url.includes('jobs.ashbyhq.com/elevenlabs')) {
        scriptFile = 'content-ashby-elevenlabs.js';
      } else if (url.includes('elevenlabs.io')) {
        scriptFile = 'content-elevenlabs.js';
      } else if (url.includes('snowflake.com') || url.includes('jobs.snowflake.com') || url.includes('careers.snowflake.com')) {
        scriptFile = 'content-snowflakes.js';
      }
      
      if (scriptFile) {
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: [scriptFile]
        });
        
        console.log(`✅ Injected ${scriptFile}`);
        
        // Wait a bit for the script to initialize
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Check again
        const isReady = await checkContentScriptStatus(tabId);
        if (isReady) {
          showMessage("Content script loaded successfully!", "success");
        }
      }
    } catch (error) {
      console.error("❌ Failed to inject content script:", error);
      setContentScriptStatus('injection_failed');
    }
  };

  const detectCurrentCompany = (currentUrl, configData) => {
    if (!currentUrl || !configData?.companies) {
      console.log("❌ No URL or config data provided");
      console.log("DEBUG - currentUrl:", currentUrl);
      console.log("DEBUG - configData:", configData);
      return null;
    }

    const url = currentUrl.toLowerCase();
    console.log("🔍 Trying to detect company for URL:", url);
    console.log("📋 Available companies in config:", Object.keys(configData.companies));
    
    // SPECIFIC DEBUG FOR RELAY
    if (url.includes('jobs.ashbyhq.com/relayfi')) {
      console.log("🔍 RELAY DEBUG: This is a Relay URL!");
      console.log("🔍 RELAY DEBUG: Looking for 'relay' in config...");
      console.log("🔍 RELAY DEBUG: configData.companies.relay exists?", !!configData.companies.relay);
      
      if (configData.companies.relay) {
        console.log("🔍 RELAY DEBUG: Found Relay config:", configData.companies.relay);
        console.log("🔍 RELAY DEBUG: Relay ashbyPatterns:", configData.companies.relay.ashbyPatterns);
      } else {
        console.log("❌ RELAY DEBUG: Relay NOT found in config!");
        console.log("❌ RELAY DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR NOVO
    if (url.includes('jobs.ashbyhq.com/novo')) {
      console.log("🔍 NOVO DEBUG: This is a Novo URL!");
      console.log("🔍 NOVO DEBUG: Looking for 'novo' in config...");
      console.log("🔍 NOVO DEBUG: configData.companies.novo exists?", !!configData.companies.novo);
      
      if (configData.companies.novo) {
        console.log("🔍 NOVO DEBUG: Found Novo config:", configData.companies.novo);
        console.log("🔍 NOVO DEBUG: Novo ashbyPatterns:", configData.companies.novo.ashbyPatterns);
      } else {
        console.log("❌ NOVO DEBUG: Novo NOT found in config!");
        console.log("❌ NOVO DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR HUBSTAFF
    if (url.includes('jobs.ashbyhq.com/hubstaff')) {
      console.log("🔍 HUBSTAFF DEBUG: This is a Hubstaff URL!");
      console.log("🔍 HUBSTAFF DEBUG: Looking for 'hubstaff' in config...");
      console.log("🔍 HUBSTAFF DEBUG: configData.companies.hubstaff exists?", !!configData.companies.hubstaff);
      
      if (configData.companies.hubstaff) {
        console.log("🔍 HUBSTAFF DEBUG: Found Hubstaff config:", configData.companies.hubstaff);
        console.log("🔍 HUBSTAFF DEBUG: Hubstaff ashbyPatterns:", configData.companies.hubstaff.ashbyPatterns);
      } else {
        console.log("❌ HUBSTAFF DEBUG: Hubstaff NOT found in config!");
        console.log("❌ HUBSTAFF DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR LINEAR
    if (url.includes('linear.app/careers')) {
      console.log("🔍 LINEAR DEBUG: This is a Linear URL!");
      console.log("🔍 LINEAR DEBUG: Looking for 'linear' in config...");
      console.log("🔍 LINEAR DEBUG: configData.companies.linear exists?", !!configData.companies.linear);
      
      if (configData.companies.linear) {
        console.log("🔍 LINEAR DEBUG: Found Linear config:", configData.companies.linear);
        console.log("🔍 LINEAR DEBUG: Linear ashbyPatterns:", configData.companies.linear.ashbyPatterns);
      } else {
        console.log("❌ LINEAR DEBUG: Linear NOT found in config!");
        console.log("❌ LINEAR DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR CRAFTDOCS
    if (url.includes('jobs.ashbyhq.com/craftdocs')) {
      console.log("🔍 CRAFTDOCS DEBUG: This is a CraftDocs URL!");
      console.log("🔍 CRAFTDOCS DEBUG: Looking for 'craftdocs' in config...");
      console.log("🔍 CRAFTDOCS DEBUG: configData.companies.craftdocs exists?", !!configData.companies.craftdocs);
      
      if (configData.companies.craftdocs) {
        console.log("🔍 CRAFTDOCS DEBUG: Found CraftDocs config:", configData.companies.craftdocs);
        console.log("🔍 CRAFTDOCS DEBUG: CraftDocs ashbyPatterns:", configData.companies.craftdocs.ashbyPatterns);
      } else {
        console.log("❌ CRAFTDOCS DEBUG: CraftDocs NOT found in config!");
        console.log("❌ CRAFTDOCS DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR IRONCLAD
    if (url.includes('jobs.ashbyhq.com/ironclad') || url.includes('jobs.ashbyhq.com/ironcladhq')) {
      console.log("🔍 IRONCLAD DEBUG: This is an Ironclad URL!");
      console.log("🔍 IRONCLAD DEBUG: Looking for 'ironclad' in config...");
      console.log("🔍 IRONCLAD DEBUG: configData.companies.ironclad exists?", !!configData.companies.ironclad);
      
      if (configData.companies.ironclad) {
        console.log("🔍 IRONCLAD DEBUG: Found Ironclad config:", configData.companies.ironclad);
        console.log("🔍 IRONCLAD DEBUG: Ironclad ashbyPatterns:", configData.companies.ironclad.ashbyPatterns);
      } else {
        console.log("❌ IRONCLAD DEBUG: Ironclad NOT found in config!");
        console.log("❌ IRONCLAD DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR VERCEL
    if (url.includes('vercel.com/careers')) {
      console.log("🔍 VERCEL DEBUG: This is a Vercel URL!");
      console.log("🔍 VERCEL DEBUG: Looking for 'vercel' in config...");
      console.log("🔍 VERCEL DEBUG: configData.companies.vercel exists?", !!configData.companies.vercel);
      
      if (configData.companies.vercel) {
        console.log("🔍 VERCEL DEBUG: Found Vercel config:", configData.companies.vercel);
        console.log("🔍 VERCEL DEBUG: Vercel domains:", configData.companies.vercel.domains);
      } else {
        console.log("❌ VERCEL DEBUG: Vercel NOT found in config!");
        console.log("❌ VERCEL DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR QUALCOMM
    if (url.includes('careers.qualcomm.com') || url.includes('qualcomm.com')) {
      console.log("🔍 QUALCOMM DEBUG: This is a Qualcomm URL!");
      console.log("🔍 QUALCOMM DEBUG: Looking for 'qualcomm' in config...");
      console.log("🔍 QUALCOMM DEBUG: configData.companies.qualcomm exists?", !!configData.companies.qualcomm);
      
      if (configData.companies.qualcomm) {
        console.log("🔍 QUALCOMM DEBUG: Found Qualcomm config:", configData.companies.qualcomm);
        console.log("🔍 QUALCOMM DEBUG: Qualcomm domains:", configData.companies.qualcomm.domains);
      } else {
        console.log("❌ QUALCOMM DEBUG: Qualcomm NOT found in config!");
        console.log("❌ QUALCOMM DEBUG: Available companies:", Object.keys(configData.companies));
      }
    }
    
    // SPECIFIC DEBUG FOR RENDER
    if (url.includes('jobs.ashbyhq.com/render')) {
      console.log("🔍 RENDER DEBUG: This is a Render URL!");
      console.log("🔍 RENDER DEBUG: Looking for 'render' in config...");
      console.log("🔍 RENDER DEBUG: configData.companies.render exists?", !!configData.companies.render);
      
      if (configData.companies.render) {
        console.log("🔍 RENDER DEBUG: Found Render config:", configData.companies.render);
      } else {
        console.log("❌ RENDER DEBUG: Render NOT found in config!");
      }
    }
    
    // Find matching company by domain OR patterns
    for (const [companyKey, companyData] of Object.entries(configData.companies)) {
      console.log(`🔍 Checking company: ${companyKey} (${companyData.name})`);
      
      // Check regular domains first
      if (companyData.domains && companyData.domains.length > 0) {
        console.log(`  📍 Checking domains:`, companyData.domains);
        for (const domain of companyData.domains) {
          console.log(`    🔍 Testing domain: "${domain}" against URL: "${url}"`);
          if (url.includes(domain.toLowerCase())) {
            console.log(`🎯 Detected ${companyData.name} by domain match: ${domain}`);
            return {
              key: companyKey,
              ...companyData
            };
          }
        }
      }
      
      // Check URL patterns for companies like Qualcomm and Vercel
      if (companyData.urlPatterns && companyData.urlPatterns.length > 0) {
        console.log(`  🔗 Checking URL patterns:`, companyData.urlPatterns);
        for (const pattern of companyData.urlPatterns) {
          // Remove wildcards and check if URL includes the pattern
          const cleanPattern = pattern.replace(/\*/g, '').toLowerCase();
          console.log(`    🔍 Testing pattern: "${cleanPattern}" against URL: "${url}"`);
          if (url.includes(cleanPattern)) {
            console.log(`🎯 Detected ${companyData.name} by URL pattern: ${pattern}`);
            return {
              key: companyKey,
              ...companyData
            };
          }
        }
      }
      
      // Check Ashby patterns for companies hosted on Ashby
      if (companyData.ashbyPatterns && companyData.ashbyPatterns.length > 0) {
        console.log(`  🔧 Checking Ashby patterns:`, companyData.ashbyPatterns);
        for (const pattern of companyData.ashbyPatterns) {
          if (url.includes(pattern.toLowerCase())) {
            console.log(`🎯 Detected ${companyData.name} by Ashby pattern: ${pattern}`);
            return {
              key: companyKey,
              ...companyData
            };
          }
        }
      }
      
      // Check Eightfold patterns for companies hosted on Eightfold AI (like PayPal)
      if (companyData.eightfoldPatterns && companyData.eightfoldPatterns.length > 0) {
        console.log(`  🚀 Checking Eightfold patterns:`, companyData.eightfoldPatterns);
        for (const pattern of companyData.eightfoldPatterns) {
          if (url.includes(pattern.toLowerCase())) {
            console.log(`🎯 Detected ${companyData.name} by Eightfold pattern: ${pattern}`);
            return {
              key: companyKey,
              ...companyData
            };
          }
        }
      }
    }
    
    // Check if it's a potential job application page
    const jobKeywords = ['job', 'career', 'application', 'apply', 'hiring'];
    const isJobPage = jobKeywords.some(keyword => 
      url.includes(keyword) || 
      currentTab?.title?.toLowerCase().includes(keyword)
    );
    
    if (isJobPage) {
      console.log("🎯 Detected generic job application page");
      return {
        key: 'universal',
        name: 'Job Application',
        domains: [],
        useCommonFields: true,
        specificQuestions: []
      };
    }
    
    console.log("❌ No company detected for URL:", currentUrl);
    return null;
  };

  const loadSavedData = async () => {
    return new Promise((resolve) => {
      chrome.storage.local.get(['autofillData', 'resumeFileData', 'coverLetterFileData'], (result) => {
        setAutofillData(result.autofillData || {});
        setResumeFile(result.resumeFileData || null);
        setCoverLetterFile(result.coverLetterFileData || null);
        
        console.log("📊 Loaded saved data:", {
          hasAutofillData: !!result.autofillData,
          hasResume: !!result.resumeFileData,
          hasCoverLetter: !!result.coverLetterFileData
        });
        
        resolve();
      });
    });
  };

  const getQuestionsForCurrentSite = () => {
    if (!currentCompany || !config) return [];

    let allQuestions = [];

    // Check if company uses common fields or has its own complete set
    if (currentCompany.useCommonFields !== false) {
      // Companies that use common + specific fields (like ElevenLabs)
      console.log("Using common fields + company-specific fields for:", currentCompany.name);
      
      // Add common questions first
      if (config.commonQuestions) {
        allQuestions = allQuestions.concat(config.commonQuestions);
      }

      // Add company-specific questions (avoiding duplicates)
      if (currentCompany.specificQuestions) {
        const commonFieldNames = config.commonQuestions?.map(q => q.field) || [];
        const uniqueSpecificQuestions = currentCompany.specificQuestions.filter(
          q => !commonFieldNames.includes(q.field)
        );
        allQuestions = allQuestions.concat(uniqueSpecificQuestions);
      }
    } else {
      // Companies that have complete field sets (PayPal, Qualcomm, Jasper, Render, Vercel, Ironclad, CraftDocs, Linear, Hubstaff, Novo, Relay, etc.)
      console.log("Using company-specific fields only for:", currentCompany.name);
      
      // Only use company-specific questions (no common fields)
      if (currentCompany.specificQuestions) {
        allQuestions = currentCompany.specificQuestions;
      }
    }

    console.log("Final questions for", currentCompany.name, ":", allQuestions.map(q => q.field));
    
    return allQuestions;
  };

  const handleInputChange = (field, value) => {
    setAutofillData(prev => ({
      ...prev,
      [field]: value
    }));

    // Handle dependent fields
    if (field === 'howDidYouHear') {
      // Show/hide the "other" field based on selection
      const otherField = document.querySelector('[data-field="howDidYouHearOther"]');
      if (otherField) {
        otherField.style.display = value === 'Other' ? 'block' : 'none';
        if (value !== 'Other') {
          setAutofillData(prev => ({
            ...prev,
            howDidYouHearOther: ''
          }));
        }
      }
    }

    // Handle pronouns dependent field for Ironclad
    if (field === 'pronouns') {
      const otherField = document.querySelector('[data-field="pronounsOther"]');
      if (otherField) {
        otherField.style.display = value === 'Other (list below)' ? 'block' : 'none';
        if (value !== 'Other (list below)') {
          setAutofillData(prev => ({
            ...prev,
            pronounsOther: ''
          }));
        }
      }
    }
    
    // Auto-fill acknowledgementDate with today's date if it's empty and we're clearing it
    if (field === 'acknowledgementDate' && !value && currentCompany?.key === 'paypal') {
      const today = new Date().toISOString().split('T')[0];
      setAutofillData(prev => ({
        ...prev,
        acknowledgementDate: today
      }));
    }
  };

  const handleCheckboxGroupChange = (field, optionValue, isChecked) => {
    setAutofillData(prev => {
      const currentValues = prev[field] || [];
      let newValues;
      
      if (isChecked) {
        // Add the value if it's not already there
        newValues = currentValues.includes(optionValue) 
          ? currentValues 
          : [...currentValues, optionValue];
      } else {
        // Remove the value
        newValues = currentValues.filter(val => val !== optionValue);
      }
      
      return {
        ...prev,
        [field]: newValues
      };
    });
  };

  const handleFileChange = async (field, file) => {
    if (!file) return;

    const fileData = await fileToBase64(file, field);
    
    if (field === 'resume' || field === 'autofillResume') {
      setResumeFile(fileData);
    } else if (field === 'coverLetter') {
      setCoverLetterFile(fileData);
    }
  };

  const fileToBase64 = (file, type) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const fileData = {
          data: reader.result,
          name: file.name,
          type: file.type,
          size: file.size,
          uploadTimestamp: Date.now(),
          uniqueId: `${type}_${Date.now()}_${Math.random().toString(36).substring(7)}`,
          version: '1.0'
        };
        resolve(fileData);
      };
      reader.readAsDataURL(file);
    });
  };

  const saveData = async () => {
    try {
      const storageData = {
        autofillData: autofillData
      };

      if (resumeFile) {
        storageData.resumeFileData = resumeFile;
      }

      if (coverLetterFile) {
        storageData.coverLetterFileData = coverLetterFile;
      }

      await new Promise((resolve) => {
        chrome.storage.local.set(storageData, resolve);
      });

      showMessage('Information saved successfully!', 'success');
    } catch (error) {
      console.error('Save error:', error);
      showMessage('Failed to save information', 'error');
    }
  };

  const fillApplication = async () => {
    if (!currentTab) {
      showMessage('No active tab found', 'error');
      return;
    }

    // Check if content script is ready
    if (contentScriptStatus !== 'ready') {
      showMessage('Checking content script...', 'loading');
      const isReady = await checkContentScriptStatus(currentTab.id);
      
      if (!isReady) {
        showMessage('Content script not ready. Please refresh the page and try again.', 'error');
        return;
      }
    }

    try {
      showMessage('Filling application...', 'loading');

      // Save current form data first
      await saveData();

      // Send fill command to content script with retry logic
      const response = await sendMessageWithRetry(currentTab.id, {
        action: 'fillForm',
        data: autofillData,
        includeFileUpload: true
      });

      if (response?.success) {
        showMessage(`Application filled! (${response.filledCount} fields)`, 'success');
      } else if (response?.skip) {
        showMessage('This page is not supported for autofill', 'error');
      } else {
        showMessage(response?.error || 'Fill failed', 'error');
      }

    } catch (error) {
      console.error('Fill error:', error);
      
      if (error.message.includes('Could not establish connection')) {
        showMessage('Content script not loaded. Please refresh the page and try again.', 'error');
        setContentScriptStatus('not_ready');
      } else {
        showMessage('Failed to fill application', 'error');
      }
    }
  };

  const sendMessageWithRetry = async (tabId, message, maxRetries = 3) => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        console.log(`📤 Attempt ${i + 1}: Sending message to tab ${tabId}:`, message.action);
        
        const response = await chrome.tabs.sendMessage(tabId, message);
        console.log("📬 Response received:", response);
        
        return response;
      } catch (error) {
        console.warn(`❌ Attempt ${i + 1} failed:`, error.message);
        
        if (i === maxRetries - 1) {
          throw error; // Re-throw on final attempt
        }
        
        // Wait before retry and check content script status
        await new Promise(resolve => setTimeout(resolve, 1000));
        await checkContentScriptStatus(tabId);
      }
    }
  };

  const refreshContentScript = async () => {
    if (!currentTab) return;
    
    showMessage('Refreshing content script...', 'loading');
    setContentScriptStatus('checking');
    
    try {
      // Force refresh the page to reload content scripts
      await chrome.tabs.reload(currentTab.id);
      
      // Wait for page to load
      setTimeout(async () => {
        await checkContentScriptStatus(currentTab.id);
        showMessage('Page refreshed. Content script should be ready.', 'success');
      }, 3000);
      
    } catch (error) {
      console.error('❌ Failed to refresh:', error);
      showMessage('Failed to refresh page', 'error');
    }
  };

  const showMessage = (text, type) => {
    setMessage(text);
    setMessageType(type);
    
    if (type !== 'loading') {
      setTimeout(() => {
        setMessage('');
        setMessageType('');
      }, 3000);
    }
  };

  const renderField = (question) => {
    const value = autofillData[question.field] || '';

    // Auto-fill acknowledgementDate with today's date if empty and it's PayPal
    if (question.field === 'acknowledgementDate' && !value && currentCompany?.key === 'paypal') {
      const today = new Date().toISOString().split('T')[0];
      setAutofillData(prev => ({
        ...prev,
        acknowledgementDate: today
      }));
    }

    const fieldProps = {
      id: question.field,
      name: question.field,
      value: question.field === 'acknowledgementDate' && !value && currentCompany?.key === 'paypal' ? 
             new Date().toISOString().split('T')[0] : value,
      placeholder: question.placeholder || '',
      required: question.required || false,
      onChange: (e) => handleInputChange(question.field, e.target.value)
    };

    switch (question.type) {
      case 'text':
      case 'email':
      case 'url':
      case 'tel':
        return (
          <input
            type={question.type}
            className="form-input"
            {...fieldProps}
          />
        );

      case 'date':
        return (
          <input
            type="date"
            className="form-input date-picker"
            {...fieldProps}
            min={new Date().toISOString().split('T')[0]} // Today's date as minimum
            // Auto-set to today if acknowledgementDate field for PayPal
            defaultValue={question.field === 'acknowledgementDate' && currentCompany?.key === 'paypal' ? 
                          new Date().toISOString().split('T')[0] : undefined}
          />
        );

      case 'textarea':
        return (
          <textarea
            className="form-textarea"
            rows={question.field === 'aiExperience' ? 6 : 
                  question.field === 'coverLetter' ? 5 : 4} // More rows for AI experience and cover letter fields
            {...fieldProps}
          />
        );

      case 'select':
        return (
          <select
            className="form-select"
            {...fieldProps}
          >
            <option value="">Select an option...</option>
            {question.options?.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        );

      case 'radio':
        return (
          <div className="radio-group">
            {question.options?.map(option => (
              <div key={option.value} className="radio-option">
                <input
                  type="radio"
                  id={`${question.field}_${option.value}`}
                  name={question.field}
                  value={option.value}
                  checked={value === option.value}
                  onChange={(e) => handleInputChange(question.field, e.target.value)}
                />
                <label htmlFor={`${question.field}_${option.value}`}>
                  {option.label}
                </label>
              </div>
            ))}
          </div>
        );

      case 'checkbox-group':
        const selectedValues = autofillData[question.field] || [];
        return (
          <div className="checkbox-group">
            {question.options?.map(option => (
              <div key={option.value} className="checkbox-option">
                <input
                  type="checkbox"
                  id={`${question.field}_${option.value}`}
                  name={question.field}
                  value={option.value}
                  checked={selectedValues.includes(option.value)}
                  onChange={(e) => handleCheckboxGroupChange(question.field, option.value, e.target.checked)}
                />
                <label htmlFor={`${question.field}_${option.value}`}>
                  {option.label}
                </label>
              </div>
            ))}
            {selectedValues.length > 0 && (
              <div className="selected-values" style={{
                fontSize: '12px',
                color: '#666',
                marginTop: '8px',
                padding: '8px',
                backgroundColor: '#f8f9fa',
                borderRadius: '4px'
              }}>
                Selected: {selectedValues.join(', ')}
              </div>
            )}
          </div>
        );

      case 'file':
        // Handle both regular resume and autofillResume fields
        const currentFile = (question.field === 'resume' || question.field === 'autofillResume') ? resumeFile : coverLetterFile;
        
        return (
          <div className="file-input-container">
            <input
              type="file"
              className="form-file-input"
              accept={question.accept || ''}
              onChange={(e) => handleFileChange(question.field, e.target.files[0])}
            />
            <div className="file-label">
              {currentFile ? currentFile.name : 'Choose file or drag and drop'}
            </div>
            {question.field === 'autofillResume' && (
              <div className="file-help-text">
                📄 Upload your resume to autofill key application fields
              </div>
            )}
            {question.accept === '.pdf' && (
              <div className="file-help-text" style={{fontSize: '11px', color: '#666'}}>
                📋 PDF files only, max 3.5MB
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  const getContentScriptStatusInfo = () => {
    switch (contentScriptStatus) {
      case 'ready':
        return { icon: '✅', text: 'Content script ready', color: '#10b981' };
      case 'checking':
        return { icon: '🔍', text: 'Checking content script...', color: '#f59e0b' };
      case 'not_ready':
        return { icon: '⚠️', text: 'Content script not loaded', color: '#ef4444' };
      case 'injection_failed':
        return { icon: '❌', text: 'Failed to load content script', color: '#ef4444' };
      default:
        return { icon: '❓', text: 'Unknown status', color: '#6b7280' };
    }
  };

  // Show loading state while config is loading
  if (!config && !configLoadError) {
    return <div className="loading">Loading configuration...</div>;
  }

  // Show error state if config failed to load
  if (configLoadError) {
    return (
      <div className="popup-container">
        <div className="no-job-page">
          <h3>⚠️ Configuration Error</h3>
          <p>Failed to load company configuration. Please try refreshing the extension.</p>
          <button 
            onClick={() => window.location.reload()} 
            style={{
              padding: '8px 16px',
              background: '#667eea',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              marginTop: '16px'
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const questions = getQuestionsForCurrentSite();
  const statusInfo = getContentScriptStatusInfo();

  if (!currentCompany) {
    return (
      <div className="popup-container">
        <div className="no-job-page">
          <h3>🔍 No Job Application Detected</h3>
          <p>Navigate to a job application page to use the autofill feature.</p>
          <p><strong>Supported sites:</strong></p>
          <ul>
            {config?.companies && Object.values(config.companies).map(company => (
              <li key={company.name}>
                {company.name} ({company.domains?.join(', ') || 'No domains'})
                {company.ashbyPatterns && (
                  <span> • Ashby Platform</span>
                )}
                {company.eightfoldPatterns && (
                  <span> • Eightfold AI Platform</span>
                )}
                {company.urlPatterns && (
                  <span> • Custom Platform</span>
                )}
              </li>
            ))}
            <li>Other job application pages</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="popup-container">
      {message && (
        <div className={`message ${messageType}`}>
          {message}
        </div>
      )}

      <div className={`company-header ${
        currentCompany.key === 'qualcomm' ? 'qualcomm-header' : 
        currentCompany.key === 'paypal' ? 'paypal-header' : 
        currentCompany.key === 'deel' ? 'deel-header' : 
        currentCompany.key === 'render' ? 'render-header' :
        currentCompany.key === 'vercel' ? 'vercel-header' : 
        currentCompany.key === 'ironclad' ? 'ironclad-header' :
        currentCompany.key === 'craftdocs' ? 'craftdocs-header' :
        currentCompany.key === 'linear' ? 'linear-header' :
        currentCompany.key === 'hubstaff' ? 'hubstaff-header' :
        currentCompany.key === 'novo' ? 'novo-header' :
        currentCompany.key === 'relay' ? 'relay-header' : ''
      }`}>
        <h3>🎯 {currentCompany.name} Application</h3>
        <p>Fill out your application with saved information</p>
        {currentCompany.key === 'relay' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            💰 Relay Platform • Smart resume strategy with Canadian work authorization
          </p>
        )}
        {currentCompany.key === 'novo' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            💰 Novo Platform • Smart resume strategy with dual file upload handling
          </p>
        )}
        {currentCompany.key === 'hubstaff' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            ⏱️ Hubstaff Platform • Smart resume strategy with time tracking focus
          </p>
        )}
        {currentCompany.key === 'linear' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            📐 Linear Platform • Smart resume strategy with custom button groups
          </p>
        )}
        {currentCompany.key === 'craftdocs' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            📝 CraftDocs Platform • Smart resume strategy with GDPR compliance
          </p>
        )}
        {currentCompany.key === 'ironclad' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            ⚖️ Ironclad Platform • Smart resume strategy with dependent fields
          </p>
        )}
        {currentCompany.key === 'vercel' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            ▲ Vercel Platform • Dynamic forms with checkbox groups
          </p>
        )}
        {currentCompany.key === 'qualcomm' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            🔧 Custom Platform • Dropdown + text field strategy
          </p>
        )}
        {currentCompany.key === 'render' && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            🎨 Render Platform • Smart resume strategy with dual file inputs
          </p>
        )}
        {currentCompany.ashbyPatterns && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            📋 Ashby Platform 
            {(currentCompany.key === 'openai' || currentCompany.key === 'cohere' || currentCompany.key === 'ramp' || currentCompany.key === 'deel' || currentCompany.key === 'render' || currentCompany.key === 'ironclad' || currentCompany.key === 'craftdocs' || currentCompany.key === 'linear' || currentCompany.key === 'hubstaff' || currentCompany.key === 'novo' || currentCompany.key === 'relay') ? ' • Smart resume strategy' : ' • Resume-first strategy'}
          </p>
        )}
        {currentCompany.eightfoldPatterns && (
          <p style={{fontSize: '12px', opacity: 0.8}}>
            🚀 Eightfold AI Platform • Custom component strategy
          </p>
        )}
        
        {/* Content Script Status */}
        <div className="content-script-status" style={{
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px', 
          fontSize: '12px', 
          marginTop: '8px',
          padding: '6px 8px',
          backgroundColor: 'rgba(255,255,255,0.1)',
          borderRadius: '4px'
        }}>
          <span>{statusInfo.icon}</span>
          <span style={{color: statusInfo.color}}>{statusInfo.text}</span>
          {contentScriptStatus !== 'ready' && (
            <button 
              onClick={refreshContentScript}
              style={{
                marginLeft: 'auto',
                padding: '2px 6px',
                fontSize: '10px',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '3px',
                background: 'transparent',
                color: 'white',
                cursor: 'pointer'
              }}
            >
              Refresh
            </button>
          )}
        </div>
      </div>

      <form className="autofill-form" onSubmit={(e) => e.preventDefault()}>
        {questions.map(question => (
          <div 
            key={question.field} 
            className="field-container"
            data-field={question.field}
            style={{
              display: question.dependsOn && 
                      autofillData[question.dependsOn] !== question.showWhen ? 
                      'none' : 'block'
            }}
          >
            <label>
              {question.label}
              {question.required && <span className="required">*</span>}
              {/* Helper text for specific fields */}
              {question.field === 'acknowledgementDate' && currentCompany?.key === 'paypal' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#0070ba',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📅 Today's date will be automatically filled
                </span>
              )}
              {(question.field === 'firstName' || question.field === 'lastName') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📝 Will be auto-filled from your full name
                </span>
              )}
              {currentCompany?.key === 'qualcomm' && (question.field === 'race' || question.field === 'veteranStatus' || question.field === 'disabilityStatus') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📋 Will be filled using Qualcomm's custom dropdown system
                </span>
              )}
              {currentCompany?.key === 'vercel' && question.type === 'checkbox-group' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  ☑️ Select all that apply - multiple choices allowed
                </span>
              )}
              {currentCompany?.key === 'vercel' && question.field.includes('Url') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  🔗 Enter just the username/path, not the full URL
                </span>
              )}
              {currentCompany?.key === 'ironclad' && question.field === 'pronouns' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  👤 Select from dropdown options, or choose "Other" to specify
                </span>
              )}
              {currentCompany?.key === 'ironclad' && question.field === 'portfolioPassword' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  🔒 Leave blank if your portfolio is not password protected
                </span>
              )}
              {currentCompany?.key === 'craftdocs' && question.field === 'gdprConsent' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  🔒 Required for GDPR compliance - select "Yes" to proceed with application
                </span>
              )}
              {currentCompany?.key === 'linear' && question.field === 'usTimezone' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  🌍 Will be filled using Linear's custom button groups
                </span>
              )}
              {currentCompany?.key === 'linear' && question.field === 'coverLetter' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  ✍️ This will be filled into the "Tell us why you want to join our team" field
                </span>
              )}
              {currentCompany?.key === 'hubstaff' && question.field === 'location' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📍 Enter your current city/country for remote work setup
                </span>
              )}
              {currentCompany?.key === 'novo' && (question.field === 'resume' || question.field === 'autofillResume') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  💰 Resume will be uploaded to the main "Resume" field (not autofill field)
                </span>
              )}
              {currentCompany?.key === 'novo' && (question.field === 'noticePeriod' || question.field === 'noticePeriodNegotiable' || question.field === 'workAuthorized' || question.field === 'visaSponsorship') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📋 Will be filled using Novo's custom button system
                </span>
              )}
              {currentCompany?.key === 'relay' && (question.field === 'resume' || question.field === 'autofillResume') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  📄 Resume will be uploaded to the main "Resume" field (not autofill field)
                </span>
              )}
              {currentCompany?.key === 'relay' && (question.field === 'workAuthorizedCanada' || question.field === 'visaSponsorshipCanada' || question.field === 'officeAttendance') && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  🇨🇦 Will be filled using Relay's custom button system (Canadian work authorization)
                </span>
              )}
              {currentCompany?.key === 'relay' && question.field === 'howDidYouHear' && (
                <span className="field-hint" style={{
                  fontSize: '11px',
                  color: '#666',
                  fontWeight: 'normal',
                  display: 'block',
                  marginTop: '4px'
                }}>
                  💡 Will be filled into Relay's combobox input with autocomplete
                </span>
              )}
            </label>
            {renderField(question)}
          </div>
        ))}

        <div className="action-buttons">
          <button 
            type="button" 
            className="btn btn-secondary"
            onClick={saveData}
          >
            Save Information
          </button>
          <button 
            type="button" 
            className="btn btn-primary"
            onClick={fillApplication}
            disabled={contentScriptStatus === 'checking'}
          >
            {contentScriptStatus === 'checking' ? 'Checking...' : 'Fill Application'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DynamicPopup;