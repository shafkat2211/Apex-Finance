/**
 * Financial Calculators Core Logic
 * Pure functions for financial projections.
 */

const FinancialCalculators = {
  /**
   * Compound Interest Calculator
   * Calculates interest compounding with monthly contributions.
   * Compounding frequency can be monthly, quarterly, semi-annually, annually, or daily.
   */
  calculateCompoundInterest(principal, monthlyContribution, annualRate, years, compoundingFrequency) {
    const r = annualRate / 100;
    const t = years;
    const P = principal;
    const PMT = monthlyContribution;

    // Compounding periods per year
    let n = 12; 
    switch (compoundingFrequency) {
      case 'daily': n = 365; break;
      case 'monthly': n = 12; break;
      case 'quarterly': n = 4; break;
      case 'semiannually': n = 2; break;
      case 'annually': n = 1; break;
    }

    // Monthly interest rate conversion
    // equivalent monthly rate: (1 + r/n)^(n/12) - 1
    const monthlyRate = Math.pow(1 + r / n, n / 12) - 1;
    const totalMonths = t * 12;

    let balance = P;
    let totalInvested = P;
    let totalContributions = 0;
    
    const yearlyData = [];
    
    // Add initial year 0 state
    yearlyData.push({
      year: 0,
      balance: Math.round(P),
      principal: Math.round(P),
      contributions: 0,
      interest: 0
    });

    for (let month = 1; month <= totalMonths; month++) {
      // End of month contribution standard:
      // 1. Compound existing balance
      const interestEarned = balance * monthlyRate;
      balance += interestEarned;
      
      // 2. Add monthly contribution
      balance += PMT;
      totalContributions += PMT;
      totalInvested += PMT;

      // Capture data at the end of each year
      if (month % 12 === 0) {
        const year = month / 12;
        yearlyData.push({
          year: year,
          balance: Math.round(balance),
          principal: Math.round(P),
          contributions: Math.round(totalContributions),
          interest: Math.round(balance - P - totalContributions)
        });
      }
    }

    const totalInterest = balance - P - totalContributions;

    return {
      finalBalance: Math.round(balance),
      totalPrincipal: Math.round(P),
      totalContributions: Math.round(totalContributions),
      totalInterest: Math.max(0, Math.round(totalInterest)),
      schedule: yearlyData
    };
  },

  /**
   * Loan & Mortgage Calculator
   * Computes standard monthly payments, payoff acceleration, and schedules.
   */
  calculateLoan(loanAmount, annualRate, years, extraPayment = 0) {
    const P = loanAmount;
    const r = annualRate / 100;
    const monthlyRate = r / 12;
    const totalMonths = years * 12;

    // Calculate standard monthly payment (PMT)
    // PMT = P * [i(1+i)^n] / [(1+i)^n - 1]
    let standardPayment = 0;
    if (monthlyRate === 0) {
      standardPayment = P / totalMonths;
    } else {
      standardPayment = P * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) / (Math.pow(1 + monthlyRate, totalMonths) - 1);
    }

    let balance = P;
    let totalPaid = 0;
    let totalInterest = 0;
    let monthsElapsed = 0;
    const schedule = [];
    const yearlySchedule = [];

    let currentYearPrincipal = 0;
    let currentYearInterest = 0;
    let currentYearExtra = 0;

    while (balance > 0.01 && monthsElapsed < 600) { // Safety cap at 50 years
      monthsElapsed++;
      const interestPayment = balance * monthlyRate;
      let principalPayment = standardPayment - interestPayment;

      if (principalPayment < 0) {
        // Interest exceeds payment
        principalPayment = 0;
      }

      // Apply extra payment
      let appliedExtra = extraPayment;
      if (balance - (principalPayment + interestPayment) < appliedExtra) {
        appliedExtra = Math.max(0, balance - principalPayment);
      }

      let totalPaymentThisMonth = principalPayment + interestPayment + appliedExtra;
      
      // Cap at remaining balance + interest
      if (balance + interestPayment < totalPaymentThisMonth) {
        totalPaymentThisMonth = balance + interestPayment;
        principalPayment = balance;
        appliedExtra = 0;
      } else {
        principalPayment = principalPayment + appliedExtra;
      }

      balance = balance + interestPayment - totalPaymentThisMonth;
      if (balance < 0) balance = 0;

      totalPaid += totalPaymentThisMonth;
      totalInterest += interestPayment;

      currentYearPrincipal += (principalPayment - appliedExtra);
      currentYearInterest += interestPayment;
      currentYearExtra += appliedExtra;

      schedule.push({
        month: monthsElapsed,
        payment: Math.round(totalPaymentThisMonth),
        principal: Math.round(principalPayment - appliedExtra),
        extra: Math.round(appliedExtra),
        interest: Math.round(interestPayment),
        balance: Math.round(balance)
      });

      // Aggregate into yearly records
      if (monthsElapsed % 12 === 0 || balance <= 0) {
        const year = Math.ceil(monthsElapsed / 12);
        
        // Find or create year record
        const existingYear = yearlySchedule.find(y => y.year === year);
        if (!existingYear) {
          yearlySchedule.push({
            year: year,
            principal: Math.round(currentYearPrincipal),
            interest: Math.round(currentYearInterest),
            extra: Math.round(currentYearExtra),
            balance: Math.round(balance)
          });
        }
        // Reset yearly accumulators
        currentYearPrincipal = 0;
        currentYearInterest = 0;
        currentYearExtra = 0;
      }
    }

    const standardTotalPaidWithoutExtra = standardPayment * totalMonths;
    const standardTotalInterestWithoutExtra = standardTotalPaidWithoutExtra - P;
    
    // Savings calculations
    const interestSaved = Math.max(0, standardTotalInterestWithoutExtra - totalInterest);
    const monthsSaved = Math.max(0, totalMonths - monthsElapsed);

    return {
      monthlyPayment: Math.round(standardPayment),
      actualMonthlyPayment: Math.round(standardPayment + extraPayment),
      totalPaid: Math.round(totalPaid),
      totalInterest: Math.round(totalInterest),
      monthsElapsed: monthsElapsed,
      yearsElapsed: parseFloat((monthsElapsed / 12).toFixed(1)),
      interestSaved: Math.round(interestSaved),
      monthsSaved: monthsSaved,
      schedule: schedule,
      yearlySchedule: yearlySchedule
    };
  },

  /**
   * Retirement & FIRE Calculator
   * Determines nest egg growth, time to FIRE, and post-retirement sustainability.
   */
  calculateRetirement(currentAge, targetAge, netWorth, annualSavings, expectedReturn, inflationRate, retirementSpending, safeWithdrawalRate = 4) {
    const realReturn = (1 + expectedReturn / 100) / (1 + inflationRate / 100) - 1;
    const fireTarget = retirementSpending / (safeWithdrawalRate / 100);
    
    let currentBalance = netWorth;
    let age = currentAge;
    const schedule = [];
    let fireAge = -1;
    let isSustainable = true;

    schedule.push({
      age: age,
      netWorth: Math.round(currentBalance),
      phase: age < targetAge ? 'Accumulation' : 'Retirement',
      contributions: 0,
      withdrawals: 0
    });

    let cumulativeContributions = 0;
    let cumulativeWithdrawals = 0;

    // Project until age 100
    while (age < 100) {
      age++;
      const isAccumulation = age <= targetAge;
      
      let contributions = 0;
      let withdrawals = 0;

      if (isAccumulation) {
        contributions = annualSavings;
        cumulativeContributions += contributions;
        // Growth happens on beginning balance + half of contribution (simple standard approximation)
        currentBalance = currentBalance * (1 + realReturn) + contributions;
      } else {
        withdrawals = retirementSpending;
        cumulativeWithdrawals += withdrawals;
        currentBalance = (currentBalance - withdrawals) * (1 + realReturn);
      }

      if (currentBalance < 0) {
        currentBalance = 0;
        if (age <= 100 && isSustainable) {
          isSustainable = false;
        }
      }

      // Check if we hit the FIRE goal during accumulation
      if (fireAge === -1 && currentBalance >= fireTarget && isAccumulation) {
        fireAge = age;
      }

      schedule.push({
        age: age,
        netWorth: Math.round(currentBalance),
        phase: isAccumulation ? 'Accumulation' : 'Retirement',
        contributions: Math.round(contributions),
        withdrawals: Math.round(withdrawals)
      });
    }

    return {
      fireTarget: Math.round(fireTarget),
      fireAge: fireAge !== -1 ? fireAge : (netWorth >= fireTarget ? currentAge : null),
      netWorthAtRetirement: Math.round(schedule.find(s => s.age === targetAge)?.netWorth || 0),
      netWorthAtAge100: Math.round(currentBalance),
      isSustainable: isSustainable && currentBalance > 0,
      schedule: schedule
    };
  },

  /**
   * ROI & CAGR Calculator
   * Calculates total Return on Investment and Compound Annual Growth Rate.
   */
  calculateROI(initialInvestment, finalValue, years) {
    const gain = finalValue - initialInvestment;
    const roi = (gain / initialInvestment) * 100;
    const cagr = (Math.pow(finalValue / initialInvestment, 1 / years) - 1) * 100;

    // Generate step projection for chart
    const schedule = [];
    const step = (finalValue / initialInvestment);
    const growthFactor = Math.pow(step, 1 / years);

    let tempVal = initialInvestment;
    schedule.push({
      year: 0,
      value: Math.round(tempVal),
      gain: 0
    });

    for (let y = 1; y <= years; y++) {
      tempVal *= growthFactor;
      schedule.push({
        year: y,
        value: Math.round(tempVal),
        gain: Math.round(tempVal - initialInvestment)
      });
    }

    return {
      absoluteGain: Math.round(gain),
      totalROI: parseFloat(roi.toFixed(2)),
      cagr: parseFloat(cagr.toFixed(2)),
      schedule: schedule
    };
  },

  /**
   * Salary & Tax Calculator
   * Supports standard progressive tax brackets (defaulting to US Single Tax brackets) or flat tax rates.
   */
  calculateTax(grossIncome, deductions, taxType, flatTaxRate = 20) {
    const taxableIncome = Math.max(0, grossIncome - deductions);
    let taxPaid = 0;
    const bracketDetails = [];

    // Brackets configuration
    // US Federal Single Filer brackets for 2026 (estimated/indexed)
    const US_BRACKETS = [
      { limit: 11925, rate: 0.10 },
      { limit: 48475, rate: 0.12 },
      { limit: 103350, rate: 0.22 },
      { limit: 197300, rate: 0.24 },
      { limit: 250525, rate: 0.32 },
      { limit: 626700, rate: 0.35 },
      { limit: Infinity, rate: 0.37 }
    ];

    if (taxType === 'flat') {
      const rate = flatTaxRate / 100;
      taxPaid = taxableIncome * rate;
      bracketDetails.push({
        bracket: `Flat Rate (${flatTaxRate}%)`,
        taxableInBracket: taxableIncome,
        rate: flatTaxRate,
        taxPaidInBracket: taxPaid
      });
    } else {
      // US Progressive Brackets
      let remainingIncome = taxableIncome;
      let previousLimit = 0;

      for (let i = 0; i < US_BRACKETS.length; i++) {
        const bracket = US_BRACKETS[i];
        const width = bracket.limit - previousLimit;
        
        if (remainingIncome > 0) {
          const taxableInBracket = Math.min(remainingIncome, width);
          const tax = taxableInBracket * bracket.rate;
          taxPaid += tax;
          
          bracketDetails.push({
            bracket: previousLimit === 0 ? `$0 - $${bracket.limit.toLocaleString()}` : (bracket.limit === Infinity ? `$${previousLimit.toLocaleString()}+` : `$${(previousLimit + 1).toLocaleString()} - $${bracket.limit.toLocaleString()}`),
            taxableInBracket: Math.round(taxableInBracket),
            rate: bracket.rate * 100,
            taxPaidInBracket: Math.round(tax)
          });
          
          remainingIncome -= taxableInBracket;
          previousLimit = bracket.limit;
        } else {
          break;
        }
      }
    }

    const netIncome = grossIncome - taxPaid;
    const effectiveTaxRate = grossIncome > 0 ? (taxPaid / grossIncome) * 100 : 0;

    return {
      taxableIncome: Math.round(taxableIncome),
      totalTax: Math.round(taxPaid),
      netIncome: Math.round(netIncome),
      effectiveTaxRate: parseFloat(effectiveTaxRate.toFixed(2)),
      brackets: bracketDetails,
      // Frequencies breakdown
      breakdown: {
        annual: { gross: Math.round(grossIncome), tax: Math.round(taxPaid), net: Math.round(netIncome) },
        monthly: { gross: Math.round(grossIncome / 12), tax: Math.round(taxPaid / 12), net: Math.round(netIncome / 12) },
        biweekly: { gross: Math.round(grossIncome / 26), tax: Math.round(taxPaid / 26), net: Math.round(netIncome / 26) },
        weekly: { gross: Math.round(grossIncome / 52), tax: Math.round(taxPaid / 52), net: Math.round(netIncome / 52) }
      }
    };
  }
};

// Node check for potential testing, window for browser use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FinancialCalculators;
} else {
  window.FinancialCalculators = FinancialCalculators;
}
