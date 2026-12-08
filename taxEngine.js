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
  // ביטוח לאומי + מס בריאות לשכיר (מודל מדרגות חודשי)
  bllThreshold: 7522,
  bllReducedCombinedRate: 0.035, // מדרגה מופחתת משולבת (ב"ל + בריאות)
  bllFullCombinedRate: 0.12,     // מדרגה מלאה משולבת (ב"ל + בריאות)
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

  // מודל לפי קבוצות גיל לילדים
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

function calculateSocialSecurityAndHealth(grossSalary, age) {
  const gross = Math.max(0, Number(grossSalary) || 0);
  const workerAge = Number(age) || 30;

  if (gross <= 0) return 0;

  // מעל גיל פרישה או מתחת לגיל 18 חלים שיעורים מופחתים/שונים
  if (workerAge >= TAX_CONFIG.pensionerAge) {
    const cappedGross = Math.min(gross, TAX_CONFIG.bllMaxSalary);
    return cappedGross * 0.02;
  }

  if (workerAge < 18) {
    const cappedGross = Math.min(gross, TAX_CONFIG.bllMaxSalary);
    return cappedGross * 0.031;
  }

  const cappedGross = Math.min(gross, TAX_CONFIG.bllMaxSalary);
  const reducedPortion = Math.min(cappedGross, TAX_CONFIG.bllThreshold);
  const fullPortion = Math.max(0, cappedGross - TAX_CONFIG.bllThreshold);

  return (
    reducedPortion * TAX_CONFIG.bllReducedCombinedRate +
    fullPortion * TAX_CONFIG.bllFullCombinedRate
  );
}

function calculateEmployeeIncomeTax({
  grossSalary,
  creditPoints,
  pensionPercent,
  extraAdjustments,
  age
}) {
  const gross = Math.max(0, Number(grossSalary) || 0);
  const points = Math.max(0, Number(creditPoints) || 0);
  const pensionPct = Math.max(0, Number(pensionPercent) || 0);
  const adjustments = Number(extraAdjustments) || 0;

  const pensionAmount = gross * (pensionPct / 100);
  const taxableIncome = Math.max(0, gross + adjustments);
  const grossTax = calculateBracketTax(taxableIncome);
  const pointsCredit = points * TAX_CONFIG.creditPointValueMonthly;

  const eligibleSalary = Math.min(gross, TAX_CONFIG.maxPensionEligibleSalary);
  const eligiblePensionContribution = Math.min(
    pensionAmount,
    eligibleSalary * 0.07
  );
  const pensionTaxCredit =
    eligiblePensionContribution * TAX_CONFIG.pensionCreditRate;

  const incomeTax = Math.max(0, grossTax - pointsCredit - pensionTaxCredit);
  const socialSecurityAndHealth = calculateSocialSecurityAndHealth(gross, age);

  const netIncome = Math.max(
    0,
    gross - incomeTax - socialSecurityAndHealth - pensionAmount
  );

  const totalDeductionsTax = incomeTax + socialSecurityAndHealth;
  const effectiveRate = gross > 0 ? (totalDeductionsTax / gross) * 100 : 0;

  return {
    creditPointsUsed: points,
    taxableIncome,
    incomeTax,
    socialSecurityAndHealth,
    pensionAmount,
    netIncome,
    effectiveRate
  };
}
