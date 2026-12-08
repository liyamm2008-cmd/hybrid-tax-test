const TAX_CONFIG = {
  creditPointValueMonthly: 242, // שווי נקודת זיכוי חודשית (₪)
  pensionCreditRate: 0.35,      // 35% זיכוי מס על הפקדות פנסיה מזכות
  maxPensionEligibleSalary: 9700, // תקרת שכר חודשית לזיכוי פנסיה (₪)
  maxSelfHishtalmutMonthly: 1715, // תקרת ניכוי חודשית משוערת לקרן השתלמות עצמאי (₪)
  eligibleTownDiscountRate: 0.07, // הנחת מס פשטנית ליישוב מזכה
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

function calculateCreditPointsFromPersonal({
  gender,
  children0to5,
  children6to17,
  children18,
  serviceStatus,
  degreeStatus
}) {
  let points = gender === "female" ? 2.75 : 2.25;

  const c0to5 = Math.max(0, Math.floor(Number(children0to5) || 0));
  const c6to17 = Math.max(0, Math.floor(Number(children6to17) || 0));
  const c18 = Math.max(0, Math.floor(Number(children18) || 0));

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
  const baseStart = Math.max(0, Number(startBase) || 0);
  const addition = Math.max(0, Number(addedAmount) || 0);
  const workerAge = Number(age) || 30;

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
  selfPension,
  selfHishtalmut,
  creditPoints,
  extraAdjustments,
  age,
  eligibleTown
}) {
  const includeEmployee = mode === "employee" || mode === "hybrid";
  const includeSelf = mode === "self" || mode === "hybrid";

  const gross = includeEmployee ? Math.max(0, Number(grossSalary) || 0) : 0;
  const pensionPct = includeEmployee ? Math.max(0, Number(pensionPercent) || 0) : 0;
  const hishtalmutPct = includeEmployee
    ? Math.max(0, Number(employeeHishtalmutPercent) || 0)
    : 0;

  const employeePension = gross * (pensionPct / 100);
  const employeeHishtalmut = gross * (hishtalmutPct / 100);

  const bizIncome = includeSelf ? Math.max(0, Number(selfIncome) || 0) : 0;
  const bizExpenses = includeSelf ? Math.max(0, Number(selfExpenses) || 0) : 0;
  const selfProfit = Math.max(0, bizIncome - bizExpenses);
  const selfPensionAmt = includeSelf ? Math.max(0, Number(selfPension) || 0) : 0;
  const selfHishtalmutAmt = includeSelf
    ? Math.max(0, Number(selfHishtalmut) || 0)
    : 0;

  const points = Math.max(0, Number(creditPoints) || 0);
  const adjustments = Number(extraAdjustments) || 0;

  const employeeBll = includeEmployee
    ? calculateTieredBllInRange(0, gross, age, TAX_CONFIG.bllFullEmployeeCombinedRate)
    : 0;

  const selfBllStartBase = includeEmployee ? gross : 0;
  const selfBll = includeSelf
    ? calculateTieredBllInRange(
        selfBllStartBase,
        selfProfit,
        age,
        TAX_CONFIG.bllFullSelfCombinedRate
      )
    : 0;

  const socialSecurityAndHealth = employeeBll + selfBll;

  const estimatedSelfNationalInsurance =
    selfBll * TAX_CONFIG.bllSelfNationalInsuranceShare;
  const selfBllTaxDeduction =
    estimatedSelfNationalInsurance * TAX_CONFIG.selfNationalInsuranceDeductionRate;

  const deductibleSelfHishtalmut = Math.min(
    selfHishtalmutAmt,
    TAX_CONFIG.maxSelfHishtalmutMonthly
  );

  const totalGrossOrProfit = gross + selfProfit;
  const taxableIncome = Math.max(
    0,
    totalGrossOrProfit + adjustments - selfBllTaxDeduction - deductibleSelfHishtalmut
  );

  const grossTax = calculateBracketTax(taxableIncome);
  const pointsCredit = points * TAX_CONFIG.creditPointValueMonthly;

  const eligibleSalary = Math.min(gross, TAX_CONFIG.maxPensionEligibleSalary);
  const eligibleEmployeePension = Math.min(
    employeePension,
    eligibleSalary * 0.07
  );

  const maxSelfEligibleContribution = TAX_CONFIG.maxPensionEligibleSalary * 0.16;
  const eligibleSelfPension = Math.min(
    selfPensionAmt,
    maxSelfEligibleContribution
  );

  const pensionTaxCredit =
    (eligibleEmployeePension + eligibleSelfPension) *
    TAX_CONFIG.pensionCreditRate;

  let incomeTax = Math.max(0, grossTax - pointsCredit - pensionTaxCredit);

  if (eligibleTown === "yes") {
    incomeTax = incomeTax * (1 - TAX_CONFIG.eligibleTownDiscountRate);
  }

  const pensionAmount =
    employeePension + employeeHishtalmut + selfPensionAmt + selfHishtalmutAmt;

  const vatPct = Math.max(0, Number(vatRate) || 0) / 100;
  const isLicensedVat = includeSelf && vatStatus === "licensed";
  const netVat = isLicensedVat ? (bizIncome - bizExpenses) * vatPct : 0;

  const netIncome = Math.max(
    0,
    totalGrossOrProfit + adjustments - incomeTax - socialSecurityAndHealth - pensionAmount
  );

  const totalDeductionsTax = incomeTax + socialSecurityAndHealth;
  const effectiveRate =
    totalGrossOrProfit > 0 ? (totalDeductionsTax / totalGrossOrProfit) * 100 : 0;

  return {
    creditPointsUsed: points,
    selfProfit,
    taxableIncome,
    incomeTax,
    socialSecurityAndHealth,
    pensionAmount,
    isLicensedVat,
    netVat,
    netIncome,
    effectiveRate
  };
}
