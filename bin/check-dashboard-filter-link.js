/**
 * Dashboard Filter Parameter Link Protection Checker (Minimal Version)
 * ================================================================
 * 
 * This lightweight script verifies the Dashboard filter parameter flow invariants.
 * Uses only Node.js built-in modules (no npm dependencies required).
 * 
 * Invariants checked:
 * 1. setParameterValue sets isDraft based on !getIsAutoApplyFilters()
 * 2. fetchCardDataAction only reads parameterValues (not draftParameterValues)
 * 3. applyParameters uses parameter_mappings to generate datasetQuery.parameters
 * 4. Backend validation entry points exist (resolve-param-for-card, check-allowed-parameter-value-type)
 */

const fs = require('fs');
const path = require('path');

const FRONTEND_PATH = path.join(process.cwd(), 'frontend', 'src', 'metabase');
const BACKEND_PATH = path.join(process.cwd(), 'src', 'metabase');
const BACKEND_TEST_PATH = path.join(process.cwd(), 'test', 'metabase');

const CHECKS = [
  {
    name: 'setParameterValue uses !getIsAutoApplyFilters for isDraft',
    file: path.join(FRONTEND_PATH, 'dashboard', 'actions', 'parameters.tsx'),
    patterns: [
      /const isSettingDraftParameterValues.*=.*!getIsAutoApplyFilters/,
      /isDraft: isSettingDraftParameterValues/,
    ],
  },
  {
    name: 'parameterValues reducer checks !isDraft before updating',
    file: path.join(FRONTEND_PATH, 'dashboard', 'reducers-typed.ts'),
    patterns: [/if \(!isDraft\)/],
  },
  {
    name: 'draftParameterValues reducer updates without checking isDraft',
    file: path.join(FRONTEND_PATH, 'dashboard', 'reducers.ts'),
    patterns: [
      /SET_PARAMETER_VALUE/,
      /payload:.*\{ id, value \}/,
    ],
  },
  {
    name: 'fetchCardDataAction reads parameterValues (not draft)',
    file: path.join(FRONTEND_PATH, 'dashboard', 'actions', 'data-fetching.ts'),
    patterns: [
      /parameterValues.*=.*getState\(\)\.dashboard\.parameterValues/,
    ],
    negativePatterns: [
      /draftParameterValues.*=.*getState\(\)\.dashboard\.draftParameterValues/,
    ],
  },
  {
    name: 'fetchCardDataAction passes parameterValues to applyParameters',
    file: path.join(FRONTEND_PATH, 'dashboard', 'actions', 'data-fetching.ts'),
    patterns: [
      /applyParameters\(.*savedParameters.*parameterValues.*parameter_mappings/,
    ],
  },
  {
    name: 'applyParameters uses parameterMappings',
    file: path.join(FRONTEND_PATH, 'common', 'utils', 'card.ts'),
    patterns: [
      /parameterMappings/,
      /_.findWhere\(parameterMappings/,
      /mapping\.target/,
    ],
  },
  {
    name: 'Backend: resolve-param-for-card exists',
    file: path.join(BACKEND_PATH, 'query_processor', 'dashboard.clj'),
    patterns: [
      /defn?\s+-?resolve-param-for-card/,
      /defn?\s+-?resolve-params-for-query/,
    ],
  },
  {
    name: 'Backend: check-allowed-parameter-value-type exists',
    file: path.join(BACKEND_PATH, 'query_processor', 'card.clj'),
    patterns: [
      /defn?\s+-?check-allowed-parameter-value-type/,
    ],
  },
  {
    name: 'Backend test: resolve-parameters-validation-test exists',
    file: path.join(BACKEND_TEST_PATH, 'query_processor', 'dashboard_test.clj'),
    patterns: [
      /deftest\s+resolve-parameters-validation-test/,
      /resolve-params-for-query/,
      /check-allowed-parameter-value-type/,
    ],
  },
];

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (e) {
    return null;
  }
}

function matchesPattern(content, pattern) {
  if (typeof pattern === 'string') {
    return content.includes(pattern);
  }
  return pattern.test(content);
}

function runChecks() {
  console.log('='.repeat(60));
  console.log('Dashboard Filter Parameter Link Protection Check');
  console.log('='.repeat(60));
  console.log('');

  let allPassed = true;
  const results = [];

  for (const check of CHECKS) {
    const content = readFile(check.file);
    const checkResult = {
      name: check.name,
      file: check.file,
      passed: true,
      details: [],
    };

    if (!content) {
      checkResult.passed = false;
      checkResult.details.push('File not found');
    } else {
      for (const pattern of check.patterns) {
        if (matchesPattern(content, pattern)) {
          checkResult.details.push(`[PASS] Found pattern: ${pattern}`);
        } else {
          checkResult.passed = false;
          checkResult.details.push(`[FAIL] Missing pattern: ${pattern}`);
        }
      }

      if (check.negativePatterns) {
        for (const pattern of check.negativePatterns) {
          if (!matchesPattern(content, pattern)) {
            checkResult.details.push(`[PASS] Correctly absent: ${pattern}`);
          } else {
            checkResult.passed = false;
            checkResult.details.push(`[FAIL] Should not exist: ${pattern}`);
          }
        }
      }
    }

    results.push(checkResult);
    if (!checkResult.passed) {
      allPassed = false;
    }
  }

  for (const result of results) {
    const status = result.passed ? '[PASS]' : '[FAIL]';
    console.log(`${status} ${result.name}`);
    console.log(`       File: ${path.relative(process.cwd(), result.file)}`);
    for (const detail of result.details) {
      console.log(`       ${detail}`);
    }
    console.log('');
  }

  console.log('='.repeat(60));
  console.log('SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total checks: ${results.length}`);
  console.log(`Passed: ${results.filter(r => r.passed).length}`);
  console.log(`Failed: ${results.filter(r => !r.passed).length}`);
  console.log('');

  if (allPassed) {
    console.log('ALL LINK PROTECTION CHECKS PASSED!');
    console.log('');
    console.log('Protected invariants:');
    console.log('  1. setParameterValue sets isDraft based on auto-apply setting');
    console.log('  2. parameterValues only updates when !isDraft');
    console.log('  3. draftParameterValues always updates');
    console.log('  4. fetchCardDataAction reads only parameterValues');
    console.log('  5. applyParameters uses parameter_mappings');
    console.log('  6. Backend validation entry points exist');
    process.exit(0);
  } else {
    console.error('SOME LINK PROTECTION CHECKS FAILED!');
    console.error('');
    console.error('The Dashboard filter parameter flow may be broken.');
    console.error('Please check the failing tests above.');
    process.exit(1);
  }
}

runChecks();
