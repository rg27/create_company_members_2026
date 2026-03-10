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
  isSubmitting: false
};

let selectedRoles = [];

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

function showPopup(type = "error") {
  const popup = document.getElementById(SELECTORS.popup);
  const icon = document.getElementById("modal-icon");
  const title = document.getElementById(SELECTORS.popupTitle);
  popup.classList.remove("hidden");
  
  if (type === "success") {
    icon.innerHTML = "✓";
    icon.className = "mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 text-green-600";
    title.textContent = "Successfully created a company member!";
  } else {
    icon.innerHTML = "!";
    icon.className = "mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 text-red-600";
    if (!title.innerHTML.includes("<a")) {
      title.textContent = "Internal server error.";
    }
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

function updateDropdownOptions() {
  const { optionsList } = getRoleSelectors();
  if (!optionsList) return;
  optionsList.querySelectorAll("div[data-value]").forEach(opt => {
    opt.style.display = selectedRoles.includes(opt.dataset.value) ? "none" : "block";
  });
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
      updateDropdownOptions();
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
        updateDropdownOptions();
        const errorId = document.getElementById(SELECTORS.stakeholderType).value === "Legal Person" ? "legal-role-error" : "role-error";
        document.getElementById(errorId)?.classList.add("hidden");
      }
      return; 
    }

    if (e.target.classList.contains("remove") && selectedContainer.contains(e.target)) {
      const value = e.target.dataset.value;
      selectedRoles = selectedRoles.filter(role => role !== value);
      updateSelectedRolesUI();
      toggleSharesField();
      updateDropdownOptions();
      return;
    }

    if (!e.target.closest(".custom-multiselect")) {
      const allLists = document.querySelectorAll("#options-list, #legal-options-list");
      allLists.forEach(list => list.classList.add("hidden"));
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

async function handleSubmit(event) {
  event.preventDefault();
  if (state.isSubmitting) return;

  const type = document.getElementById(SELECTORS.stakeholderType).value;
  let hasError = false;

  document.querySelectorAll('[id$="-error"]').forEach(el => el.classList.add("hidden"));

  if (!type) {
    document.getElementById(SELECTORS.typeError).classList.remove("hidden");
    hasError = true;
  }

  if (type === "Natural Person") {
    if (!document.getElementById("title").value) { document.getElementById("title-error").classList.remove("hidden"); hasError = true; }
    if (!document.getElementById("first-name").value.trim()) { document.getElementById("first-name-error").classList.remove("hidden"); hasError = true; }
    if (!document.getElementById("last-name").value.trim()) { document.getElementById("last-name-error").classList.remove("hidden"); hasError = true; }
    if (getSelectedRoles().length === 0) { document.getElementById("role-error").classList.remove("hidden"); hasError = true; }
    if (getSelectedRoles().includes("Shareholder") && !document.getElementById("number-of-shares").value) {
      document.getElementById("shares-error").classList.remove("hidden");
      hasError = true;
    }
    const emailValue = document.getElementById("email-address").value.trim();
    if (emailValue && !validateEmail(emailValue)) {
      document.getElementById("email-error").classList.remove("hidden");
      hasError = true;
    }
  } else if (type === "Legal Person") {
    if (!document.getElementById("registered-name").value.trim()) { document.getElementById("legal-name-error").classList.remove("hidden"); hasError = true; }
    if (getSelectedRoles().length === 0) { document.getElementById("legal-role-error").classList.remove("hidden"); hasError = true; }
    if (!document.getElementById("legal-number-of-shares").value) { document.getElementById("legal-shares-error").classList.remove("hidden"); hasError = true; }
    const emailValue = document.getElementById("legal-email-address").value.trim();
    if (emailValue && !validateEmail(emailValue)) {
      document.getElementById("legal-email-error").classList.remove("hidden");
      hasError = true;
    }
  }

  if (hasError) return;

  state.isSubmitting = true;
  const btn = document.getElementById(SELECTORS.submitButton);
  btn.disabled = true;
  btn.textContent = "Processing...";

  const rawShares = document.getElementById("number-of-shares")?.value || document.getElementById("legal-number-of-shares")?.value;
  const cleanShares = rawShares ? rawShares.replace(/,/g, "") : "";
  const title = document.getElementById("title")?.value || "";
  const firstName = document.getElementById("first-name")?.value || "";
  const middleName = document.getElementById("middle-name")?.value || "";
  const lastName = document.getElementById("last-name")?.value || "";
  const email = document.getElementById("email-address")?.value || document.getElementById("legal-email-address")?.value || "";
  const regName = document.getElementById("registered-name")?.value || "";

  const fullName = type === "Natural Person" ? `${firstName} ${middleName} ${lastName}`.replace(/\s+/g, ' ').trim() : "";
  const brandName = type === "Natural Person" ? `${firstName} ${lastName}`.trim() : regName;

  const funcArgs = {
    "Application_No": state.application_id,
    "Layout": "3769920000261136001",
    "Title": title,
    "First_Name": firstName,
    "Middle_Name": middleName,
    "Last_Name": lastName,
    "Full_Name": fullName,
    "Name": fullName,
    "JP_Email_Address": email,
    "JP_Company_Brand_Name": brandName,
    "Account": state.account_id,
    "Roles_s": getSelectedRoles().join(","),
    "Number_of_Shares": cleanShares,
    "Shareholder_Type": type,
    "Gender": ["Mrs.", "Ms."].includes(title) ? "Female" : (title === "Mr." ? "Male" : "")
  };

  try {
    const funcRes = await ZOHO.CRM.FUNCTIONS.execute("aml_create_company_member_1", funcArgs);
    const outputString = funcRes.details.output;
    let companyMemberID;
    
    try { 
      const responseData = JSON.parse(outputString); 
      companyMemberID = responseData.id; 
    } catch (e) { 
      console.error("Parse Error", e); 
    }

    if (companyMemberID) {
      const license_url = "https://crm.zoho.com/crm/org682300086/tab/CustomModule32/" + companyMemberID;
      const newWindow = window.open(license_url, "_blank");

      if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
        const titleEl = document.getElementById(SELECTORS.popupTitle);
        titleEl.innerHTML = "Popup Blocked! Please enable popups or <a href='" + license_url + "' target='_blank' class='text-blue-600 underline font-bold'>click here to open the record</a>.";
        showPopup("error");
      } else {
        showPopup("success");
        newWindow.focus();
      }
    } else {
      showPopup("error");
    }
  } catch (error) {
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
    const entity_id = entity.EntityId[0];
    const newLicenseRes = await ZOHO.CRM.API.getRecord({ Entity: "New_License_Forms", RecordID: entity_id });
    state.application_id = newLicenseRes.data[0].New_License_Application.id;
    const appRes = await ZOHO.CRM.API.getRecord({ Entity: "Applications1", RecordID: state.application_id });
    state.account_id = appRes.data[0].Account_Name.id;
  } catch (error) {
    console.error("Initialization error", error);
  }
});