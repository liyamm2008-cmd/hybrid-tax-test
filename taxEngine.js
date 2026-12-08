const TAX_CONFIG = {
  creditPointValueMonthly: 242, // שווי נקודת זיכוי חודשית (₪)
  pensionCreditRate: 0.35,      // 35% זיכוי מס על הפקדות פנסיה מזכות
  maxPensionEligibleSalary: 9700, // תקרת שכר חודשית לזיכוי פנסיה (₪)
  bracketsMonthly: [
    { limit: 7010, rate: 0.10 },
    { limit: 10060, rate: 0.14 },
    { limit: 16150, rate: 0.20 },
    { limit: 22440, rate: 0.31 },
    { limit: 46690, rate: 0.35 },
    { limit: 60130, rate: 0.47 },
    { limit: Infinity, rate: 0.50 }
  ],
  // ביטוח לאומי + מס בריאות (מודל מדרגות חודשי)
  bllThreshold: 7522,
  bllReducedCombinedRate: 0.035,
  bllFullCombinedRate: 0.12,
  bllSelfFullCombinedRate: 0.1783,
  bllMaxSalary: 49030,
  pensionerAge: 67
};

function calculateCreditPointsFromPersonal({
  gender,
  children0to5,
  children6to17,
  children18,
  serviceStatus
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

function calculateSocialSecurityAndHealth(amount, age, isSelfEmployed = false) {
  const baseAmount = Math.max(0, Number(amount) || 0);
  const workerAge = Number(age) || 30;

  if (baseAmount <= 0) return 0;

  if (workerAge >= TAX_CONFIG.pensionerAge) {
    const capped = Math.min(baseAmount, TAX_CONFIG.bllMaxSalary);
    return capped * 0.02;
  }

  if (workerAge < 18) {
    const capped = Math.min(baseAmount, TAX_CONFIG.bllMaxSalary);
    return capped * 0.031;
  }

  const fullRate = isSelfEmployed
    ? TAX_CONFIG.bllSelfFullCombinedRate
    : TAX_CONFIG.bllFullCombinedRate;

  const capped = Math.min(baseAmount, TAX_CONFIG.bllMaxSalary);
  const reducedPortion = Math.min(capped, TAX_CONFIG.bllThreshold);
  const fullPortion = Math.max(0, capped - TAX_CONFIG.bllThreshold);

  return (
    reducedPortion * TAX_CONFIG.bllReducedCombinedRate +
    fullPortion * fullRate
  );
}

function calculateIncomeByMode({
  mode,
  grossSalary,
  pensionPercent,
  selfIncome,
  selfExpenses,
  selfPension,
  creditPoints,
  extraAdjustments,
  age
}) {
  const includeEmployee = mode === "employee" || mode === "hybrid";
  const includeSelf = mode === "self" || mode === "hybrid";

  const gross = includeEmployee ? Math.max(0, Number(grossSalary) || 0) : 0;
  const pensionPct = includeEmployee ? Math.max(0, Number(pensionPercent) || 0) : 0;
  const employeePension = gross * (pensionPct / 100);

  const bizIncome = includeSelf ? Math.max(0, Number(selfIncome) || 0) : 0;
  const bizExpenses = includeSelf ? Math.max(0, Number(selfExpenses) || 0) : 0;
  const selfProfit = Math.max(0, bizIncome - bizExpenses);
  const selfPensionAmt = includeSelf ? Math.max(0, Number(selfPension) || 0) : 0;

  const points = Math.max(0, Number(creditPoints) || 0);
  const adjustments = Number(extraAdjustments) || 0;

  const totalGrossOrProfit = gross + selfProfit;
  const taxableIncome = Math.max(0, totalGrossOrProfit + adjustments);
  const grossTax = calculateBracketTax(taxableIncome);
  const pointsCredit = points * TAX_CONFIG.creditPointValueMonthly;

  const eligibleSalary = Math.min(gross, TAX_CONFIG.maxPensionEligibleSalary);
  const eligiblePensionContribution = Math.min(
    employeePension,
    eligibleSalary * 0.07
  );
  const pensionTaxCredit =
    eligiblePensionContribution * TAX_CONFIG.pensionCreditRate;

  const incomeTax = Math.max(0, grossTax - pointsCredit - pensionTaxCredit);

  const employeeBll = includeEmployee
    ? calculateSocialSecurityAndHealth(gross, age, false)
    : 0;
  const selfBll = includeSelf
    ? calculateSocialSecurityAndHealth(selfProfit, age, true)
    : 0;
  const socialSecurityAndHealth = employeeBll + selfBll;

  const pensionAmount = employeePension + selfPensionAmt;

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
    netIncome,
    effectiveRate
  };
}
