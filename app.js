const form = document.getElementById("tax-form");
const modeEmployeeBtn = document.getElementById("modeEmployeeBtn");
const modeHybridBtn = document.getElementById("modeHybridBtn");
const modeSelfBtn = document.getElementById("modeSelfBtn");

const employeeFields = document.getElementById("employee-fields");
const selfFields = document.getElementById("self-fields");
const vatStatusSelect = document.getElementById("vatStatus");
const companyDividendFields = document.getElementById("company-dividend-fields");
const hybridEmployeeSubheading = document.getElementById("hybridEmployeeSubheading");
const hybridSelfSubheading = document.getElementById("hybridSelfSubheading");
const selfProfitRow = document.getElementById("selfProfitRow");
const corporateTaxRow = document.getElementById("corporateTaxRow");
const dividendTaxRow = document.getElementById("dividendTaxRow");
const vatSummaryRow = document.getElementById("vatSummaryRow");
const activeModeLabel = document.getElementById("activeModeLabel");

const knowsPointsYesBtn = document.getElementById("knowsPointsYes");
const knowsPointsNoBtn = document.getElementById("knowsPointsNo");
const personalSection = document.getElementById("personal-section");
const calcPointsBtn = document.getElementById("calcPointsBtn");
const pointsUpdatedNotice = document.getElementById("pointsUpdatedNotice");
const calcTaxBtn = document.getElementById("calcTaxBtn");

const ageInput = document.getElementById("age");
const genderSelect = document.getElementById("gender");
const children0to5Input = document.getElementById("children0to5");
const children6to17Input = document.getElementById("children6to17");
const children18Input = document.getElementById("children18");
const serviceStatusSelect = document.getElementById("serviceStatus");
const degreeStatusSelect = document.getElementById("degreeStatus");
const eligibleTownSelect = document.getElementById("eligibleTown");
const creditPointsInput = document.getElementById("creditPoints");

let currentMode = "employee";

const MODE_LABELS = {
  employee: "שכיר",
  hybrid: "שכיר + עצמאי",
  self: "עצמאי"
};

const formatILS = (num) =>
  new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0
  }).format(num);

function triggerPressEffect(button) {
  button.classList.remove("is-pressed");
  void button.offsetWidth;
  button.classList.add("is-pressed");
  setTimeout(() => {
    button.classList.remove("is-pressed");
  }, 160);
}

function hidePointsNotice() {
  pointsUpdatedNotice.classList.add("hidden");
}

function syncCompanyDividendVisibility() {
  const showSelf = currentMode === "self" || currentMode === "hybrid";
  const isCompany = showSelf && vatStatusSelect.value === "company";
  companyDividendFields.classList.toggle("hidden", !isCompany);
}

function setMode(mode) {
  currentMode = mode;

  modeEmployeeBtn.classList.toggle("is-selected", mode === "employee");
  modeHybridBtn.classList.toggle("is-selected", mode === "hybrid");
  modeSelfBtn.classList.toggle("is-selected", mode === "self");

  const showEmployee = mode === "employee" || mode === "hybrid";
  const showSelf = mode === "self" || mode === "hybrid";
  const isHybrid = mode === "hybrid";

  employeeFields.classList.toggle("hidden", !showEmployee);
  selfFields.classList.toggle("hidden", !showSelf);
  hybridEmployeeSubheading.classList.toggle("hidden", !isHybrid);
  hybridSelfSubheading.classList.toggle("hidden", !isHybrid);
  selfProfitRow.classList.toggle("hidden", !showSelf);

  syncCompanyDividendVisibility();
  activeModeLabel.textContent = MODE_LABELS[mode];
}

function setPersonalSectionOpen(isOpen) {
  personalSection.classList.toggle("hidden", !isOpen);
  knowsPointsYesBtn.classList.toggle("active", !isOpen);
  knowsPointsNoBtn.classList.toggle("active", isOpen);
  if (!isOpen) {
    hidePointsNotice();
  }
}

function syncCreditPointsFromPersonal() {
  const derivedPoints = calculateCreditPointsFromPersonal({
    gender: genderSelect.value,
    children0to5: children0to5Input.value,
    children6to17: children6to17Input.value,
    children18: children18Input.value,
    serviceStatus: serviceStatusSelect.value,
    degreeStatus: degreeStatusSelect.value
  });
  creditPointsInput.value = derivedPoints;
  pointsUpdatedNotice.classList.remove("hidden");
}

function runCalculation() {
  const grossSalary = document.getElementById("grossSalary").value;
  const pensionPercent = document.getElementById("pensionPercent").value;
  const employeeHishtalmutPercent = document.getElementById(
    "employeeHishtalmutPercent"
  ).value;

  const selfIncome = document.getElementById("selfIncome").value;
  const selfExpenses = document.getElementById("selfExpenses").value;
  const vatStatus = vatStatusSelect.value;
  const vatRate = document.getElementById("vatRate").value;
  const dividendDrawPercent = document.getElementById("dividendDrawPercent").value;
  const selfPension = document.getElementById("selfPension").value;
  const selfHishtalmut = document.getElementById("selfHishtalmut").value;

  const creditPoints = creditPointsInput.value;
  const extraAdjustments = document.getElementById("extraAdjustments").value;

  const isPersonalOpen = !personalSection.classList.contains("hidden");
  const age = isPersonalOpen ? ageInput.value : 30;
  const eligibleTown = isPersonalOpen ? eligibleTownSelect.value : "no";

  const result = calculateIncomeByMode({
    mode: currentMode,
    grossSalary,
    pensionPercent,
    employeeHishtalmutPercent,
    selfIncome,
    selfExpenses,
    vatStatus,
    vatRate,
    dividendDrawPercent,
    selfPension,
    selfHishtalmut,
    creditPoints,
    extraAdjustments,
    age,
    eligibleTown
  });

  document.getElementById("calculatedCreditPoints").textContent = result.creditPointsUsed;
  document.getElementById("selfProfit").textContent = formatILS(result.selfProfit);

  corporateTaxRow.classList.toggle("hidden", !result.isCompany);
  dividendTaxRow.classList.toggle("hidden", !result.isCompany);
  document.getElementById("corporateTax").textContent = formatILS(result.corporateTax);
  document.getElementById("dividendTax").textContent = formatILS(result.dividendTax);

  document.getElementById("taxableIncome").textContent = formatILS(result.taxableIncome);
  document.getElementById("incomeTax").textContent = formatILS(result.incomeTax);
  document.getElementById("socialSecurityAndHealth").textContent = formatILS(
    result.socialSecurityAndHealth
  );
  document.getElementById("pensionAmount").textContent = formatILS(result.pensionAmount);

  vatSummaryRow.classList.toggle("hidden", !result.isLicensedVat);
  document.getElementById("netVat").textContent = formatILS(result.netVat);

  document.getElementById("netIncome").textContent = formatILS(result.netIncome);
  document.getElementById("effectiveRate").textContent = `${result.effectiveRate.toFixed(1)}%`;
}

vatStatusSelect.addEventListener("change", syncCompanyDividendVisibility);

[
  ageInput,
  genderSelect,
  children0to5Input,
  children6to17Input,
  children18Input,
  serviceStatusSelect,
  degreeStatusSelect,
  eligibleTownSelect
].forEach((el) => {
  el.addEventListener("input", hidePointsNotice);
  el.addEventListener("change", hidePointsNotice);
});

form.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.tagName !== "BUTTON") {
    event.preventDefault();
  }
});

modeEmployeeBtn.addEventListener("click", () => {
  triggerPressEffect(modeEmployeeBtn);
  setMode("employee");
});

modeHybridBtn.addEventListener("click", () => {
  triggerPressEffect(modeHybridBtn);
  setMode("hybrid");
});

modeSelfBtn.addEventListener("click", () => {
  triggerPressEffect(modeSelfBtn);
  setMode("self");
});

knowsPointsYesBtn.addEventListener("click", () => {
  triggerPressEffect(knowsPointsYesBtn);
  setPersonalSectionOpen(false);
});

knowsPointsNoBtn.addEventListener("click", () => {
  triggerPressEffect(knowsPointsNoBtn);
  setPersonalSectionOpen(true);
});

calcPointsBtn.addEventListener("click", () => {
  triggerPressEffect(calcPointsBtn);
  syncCreditPointsFromPersonal();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  triggerPressEffect(calcTaxBtn);
  runCalculation();
});

setMode("employee");
runCalculation();
