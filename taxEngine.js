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
  ]
};

function calculateCreditPointsFromPersonal({
  gender,
  childrenCount,
  serviceStatus
}) {
  let points = gender === "female" ? 2.75 : 2.25;

  const children = Math.max(0, Math.floor(Number(childrenCount) || 0));
  // מודל פשטני התחלתי: 1 נקודת זיכוי לילד (בהמשך ניתן לפצל לפי גילאים)
  points += children * 1.0;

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

function calculateEmployeeIncomeTax({
  grossSalary,
  creditPoints,
  pensionPercent,
  extraAdjustments
}) {
  const gross = Math.max(0, Number(grossSalary) || 0);
  const points = Math.max(0, Number(creditPoints) || 0);
  const pensionPct = Math.max(0, Number(pensionPercent) || 0);
  const adjustments = Number(extraAdjustments) || 0;

  // הפרשת עובד לפנסיה
  const pensionAmount = gross * (pensionPct / 100);

  // הכנסה חייבת במס
  const taxableIncome = Math.max(0, gross + adjustments);

  // מס גולמי לפי מדרגות
  const grossTax = calculateBracketTax(taxableIncome);

  // זיכוי נקודות זיכוי
  const pointsCredit = points * TAX_CONFIG.creditPointValueMonthly;

  // זיכוי מס בגין הפקדה לפנסיה (35% מההפקדה המזכה עד התקרה)
  const eligibleSalary = Math.min(gross, TAX_CONFIG.maxPensionEligibleSalary);
  const eligiblePensionContribution = Math.min(
    pensionAmount,
    eligibleSalary * 0.07
  );
  const pensionTaxCredit =
    eligiblePensionContribution * TAX_CONFIG.pensionCreditRate;

  // מס סופי לתשלום (לא יכול לרדת מתחת ל-0)
  const incomeTax = Math.max(0, grossTax - pointsCredit - pensionTaxCredit);

  // נטו לפני ביטוח לאומי ובריאות
  const netIncome = Math.max(0, gross - incomeTax - pensionAmount);

  // שיעור מס אפקטיבי מתוך הברוטו
  const effectiveRate = gross > 0 ? (incomeTax / gross) * 100 : 0;

  return {
    creditPointsUsed: points,
    taxableIncome,
    incomeTax,
    pensionAmount,
    netIncome,
    effectiveRate
  };
}
