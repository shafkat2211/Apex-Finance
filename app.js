/**
 * ApexFinance App Controller
 * Manages DOM events, state, visual updates, theme toggles, and Chart.js integrations.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Icons
  lucide.createIcons();

  // State Management for active charts
  const charts = {
    compound: null,
    loan: null,
    retirement: null,
    roi: null,
    tax: null
  };

  // Keep track of active panel ID
  let activePanelId = 'compound-panel';

  // -------------------------------------------------------------
  // Theme Toggle Logic
  // -------------------------------------------------------------
  const themeToggleBtn = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const themeText = document.getElementById('theme-text');

  // Load saved theme or default to dark
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeUI(savedTheme);

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeUI(newTheme);
    
    // Refresh active chart colors
    recalculateActive();
  });

  function updateThemeUI(theme) {
    if (theme === 'light') {
      themeIcon.setAttribute('data-lucide', 'sun');
      themeText.textContent = 'Light Mode';
    } else {
      themeIcon.setAttribute('data-lucide', 'moon');
      themeText.textContent = 'Dark Mode';
    }
    lucide.createIcons();
  }

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    return {
      gridColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
      textColor: isDark ? '#9ca3af' : '#475569',
      tooltipBg: isDark ? '#1f2937' : '#ffffff',
      tooltipText: isDark ? '#f3f4f6' : '#0f172a'
    };
  }

  // Helper: Format currency
  function formatCurrency(val) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  }

  // -------------------------------------------------------------
  // Navigation & Panel Switching
  // -------------------------------------------------------------
  const navItems = document.querySelectorAll('.nav-item, .mobile-nav-item');
  const panels = document.querySelectorAll('.calculator-panel');
  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');

  const panelMeta = {
    'compound-panel': {
      title: 'Compound Interest',
      subtitle: 'Project the growth of your investments over time with regular monthly additions.'
    },
    'loan-panel': {
      title: 'Loan & Mortgage Amortization',
      subtitle: 'Calculate monthly payments, explore amortization structures, and test payoff acceleration.'
    },
    'retirement-panel': {
      title: 'Retirement & FIRE Projection',
      subtitle: 'Map out your path to financial independence and ensure your nest egg is sustainable.'
    },
    'roi-panel': {
      title: 'Investment ROI & CAGR',
      subtitle: 'Determine absolute return on investment and compound annual growth rate performance.'
    },
    'tax-panel': {
      title: 'Salary & Income Tax Breakdowns',
      subtitle: 'Analyze net take-home salary, effective progressive tax brackets, and pay distributions.'
    }
  };

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetPanel = item.getAttribute('data-target');
      
      // Update sidebar state
      navItems.forEach(nav => nav.classList.remove('active'));
      
      // Sync active state across both mobile and desktop menus
      document.querySelectorAll(`[data-target="${targetPanel}"]`).forEach(n => n.classList.add('active'));

      // Toggle Panels
      panels.forEach(p => p.classList.remove('active'));
      const activePanel = document.getElementById(targetPanel);
      activePanel.classList.add('active');

      activePanelId = targetPanel;

      // Update titles
      const meta = panelMeta[targetPanel];
      pageTitle.textContent = meta.title;
      pageSubtitle.textContent = meta.subtitle;

      // Recalculate
      recalculateActive();
    });
  });

  // -------------------------------------------------------------
  // Double-sync Inputs (Slider <-> Number Inputs)
  // -------------------------------------------------------------
  function setupDoubleSync(numericId, sliderId, onUpdateCallback) {
    const numInput = document.getElementById(numericId);
    const sliderInput = document.getElementById(sliderId);

    if (!numInput || !sliderInput) return;

    numInput.addEventListener('input', () => {
      let val = parseFloat(numInput.value);
      if (isNaN(val)) val = 0;
      
      // Cap values to match slider limits
      const max = parseFloat(sliderInput.max);
      const min = parseFloat(sliderInput.min);
      
      sliderInput.value = Math.min(max, Math.max(min, val));
      onUpdateCallback();
    });

    sliderInput.addEventListener('input', () => {
      numInput.value = sliderInput.value;
      onUpdateCallback();
    });
  }

  // -------------------------------------------------------------
  // Calculator 1: Compound Interest
  // -------------------------------------------------------------
  setupDoubleSync('ci-principal-input', 'ci-principal-slider', updateCompound);
  setupDoubleSync('ci-monthly-input', 'ci-monthly-slider', updateCompound);
  setupDoubleSync('ci-rate-input', 'ci-rate-slider', updateCompound);
  setupDoubleSync('ci-years-input', 'ci-years-slider', updateCompound);
  document.getElementById('ci-freq-select').addEventListener('change', updateCompound);

  function updateCompound() {
    const P = parseFloat(document.getElementById('ci-principal-input').value) || 0;
    const PMT = parseFloat(document.getElementById('ci-monthly-input').value) || 0;
    const r = parseFloat(document.getElementById('ci-rate-input').value) || 0;
    const years = parseFloat(document.getElementById('ci-years-input').value) || 1;
    const freq = document.getElementById('ci-freq-select').value;

    const data = FinancialCalculators.calculateCompoundInterest(P, PMT, r, years, freq);

    // Render metrics
    document.getElementById('ci-out-balance').textContent = formatCurrency(data.finalBalance);
    document.getElementById('ci-out-principal').textContent = formatCurrency(data.totalPrincipal);
    document.getElementById('ci-out-contributions').textContent = formatCurrency(data.totalContributions);
    document.getElementById('ci-out-interest').textContent = formatCurrency(data.totalInterest);

    // Build Table
    const tbody = document.querySelector('#ci-table tbody');
    tbody.innerHTML = '';
    data.schedule.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Year ${row.year}</td>
        <td>${row.principal.toLocaleString()}</td>
        <td>${row.contributions.toLocaleString()}</td>
        <td style="color: var(--accent-indigo)">${row.interest.toLocaleString()}</td>
        <td style="font-weight: 600; color: var(--accent-wealth)">${row.balance.toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });

    // Render/Refresh Chart
    const ctx = document.getElementById('ci-chart').getContext('2d');
    if (charts.compound) charts.compound.destroy();

    const colors = getThemeColors();
    const yearsLabels = data.schedule.map(s => `Yr ${s.year}`);
    const principalSeries = data.schedule.map(s => s.principal);
    const contributionSeries = data.schedule.map(s => s.contributions);
    const interestSeries = data.schedule.map(s => s.interest);

    charts.compound = new Chart(ctx, {
      type: 'line',
      data: {
        labels: yearsLabels,
        datasets: [
          {
            label: 'Initial Principal',
            data: principalSeries,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
            fill: true,
            tension: 0.2
          },
          {
            label: 'Contributions',
            data: contributionSeries.map((c, i) => c + principalSeries[i]),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            fill: true,
            tension: 0.2
          },
          {
            label: 'Interest Accrued',
            data: data.schedule.map(s => s.balance),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.15)',
            fill: true,
            tension: 0.2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: colors.textColor, font: { family: 'Inter' } }
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText
          }
        },
        scales: {
          x: {
            grid: { color: colors.gridColor },
            ticks: { color: colors.textColor }
          },
          y: {
            grid: { color: colors.gridColor },
            ticks: {
              color: colors.textColor,
              callback: (value) => '$' + value.toLocaleString()
            }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // Calculator 2: Loan & Mortgage
  // -------------------------------------------------------------
  setupDoubleSync('ln-amount-input', 'ln-amount-slider', updateLoan);
  setupDoubleSync('ln-rate-input', 'ln-rate-slider', updateLoan);
  setupDoubleSync('ln-years-input', 'ln-years-slider', updateLoan);
  setupDoubleSync('ln-extra-input', 'ln-extra-slider', updateLoan);

  function updateLoan() {
    const amount = parseFloat(document.getElementById('ln-amount-input').value) || 0;
    const rate = parseFloat(document.getElementById('ln-rate-input').value) || 0;
    const years = parseFloat(document.getElementById('ln-years-input').value) || 1;
    const extra = parseFloat(document.getElementById('ln-extra-input').value) || 0;

    const data = FinancialCalculators.calculateLoan(amount, rate, years, extra);

    // Outputs
    document.getElementById('ln-out-monthly').textContent = formatCurrency(data.monthlyPayment);
    document.getElementById('ln-out-interest').textContent = formatCurrency(data.totalInterest);
    document.getElementById('ln-out-total').textContent = formatCurrency(data.totalPaid);
    
    const yearsText = data.yearsElapsed > 1 ? `${data.yearsElapsed} Years` : `${data.monthsElapsed} Months`;
    document.getElementById('ln-out-duration').textContent = yearsText;

    // Extra savings alert rendering
    const alertEl = document.getElementById('ln-savings-alert');
    if (extra > 0) {
      alertEl.style.display = 'flex';
      document.getElementById('ln-savings-extra').textContent = extra.toLocaleString();
      document.getElementById('ln-savings-interest').textContent = data.interestSaved.toLocaleString();
      document.getElementById('ln-savings-months').textContent = data.monthsSaved;
      document.getElementById('ln-savings-years').textContent = (data.monthsSaved / 12).toFixed(1);
    } else {
      alertEl.style.display = 'none';
    }

    // Build Table
    const tbody = document.querySelector('#ln-table tbody');
    tbody.innerHTML = '';
    data.yearlySchedule.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Year ${row.year}</td>
        <td>${row.principal.toLocaleString()}</td>
        <td>${row.interest.toLocaleString()}</td>
        <td>${row.extra.toLocaleString()}</td>
        <td style="font-weight: 600; color: var(--accent-rose)">${row.balance.toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });

    // Charting Amortization
    const ctx = document.getElementById('ln-chart').getContext('2d');
    if (charts.loan) charts.loan.destroy();

    const colors = getThemeColors();
    const labels = data.yearlySchedule.map(y => `Yr ${y.year}`);
    const balanceSeries = data.yearlySchedule.map(y => y.balance);

    // Construct a baseline comparison without extra payment
    const baseline = FinancialCalculators.calculateLoan(amount, rate, years, 0);
    // Align length to match active data length, or fill array
    const baselineSeries = data.yearlySchedule.map(y => {
      const match = baseline.yearlySchedule.find(b => b.year === y.year);
      return match ? match.balance : 0;
    });

    charts.loan = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Remaining Balance (With Extra)',
            data: balanceSeries,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.05)',
            fill: true,
            tension: 0.1
          },
          {
            label: 'Remaining Balance (Standard Loan)',
            data: baselineSeries,
            borderColor: '#6366f1',
            borderDash: [5, 5],
            fill: false,
            tension: 0.1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: colors.textColor, font: { family: 'Inter' } }
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText
          }
        },
        scales: {
          x: {
            grid: { color: colors.gridColor },
            ticks: { color: colors.textColor }
          },
          y: {
            grid: { color: colors.gridColor },
            ticks: {
              color: colors.textColor,
              callback: (value) => '$' + value.toLocaleString()
            }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // Calculator 3: Retirement & FIRE
  // -------------------------------------------------------------
  setupDoubleSync('ret-nw-input', 'ret-nw-slider', updateRetirement);
  setupDoubleSync('ret-savings-input', 'ret-savings-slider', updateRetirement);
  setupDoubleSync('ret-spending-input', 'ret-spending-slider', updateRetirement);
  setupDoubleSync('ret-swr-input', 'ret-swr-slider', updateRetirement);
  
  document.getElementById('ret-age-input').addEventListener('input', updateRetirement);
  document.getElementById('ret-target-input').addEventListener('input', updateRetirement);
  document.getElementById('ret-return-input').addEventListener('input', updateRetirement);
  document.getElementById('ret-inflation-input').addEventListener('input', updateRetirement);

  function updateRetirement() {
    const curAge = parseInt(document.getElementById('ret-age-input').value) || 30;
    const targetAge = parseInt(document.getElementById('ret-target-input').value) || 60;
    const nw = parseFloat(document.getElementById('ret-nw-input').value) || 0;
    const savings = parseFloat(document.getElementById('ret-savings-input').value) || 0;
    const spending = parseFloat(document.getElementById('ret-spending-input').value) || 0;
    const expectedReturn = parseFloat(document.getElementById('ret-return-input').value) || 0;
    const inflation = parseFloat(document.getElementById('ret-inflation-input').value) || 0;
    const swr = parseFloat(document.getElementById('ret-swr-input').value) || 4;

    const data = FinancialCalculators.calculateRetirement(curAge, targetAge, nw, savings, expectedReturn, inflation, spending, swr);

    // Outputs
    document.getElementById('ret-out-target').textContent = formatCurrency(data.fireTarget);
    document.getElementById('ret-out-retirement').textContent = formatCurrency(data.netWorthAtRetirement);
    document.getElementById('ret-out-fireage').textContent = data.fireAge ? `${data.fireAge} Y/O` : 'Not Reached';

    const statusCard = document.getElementById('ret-out-status-card');
    const statusVal = document.getElementById('ret-out-status');
    const alertEl = document.getElementById('ret-status-alert');
    const alertText = document.getElementById('ret-status-text');

    statusCard.className = 'summary-card'; // Reset styles

    if (data.isSustainable) {
      statusVal.textContent = 'Sustainable';
      statusCard.classList.add('accent-wealth');
      alertEl.className = 'info-alert';
      if (data.fireAge && data.fireAge <= targetAge) {
        alertText.innerHTML = `Great news! You can retire by age <strong>${data.fireAge}</strong>, ahead of your target. Your nest egg is projected to support you sustainably past age 100.`;
      } else {
        alertText.innerHTML = `Your financial plan is sustainable. You are expected to hit retirement with <strong>${formatCurrency(data.netWorthAtRetirement)}</strong> and maintain growth through age 100.`;
      }
    } else {
      statusVal.textContent = 'Underfunded';
      statusCard.classList.add('accent-rose');
      alertEl.className = 'info-alert warning';
      
      const depletionPoint = data.schedule.find(s => s.netWorth === 0 && s.age > targetAge);
      if (depletionPoint) {
        alertText.innerHTML = `Warning: Your retirement fund is projected to run out at age <strong>${depletionPoint.age}</strong>. Consider increasing savings or lowering your post-retirement budget.`;
      } else {
        alertText.innerHTML = `Warning: Your savings details indicate your retirement phase is severely underfunded. You will not reach your target nest egg of <strong>${formatCurrency(data.fireTarget)}</strong>.`;
      }
    }

    // Build Table
    const tbody = document.querySelector('#ret-table tbody');
    tbody.innerHTML = '';
    
    // Render every 2 years or on status change to keep table size clean
    data.schedule.forEach(row => {
      if (row.age === curAge || row.age === targetAge || row.age === 100 || (row.age - curAge) % 5 === 0) {
        const tr = document.createElement('tr');
        const phaseColor = row.phase === 'Accumulation' ? 'var(--accent-indigo)' : 'var(--accent-warning)';
        tr.innerHTML = `
          <td>Age ${row.age}</td>
          <td style="font-weight: 600; color: ${phaseColor}">${row.phase}</td>
          <td>${row.contributions > 0 ? row.contributions.toLocaleString() : '-'}</td>
          <td>${row.withdrawals > 0 ? row.withdrawals.toLocaleString() : '-'}</td>
          <td style="font-weight: 600; color: var(--accent-wealth)">${row.netWorth.toLocaleString()}</td>
        `;
        tbody.appendChild(tr);
      }
    });

    // Chart Net Worth projection
    const ctx = document.getElementById('ret-chart').getContext('2d');
    if (charts.retirement) charts.retirement.destroy();

    const colors = getThemeColors();
    const ages = data.schedule.map(s => `${s.age} Y/O`);
    const nwSeries = data.schedule.map(s => s.netWorth);
    const targetLine = data.schedule.map(() => data.fireTarget);

    charts.retirement = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ages,
        datasets: [
          {
            label: 'Projected Net Worth',
            data: nwSeries,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            fill: true,
            tension: 0.1
          },
          {
            label: 'FIRE Target Nest Egg',
            data: targetLine,
            borderColor: '#f59e0b',
            borderDash: [5, 5],
            fill: false,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: colors.textColor, font: { family: 'Inter' } }
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText
          }
        },
        scales: {
          x: {
            grid: { color: colors.gridColor },
            ticks: { color: colors.textColor }
          },
          y: {
            grid: { color: colors.gridColor },
            ticks: {
              color: colors.textColor,
              callback: (value) => '$' + value.toLocaleString()
            }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // Calculator 4: ROI & CAGR
  // -------------------------------------------------------------
  setupDoubleSync('roi-initial-input', 'roi-initial-slider', updateROI);
  setupDoubleSync('roi-final-input', 'roi-final-slider', updateROI);
  setupDoubleSync('roi-years-input', 'roi-years-slider', updateROI);

  function updateROI() {
    const initial = parseFloat(document.getElementById('roi-initial-input').value) || 100;
    const final = parseFloat(document.getElementById('roi-final-input').value) || 100;
    const years = parseFloat(document.getElementById('roi-years-input').value) || 1;

    const data = FinancialCalculators.calculateROI(initial, final, years);

    // Outputs
    document.getElementById('roi-out-roi').textContent = `${data.totalROI}%`;
    document.getElementById('roi-out-cagr').textContent = `${data.cagr}%`;
    document.getElementById('roi-out-gain').textContent = formatCurrency(data.absoluteGain);
    document.getElementById('roi-out-multiplier').textContent = `${(final / initial).toFixed(2)}x`;

    // Build Table
    const tbody = document.querySelector('#roi-table-element tbody');
    tbody.innerHTML = '';
    data.schedule.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Year ${row.year}</td>
        <td style="font-weight: 600; color: var(--accent-wealth)">${row.value.toLocaleString()}</td>
        <td style="color: var(--accent-indigo)">${row.gain.toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });

    // Chart Growth curves
    const ctx = document.getElementById('roi-chart').getContext('2d');
    if (charts.roi) charts.roi.destroy();

    const colors = getThemeColors();
    const labels = data.schedule.map(s => `Yr ${s.year}`);
    const values = data.schedule.map(s => s.value);

    charts.roi = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Compound Growth Track',
            data: values,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
            fill: true,
            tension: 0.1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: colors.textColor, font: { family: 'Inter' } }
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText
          }
        },
        scales: {
          x: {
            grid: { color: colors.gridColor },
            ticks: { color: colors.textColor }
          },
          y: {
            grid: { color: colors.gridColor },
            ticks: {
              color: colors.textColor,
              callback: (value) => '$' + value.toLocaleString()
            }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // Calculator 5: Salary & Taxes
  // -------------------------------------------------------------
  setupDoubleSync('tax-gross-input', 'tax-gross-slider', updateTax);
  setupDoubleSync('tax-deduct-input', 'tax-deduct-slider', updateTax);
  setupDoubleSync('tax-flatrate-input', 'tax-flatrate-slider', updateTax);
  
  const taxTypeSelect = document.getElementById('tax-type-select');
  const flatTaxGroup = document.getElementById('flat-tax-group');

  taxTypeSelect.addEventListener('change', () => {
    if (taxTypeSelect.value === 'flat') {
      flatTaxGroup.style.display = 'block';
    } else {
      flatTaxGroup.style.display = 'none';
    }
    updateTax();
  });

  function updateTax() {
    const gross = parseFloat(document.getElementById('tax-gross-input').value) || 0;
    const deduct = parseFloat(document.getElementById('tax-deduct-input').value) || 0;
    const model = taxTypeSelect.value;
    const flatRate = parseFloat(document.getElementById('tax-flatrate-input').value) || 20;

    const data = FinancialCalculators.calculateTax(gross, deduct, model, flatRate);

    // Outputs
    document.getElementById('tax-out-net').textContent = formatCurrency(data.netIncome);
    document.getElementById('tax-out-tax').textContent = formatCurrency(data.totalTax);
    document.getElementById('tax-out-taxable').textContent = formatCurrency(data.taxableIncome);
    document.getElementById('tax-out-rate').textContent = `${data.effectiveTaxRate}%`;

    // Populate Frequencies Table
    const tbody = document.querySelector('#tax-freq-table tbody');
    tbody.innerHTML = '';
    
    const freqs = ['annual', 'monthly', 'biweekly', 'weekly'];
    const names = { annual: 'Annual', monthly: 'Monthly', biweekly: 'Bi-Weekly (x26)', weekly: 'Weekly (x52)' };

    freqs.forEach(f => {
      const row = data.breakdown[f];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 500;">${names[f]}</td>
        <td>${row.gross.toLocaleString()}</td>
        <td style="color: var(--accent-rose)">${row.tax.toLocaleString()}</td>
        <td style="font-weight: 600; color: var(--accent-wealth)">${row.net.toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });

    // Populate Bracket Breakdown Pills
    const bracketContainer = document.getElementById('tax-brackets-container');
    bracketContainer.innerHTML = '';
    
    data.brackets.forEach(b => {
      const div = document.createElement('div');
      div.className = 'tax-bracket-row';
      div.innerHTML = `
        <div>
          <span style="font-weight: 600; color: var(--text-primary)">${b.bracket}</span>
          <br>
          <span style="color: var(--text-muted); font-size: 0.75rem;">Taxable: $${b.taxableInBracket.toLocaleString()}</span>
        </div>
        <div style="text-align: right;">
          <span class="rate-badge">${b.rate}%</span>
          <br>
          <span style="font-weight: 500; font-size: 0.85rem;">$${b.taxPaidInBracket.toLocaleString()}</span>
        </div>
      `;
      bracketContainer.appendChild(div);
    });

    // Donut chart of Gross allocation
    const ctx = document.getElementById('tax-chart').getContext('2d');
    if (charts.tax) charts.tax.destroy();

    const colors = getThemeColors();
    const leftoverGross = Math.max(0, gross - data.totalTax - deduct);

    charts.tax = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Net Salary', 'Taxes', 'Pre-Tax Deductions'],
        datasets: [{
          data: [leftoverGross, data.totalTax, deduct],
          backgroundColor: ['#10b981', '#f59e0b', '#6366f1'],
          borderWidth: 2,
          borderColor: document.documentElement.getAttribute('data-theme') === 'light' ? '#ffffff' : '#111827'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: { color: colors.textColor, font: { family: 'Inter' } }
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText,
            callbacks: {
              label: (item) => ` ${item.label}: $${item.raw.toLocaleString()}`
            }
          }
        }
      }
    });
  }

  // -------------------------------------------------------------
  // CSV Export Utility
  // -------------------------------------------------------------
  function setupCSVExport(btnId, tableId, filename) {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    btn.addEventListener('click', () => {
      const table = document.getElementById(tableId);
      let csvContent = '';
      
      const rows = table.querySelectorAll('tr');
      rows.forEach(row => {
        const cols = row.querySelectorAll('th, td');
        const rowData = Array.from(cols).map(c => {
          // Clean commas & currency signs from values
          return `"${c.textContent.replace(/[\$,]/g, '').trim()}"`;
        }).join(',');
        
        csvContent += rowData + '\r\n';
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  setupCSVExport('ci-export-csv', 'ci-table', 'compound_interest_schedule.csv');
  setupCSVExport('ln-export-csv', 'ln-table', 'loan_amortization_schedule.csv');
  setupCSVExport('ret-export-csv', 'ret-table', 'retirement_projection.csv');
  setupCSVExport('roi-export-csv', 'roi-table-element', 'roi_growth_projection.csv');

  // -------------------------------------------------------------
  // Trigger Recalculate based on Active Tab
  // -------------------------------------------------------------
  function recalculateActive() {
    switch (activePanelId) {
      case 'compound-panel':
        updateCompound();
        break;
      case 'loan-panel':
        updateLoan();
        break;
      case 'retirement-panel':
        updateRetirement();
        break;
      case 'roi-panel':
        updateROI();
        break;
      case 'tax-panel':
        updateTax();
        break;
    }
  }

  // Initial Calculation
  recalculateActive();
});
