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

const TERMINAL_SECTIONS = [
  {
    title: 'Header and Quick Summary',
    lines: [
      '====================================================================================',
      'MIGRATION VALIDATOR REPORT — VERSION 5',
      '[MODE: SANITIZED BROWSER SIMULATION]',
      '====================================================================================',
      'Customer   : SAMPLE',
      'Evidence ID: DEMO-20261210-001',
      'Reference  : ref-server',
      'Target     : target-server',
      'Changes    : 0 Files / 0 Services Modified',
      'Platform   : Windows',
      'Notice     : Illustrative sample only. No server connection was made.',
      '',
      'QUICK SUMMARY',
      '------------------------------------------------------------------------------------',
      'Applications Matched  : 2/2',
      'MRT Version           : Sample 4.x',
      'Memory Configuration  : 1/2 MRTs Matched',
      'Memory Differences    : 1',
      'Wrapper Match         : 1/2',
      'Services Running      : 2/2',
      'Operational Findings  : 1',
      'Decision              : VALIDATION REVIEW REQUIRED',
    ],
  },
  {
    title: 'Inventory and application mapping',
    lines: [
      'ENVIRONMENT INVENTORY',
      '------------------------------------------------------------------------------------',
      'Applications           : 2',
      'Services               : 2',
      'JConn_CPS Count        : 2',
      'ActiveMQ Required      : NO',
      'Java                   : Sample Java 8',
      '',
      '1. APPLICATION DISCOVERY & RUNTIME MAPPING',
      '------------------------------------------------------------------------------------',
      'Reference Applications : 2',
      'Target Applications    : 2',
      'Matched Applications   : 2',
      'Unmatched Applications : 0',
      '',
      '[PASS] APP-A -> APP-A [AUTO MATCHED]',
      '[PASS] APP-B -> APP-B [AUTO MATCHED]',
      '',
      'MRT RUNTIME INVENTORY',
      '------------------------------------------------------------------------------------',
      'APP-A                  MRT=Sample 4.x    [INFO]',
      'APP-B                  MRT=Sample 4.x    [INFO]',
      'MRT Version Summary    Consistent sample version [PASS]',
    ],
  },
  {
    title: 'Services and folders',
    lines: [
      '2. TARGET SERVICE & ACCOUNT VALIDATION',
      '------------------------------------------------------------------------------------',
      'Service              State      Start Mode       Account                 Status',
      '------------------------------------------------------------------------------------',
      'APP-A Service        Running    Automatic        SAMPLE\\sample-app$      [PASS]',
      'APP-B Service        Running    Delayed Auto     SAMPLE\\sample-app$      [PASS]',
      '',
      'Service Account Differences : [PASS] None',
      '',
      '3. DIRECTORY, JCONN & TEMP STRUCTURE',
      '------------------------------------------------------------------------------------',
      'Java runtime directory       Present on Reference and Target             [PASS]',
      'CPS integration directory    Present on Reference and Target             [PASS]',
      'Automation utility folder    Present on Reference and Target             [PASS]',
      'Temp Root                    Present on Reference and Target             [PASS]',
      'APP-A Temp Folder            Present on Reference and Target             [PASS]',
      'APP-B Temp Folder            Missing on Target                           [WARNING]',
      'Temp / Install Drive         Aligned                                     [PASS]',
    ],
  },
  {
    title: 'Environment, ActiveMQ, ports and CPS',
    lines: [
      '4. ENVIRONMENT VALIDATION',
      '------------------------------------------------------------------------------------',
      'Java Version          : Sample Java 8',
      'JAVA_HOME             : [SANITIZED]',
      'Resources             : CPU 24% | Memory 61% | Disk Free 148 GB          [PASS]',
      '',
      'ACTIVE MQ',
      '------------------------------------------------------------------------------------',
      'Installed             : NO',
      'Status                : [INFO] Not required in this sample',
      '',
      'PORT COLLISION ANALYSIS',
      '------------------------------------------------------------------------------------',
      '[PASS] No duplicate JMX or RMI ports detected',
      '',
      'CPS API FUNCTIONAL VALIDATION',
      '------------------------------------------------------------------------------------',
      'Execution Server       : target-server',
      'Endpoint Pattern       : http://target-server:9811/cps/api/v1/application/ji/properties',
      'APP-A                  Non-empty sample properties response               [PASS]',
      'APP-B                  Non-empty sample properties response               [PASS]',
    ],
  },
  {
    title: 'wrapper.conf',
    lines: [
      '5. WRAPPER CONFIGURATION',
      '------------------------------------------------------------------------------------',
      'Application   Property             Reference       Target          Status',
      '------------------------------------------------------------------------------------',
      'APP-A         InitMemory           1024            1024            [PASS]',
      'APP-A         MaxMemory            4096            2048            [FAIL]',
      'APP-A         MetaspaceSize        256m            256m            [PASS]',
      'APP-A         MaxMetaspaceSize     512m            512m            [PASS]',
      'APP-A         JmxPort              11992           11992           [PASS]',
      'APP-A         RmiPort              11993           11993           [PASS]',
      'APP-B         Selected properties  Matched         Matched         [PASS]',
    ],
  },
  {
    title: 'Logs and operational findings',
    lines: [
      '6. LOG ACTIVITY SUMMARY',
      '------------------------------------------------------------------------------------',
      'Application          Log File              Errors   Fatals   Exceptions   Status',
      '------------------------------------------------------------------------------------',
      'APP-A                app-a.log             0        0        0            [PASS]',
      'APP-B                app-b.log             1        0        1            [INFO]',
      '',
      'LOG FRESHNESS VALIDATION',
      '------------------------------------------------------------------------------------',
      'APP-A                 Last Update: SAMPLE CURRENT LOG                     [PASS]',
      'APP-B                 Last Update: SAMPLE CURRENT LOG                     [PASS]',
      '',
      'SERVICE START ACTIVITY — SAMPLE WINDOW',
      '------------------------------------------------------------------------------------',
      'APP-A Service         Starts=1                                          [INFO]',
      'APP-B Service         Starts=0                                          [PASS]',
      '',
      '7. OPERATIONAL FINDINGS',
      '------------------------------------------------------------------------------------',
      'OutOfMemoryError      Active Log: 0   Older Log: 0                       [PASS]',
      'BindException         Active Log: 1   Older Log: 0                       [INFO]',
      'AccessDeniedException Active Log: 0   Older Log: 0                       [PASS]',
      'UnknownHostException  Active Log: 0   Older Log: 0                       [PASS]',
      'ConnectException      Active Log: 0   Older Log: 0                       [PASS]',
      'SSLException          Active Log: 0   Older Log: 0                       [PASS]',
      'ORA-                  Active Log: 0   Older Log: 0                       [PASS]',
      'Permission denied     Active Log: 0   Older Log: 0                       [PASS]',
      'FileNotFoundException Active Log: 0   Older Log: 0                       [PASS]',
    ],
  },
  {
    title: 'Differences and actions',
    lines: [
      '8. ENVIRONMENT DIFFERENCES',
      '------------------------------------------------------------------------------------',
      'Only On Reference:',
      '  - Temp: APP-B',
      '',
      'Only On Target:',
      '  None',
      '',
      'Required On Target:',
      '  - Temp: APP-B',
      '',
      '9. FINDINGS & RECOMMENDED ACTIONS',
      '------------------------------------------------------------------------------------',
      '',
      'AUTOMATICALLY UPDATABLE',
      '----------------------------------------',
      '[FAIL] APP-A / MaxMemory: Reference=\'4096\' Target=\'2048\' | Required=\'Set value to 4096\'',
      '',
      'ENVIRONMENT BUILD REQUIRED',
      '----------------------------------------',
      '[WARNING] APP-B / Temp Folder: Reference=\'Present\' Target=\'Missing\' | Required=\'Create Matching Temp Folder\'',
      '',
      'INFORMATIONAL',
      '----------------------------------------',
      '[INFO] 1 operational finding occurrence(s) detected in active log files (BindException)',
      '',
      'Recommended review:',
      '  1. Confirm whether APP-B requires a matching Temp folder.',
      '  2. Review APP-A MaxMemory: Reference=4096, Target=2048.',
      '  3. Review the sample BindException.',
      '  4. Rerun Read / Validate after approved remediation.',
    ],
  },
  {
    title: 'Final result',
    lines: [
      '10. FINAL VALIDATION RESULT',
      '------------------------------------------------------------------------------------',
      'Application Discovery       : PASS',
      'Services                    : PASS',
      'Folders & Temp              : WARNING',
      'Environment & Java          : PASS',
      'Wrapper Comparison          : FAIL',
      'CPS API                     : PASS',
      'Operational Findings        : INFO',
      '',
      'Decision',
      '--------',
      'VALIDATION REVIEW REQUIRED',
      '',
      'FINAL RESULT : VALIDATION REVIEW REQUIRED',
      '====================================================================================',
      'This sample result is not production cutover approval.',
      '====================================================================================',
    ],
  },
];

const COMPARE_SECTIONS = TERMINAL_SECTIONS;

const SINGLE_SECTIONS = [
  {
    title: 'Header and Quick Summary',
    lines: [
      '====================================================================================',
      'MIGRATION VALIDATOR REPORT — VERSION 5',
      '[MODE: SANITIZED BROWSER SIMULATION]',
      '====================================================================================',
      'Customer   : SAMPLE',
      'Evidence ID: DEMO-20261210-002',
      'Server     : target-server [Single-Server Validation]',
      'Changes    : 0 Files / 0 Services Modified',
      'Platform   : Windows',
      'Notice     : Illustrative sample only. No server connection was made.',
      '',
      'QUICK SUMMARY',
      '------------------------------------------------------------------------------------',
      'Applications Detected : 2',
      'MRT Version           : Sample 4.x',
      'Wrappers Captured     : 2/2',
      'Services Running      : 2',
      'Operational Findings  : 1',
      'Decision              : ENVIRONMENT HEALTHY WITH OBSERVATIONS',
    ],
  },
  {
    title: 'Inventory and application discovery',
    lines: [
      'ENVIRONMENT INVENTORY',
      '------------------------------------------------------------------------------------',
      'Applications           : 2',
      'Services               : 2',
      'JConn_CPS Count        : 2',
      'ActiveMQ Required      : NO',
      'Java                   : Sample Java 8',
      '',
      '1. APPLICATION DISCOVERY & RUNTIME MAPPING',
      '------------------------------------------------------------------------------------',
      'Applications Detected : 2',
      '------------------------------------------------------------------------------------',
      'Status : [PASS]',
      'Running Mule applications detected successfully.',
      '  APP-A            D:\\Connect\\APP-A',
      '  APP-B            D:\\Connect\\APP-B',
      '',
      'MRT RUNTIME INVENTORY',
      '------------------------------------------------------------------------------------',
      'APP-A                  MRT=Sample 4.x    [INFO]',
      'APP-B                  MRT=Sample 4.x    [INFO]',
      'MRT Version Summary    Consistent sample version [PASS]',
    ],
  },
  {
    title: 'Services and folders',
    lines: [
      '2. SERVICE & ACCOUNT ASSIGNMENT',
      '------------------------------------------------------------------------------------',
      'Service              State      Start Mode       Account                 Status',
      '------------------------------------------------------------------------------------',
      'APP-A Service        Running    Automatic        SAMPLE\\sample-app$      [PASS]',
      'APP-B Service        Running    Delayed Auto     SAMPLE\\sample-app$      [PASS]',
      '',
      'Service Account Assignment : [PASS] (2/2)',
      '',
      '3. DIRECTORY, JCONN & TEMP STRUCTURE',
      '------------------------------------------------------------------------------------',
      'Java runtime directory       Present on selected server                  [PASS]',
      'CPS integration directory    Present on selected server                  [PASS]',
      'Automation utility folder    Present on selected server                  [PASS]',
      'Subfolders: JConn_CPS        Count=2                                     [INFO]',
      'Temp Root                    Present on selected server                  [PASS]',
      'Temp Application Folders     Detected=1 (Present: APP-A)                 [INFO]',
      'Temp / Install Drive         Aligned                                     [PASS]',
    ],
  },
  {
    title: 'Environment, ActiveMQ, ports and CPS',
    lines: [
      '4. ENVIRONMENT VALIDATION',
      '------------------------------------------------------------------------------------',
      'Java Version          : Sample Java 8',
      'JAVA_HOME             : [SANITIZED]',
      'Resources             : CPU 24% | Memory 61% | Disk Free 148 GB          [PASS]',
      '',
      'ACTIVE MQ',
      '------------------------------------------------------------------------------------',
      'Installed             : NO',
      'Status                : [INFO] Not required in this sample',
      '',
      'PORT COLLISION ANALYSIS',
      '------------------------------------------------------------------------------------',
      '[PASS] No duplicate JMX or RMI ports detected',
      '',
      'CPS API FUNCTIONAL VALIDATION',
      '------------------------------------------------------------------------------------',
      'Execution Server       : target-server',
      'Endpoint Pattern       : http://target-server:9811/cps/api/v1/application/ji/properties',
      'APP-A                  Non-empty sample properties response               [PASS]',
      'APP-B                  Non-empty sample properties response               [PASS]',
    ],
  },
  {
    title: 'wrapper.conf inventory',
    lines: [
      '5. WRAPPER CONFIGURATION (INVENTORY)',
      '------------------------------------------------------------------------------------',
      'Application   Property             Configured Value    Status',
      '------------------------------------------------------------------------------------',
      'APP-A         InitMemory           1024                [INFO]',
      'APP-A         MaxMemory            2048                [INFO]',
      'APP-A         MetaspaceSize        256m                [INFO]',
      'APP-A         MaxMetaspaceSize     512m                [INFO]',
      'APP-A         JmxPort              11992               [INFO]',
      'APP-A         JmxListening         Listening           [PASS]',
      'APP-B         Selected properties  Captured            [INFO]',
    ],
  },
  {
    title: 'Logs and operational findings',
    lines: [
      '6. LOG ACTIVITY SUMMARY',
      '------------------------------------------------------------------------------------',
      'Application          Log File              Errors   Fatals   Exceptions   Status',
      '------------------------------------------------------------------------------------',
      'APP-A                app-a.log             0        0        0            [PASS]',
      'APP-B                app-b.log             1        0        1            [INFO]',
      '',
      'LOG FRESHNESS VALIDATION',
      '------------------------------------------------------------------------------------',
      'APP-A                 Last Update: SAMPLE CURRENT LOG                     [PASS]',
      'APP-B                 Last Update: SAMPLE CURRENT LOG                     [PASS]',
      '',
      'SERVICE START ACTIVITY — SAMPLE WINDOW',
      '------------------------------------------------------------------------------------',
      'APP-A Service         Starts=1                                          [INFO]',
      'APP-B Service         Starts=0                                          [PASS]',
      '',
      '7. OPERATIONAL FINDINGS',
      '------------------------------------------------------------------------------------',
      'OutOfMemoryError      Active Log: 0   Older Log: 0                       [PASS]',
      'BindException         Active Log: 1   Older Log: 0                       [INFO]',
      'AccessDeniedException Active Log: 0   Older Log: 0                       [PASS]',
      'UnknownHostException  Active Log: 0   Older Log: 0                       [PASS]',
      'ConnectException      Active Log: 0   Older Log: 0                       [PASS]',
      'SSLException          Active Log: 0   Older Log: 0                       [PASS]',
      'ORA-                  Active Log: 0   Older Log: 0                       [PASS]',
      'Permission denied     Active Log: 0   Older Log: 0                       [PASS]',
      'FileNotFoundException Active Log: 0   Older Log: 0                       [PASS]',
    ],
  },
  {
    title: 'Comparison status and observations',
    lines: [
      '8. COMPARISON STATUS',
      '------------------------------------------------------------------------------------',
      '[INFO] Comparison was not performed because only one server was supplied.',
      '',
      '9. FINDINGS & RECOMMENDED ACTIONS',
      '------------------------------------------------------------------------------------',
      'INFORMATIONAL',
      '----------------------------------------',
      '[INFO] 1 operational finding occurrence(s) detected in active log files (BindException)',
      '[INFO] Single-server mode captures baseline inventory without Reference parity.',
      '',
      'Recommended review:',
      '  1. Review the sample BindException in operational context.',
      '  2. Confirm whether gMSA staging is required on target-server.',
      '  3. Run Reference-to-Target mode if baseline parity is needed.',
    ],
  },
  {
    title: 'Final result',
    lines: [
      '10. FINAL VALIDATION RESULT',
      '------------------------------------------------------------------------------------',
      'Application Discovery       : PASS',
      'Services                    : PASS',
      'Folders & Temp              : PASS',
      'Environment & Java          : PASS',
      'Wrapper Inventory           : PASS',
      'CPS API                     : PASS',
      'Operational Findings        : INFO',
      '',
      'Decision',
      '--------',
      'ENVIRONMENT HEALTHY WITH OBSERVATIONS',
      '',
      'FINAL RESULT : ENVIRONMENT HEALTHY WITH OBSERVATIONS',
      '====================================================================================',
      'This sample result is not production cutover approval.',
      '====================================================================================',
    ],
  },
];

const COPY_SUMMARY_COMPARE = [
  'MIGRATION VALIDATOR VERSION 5 — SAMPLE',
  'Mode: Reference-to-Target Browser Simulation',
  'Reference: ref-server',
  'Target: target-server',
  'Applications Matched: 2/2',
  'Memory Configuration: 1/2 MRTs Matched (1 Difference)',
  'Decision: VALIDATION REVIEW REQUIRED',
  'Findings: APP-A MaxMemory [FAIL]; APP-B Temp folder [WARNING]',
  'Operational Findings: 1 sample BindException',
  'Notice: Illustrative demo only. No environment was validated.',
].join('\n');

const COPY_SUMMARY_SINGLE = [
  'MIGRATION VALIDATOR VERSION 5 — SAMPLE',
  'Mode: Single-Server Browser Simulation',
  'Server: target-server',
  'Applications Detected: 2 (APP-A, APP-B)',
  'Wrappers Captured: 2/2',
  'Decision: ENVIRONMENT HEALTHY WITH OBSERVATIONS',
  'Operational Findings: 1 sample BindException',
  'Notice: Illustrative demo only. No environment was validated.',
].join('\n');

const HEADING_LINES = new Set([
  'MIGRATION VALIDATOR REPORT — VERSION 5',
  'QUICK SUMMARY',
  'ENVIRONMENT INVENTORY',
  '1. APPLICATION DISCOVERY & RUNTIME MAPPING',
  'MRT RUNTIME INVENTORY',
  '2. TARGET SERVICE & ACCOUNT VALIDATION',
  '2. SERVICE & ACCOUNT ASSIGNMENT',
  '3. DIRECTORY, JCONN & TEMP STRUCTURE',
  '4. ENVIRONMENT VALIDATION',
  'ACTIVE MQ',
  'PORT COLLISION ANALYSIS',
  'CPS API FUNCTIONAL VALIDATION',
  '5. WRAPPER CONFIGURATION',
  '5. WRAPPER CONFIGURATION (INVENTORY)',
  '6. LOG ACTIVITY SUMMARY',
  'LOG FRESHNESS VALIDATION',
  'SERVICE START ACTIVITY — SAMPLE WINDOW',
  '7. OPERATIONAL FINDINGS',
  '8. ENVIRONMENT DIFFERENCES',
  '8. COMPARISON STATUS',
  '9. FINDINGS & RECOMMENDED ACTIONS',
  '10. FINAL VALIDATION RESULT',
  'FINAL RESULT : VALIDATION REVIEW REQUIRED',
  'FINAL RESULT : ENVIRONMENT HEALTHY WITH OBSERVATIONS',
]);

function initDemo(prefersReducedMotion) {
  const modeSingleBtn = document.getElementById('demo-mode-single');
  const modeCompareBtn = document.getElementById('demo-mode-compare');
  const refValueEl = document.getElementById('demo-ref-value');
  const runBtn = document.getElementById('demo-run-btn');
  const readBtn = document.getElementById('demo-read-btn');
  const showFullBtn = document.getElementById('demo-show-full-btn');
  const pauseBtn = document.getElementById('demo-pause-btn');
  const resumeBtn = document.getElementById('demo-resume-btn');
  const resetBtn = document.getElementById('demo-reset-btn');
  const clearBtn = document.getElementById('demo-clear-btn');
  const revealCounter = document.getElementById('demo-reveal-counter');
  const demoShell = document.getElementById('demo-shell');

  const terminalEl = document.getElementById('demo-terminal');
  const terminalPlaceholder = document.getElementById('demo-terminal-placeholder');
  const terminalOutput = document.getElementById('demo-terminal-output');

  const statusPill = document.getElementById('demo-status-pill');
  const statusText = document.getElementById('demo-status-text');
  const progressBar = document.getElementById('demo-progressbar');
  const progressFill = document.getElementById('demo-progress-fill');

  const exportHtmlBtn = document.getElementById('demo-export-html-btn');
  const exportTxtBtn = document.getElementById('demo-export-txt-btn');
  const copySummaryBtn = document.getElementById('demo-copy-summary-btn');
  const copyFeedback = document.getElementById('demo-copy-feedback');

  const modal = document.getElementById('demo-evidence-modal');
  const modalBackdrop = document.getElementById('demo-modal-backdrop');
  const modalCloseBtn = document.getElementById('demo-modal-close');
  const modalTitle = document.getElementById('demo-modal-title');
  const modalBody = document.getElementById('demo-modal-body');

  if (!terminalEl || !terminalOutput) return;

  let currentMode = 'compare';
  let revealedCount = 0;
  let activeTimer = null;
  let simState = 'ready'; // 'ready' | 'running' | 'paused' | 'completed'
  let lastFocusedEl = null;

  const getActiveSections = () =>
    currentMode === 'single' ? SINGLE_SECTIONS : COMPARE_SECTIONS;

  const getCopySummaryText = () =>
    currentMode === 'single' ? COPY_SUMMARY_SINGLE : COPY_SUMMARY_COMPARE;

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const colorizeTokens = (safeText) =>
    safeText
      .replace(/\[PASS\]/g, '<span class="term-tok term-tok--pass">[PASS]</span>')
      .replace(/\[INFO\]/g, '<span class="term-tok term-tok--info">[INFO]</span>')
      .replace(/\[WARNING\]/g, '<span class="term-tok term-tok--warn">[WARNING]</span>')
      .replace(/\[FAIL\]/g, '<span class="term-tok term-tok--fail">[FAIL]</span>');

  const formatTerminalLine = (line) => {
    if (line === '') {
      return '<div class="v5-term-line">&nbsp;</div>';
    }
    const safe = escapeHtml(line);
    if (/^[=-]{20,}$/.test(line)) {
      return `<div class="v5-term-line v5-term-line--rule">${safe}</div>`;
    }
    if (HEADING_LINES.has(line)) {
      return `<div class="v5-term-line v5-term-line--heading">${colorizeTokens(safe)}</div>`;
    }
    if (line === 'VALIDATION REVIEW REQUIRED') {
      return `<div class="v5-term-line term-tok term-tok--fail">${safe}</div>`;
    }
    if (line === 'ENVIRONMENT HEALTHY WITH OBSERVATIONS') {
      return `<div class="v5-term-line term-tok term-tok--pass">${safe}</div>`;
    }
    if (line === 'Decision' || line === '--------' || line === 'Recommended review:') {
      return `<div class="v5-term-line v5-term-line--subhead">${safe}</div>`;
    }
    return `<div class="v5-term-line">${colorizeTokens(safe)}</div>`;
  };

  const renderSectionNode = (section) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'v5-term-section';
    wrapper.innerHTML = section.lines.map(formatTerminalLine).join('');
    return wrapper;
  };

  const getFullTxtReport = () =>
    getActiveSections().map((sec) => sec.lines.join('\n')).join('\n\n');

  const clearTimer = () => {
    if (activeTimer !== null) {
      window.clearTimeout(activeTimer);
      activeTimer = null;
    }
  };

  const updateStatusUI = (state, message) => {
    const sections = getActiveSections();
    const pct = Math.round((revealedCount / sections.length) * 100);
    if (progressFill) progressFill.style.width = `${pct}%`;
    if (progressBar) progressBar.setAttribute('aria-valuenow', String(pct));
    if (revealCounter) {
      revealCounter.textContent = `Section ${revealedCount} of ${sections.length}`;
    }

    if (statusPill) {
      statusPill.className = 'v5-status-pill';
      if (state === 'running' || state === 'paused') {
        statusPill.classList.add('v5-status-pill--validating');
        statusPill.textContent = '[ VALIDATING ]';
      } else if (state === 'completed') {
        statusPill.classList.add('v5-status-pill--completed');
        statusPill.textContent = '[ COMPLETED ]';
      } else {
        statusPill.classList.add('v5-status-pill--ready');
        statusPill.textContent = '[ READY ]';
      }
    }

    if (statusText) statusText.textContent = message;
    if (pauseBtn) pauseBtn.disabled = state !== 'running';
    if (resumeBtn) resumeBtn.disabled = state !== 'paused';
  };

  const appendNextSection = () => {
    const sections = getActiveSections();
    if (revealedCount >= sections.length) {
      clearTimer();
      simState = 'completed';
      updateStatusUI('completed', 'Sample validation finished');
      return;
    }

    if (terminalPlaceholder) terminalPlaceholder.hidden = true;
    terminalOutput.hidden = false;

    const section = sections[revealedCount];
    terminalOutput.appendChild(renderSectionNode(section));
    revealedCount += 1;

    terminalEl.scrollTop = terminalEl.scrollHeight;

    if (revealedCount >= sections.length) {
      clearTimer();
      simState = 'completed';
      updateStatusUI('completed', 'Sample validation finished');
      return;
    }

    updateStatusUI('running', 'Running sanitized browser simulation');
    activeTimer = window.setTimeout(appendNextSection, 520);
  };

  const showFullResult = () => {
    const sections = getActiveSections();
    clearTimer();
    if (terminalPlaceholder) terminalPlaceholder.hidden = true;
    terminalOutput.hidden = false;
    terminalOutput.innerHTML = '';

    sections.forEach((sec) => {
      terminalOutput.appendChild(renderSectionNode(sec));
    });

    revealedCount = sections.length;
    simState = 'completed';
    updateStatusUI('completed', 'Sample validation finished');
    terminalEl.scrollTop = 0;
  };

  const resetDemo = () => {
    clearTimer();
    revealedCount = 0;
    simState = 'ready';
    terminalOutput.innerHTML = '';
    terminalOutput.hidden = true;
    if (terminalPlaceholder) terminalPlaceholder.hidden = false;
    if (copyFeedback) copyFeedback.textContent = '';
    updateStatusUI('ready', 'Fixed sample data loaded');
  };

  const startValidation = (shouldScroll = false) => {
    clearTimer();
    if (shouldScroll && demoShell) {
      demoShell.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }

    if (prefersReducedMotion) {
      showFullResult();
      return;
    }

    revealedCount = 0;
    simState = 'running';
    terminalOutput.innerHTML = '';
    if (copyFeedback) copyFeedback.textContent = '';
    updateStatusUI('running', 'Running sanitized browser simulation');
    appendNextSection();
  };

  const pauseValidation = () => {
    if (simState !== 'running') return;
    clearTimer();
    simState = 'paused';
    updateStatusUI('paused', 'Paused sanitized browser simulation');
  };

  const resumeValidation = () => {
    if (simState !== 'paused') return;
    simState = 'running';
    updateStatusUI('running', 'Running sanitized browser simulation');
    appendNextSection();
  };

  const renderHtmlDashboardPreview = () => {
    const sections = getActiveSections();
    const fullTerminalHtml = sections
      .map((sec) => `<div class="v5-term-section">${sec.lines.map(formatTerminalLine).join('')}</div>`)
      .join('');

    if (currentMode === 'single') {
      return `
        <div class="html-dash">
          <div class="html-dash__hero" style="background:linear-gradient(135deg, #065f46 0%, #111827 70%); border-color:rgba(52, 211, 153, 0.4);">
            <div class="html-dash__meta" style="color:#6ee7b7;">MIGRATION VALIDATOR VERSION 5 &middot; SINGLE-SERVER DASHBOARD PREVIEW &middot; EVIDENCE ID: DEMO-20261210-002</div>
            <div class="html-dash__verdict">ENVIRONMENT HEALTHY WITH OBSERVATIONS</div>
            <div class="html-dash__sub">Customer: SAMPLE &middot; Server: target-server (Single-Server Mode) &middot; Changes: 0 Files / 0 Services Modified</div>
          </div>

          <div class="html-dash__tabs" role="tablist" aria-label="HTML Report Preview tabs">
            <button type="button" class="html-dash__tab is-active" role="tab" aria-selected="true" data-html-tab="dashboard">Dashboard View</button>
            <button type="button" class="html-dash__tab" role="tab" aria-selected="false" data-html-tab="terminal">Terminal Output</button>
          </div>

          <div data-html-panel="dashboard">
            <div class="demo-kpis">
              <div class="demo-kpi"><span class="demo-kpi__label">APPLICATIONS DETECTED</span><span class="demo-kpi__val demo-kpi__val--pass">2</span></div>
              <div class="demo-kpi"><span class="demo-kpi__label">MEMORY MATCH</span><span class="demo-kpi__val demo-kpi__val--info">N/A</span></div>
              <div class="demo-kpi"><span class="demo-kpi__label">WRAPPERS CAPTURED</span><span class="demo-kpi__val demo-kpi__val--pass">2 / 2</span></div>
              <div class="demo-kpi"><span class="demo-kpi__label">SERVICES RUNNING</span><span class="demo-kpi__val demo-kpi__val--pass">2 / 2</span></div>
              <div class="demo-kpi"><span class="demo-kpi__label">DIFFS</span><span class="demo-kpi__val demo-kpi__val--info">N/A</span></div>
              <div class="demo-kpi"><span class="demo-kpi__label">CPS API STATUS</span><span class="demo-kpi__val demo-kpi__val--pass">PASS (2/2)</span></div>
            </div>

            <h4 class="html-dash__section-title">Services &amp; Applications Detected (2)</h4>
            <div class="demo-table-wrap">
              <table class="demo-table">
                <thead><tr><th>Application</th><th>Service</th><th>State</th><th>Start Mode</th><th>Account</th><th>Status</th></tr></thead>
                <tbody>
                  <tr><td><strong>APP-A</strong></td><td><code>APP-A Service</code></td><td>Running</td><td>Automatic</td><td><code>SAMPLE\\sample-app$</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                  <tr><td><strong>APP-B</strong></td><td><code>APP-B Service</code></td><td>Running</td><td>Delayed Auto</td><td><code>SAMPLE\\sample-app$</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                </tbody>
              </table>
            </div>

            <h4 class="html-dash__section-title">Wrapper Inventory (Captured)</h4>
            <div class="demo-table-wrap">
              <table class="demo-table">
                <thead><tr><th>Application</th><th>Property</th><th>Configured Value</th><th>Status</th></tr></thead>
                <tbody>
                  <tr><td>APP-A</td><td><code>InitMemory / MaxMemory</code></td><td><code>1024 / 2048</code></td><td><span class="demo-status-tag demo-status-tag--info">INFO</span></td></tr>
                  <tr><td>APP-A</td><td><code>MetaspaceSize / MaxMetaspaceSize</code></td><td><code>256m / 512m</code></td><td><span class="demo-status-tag demo-status-tag--info">INFO</span></td></tr>
                  <tr><td>APP-A</td><td><code>JmxListening</code></td><td><code>Listening (11992)</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                  <tr><td>APP-B</td><td><code>Selected properties</code></td><td><code>Captured</code></td><td><span class="demo-status-tag demo-status-tag--info">INFO</span></td></tr>
                </tbody>
              </table>
            </div>

            <h4 class="html-dash__section-title">Comparison Status &amp; Observations</h4>
            <div class="demo-finding-list">
              <div class="demo-finding-item">
                <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--info">INFO</span><span>Single-Server Mode</span></div>
                <p class="demo-finding-item__detail">Comparison was not performed because only one server was supplied.</p>
              </div>
              <div class="demo-finding-item">
                <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--info">INFO</span><span>Operational Finding &middot; BindException</span></div>
                <p class="demo-finding-item__detail">Active Log: 1 &middot; Older Log: 0 (review the sample BindException in operational context).</p>
              </div>
            </div>
          </div>

          <div data-html-panel="terminal" hidden>
            <div class="v5-terminal" style="height:380px;">
              <div class="v5-terminal__output">${fullTerminalHtml}</div>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="html-dash">
        <div class="html-dash__hero html-dash__hero--review">
          <div class="html-dash__meta">MIGRATION VALIDATOR VERSION 5 &middot; SANITIZED HTML DASHBOARD PREVIEW &middot; EVIDENCE ID: DEMO-20261210-001</div>
          <div class="html-dash__verdict">VALIDATION REVIEW REQUIRED</div>
          <div class="html-dash__sub">Customer: SAMPLE &middot; Reference: ref-server (Read-Only) &middot; Target: target-server &middot; Changes: 0 Files / 0 Services Modified</div>
        </div>

        <div class="html-dash__tabs" role="tablist" aria-label="HTML Report Preview tabs">
          <button type="button" class="html-dash__tab is-active" role="tab" aria-selected="true" data-html-tab="dashboard">Dashboard View</button>
          <button type="button" class="html-dash__tab" role="tab" aria-selected="false" data-html-tab="terminal">Terminal Output</button>
        </div>

        <div data-html-panel="dashboard">
          <div class="demo-kpis">
            <div class="demo-kpi"><span class="demo-kpi__label">APPLICATIONS MATCHED</span><span class="demo-kpi__val demo-kpi__val--pass">2 / 2</span></div>
            <div class="demo-kpi"><span class="demo-kpi__label">MEMORY MATCH</span><span class="demo-kpi__val demo-kpi__val--warn">1 / 2 MRTs</span></div>
            <div class="demo-kpi"><span class="demo-kpi__label">WRAPPER MATCH</span><span class="demo-kpi__val demo-kpi__val--fail">1 / 2 MATCH</span></div>
            <div class="demo-kpi"><span class="demo-kpi__label">SERVICES RUNNING</span><span class="demo-kpi__val demo-kpi__val--pass">2 / 2</span></div>
            <div class="demo-kpi"><span class="demo-kpi__label">FOLDERS &amp; TEMP</span><span class="demo-kpi__val demo-kpi__val--warn">1 WARNING</span></div>
            <div class="demo-kpi"><span class="demo-kpi__label">CPS API STATUS</span><span class="demo-kpi__val demo-kpi__val--pass">PASS (2/2)</span></div>
          </div>

          <h4 class="html-dash__section-title">Services &amp; Applications Matched (2/2)</h4>
          <div class="demo-table-wrap">
            <table class="demo-table">
              <thead><tr><th>Application</th><th>Reference / Target Service</th><th>State</th><th>Start Mode</th><th>Account</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td><strong>APP-A</strong></td><td><code>APP-A Service</code></td><td>Running</td><td>Automatic</td><td><code>SAMPLE\\sample-app$</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td><strong>APP-B</strong></td><td><code>APP-B Service</code></td><td>Running</td><td>Delayed Auto</td><td><code>SAMPLE\\sample-app$</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
              </tbody>
            </table>
          </div>

          <h4 class="html-dash__section-title">Folders &amp; Temp Structure</h4>
          <div class="demo-table-wrap">
            <table class="demo-table">
              <thead><tr><th>Directory Check</th><th>Observation</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>Java runtime directory</td><td>Present on Reference and Target</td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>CPS integration directory</td><td>Present on Reference and Target</td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>Automation utility folder</td><td>Present on Reference and Target</td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>Temp Root &amp; APP-A Temp Folder</td><td>Present on Reference and Target (Drive Aligned)</td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>APP-B Temp Folder</td><td>Missing on Target</td><td><span class="demo-status-tag demo-status-tag--warn">WARNING</span></td></tr>
              </tbody>
            </table>
          </div>

          <h4 class="html-dash__section-title">Wrapper Configuration</h4>
          <div class="demo-table-wrap">
            <table class="demo-table">
              <thead><tr><th>Application</th><th>Property</th><th>Reference</th><th>Target</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>APP-A</td><td><code>InitMemory</code></td><td><code>1024</code></td><td><code>1024</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td><strong>APP-A</strong></td><td><code>MaxMemory</code></td><td><code>4096</code></td><td><code>2048</code></td><td><span class="demo-status-tag demo-status-tag--fail">FAIL</span></td></tr>
                <tr><td>APP-A</td><td><code>MetaspaceSize / MaxMetaspaceSize</code></td><td><code>256m / 512m</code></td><td><code>256m / 512m</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>APP-A</td><td><code>JmxPort / RmiPort</code></td><td><code>11992 / 11993</code></td><td><code>11992 / 11993</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
                <tr><td>APP-B</td><td><code>Selected properties</code></td><td><code>Matched</code></td><td><code>Matched</code></td><td><span class="demo-status-tag demo-status-tag--pass">PASS</span></td></tr>
              </tbody>
            </table>
          </div>

          <h4 class="html-dash__section-title">Operational Findings, Differences &amp; Recommended Actions</h4>
          <div class="demo-finding-list">
            <div class="demo-finding-item">
              <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--fail">FAIL</span><span>Automatically Updatable &middot; APP-A / MaxMemory</span></div>
              <p class="demo-finding-item__detail">Reference='4096' Target='2048' &middot; Required='Set value to 4096' (explicit approval required; disabled in demo).</p>
            </div>
            <div class="demo-finding-item">
              <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--warn">WARNING</span><span>Environment Difference &middot; APP-B Temp Folder</span></div>
              <p class="demo-finding-item__detail">Only On Reference / Required On Target: Temp: APP-B. Only On Target: None.</p>
            </div>
            <div class="demo-finding-item">
              <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--info">INFO</span><span>Operational Finding &middot; BindException</span></div>
              <p class="demo-finding-item__detail">Active Log: 1 &middot; Older Log: 0 (review the sample BindException in operational context).</p>
            </div>
            <div class="demo-finding-item">
              <div class="demo-finding-item__head"><span class="demo-status-tag demo-status-tag--fail">REVIEW</span><span>Recommended Review</span></div>
              <p class="demo-finding-item__detail">1. Confirm APP-B Temp folder &middot; 2. Review APP-A MaxMemory (4096 vs 2048) &middot; 3. Review sample BindException &middot; 4. Rerun Read / Validate after approved remediation.</p>
            </div>
          </div>
        </div>

        <div data-html-panel="terminal" hidden>
          <div class="v5-terminal" style="height:380px;">
            <div class="v5-terminal__output">${fullTerminalHtml}</div>
          </div>
        </div>
      </div>
    `;
  };

  const openModal = (kind) => {
    if (!modal || !modalTitle || !modalBody) return;
    lastFocusedEl = document.activeElement;

    if (kind === 'txt') {
      modalTitle.textContent = 'EnvValidation_v5_SAMPLE_DEMO.txt (Sanitized Local Preview)';
      modalBody.innerHTML = `<pre class="demo-txt-pre">${escapeHtml(getFullTxtReport())}</pre>`;
    } else {
      modalTitle.textContent = 'EnvValidation_v5_SAMPLE_DEMO.html (Sanitized Dashboard Preview)';
      modalBody.innerHTML = renderHtmlDashboardPreview();

      const modalTabs = Array.from(modalBody.querySelectorAll('[data-html-tab]'));
      const modalPanels = Array.from(modalBody.querySelectorAll('[data-html-panel]'));
      const setModalTab = (target) => {
        modalTabs.forEach((t) => {
          const active = t.getAttribute('data-html-tab') === target;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
          t.setAttribute('tabindex', active ? '0' : '-1');
        });
        modalPanels.forEach((p) => {
          p.hidden = p.getAttribute('data-html-panel') !== target;
        });
      };

      setModalTab('dashboard');
      modalTabs.forEach((tab, index) => {
        tab.addEventListener('click', () => {
          const target = tab.getAttribute('data-html-tab');
          if (target) setModalTab(target);
        });
        tab.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const delta = event.key === 'ArrowRight' ? 1 : -1;
            const nextTab = modalTabs[(index + delta + modalTabs.length) % modalTabs.length];
            const target = nextTab.getAttribute('data-html-tab');
            if (target) {
              setModalTab(target);
              nextTab.focus();
            }
          }
        });
      });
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
    if (refValueEl) {
      refValueEl.textContent = isSingle ? '— (Not required in Single-Server)' : 'ref-server';
      refValueEl.classList.toggle('v5-field__readonly--muted', isSingle);
    }
    resetDemo();
  };

  if (modeSingleBtn) modeSingleBtn.addEventListener('click', () => setMode('single'));
  if (modeCompareBtn) modeCompareBtn.addEventListener('click', () => setMode('compare'));
  if (runBtn) runBtn.addEventListener('click', () => startValidation(true));
  if (readBtn) readBtn.addEventListener('click', () => startValidation(false));
  if (showFullBtn) showFullBtn.addEventListener('click', showFullResult);
  if (pauseBtn) pauseBtn.addEventListener('click', pauseValidation);
  if (resumeBtn) resumeBtn.addEventListener('click', resumeValidation);
  if (resetBtn) resetBtn.addEventListener('click', resetDemo);
  if (clearBtn) clearBtn.addEventListener('click', resetDemo);

  if (exportHtmlBtn) exportHtmlBtn.addEventListener('click', () => openModal('html'));
  if (exportTxtBtn) exportTxtBtn.addEventListener('click', () => openModal('txt'));
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeModal();
    }
  });

  if (copySummaryBtn) {
    copySummaryBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(getCopySummaryText());
          if (copyFeedback) copyFeedback.textContent = 'Sanitized sample summary copied';
        } else if (copyFeedback) {
          copyFeedback.textContent = 'Clipboard unavailable in this browser context';
        }
      } catch {
        if (copyFeedback) copyFeedback.textContent = 'Clipboard permission denied';
      }
    });
  }

  updateStatusUI('ready', 'Fixed sample data loaded');
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShowcase);
  } else {
    initShowcase();
  }
}
