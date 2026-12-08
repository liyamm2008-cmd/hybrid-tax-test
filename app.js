const form = document.getElementById("tax-form");
const knowsPointsYesBtn = document.getElementById("knowsPointsYes");
const knowsPointsNoBtn = document.getElementById("knowsPointsNo");
const personalSection = document.getElementById("personal-section");

const genderSelect = document.getElementById("gender");
const childrenCountInput = document.getElementById("childrenCount");
const serviceStatusSelect = document.getElementById("serviceStatus");
const creditPointsInput = document.getElementById("creditPoints");

const formatILS = (num) =>
  new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0
  }).format(num);

function setPersonalSectionOpen(isOpen) {
  personalSection.classList.toggle("hidden", !isOpen);
  knowsPointsYesBtn.classList.toggle("active", !isOpen);
  knowsPointsNoBtn.classList.toggle("active", isOpen);

  if (isOpen) {
    syncCreditPointsFromPersonal();
  }
}

function syncCreditPointsFromPersonal() {
  const derivedPoints = calculateCreditPointsFromPersonal({
    gender: genderSelect.value,
    childrenCount: childrenCountInput.value,
    serviceStatus: serviceStatusSelect.value
  });
  creditPointsInput.value = derivedPoints;
}

function runCalculation() {
  const grossSalary = document.getElementById("grossSalary").value;
  const creditPoints = creditPointsInput.value;
  const pensionPercent = document.getElementById("pensionPercent").value;
  const extraAdjustments = document.getElementById("extraAdjustments").value;

  const result = calculateEmployeeIncomeTax({
    grossSalary,
    creditPoints,
    pensionPercent,
    extraAdjustments
  });

  document.getElementById("calculatedCreditPoints").textContent = result.creditPointsUsed;
  document.getElementById("taxableIncome").textContent = formatILS(result.taxableIncome);
  document.getElementById("incomeTax").textContent = formatILS(result.incomeTax);
  document.getElementById("pensionAmount").textContent = formatILS(result.pensionAmount);
  document.getElementById("netIncome").textContent = formatILS(result.netIncome);
  document.getElementById("effectiveRate").textContent = `${result.effectiveRate.toFixed(1)}%`;
}

knowsPointsYesBtn.addEventListener("click", () => {
  setPersonalSectionOpen(false);
});

knowsPointsNoBtn.addEventListener("click", () => {
  setPersonalSectionOpen(true);
  runCalculation();
});

[genderSelect, childrenCountInput, serviceStatusSelect].forEach((el) => {
  el.addEventListener("input", () => {
    if (!personalSection.classList.contains("hidden")) {
      syncCreditPointsFromPersonal();
      runCalculation();
    }
  });
  el.addEventListener("change", () => {
    if (!personalSection.classList.contains("hidden")) {
      syncCreditPointsFromPersonal();
      runCalculation();
    }
  });
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runCalculation();
});

runCalculation();
