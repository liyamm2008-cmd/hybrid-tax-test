const TAX_CONFIG = {
  creditPointValueMonthly: 242,
  pensionCreditRate: 0.35,
  maxPensionEligibleSalary: 9700,
  maxSelfHishtalmutMonthly: 1715,
  eligibleTownDiscountRate: 0.07,
  corporateTaxRate: 0.23,
  dividendTaxRate: 0.25,
  bracketsMonthly: [
    { limit: 7010, rate: 0.10 },
    { limit: 10060, rate: 0.14 },
    { limit: 16150, rate: 0.20 },
    { limit: 22440, rate: 0.31 },
    { limit: 46690, rate: 0.35 },
    { limit: 60130, rate: 0.47 },
    { limit: Infinity, rate: 0.50 }
  ],
  bllThreshold: 7522,
  bllReducedCombinedRate: 0.035,
  bllFullEmployeeCombinedRate: 0.12,
  bllFullSelfCombinedRate: 0.1783,
  bllSelfNationalInsuranceShare: 0.68,
  selfNationalInsuranceDeductionRate: 0.52,
  bllMaxSalary: 49030,
  pensionerAge: 67
};

function safeNonNegative(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function safeClampedPercent(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(0, num));
}

function calculateCreditPointsFromPersonal({
  gender,
  children0to5,
  children6to17,
  children18,
  serviceStatus,
  degreeStatus
}) {
  let points = gender === "female" ? 2.75 : 2.25;

  const c0to5 = Math.floor(safeNonNegative(children0to5, 0));
  const c6to17 = Math.floor(safeNonNegative(children6to17, 0));
  const c18 = Math.floor(safeNonNegative(children18, 0));

  points += c0to5 * 2.0;
  points += c6to17 * 1.0;
  points += c18 * 0.5;

  if (serviceStatus === "soldier") {
    points += 2.0;
  } else if (serviceStatus === "national") {
    points += 1.0;
  }

  if (degreeStatus === "bachelor") {
    points += 1.0;
  } else if (degreeStatus === "master") {
    points += 0.5;
  }

  return Number(points.toFixed(2));
}

function calculateBracketTax(taxableIncome) {
  let remaining = Math.max(0, taxableIncome);
  let previousLimit = 0;
  let totalTax = 0;

  for (const bracket of TAX_CONFIG.bracketsMonthly) {
    if (remaining <= 0) break;
    const bracketWidth = bracket.limit - previousLimit;
    const amountInBracket = Math.min(remaining, bracketWidth);
    totalTax += amountInBracket * bracket.rate;
    remaining -= amountInBracket;
    previousLimit = bracket.limit;
  }

  return totalTax;
}

function calculateTieredBllInRange(startBase, addedAmount, age, fullCombinedRate) {
  const baseStart = safeNonNegative(startBase, 0);
  const addition = safeNonNegative(addedAmount, 0);
  const workerAge = safeNonNegative(age, 30);

  if (addition <= 0) return 0;

  const maxCap = TAX_CONFIG.bllMaxSalary;
  if (baseStart >= maxCap) return 0;

  const rangeStart = baseStart;
  const rangeEnd = Math.min(maxCap, baseStart + addition);
  const effectiveLength = Math.max(0, rangeEnd - rangeStart);

  if (effectiveLength <= 0) return 0;

  if (workerAge >= TAX_CONFIG.pensionerAge) {
    return effectiveLength * 0.02;
  }

  if (workerAge < 18) {
    return effectiveLength * 0.031;
  }

  const reducedEnd = TAX_CONFIG.bllThreshold;
  const reducedOverlap = Math.max(
    0,
    Math.min(rangeEnd, reducedEnd) - Math.min(rangeStart, reducedEnd)
  );
  const fullOverlap = effectiveLength - reducedOverlap;

  return (
    reducedOverlap * TAX_CONFIG.bllReducedCombinedRate +
    fullOverlap * fullCombinedRate
  );
}

function calculateIncomeByMode({
  mode,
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
}) {
  const includeEmployee = mode === "employee" || mode === "hybrid";
  const includeSelf = mode === "self" || mode === "hybrid";
  const isCompany = includeSelf && vatStatus === "company";

  const gross = includeEmployee ? safeNonNegative(grossSalary, 0) : 0;
  const pensionPct = includeEmployee ? safeClampedPercent(pensionPercent, 0) : 0;
  const hishtalmutPct = includeEmployee
    ? safeClampedPercent(employeeHishtalmutPercent, 0)
    : 0;

  const employeePension = gross * (pensionPct / 100);
  const employeeHishtalmut = gross * (hishtalmutPct / 100);

  const bizIncome = includeSelf ? safeNonNegative(selfIncome, 0) : 0;
  const bizExpenses = includeSelf ? safeNonNegative(selfExpenses, 0) : 0;
  const selfProfit = Math.max(0, bizIncome - bizExpenses);
  const selfPensionAmt = includeSelf ? safeNonNegative(selfPension, 0) : 0;
  const selfHishtalmutAmt = includeSelf
    ? safeNonNegative(selfHishtalmut, 0)
    : 0;

  const points = safeNonNegative(creditPoints, 0);
  const rawAdjustments = Number(extraAdjustments);
  const adjustments = Number.isFinite(rawAdjustments) ? rawAdjustments : 0;

  const corporateTax = isCompany
    ? selfProfit * TAX_CONFIG.corporateTaxRate
    : 0;

  const distributableProfit = Math.max(0, selfProfit - corporateTax);
  const dividendDrawPct = isCompany
    ? safeClampedPercent(dividendDrawPercent, 0)
    : 0;
  const dividendDrawn = distributableProfit * (dividendDrawPct / 100);
  const dividendTax = dividendDrawn * TAX_CONFIG.dividendTaxRate;

  const employeeBll = includeEmployee
    ? calculateTieredBllInRange(0, gross, age, TAX_CONFIG.bllFullEmployeeCombinedRate)
    : 0;

  const selfBllStartBase = includeEmployee ? gross : 0;
  const selfBll = includeSelf && !isCompany
    ? calculateTieredBllInRange(
        selfBllStartBase,
        selfProfit,
        age,
        TAX_CONFIG.bllFullSelfCombinedRate
      )
    : 0;

  const socialSecurityAndHealth = employeeBll + selfBll;

  const estimatedSelfNationalInsurance =
    !isCompany ? selfBll * TAX_CONFIG.bllSelfNationalInsuranceShare : 0;
  const selfBllTaxDeduction =
    estimatedSelfNationalInsurance * TAX_CONFIG.selfNationalInsuranceDeductionRate;

  const deductibleSelfHishtalmut = !isCompany
    ? Math.min(selfHishtalmutAmt, TAX_CONFIG.maxSelfHishtalmutMonthly)
    : 0;

  const personalIncomeBase = isCompany
    ? gross + dividendDrawn
    : gross + selfProfit;

  const taxableIncome = Math.max(
    0,
    personalIncomeBase + adjustments - selfBllTaxDeduction - deductibleSelfHishtalmut
  );

  const grossTax = calculateBracketTax(taxableIncome);
  const pointsCredit = points * TAX_CONFIG.creditPointValueMonthly;

  const eligibleSalary = Math.min(gross, TAX_CONFIG.maxPensionEligibleSalary);
  const eligibleEmployeePension = Math.min(
    employeePension,
    eligibleSalary * 0.07
  );

  const maxSelfEligibleContribution = TAX_CONFIG.maxPensionEligibleSalary * 0.16;
  const eligibleSelfPension = !isCompany
    ? Math.min(selfPensionAmt, maxSelfEligibleContribution)
    : 0;

  const pensionTaxCredit =
    (eligibleEmployeePension + eligibleSelfPension) *
    TAX_CONFIG.pensionCreditRate;

  let incomeTax = Math.max(0, grossTax - pointsCredit - pensionTaxCredit);

  if (eligibleTown === "yes") {
    incomeTax = incomeTax * (1 - TAX_CONFIG.eligibleTownDiscountRate);
  }

  const pensionAmount =
    employeePension + employeeHishtalmut + selfPensionAmt + selfHishtalmutAmt;

  const vatPct = safeClampedPercent(vatRate, 0) / 100;
  const collectsAndDeductsVat =
    includeSelf && (vatStatus === "licensed" || vatStatus === "company");
  const netVat = collectsAndDeductsVat ? (bizIncome - bizExpenses) * vatPct : 0;

  const totalGrossOrProfit = gross + selfProfit;
  const netIncome = Math.max(
    0,
    totalGrossOrProfit +
      adjustments -
      corporateTax -
      dividendTax -
      incomeTax -
      socialSecurityAndHealth -
      pensionAmount
  );

  const totalDeductionsTax =
    corporateTax + dividendTax + incomeTax + socialSecurityAndHealth;
  const effectiveRate =
    totalGrossOrProfit > 0 ? (totalDeductionsTax / totalGrossOrProfit) * 100 : 0;

  return {
    creditPointsUsed: points,
    selfProfit,
    isCompany,
    corporateTax,
    dividendTax,
    taxableIncome,
    incomeTax,
    socialSecurityAndHealth,
    pensionAmount,
    isLicensedVat: collectsAndDeductsVat,
    netVat,
    netIncome,
    effectiveRate
  };
}
