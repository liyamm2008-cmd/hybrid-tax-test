const form = document.getElementById("tax-form");

const formatILS = (num) =>
  new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0
  }).format(num);

function runCalculation() {
  const grossSalary = document.getElementById("grossSalary").value;
  const creditPoints = document.getElementById("creditPoints").value;
  const pensionPercent = document.getElementById("pensionPercent").value;
  const extraAdjustments = document.getElementById("extraAdjustments").value;

  const result = calculateEmployeeIncomeTax({
    grossSalary,
    creditPoints,
    pensionPercent,
    extraAdjustments
  });

  document.getElementById("taxableIncome").textContent = formatILS(result.taxableIncome);
  document.getElementById("incomeTax").textContent = formatILS(result.incomeTax);
  document.getElementById("pensionAmount").textContent = formatILS(result.pensionAmount);
  document.getElementById("netIncome").textContent = formatILS(result.netIncome);
  document.getElementById("effectiveRate").textContent = `${result.effectiveRate.toFixed(1)}%`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runCalculation();
});

// חישוב ראשוני אוטומטי בטעינת הדף
runCalculation();
