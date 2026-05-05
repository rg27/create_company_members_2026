const SELECTORS = {
  stakeholderType: "stake-holder-type",
  naturalForm: "natural-person-form",
  legalForm: "legal-person-form",
  sharesContainer: "shares-container",
  submitButton: "submit_button_id",
  typeError: "type-error",
  popup: "popup",
  popupTitle: "popupTitle",
};

let state = {
  application_id: null,
  account_id: null,
  current_user_id: null,
  isSubmitting: false
};

let selectedRoles = [];

// --- POPUP SYSTEM ---
function showPopup(type = "error", customMessage = "") {
  const popup = document.getElementById(SELECTORS.popup);
  const icon = document.getElementById("modal-icon");
  const title = document.getElementById(SELECTORS.popupTitle);
  popup.classList.remove("hidden");
  
  if (type === "success") {
    icon.innerHTML = "✓";
    icon.className = "mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 text-green-600";
    title.textContent = customMessage || "Successfully created a company member!";
  } else {
    icon.innerHTML = "!";
    icon.className = "mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 text-red-600";
    title.textContent = customMessage || "Internal server error.";
  }
}

function hidePopup() {
  const popup = document.getElementById(SELECTORS.popup);
  const titleText = document.getElementById(SELECTORS.popupTitle).textContent;
  popup.classList.add("hidden");
  
  if (titleText.includes("Successfully")) {
    ZOHO.CRM.UI.Popup.close();
  }
  document.getElementById(SELECTORS.popupTitle).innerHTML = "";
}

// --- FORM UTILITIES ---
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(String(email).toLowerCase());
}

function formatNumber(value) {
  if (!value) return "";
  const cleanValue = value.replace(/,/g, "").replace(/\D/g, "");
  return cleanValue.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function handleShareInputFormatting() {
  document.querySelectorAll(".share-input").forEach(input => {
    input.addEventListener("input", (e) => {
      const cursorPosition = e.target.selectionStart;
      const originalLength = e.target.value.length;
      e.target.value = formatNumber(e.target.value);
      const newLength = e.target.value.length;
      e.target.setSelectionRange(cursorPosition + (newLength - originalLength), cursorPosition + (newLength - originalLength));
    });
  });
}

function getRoleSelectors() {
  const type = document.getElementById(SELECTORS.stakeholderType).value;
  const isLegal = type === "Legal Person";
  return {
    input: document.getElementById(isLegal ? "legal-role-input" : "role-input"),
    optionsList: document.getElementById(isLegal ? "legal-options-list" : "options-list"),
    selectedContainer: document.getElementById(isLegal ? "legal-selected-options" : "selected-options"),
    hiddenInput: document.getElementById(isLegal ? "legal-role-values" : "role-values"),
  };
}

function toggleForms() {
  const type = document.getElementById(SELECTORS.stakeholderType).value;
  const isNatural = type === "Natural Person";
  document.getElementById(SELECTORS.naturalForm).style.display = isNatural ? "block" : "none";
  document.getElementById(SELECTORS.legalForm).style.display = isNatural ? "none" : "block";
  
  const submitBtn = document.getElementById(SELECTORS.submitButton);
  if (type) {
    submitBtn.classList.remove("hidden");
    document.querySelectorAll('[id$="-error"]').forEach(el => el.classList.add("hidden"));
  }
  selectedRoles = [];
  updateSelectedRolesUI([]);
}

function updateSelectedRolesUI(presetRoles = selectedRoles) {
  const { selectedContainer, hiddenInput } = getRoleSelectors();
  if (!selectedContainer) return;
  selectedContainer.innerHTML = "";
  presetRoles.forEach(role => {
    const tag = document.createElement("div");
    tag.className = "tag";
    tag.innerHTML = `${role}<span class="remove" data-value="${role}">&times;</span>`;
    selectedContainer.appendChild(tag);
  });
  hiddenInput.value = presetRoles.join(",");
  selectedRoles = presetRoles;
}

function handleRoleClickEvents() {
  document.addEventListener("click", (e) => {
    const { input, optionsList, selectedContainer } = getRoleSelectors();
    if (!input) return;

    if (e.target === input) {
      optionsList.classList.toggle("hidden");
      return; 
    }

    const option = e.target.closest("div[data-value]");
    if (option && optionsList.contains(option)) {
      const value = option.dataset.value;
      if (!selectedRoles.includes(value)) {
        selectedRoles.push(value);
        updateSelectedRolesUI();
        toggleSharesField();
      }
      return; 
    }

    if (e.target.classList.contains("remove") && selectedContainer.contains(e.target)) {
      const value = e.target.dataset.value;
      selectedRoles = selectedRoles.filter(role => role !== value);
      updateSelectedRolesUI();
      toggleSharesField();
      return;
    }

    if (!e.target.closest(".custom-multiselect")) {
      document.querySelectorAll("#options-list, #legal-options-list").forEach(list => list.classList.add("hidden"));
    }
  });
}

function toggleSharesField() {
  const type = document.getElementById(SELECTORS.stakeholderType).value;
  const container = document.getElementById(SELECTORS.sharesContainer);
  if (type === "Natural Person") {
    container.style.display = selectedRoles.includes("Shareholder") ? "block" : "none";
  }
}

function getSelectedRoles() {
  const { hiddenInput } = getRoleSelectors();
  return hiddenInput ? hiddenInput.value.split(",").filter(r => r.trim()) : [];
}

// --- SUBMIT LOGIC ---
async function handleSubmit(event) {
  event.preventDefault();
  if (state.isSubmitting) return;

  const type = document.getElementById(SELECTORS.stakeholderType).value;
  let hasError = false;
  document.querySelectorAll('[id$="-error"]').forEach(el => el.classList.add("hidden"));

  // Validation Logic
  if (!type) { 
    document.getElementById(SELECTORS.typeError).classList.remove("hidden"); 
    hasError = true; 
  }

  if (type === "Natural Person") {
    if (!document.getElementById("title").value) { document.getElementById("title-error").classList.remove("hidden"); hasError = true; }
    if (!document.getElementById("first-name").value.trim()) { document.getElementById("first-name-error").classList.remove("hidden"); hasError = true; }
    if (!document.getElementById("last-name").value.trim()) { document.getElementById("last-name-error").classList.remove("hidden"); hasError = true; }
    
    const roles = getSelectedRoles();
    if (roles.length === 0) { 
      document.getElementById("role-error").classList.remove("hidden"); 
      hasError = true; 
    }

    if (roles.includes("Shareholder")) {
      const sharesVal = document.getElementById("number-of-shares").value.trim();
      if (!sharesVal) {
        document.getElementById("shares-error").classList.remove("hidden");
        hasError = true;
      }
    }
    
    const emailVal = document.getElementById("email-address").value.trim();
    if (emailVal && !validateEmail(emailVal)) {
      document.getElementById("email-error").classList.remove("hidden");
      hasError = true;
    }
  } else if (type === "Legal Person") {
    if (!document.getElementById("registered-name").value.trim()) { document.getElementById("legal-name-error").classList.remove("hidden"); hasError = true; }
    if (getSelectedRoles().length === 0) { document.getElementById("legal-role-error").classList.remove("hidden"); hasError = true; }
    
    const legalSharesVal = document.getElementById("legal-number-of-shares").value.trim();
    if (!legalSharesVal) {
      document.getElementById("legal-shares-error").classList.remove("hidden");
      hasError = true;
    }

    const legalEmailVal = document.getElementById("legal-email-address").value.trim();
    if (legalEmailVal && !validateEmail(legalEmailVal)) {
      document.getElementById("legal-email-error").classList.remove("hidden");
      hasError = true;
    }
  }

  if (hasError) return;

  state.isSubmitting = true;
  const btn = document.getElementById(SELECTORS.submitButton);
  btn.disabled = true;
  btn.textContent = "Processing...";

  const rawShares = type === "Natural Person" ? (document.getElementById("number-of-shares")?.value || "0") : (document.getElementById("legal-number-of-shares")?.value || "0");
  const cleanShares = rawShares.toString().replace(/,/g, "");
  const title = document.getElementById("title")?.value || "";
  const firstName = document.getElementById("first-name")?.value || "";
  const middleName = document.getElementById("middle-name")?.value || "";
  const lastName = document.getElementById("last-name")?.value || "";
  const email = (type === "Natural Person" ? document.getElementById("email-address")?.value : document.getElementById("legal-email-address")?.value) || "";
  const regName = document.getElementById("registered-name")?.value || "";
  const fullName = type === "Natural Person" ? `${firstName} ${middleName} ${lastName}`.replace(/\s+/g, ' ').trim() : "";
  const brandName = type === "Natural Person" ? `${firstName} ${lastName}`.trim() : regName;

  const dataPayload = {
    "Application_No": String(state.application_id || ""),
    "Layout": "3769920000261136001",
    "Account": String(state.account_id || ""),
    "Created_By_ID": String(state.current_user_id || ""),
    "Shareholder_Type": String(type),
    "Roles_s": getSelectedRoles().join(","),
    "Number_of_Shares": String(cleanShares),
    "Title": String(title),
    "First_Name": String(firstName),
    "Middle_Name": String(middleName),
    "Last_Name": String(lastName),
    "Full_Name": String(fullName),
    "Name": String(fullName),
    "Gender": ["Mrs.", "Ms."].includes(title) ? "Female" : (title === "Mr." ? "Male" : ""),
    "JP_Email_Address": String(email),
    "JP_Company_Brand_Name": String(brandName)
  };

  console.log("Data Payload:", dataPayload);

  try {
    const funcRes = await ZOHO.CRM.FUNCTIONS.execute("aml_create_company_member_v2", { "arguments": JSON.stringify(dataPayload) });
    const responseData = JSON.parse(funcRes.details.output);
    
    if (responseData.status === "success") {
      showPopup("success");
      const recordUrl = `https://crm.zoho.com/crm/org682300086/tab/CustomModule32/${responseData.id}`;
      window.open(recordUrl, "_blank");
    } else {
      showPopup("error");
    }
  } catch (error) {
    console.error("Execution Error:", error);
    showPopup("error");
  } finally {
    state.isSubmitting = false;
    btn.disabled = false;
    btn.textContent = "Submit";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  ZOHO.embeddedApp.init();
  document.getElementById(SELECTORS.submitButton).addEventListener("click", handleSubmit);
  handleRoleClickEvents();
  handleShareInputFormatting();
  document.getElementById(SELECTORS.stakeholderType).addEventListener("change", toggleForms);
});

ZOHO.embeddedApp.on("PageLoad", async (entity) => {
  try {
    ZOHO.CRM.CONFIG.getCurrentUser().then(function(data){
      console.log("Current User Data Raw:", data);
      if(data.users && data.users.length > 0) {
        state.current_user_id = data.users[0].id;
        console.log("Current User ID Extracted:", state.current_user_id);
      }
    });

    const entity_id = entity.EntityId[0];
    const newLicenseRes = await ZOHO.CRM.API.getRecord({ Entity: "New_License_Forms", RecordID: entity_id });
    state.application_id = newLicenseRes.data[0].New_License_Application.id;
    const appRes = await ZOHO.CRM.API.getRecord({ Entity: "Applications1", RecordID: state.application_id });
    state.account_id = appRes.data[0].Account_Name.id;
    console.log("State Loaded:", state);
  } catch (error) {
    console.error("Init error", error);
  }
});