/**
 * Migration Validator Version 5 — Static Showcase Interactions
 * Permitted interactions only:
 * - Smooth anchored navigation & active nav indication
 * - Progressive scroll reveals (reduced-motion aware)
 * - Simple visual layer transitions
 * - Accessible mobile navigation drawer
 * - Back-to-top control
 * Pure client-side presentation interactions only.
 */

export const LAYER_TITLES = [
  'Applications and Runtimes',
  'Windows Services and Identities',
  'Folders and Environment',
  'wrapper.conf',
  'Connectivity and Middleware',
  'Operational Health',
];

/**
 * Computes which navigation section id should be active given scroll offset
 * and an ordered list of section measurements ({ id, top }).
 * @param {Array<{ id: string, top: number }>} sections
 * @param {number} scrollY
 * @param {number} offset
 * @returns {string}
 */
export function computeActiveSectionId(sections, scrollY, offset = 140) {
  if (!Array.isArray(sections) || sections.length === 0) {
    return 'overview';
  }
  const probeY = scrollY + offset;
  let activeId = sections[0].id;
  for (let i = 0; i < sections.length; i += 1) {
    if (sections[i].top <= probeY) {
      activeId = sections[i].id;
    } else {
      break;
    }
  }
  return activeId;
}

/**
 * Computes normalized vertical reading progress in [0, 1].
 * @param {number} scrollY
 * @param {number} scrollHeight
 * @param {number} viewportHeight
 * @returns {number}
 */
export function computeReadingProgress(scrollY, scrollHeight, viewportHeight) {
  const maxScroll = scrollHeight - viewportHeight;
  if (maxScroll <= 0) {
    return 0;
  }
  const ratio = scrollY / maxScroll;
  return Math.max(0, Math.min(1, ratio));
}

/**
 * Clamps a 1-based layer number into [1, totalLayers].
 * @param {number} layerNum
 * @param {number} totalLayers
 * @returns {number}
 */
export function clampLayerIndex(layerNum, totalLayers = 6) {
  const parsed = Number.isFinite(layerNum) ? Math.trunc(layerNum) : 1;
  return Math.max(1, Math.min(totalLayers, parsed));
}

/**
 * Computes the horizontal SVG translateX offset for the 6-layer depth indicator.
 * @param {number} layerNum
 * @returns {number}
 */
export function getDepthIndicatorOffset(layerNum) {
  const clamped = clampLayerIndex(layerNum, 6);
  return (clamped - 1) * 50;
}

/**
 * Determines whether the floating back-to-top button should be visible.
 * @param {number} scrollY
 * @param {number} threshold
 * @returns {boolean}
 */
export function shouldShowBackToTop(scrollY, threshold = 520) {
  return scrollY >= threshold;
}

function initShowcase() {
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const progressBar = document.getElementById('reading-progress-bar');
  const backToTopBtn = document.getElementById('back-to-top');
  const backToTopFooterBtn = document.getElementById('back-to-top-footer');
  const navLinks = Array.from(document.querySelectorAll('[data-nav-link]'));
  const drawerLinks = Array.from(document.querySelectorAll('[data-drawer-link]'));
  const trackedSections = Array.from(document.querySelectorAll('main > section[data-section]'));

  /* 1. Progressive Scroll Reveals */
  const revealNodes = Array.from(document.querySelectorAll('.reveal'));
  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealNodes.length > 0) {
    document.documentElement.classList.add('js-reveal-ready');
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    revealNodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add('is-visible');
      } else {
        revealObserver.observe(el);
      }
    });
  } else {
    revealNodes.forEach((el) => el.classList.add('is-visible'));
  }

  /* 2. Active Navigation & Reading Progress & Back-to-Top */
  const setActiveNav = (sectionId) => {
    navLinks.forEach((link) => {
      const isActive = link.getAttribute('data-nav-link') === sectionId;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    drawerLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      const isActive = href === `#${sectionId}`;
      link.classList.toggle('is-active', isActive);
    });
  };

  let scrollTicking = false;
  const updateScrollState = () => {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    if (progressBar) {
      const progress = computeReadingProgress(
        scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight
      );
      progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    if (backToTopBtn) {
      backToTopBtn.hidden = !shouldShowBackToTop(scrollY);
    }

    if (trackedSections.length > 0) {
      const measurements = trackedSections.map((section) => ({
        id: section.getAttribute('data-section') || 'overview',
        top: section.getBoundingClientRect().top + scrollY,
      }));
      const activeId = computeActiveSectionId(measurements, scrollY, 180);
      setActiveNav(activeId);
    }
  };

  const onScroll = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollState);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScrollState();

  /* 3. Back-to-Top Controls */
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', scrollToTop);
  }
  if (backToTopFooterBtn) {
    backToTopFooterBtn.addEventListener('click', scrollToTop);
  }

  /* 4. Validation Layers Visual Transitions (Scroll + Interactive Selection) */
  const layerButtons = Array.from(document.querySelectorAll('[data-layer-btn]'));
  const layerPanels = Array.from(document.querySelectorAll('[data-layer-panel]'));
  const depthIndicator = document.getElementById('depth-bar-indicator');
  const depthCaption = document.getElementById('layer-depth-caption');

  let activeLayer = 1;
  const setActiveLayer = (layerNum) => {
    const nextLayer = clampLayerIndex(layerNum, LAYER_TITLES.length);
    activeLayer = nextLayer;

    layerButtons.forEach((btn) => {
      const btnNum = Number(btn.getAttribute('data-layer-btn'));
      const isSelected = btnNum === nextLayer;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });

    layerPanels.forEach((panel) => {
      const panelNum = Number(panel.getAttribute('data-layer-panel'));
      panel.classList.toggle('is-active', panelNum === nextLayer);
    });

    if (depthIndicator) {
      const offsetX = getDepthIndicatorOffset(nextLayer);
      depthIndicator.style.transform = `translateX(${offsetX}px)`;
    }

    if (depthCaption) {
      const padded = String(nextLayer).padStart(2, '0');
      depthCaption.textContent = `Layer ${padded} of 06 · ${LAYER_TITLES[nextLayer - 1]}`;
    }
  };

  layerButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const num = Number(btn.getAttribute('data-layer-btn'));
      setActiveLayer(num);
      const targetPanel = document.getElementById(`layer-panel-${num}`);
      if (targetPanel) {
        targetPanel.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    });

    btn.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        const next = clampLayerIndex(activeLayer + 1, LAYER_TITLES.length);
        setActiveLayer(next);
        const nextBtn = layerButtons[next - 1];
        if (nextBtn instanceof HTMLElement) {
          nextBtn.focus();
        }
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev = clampLayerIndex(activeLayer - 1, LAYER_TITLES.length);
        setActiveLayer(prev);
        const prevBtn = layerButtons[prev - 1];
        if (prevBtn instanceof HTMLElement) {
          prevBtn.focus();
        }
      }
    });
  });

  if ('IntersectionObserver' in window && layerPanels.length > 0) {
    const layerObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const num = Number(entry.target.getAttribute('data-layer-panel'));
            if (num) {
              setActiveLayer(num);
            }
          }
        });
      },
      { rootMargin: '-32% 0px -48% 0px', threshold: 0.1 }
    );

    layerPanels.forEach((panel) => layerObserver.observe(panel));
  }

  /* 5. Accessible Mobile Navigation Drawer */
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const drawerCloseBtn = document.getElementById('mobile-drawer-close');
  const drawerBackdrop = document.querySelector('[data-drawer-close]');

  const openDrawer = () => {
    if (!drawer || !menuToggle) return;
    drawer.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (drawerCloseBtn instanceof HTMLElement) {
      drawerCloseBtn.focus();
    }
  };

  const closeDrawer = (restoreFocus = true) => {
    if (!drawer || !menuToggle || drawer.hidden) return;
    drawer.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (restoreFocus && menuToggle instanceof HTMLElement) {
      menuToggle.focus();
    }
  };

  if (menuToggle) {
    menuToggle.addEventListener('click', openDrawer);
  }
  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', () => closeDrawer(true));
  }
  if (drawerBackdrop) {
    drawerBackdrop.addEventListener('click', () => closeDrawer(true));
  }

  drawerLinks.forEach((link) => {
    link.addEventListener('click', () => closeDrawer(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer && !drawer.hidden) {
      closeDrawer(true);
    }
  });

  /* 6. Sanitized Interactive Browser Demo (Fixed Local Data Only) */
  initDemo(prefersReducedMotion);
}

const DEMO_DATA = {
  compare: {
    modeLabel: 'Reference-to-Target',
    decision: 'VALIDATION REVIEW REQUIRED',
    decisionTone: 'warn',
    stepStatusDone: 'Simulated comparison complete (read-only sample data)',
    kpis: [
      { label: 'DECISION', val: 'REVIEW REQUIRED', tone: 'warn' },
      { label: 'MATCHED APPS', val: '2 / 2', tone: 'pass' },
      { label: 'MEMORY MATCH', val: '1 / 2 MRTs', tone: 'warn' },
      { label: 'WRAPPER MATCH', val: '0 / 2', tone: 'fail' },
      { label: 'OPERATIONAL FINDINGS', val: '1 WARNING', tone: 'warn' },
      { label: 'TARGET CHANGES', val: '0 Files / 0 Svcs', tone: 'pass' },
    ],
    summaryRows: [
      { item: 'Customer / Scope', detail: 'SAMPLE · ref-server -> target-server', status: 'INFO', tone: 'info' },
      { item: 'Server Sizing Parity', detail: 'ref-server: 8 vCPU / 32 GB RAM · target-server: 8 vCPU / 32 GB RAM', status: 'PASS', tone: 'pass' },
      { item: 'OS & Java Runtime', detail: 'Windows Server 2022 · Java 8 (64-bit) verified on both servers', status: 'PASS', tone: 'pass' },
      { item: 'ActiveMQ Broker', detail: 'Service Running · Port 31080 Listening', status: 'PASS', tone: 'pass' },
      { item: 'CPS Properties Check', detail: 'http://target-server:9811/cps/api/v1/application/ji/properties?environment=Sample&label=master', status: 'PASS', tone: 'pass' },
      { item: 'gMSA Discovery', detail: 'Detected DOMAIN\\svc_sample$ from Reference MRT StartName (staged target action available)', status: 'INFO', tone: 'info' },
    ],
    services: [
      { app: 'APP-A', refSvc: 'mule_ee_app_a', tgtSvc: 'mule_ee_app_a', state: 'Running', mrt: '4.6.6', account: 'DOMAIN\\svc_sample$', status: 'PASS', tone: 'pass' },
      { app: 'APP-B', refSvc: 'mule_ee_app_b', tgtSvc: 'mule_ee_app_b', state: 'Running', mrt: '4.6.6', account: 'DOMAIN\\svc_sample$', status: 'PASS', tone: 'pass' },
    ],
    wrapperRows: [
      { app: 'APP-A', prop: 'InitMemory', refVal: '2048', tgtVal: '2048', scope: 'Memory (Allowlist)', status: 'PASS', tone: 'pass' },
      { app: 'APP-A', prop: 'MaxMemory', refVal: '4096', tgtVal: '2048', scope: 'Memory (Allowlist)', status: 'FAIL', tone: 'fail' },
      { app: 'APP-A', prop: 'MetaspaceSize', refVal: '256m', tgtVal: '256m', scope: 'Memory (Allowlist)', status: 'PASS', tone: 'pass' },
      { app: 'APP-A', prop: 'MaxMetaspaceSize', refVal: '512m', tgtVal: '512m', scope: 'Memory (Allowlist)', status: 'PASS', tone: 'pass' },
      { app: 'APP-A', prop: 'JmxPort / JmxListening', refVal: '31991', tgtVal: '31991 (Listening)', scope: 'JMX (Compare Only)', status: 'PASS', tone: 'pass' },
      { app: 'APP-B', prop: 'OracleJdbcCompliance', refVal: 'true', tgtVal: 'Not Configured', scope: 'Manual Wrapper', status: 'FAIL', tone: 'fail' },
      { app: 'APP-B', prop: 'CpsUseLocalFiles', refVal: 'false', tgtVal: 'false', scope: 'CPS (Compare Only)', status: 'PASS', tone: 'pass' },
      { app: 'APP-B', prop: 'GcLogPath', refVal: 'D:\\Connect\\APP-B\\logs\\gc.log', tgtVal: 'D:\\Connect\\APP-B\\logs\\gc.log', scope: 'GC (Compare Only)', status: 'PASS', tone: 'pass' },
    ],
    differences: [
      { category: 'Memory Configuration', target: 'APP-A / MaxMemory', detail: 'Reference=4096, Target=2048 (eligible for approved memory update)', status: 'FAIL', tone: 'fail' },
      { category: 'Manual Wrapper', target: 'APP-B / OracleJdbcCompliance', detail: 'Reference=true, Target=Not Configured (requires manual wrapper.conf review)', status: 'FAIL', tone: 'fail' },
      { category: 'Environment Build', target: 'APP-B / Temp Folder', detail: 'Target JavaTmpDir path does not exist yet on target-server', status: 'WARNING', tone: 'warn' },
    ],
    actions: [
      { priority: 'Optional Target Action', title: 'Apply Memory Updates (APP-A / MaxMemory)', detail: 'Update existing wrapper.java.maxmemory from 2048 to 4096 on target-server after explicit operator approval.', status: 'FAIL', tone: 'fail' },
      { priority: 'Manual Engineering Review', title: 'Configure OracleJdbcCompliance on APP-B', detail: 'Add -Doracle.jdbc.fanEnabled=false / compliance flag manually in target-server wrapper.conf; not auto-written by tool.', status: 'FAIL', tone: 'fail' },
      { priority: 'Environment Build', title: 'Create missing JavaTmpDir folder for APP-B', detail: 'Provision the matching temp directory on target-server before cutover.', status: 'WARNING', tone: 'warn' },
      { priority: 'Staged Identity Setup', title: 'Configure gMSA on target-server (2-stage)', detail: 'Enable ActiveDirectory-PowerShell, reboot target-server, then run Install-ADServiceAccount & Test-ADServiceAccount for DOMAIN\\svc_sample$.', status: 'INFO', tone: 'info' },
    ],
    summaryText: [
      'ENVIRONMENT VALIDATION REPORT v5 [SANITIZED DEMO]',
      'Mode      : Reference-to-Target',
      'Customer  : SAMPLE',
      'Reference : ref-server | Target : target-server',
      'Matched   : 2/2 (APP-A, APP-B)',
      'Memory    : 1/2 MRTs Matched (1 difference: APP-A MaxMemory 2048 vs 4096)',
      'Manual    : APP-B OracleJdbcCompliance (Not Configured vs true)',
      'Build     : APP-B Temp folder missing on target-server',
      'ActiveMQ  : Running, Port 31080 Listening [PASS]',
      'CPS API   : HTTP 200 non-empty properties [PASS]',
      'Decision  : VALIDATION REVIEW REQUIRED (0 Files / 0 Services Modified)',
    ].join('\n'),
  },
  single: {
    modeLabel: 'Single-Server',
    decision: 'BASELINE CAPTURED (1 WARNING)',
    decisionTone: 'pass',
    stepStatusDone: 'Simulated single-server inventory complete (read-only sample data)',
    kpis: [
      { label: 'DECISION', val: 'BASELINE CAPTURED', tone: 'pass' },
      { label: 'DISCOVERED APPS', val: '2 Running', tone: 'pass' },
      { label: 'MEMORY CAPTURED', val: '2 / 2 MRTs', tone: 'pass' },
      { label: 'WRAPPERS CAPTURED', val: '2 / 2', tone: 'pass' },
      { label: 'DIFFS', val: 'N/A', tone: 'info' },
      { label: 'TARGET CHANGES', val: '0 Files / 0 Svcs', tone: 'pass' },
    ],
    summaryRows: [
      { item: 'Customer / Scope', detail: 'SAMPLE · target-server (Single-Server Inventory)', status: 'INFO', tone: 'info' },
      { item: 'Server Sizing', detail: 'target-server: 8 vCPU / 32 GB RAM / 250 GB Free', status: 'PASS', tone: 'pass' },
      { item: 'OS & Java Runtime', detail: 'Windows Server 2022 · Java 8 (64-bit) verified', status: 'PASS', tone: 'pass' },
      { item: 'ActiveMQ Broker', detail: 'Service Running · Port 31080 Listening', status: 'PASS', tone: 'pass' },
      { item: 'CPS Properties Check', detail: 'http://target-server:9811/cps/api/v1/application/ji/properties?environment=Sample&label=master', status: 'PASS', tone: 'pass' },
      { item: 'gMSA Discovery', detail: 'Detected DOMAIN\\svc_sample$ on target-server MRT StartName', status: 'INFO', tone: 'info' },
    ],
    services: [
      { app: 'APP-A', refSvc: 'N/A (Single-Server)', tgtSvc: 'mule_ee_app_a', state: 'Running', mrt: '4.6.6', account: 'DOMAIN\\svc_sample$', status: 'CAPTURED', tone: 'pass' },
      { app: 'APP-B', refSvc: 'N/A (Single-Server)', tgtSvc: 'mule_ee_app_b', state: 'Running', mrt: '4.6.6', account: 'DOMAIN\\svc_sample$', status: 'CAPTURED', tone: 'pass' },
    ],
    wrapperRows: [
      { app: 'APP-A', prop: 'InitMemory', refVal: '-', tgtVal: '2048', scope: 'Memory Baseline', status: 'CAPTURED', tone: 'pass' },
      { app: 'APP-A', prop: 'MaxMemory', refVal: '-', tgtVal: '2048', scope: 'Memory Baseline', status: 'CAPTURED', tone: 'pass' },
      { app: 'APP-A', prop: 'JmxPort / JmxListening', refVal: '-', tgtVal: '31991 (Listening)', scope: 'JMX Listener', status: 'PASS', tone: 'pass' },
      { app: 'APP-B', prop: 'OracleJdbcCompliance', refVal: '-', tgtVal: 'Not Configured', scope: 'Wrapper Property', status: 'INFO', tone: 'info' },
      { app: 'APP-B', prop: 'CpsUseLocalFiles', refVal: '-', tgtVal: 'false', scope: 'CPS Property', status: 'CAPTURED', tone: 'pass' },
      { app: 'APP-B', prop: 'GcLogPath', refVal: '-', tgtVal: 'D:\\Connect\\APP-B\\logs\\gc.log', scope: 'GC Property', status: 'CAPTURED', tone: 'pass' },
    ],
    differences: [
      { category: 'Single-Server Mode', target: 'Comparison', detail: 'No Reference server selected. Single-Server mode captures baseline inventory and health without parity diffs.', status: 'INFO', tone: 'info' },
      { category: 'Environment Health', target: 'APP-B / Temp Folder', detail: 'Configured JavaTmpDir folder is missing on target-server.', status: 'WARNING', tone: 'warn' },
    ],
    actions: [
      { priority: 'Environment Health', title: 'Create missing JavaTmpDir folder for APP-B', detail: 'Ensure the temp directory referenced by APP-B exists on target-server.', status: 'WARNING', tone: 'warn' },
      { priority: 'Staged Identity Setup', title: 'Configure gMSA on target-server (if needed)', detail: 'Single-server mode can still run staged gMSA setup using DOMAIN\\svc_sample$ discovered from target-server MRTs.', status: 'INFO', tone: 'info' },
    ],
    summaryText: [
      'ENVIRONMENT VALIDATION REPORT v5 [SANITIZED DEMO]',
      'Mode      : Single-Server',
      'Customer  : SAMPLE',
      'Server    : target-server',
      'MRTs      : 2 Running (APP-A, APP-B · MRT 4.6.6)',
      'Wrappers  : 2/2 Captured',
      'ActiveMQ  : Running, Port 31080 Listening [PASS]',
      'CPS API   : HTTP 200 non-empty properties [PASS]',
      'Findings  : 1 WARNING (APP-B Temp folder missing)',
      'Decision  : BASELINE CAPTURED (0 Files / 0 Services Modified)',
    ].join('\n'),
  },
};

function initDemo(prefersReducedMotion) {
  const modeSingleBtn = document.getElementById('demo-mode-single');
  const modeCompareBtn = document.getElementById('demo-mode-compare');
  const runBtn = document.getElementById('demo-run-btn');
  const skipBtn = document.getElementById('demo-skip-btn');
  const resetBtn = document.getElementById('demo-reset-btn');
  const refPill = document.getElementById('demo-ref-pill');
  const seqStatus = document.getElementById('demo-sequence-status');
  const stepItems = Array.from(document.querySelectorAll('[data-demo-step]'));
  const resultsEl = document.getElementById('demo-results');
  const tabButtons = Array.from(document.querySelectorAll('[data-demo-tab]'));
  const tabPanels = Array.from(document.querySelectorAll('[data-demo-panel]'));
  const viewHtmlBtn = document.getElementById('demo-view-html-btn');
  const viewTxtBtn = document.getElementById('demo-view-txt-btn');
  const copySummaryBtn = document.getElementById('demo-copy-summary-btn');
  const copyFeedback = document.getElementById('demo-copy-feedback');
  const modal = document.getElementById('demo-evidence-modal');
  const modalBackdrop = document.getElementById('demo-modal-backdrop');
  const modalCloseBtn = document.getElementById('demo-modal-close');
  const modalTitle = document.getElementById('demo-modal-title');
  const modalBody = document.getElementById('demo-modal-body');

  if (!runBtn || !resultsEl) return;

  let currentMode = 'compare';
  let activeTimer = null;
  let lastFocusedEl = null;

  const clearTimer = () => {
    if (activeTimer !== null) {
      window.clearTimeout(activeTimer);
      activeTimer = null;
    }
  };

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const statusTag = (text, tone) =>
    `<span class="demo-status-tag demo-status-tag--${escapeHtml(tone)}">${escapeHtml(text)}</span>`;

  const setActiveTab = (tabName) => {
    tabButtons.forEach((btn) => {
      const isSelected = btn.getAttribute('data-demo-tab') === tabName;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
    });

    tabPanels.forEach((panel) => {
      const isMatch = panel.getAttribute('data-demo-panel') === tabName;
      panel.hidden = !isMatch;
    });
  };

  const renderResults = () => {
    const dataset = DEMO_DATA[currentMode];

    const summaryPanel = document.getElementById('demo-tab-summary');
    if (summaryPanel) {
      const kpisHtml = dataset.kpis
        .map(
          (k) => `
          <div class="demo-kpi">
            <span class="demo-kpi__label">${escapeHtml(k.label)}</span>
            <span class="demo-kpi__val demo-kpi__val--${escapeHtml(k.tone)}">${escapeHtml(k.val)}</span>
          </div>`
        )
        .join('');

      const rowsHtml = dataset.summaryRows
        .map(
          (r) => `
          <tr>
            <td><strong>${escapeHtml(r.item)}</strong></td>
            <td>${escapeHtml(r.detail)}</td>
            <td>${statusTag(r.status, r.tone)}</td>
          </tr>`
        )
        .join('');

      summaryPanel.innerHTML = `
        <div class="demo-kpis">${kpisHtml}</div>
        <div class="demo-table-wrap">
          <table class="demo-table">
            <thead><tr><th>Check Area</th><th>Observed Sample Detail</th><th>Status</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`;
    }

    const servicesPanel = document.getElementById('demo-tab-services');
    if (servicesPanel) {
      const rowsHtml = dataset.services
        .map(
          (s) => `
          <tr>
            <td><strong>${escapeHtml(s.app)}</strong></td>
            <td><code>${escapeHtml(s.refSvc)}</code></td>
            <td><code>${escapeHtml(s.tgtSvc)}</code></td>
            <td>${escapeHtml(s.state)}</td>
            <td>${escapeHtml(s.mrt)}</td>
            <td><code>${escapeHtml(s.account)}</code></td>
            <td>${statusTag(s.status, s.tone)}</td>
          </tr>`
        )
        .join('');

      servicesPanel.innerHTML = `
        <div class="demo-table-wrap">
          <table class="demo-table">
            <thead>
              <tr>
                <th>App</th>
                <th>Reference Service</th>
                <th>Target Service</th>
                <th>State</th>
                <th>MRT</th>
                <th>Service Account</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`;
    }

    const wrapperPanel = document.getElementById('demo-tab-wrapper');
    if (wrapperPanel) {
      const rowsHtml = dataset.wrapperRows
        .map(
          (w) => `
          <tr>
            <td><strong>${escapeHtml(w.app)}</strong></td>
            <td><code>${escapeHtml(w.prop)}</code></td>
            <td><code>${escapeHtml(w.refVal)}</code></td>
            <td><code>${escapeHtml(w.tgtVal)}</code></td>
            <td>${escapeHtml(w.scope)}</td>
            <td>${statusTag(w.status, w.tone)}</td>
          </tr>`
        )
        .join('');

      wrapperPanel.innerHTML = `
        <div class="demo-table-wrap">
          <table class="demo-table">
            <thead>
              <tr>
                <th>App</th>
                <th>Property</th>
                <th>Reference</th>
                <th>Target</th>
                <th>Rule Scope</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`;
    }

    const diffPanel = document.getElementById('demo-tab-differences');
    if (diffPanel) {
      diffPanel.innerHTML = `
        <div class="demo-finding-list">
          ${dataset.differences
            .map(
              (d) => `
            <div class="demo-finding-item">
              <div class="demo-finding-item__head">
                ${statusTag(d.status, d.tone)}
                <span>${escapeHtml(d.category)} &middot; ${escapeHtml(d.target)}</span>
              </div>
              <p class="demo-finding-item__detail">${escapeHtml(d.detail)}</p>
            </div>`
            )
            .join('')}
        </div>`;
    }

    const actionsPanel = document.getElementById('demo-tab-actions');
    if (actionsPanel) {
      actionsPanel.innerHTML = `
        <div class="demo-finding-list">
          ${dataset.actions
            .map(
              (a) => `
            <div class="demo-finding-item">
              <div class="demo-finding-item__head">
                ${statusTag(a.status, a.tone)}
                <span>${escapeHtml(a.priority)}: ${escapeHtml(a.title)}</span>
              </div>
              <p class="demo-finding-item__detail">${escapeHtml(a.detail)}</p>
            </div>`
            )
            .join('')}
        </div>`;
    }

    const evidenceOverview = document.getElementById('demo-evidence-overview');
    if (evidenceOverview) {
      evidenceOverview.innerHTML = `<pre class="demo-txt-pre">${escapeHtml(dataset.summaryText)}</pre>`;
    }

    resultsEl.hidden = false;
    setActiveTab('summary');
  };

  const resetSteps = () => {
    stepItems.forEach((step) => {
      step.classList.remove('is-running', 'is-done');
      const stateEl = step.querySelector('[data-step-state]');
      if (stateEl) stateEl.textContent = 'Pending';
    });
  };

  const completeAllSteps = () => {
    clearTimer();
    stepItems.forEach((step) => {
      step.classList.remove('is-running');
      step.classList.add('is-done');
      const stateEl = step.querySelector('[data-step-state]');
      if (stateEl) stateEl.textContent = 'Done';
    });
    runBtn.disabled = false;
    if (skipBtn) skipBtn.hidden = true;
    if (seqStatus) seqStatus.textContent = DEMO_DATA[currentMode].stepStatusDone;
    renderResults();
  };

  const resetDemo = () => {
    clearTimer();
    resetSteps();
    runBtn.disabled = false;
    if (skipBtn) skipBtn.hidden = true;
    resultsEl.hidden = true;
    if (copyFeedback) copyFeedback.textContent = '';
    if (seqStatus) {
      seqStatus.textContent = `Idle · ${DEMO_DATA[currentMode].modeLabel} mode selected`;
    }
  };

  const setMode = (mode) => {
    currentMode = mode === 'single' ? 'single' : 'compare';
    const isSingle = currentMode === 'single';
    if (modeSingleBtn) {
      modeSingleBtn.classList.toggle('is-active', isSingle);
      modeSingleBtn.setAttribute('aria-pressed', isSingle ? 'true' : 'false');
    }
    if (modeCompareBtn) {
      modeCompareBtn.classList.toggle('is-active', !isSingle);
      modeCompareBtn.setAttribute('aria-pressed', !isSingle ? 'true' : 'false');
    }
    if (refPill) {
      refPill.hidden = isSingle;
    }
    resetDemo();
  };

  const runValidation = () => {
    clearTimer();
    resetSteps();
    resultsEl.hidden = true;
    if (copyFeedback) copyFeedback.textContent = '';

    if (prefersReducedMotion) {
      completeAllSteps();
      return;
    }

    runBtn.disabled = true;
    if (skipBtn) skipBtn.hidden = false;

    let idx = 0;
    const advance = () => {
      if (idx > 0 && stepItems[idx - 1]) {
        stepItems[idx - 1].classList.remove('is-running');
        stepItems[idx - 1].classList.add('is-done');
        const prevState = stepItems[idx - 1].querySelector('[data-step-state]');
        if (prevState) prevState.textContent = 'Done';
      }

      if (idx >= stepItems.length) {
        completeAllSteps();
        return;
      }

      const currentStep = stepItems[idx];
      currentStep.classList.add('is-running');
      const stateEl = currentStep.querySelector('[data-step-state]');
      if (stateEl) stateEl.textContent = 'Running';
      if (seqStatus) {
        seqStatus.textContent = `Simulated step ${idx + 1} of ${stepItems.length} (${DEMO_DATA[currentMode].modeLabel})`;
      }

      idx += 1;
      activeTimer = window.setTimeout(advance, 420);
    };

    advance();
  };

  const openModal = (kind) => {
    if (!modal || !modalTitle || !modalBody) return;
    const dataset = DEMO_DATA[currentMode];
    lastFocusedEl = document.activeElement;

    if (kind === 'txt') {
      modalTitle.textContent = `EnvValidation_v5_SAMPLE_${currentMode}.txt (Local Sample)`;
      modalBody.innerHTML = `<pre class="demo-txt-pre">${escapeHtml(dataset.summaryText)}</pre>`;
    } else {
      modalTitle.textContent = `EnvValidation_v5_SAMPLE_${currentMode}.html (Local Sample)`;
      const kpisHtml = dataset.kpis
        .map(
          (k) => `
          <div class="demo-kpi">
            <span class="demo-kpi__label">${escapeHtml(k.label)}</span>
            <span class="demo-kpi__val demo-kpi__val--${escapeHtml(k.tone)}">${escapeHtml(k.val)}</span>
          </div>`
        )
        .join('');
      const diffHtml = dataset.differences
        .map(
          (d) => `
          <div class="demo-finding-item">
            <div class="demo-finding-item__head">
              ${statusTag(d.status, d.tone)}
              <span>${escapeHtml(d.category)} &middot; ${escapeHtml(d.target)}</span>
            </div>
            <p class="demo-finding-item__detail">${escapeHtml(d.detail)}</p>
          </div>`
        )
        .join('');
      modalBody.innerHTML = `
        <div class="demo-kpis">${kpisHtml}</div>
        <div class="demo-finding-list">${diffHtml}</div>`;
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (modalCloseBtn instanceof HTMLElement) {
      modalCloseBtn.focus();
    }
  };

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl instanceof HTMLElement) {
      lastFocusedEl.focus();
    }
  };

  if (modeSingleBtn) modeSingleBtn.addEventListener('click', () => setMode('single'));
  if (modeCompareBtn) modeCompareBtn.addEventListener('click', () => setMode('compare'));
  runBtn.addEventListener('click', runValidation);
  if (skipBtn) skipBtn.addEventListener('click', completeAllSteps);
  if (resetBtn) resetBtn.addEventListener('click', resetDemo);

  tabButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-demo-tab');
      if (targetTab) setActiveTab(targetTab);
    });

    btn.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (index + delta + tabButtons.length) % tabButtons.length;
        const nextBtn = tabButtons[nextIdx];
        const targetTab = nextBtn.getAttribute('data-demo-tab');
        if (targetTab) {
          setActiveTab(targetTab);
          nextBtn.focus();
        }
      }
    });
  });

  if (viewHtmlBtn) viewHtmlBtn.addEventListener('click', () => openModal('html'));
  if (viewTxtBtn) viewTxtBtn.addEventListener('click', () => openModal('txt'));
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeModal();
    }
  });

  if (copySummaryBtn) {
    copySummaryBtn.addEventListener('click', async () => {
      const text = DEMO_DATA[currentMode].summaryText;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          if (copyFeedback) copyFeedback.textContent = 'Sample summary copied to clipboard';
        } else if (copyFeedback) {
          copyFeedback.textContent = 'Clipboard unavailable in this browser context';
        }
      } catch {
        if (copyFeedback) copyFeedback.textContent = 'Clipboard permission denied';
      }
    });
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShowcase);
  } else {
    initShowcase();
  }
}
