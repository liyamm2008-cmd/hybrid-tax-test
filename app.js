const form = document.getElementById("tax-form");
const knowsPointsYesBtn = document.getElementById("knowsPointsYes");
const knowsPointsNoBtn = document.getElementById("knowsPointsNo");
const personalSection = document.getElementById("personal-section");
const calcPointsBtn = document.getElementById("calcPointsBtn");
const calcTaxBtn = document.getElementById("calcTaxBtn");

const ageInput = document.getElementById("age");
const genderSelect = document.getElementById("gender");
const children0to5Input = document.getElementById("children0to5");
const children6to17Input = document.getElementById("children6to17");
const children18Input = document.getElementById("children18");
const serviceStatusSelect = document.getElementById("serviceStatus");
const creditPointsInput = document.getElementById("creditPoints");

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

function setPersonalSectionOpen(isOpen) {
  personalSection.classList.toggle("hidden", !isOpen);
  knowsPointsYesBtn.classList.toggle("active", !isOpen);
  knowsPointsNoBtn.classList.toggle("active", isOpen);
}

function syncCreditPointsFromPersonal() {
  const derivedPoints = calculateCreditPointsFromPersonal({
    gender: genderSelect.value,
    children0to5: children0to5Input.value,
    children6to17: children6to17Input.value,
    children18: children18Input.value,
    serviceStatus: serviceStatusSelect.value
  });
  creditPointsInput.value = derivedPoints;
}

function runCalculation() {
  const grossSalary = document.getElementById("grossSalary").value;
  const creditPoints = creditPointsInput.value;
  const pensionPercent = document.getElementById("pensionPercent").value;
  const extraAdjustments = document.getElementById("extraAdjustments").value;
  const age = personalSection.classList.contains("hidden") ? 30 : ageInput.value;

  const result = calculateEmployeeIncomeTax({
    grossSalary,
    creditPoints,
    pensionPercent,
    extraAdjustments,
    age
  });

  document.getElementById("calculatedCreditPoints").textContent = result.creditPointsUsed;
  document.getElementById("taxableIncome").textContent = formatILS(result.taxableIncome);
  document.getElementById("incomeTax").textContent = formatILS(result.incomeTax);
  document.getElementById("socialSecurityAndHealth").textContent = formatILS(
    result.socialSecurityAndHealth
  );
  document.getElementById("pensionAmount").textContent = formatILS(result.pensionAmount);
  document.getElementById("netIncome").textContent = formatILS(result.netIncome);
  document.getElementById("effectiveRate").textContent = `${result.effectiveRate.toFixed(1)}%`;
}

form.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.tagName !== "BUTTON") {
    event.preventDefault();
  }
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

runCalculation();
