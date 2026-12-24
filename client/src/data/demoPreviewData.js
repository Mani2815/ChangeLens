/**
 * Standalone synthetic demonstration data for the public read-only preview (/demo)
 * and the landing page interactive graph (/).
 *
 * These records are NEVER persisted to MongoDB, NEVER sent to protected backend APIs,
 * and do NOT represent executed software tests or production systems.
 */

export const GITHUB_REPO_URL = 'https://github.com/Mani2815/ChangeLens';

export const DEMO_SCENARIOS = [
  {
    id: 'shopflow',
    projectName: 'ShopFlow',
    domain: 'E-commerce Platform',
    summary:
      'Six services modeling checkout, catalog, inventory, payment, and notification dependencies. Changing the Inventory Database propagates through two direct APIs into the customer Storefront.',
    changeRequest: {
      title: 'Add warehouse reservation lock columns to Inventory Database',
      description:
        'Illustrative schema change adding atomic reservation-lock columns so concurrent checkouts do not oversell limited stock.',
      changeType: 'database_schema_change',
      changeTypeLabel: 'Database Schema Change',
      priority: 'high',
      targetServiceId: 'sf-inv-db',
      graphRevision: 4,
    },
    services: [
      {
        _id: 'sf-storefront',
        name: 'Storefront',
        type: 'frontend',
        criticality: 'critical',
        description:
          'Customer-facing web app for browsing products, cart management, and checkout.',
      },
      {
        _id: 'sf-catalog',
        name: 'Product Catalog API',
        type: 'backend',
        criticality: 'high',
        description: 'Serves product listings, pricing, search, and stock availability metadata.',
      },
      {
        _id: 'sf-order',
        name: 'Order Service',
        type: 'backend',
        criticality: 'critical',
        description:
          'Coordinates checkout, order lifecycle, payment capture, and fulfillment events.',
      },
      {
        _id: 'sf-inv-db',
        name: 'Inventory Database',
        type: 'database',
        criticality: 'high',
        description:
          'Primary stock and reservation ledger for SKU quantities and warehouse allocations.',
      },
      {
        _id: 'sf-payment',
        name: 'Payment Service',
        type: 'external_service',
        criticality: 'critical',
        description:
          'External payment gateway adapter handling authorizations, captures, and refunds.',
      },
      {
        _id: 'sf-notify',
        name: 'Notification Service',
        type: 'external_service',
        criticality: 'medium',
        description: 'Sends order confirmations, shipping updates, and payment failure alerts.',
      },
    ],
    // A -> B means A depends on B.
    dependencies: [
      {
        _id: 'sf-d1',
        sourceServiceId: 'sf-storefront',
        targetServiceId: 'sf-catalog',
        type: 'API',
      },
      {
        _id: 'sf-d2',
        sourceServiceId: 'sf-storefront',
        targetServiceId: 'sf-order',
        type: 'API',
      },
      {
        _id: 'sf-d3',
        sourceServiceId: 'sf-catalog',
        targetServiceId: 'sf-inv-db',
        type: 'data',
      },
      {
        _id: 'sf-d4',
        sourceServiceId: 'sf-order',
        targetServiceId: 'sf-inv-db',
        type: 'data',
      },
      {
        _id: 'sf-d5',
        sourceServiceId: 'sf-order',
        targetServiceId: 'sf-payment',
        type: 'integration',
      },
      {
        _id: 'sf-d6',
        sourceServiceId: 'sf-order',
        targetServiceId: 'sf-notify',
        type: 'integration',
      },
    ],
    impactEntries: [
      {
        serviceId: 'sf-inv-db',
        impactState: 'target',
        depth: 0,
        path: ['Inventory Database'],
        explanation: 'Target service undergoing the proposed schema change.',
      },
      {
        serviceId: 'sf-catalog',
        impactState: 'direct',
        depth: 1,
        path: ['Product Catalog API', 'Inventory Database'],
        explanation: 'Reads SKU availability directly from Inventory Database.',
      },
      {
        serviceId: 'sf-order',
        impactState: 'direct',
        depth: 1,
        path: ['Order Service', 'Inventory Database'],
        explanation: 'Writes reservation locks and stock decrements during checkout.',
      },
      {
        serviceId: 'sf-storefront',
        impactState: 'indirect',
        depth: 2,
        path: ['Storefront', 'Order Service', 'Inventory Database'],
        explanation:
          'Reached via two converging paths (through Order Service and Product Catalog API). BFS reports Storefront once at shortest hop distance 2.',
      },
    ],
    sampleChecks: [
      {
        id: 'sf-c1',
        serviceId: 'sf-inv-db',
        serviceName: 'Inventory Database',
        serviceType: 'database',
        title: 'Verify schema migration and reservation lock constraints',
        expectedResult: 'Columns apply cleanly with default values; existing SKU rows stay intact.',
        required: true,
        source: 'generated',
      },
      {
        id: 'sf-c2',
        serviceId: 'sf-catalog',
        serviceName: 'Product Catalog API',
        serviceType: 'backend',
        title: 'Verify availability endpoint response compatibility',
        expectedResult: 'In-stock and out-of-stock responses preserve existing JSON contract.',
        required: true,
        source: 'generated',
      },
      {
        id: 'sf-c3',
        serviceId: 'sf-order',
        serviceName: 'Order Service',
        serviceType: 'backend',
        title: 'Verify checkout stock reservation and rollback behavior',
        expectedResult: 'Concurrent checkouts do not oversell; failed payments release locks.',
        required: true,
        source: 'generated',
      },
      {
        id: 'sf-c4',
        serviceId: 'sf-storefront',
        serviceName: 'Storefront',
        serviceType: 'frontend',
        title: 'Verify cart and checkout flow for low-stock items',
        expectedResult:
          'UI shows clear availability feedback when a reservation cannot be acquired.',
        required: true,
        source: 'generated',
      },
    ],
  },
  {
    id: 'talenthub',
    projectName: 'TalentHub',
    domain: 'Recruitment Management Platform',
    summary:
      'Six services representing a hiring platform. Changing the Hiring API contract directly affects both the Candidate Portal and Admin Dashboard while leaving Auth API, User Database, and Email Service unaffected.',
    changeRequest: {
      title: 'Update candidate application payload contract on Hiring API',
      description:
        'Illustrative API modification renaming optional referral fields and returning structured validation errors on application submission.',
      changeType: 'api_modification',
      changeTypeLabel: 'API Modification',
      priority: 'high',
      targetServiceId: 'th-hiring',
      graphRevision: 2,
    },
    services: [
      {
        _id: 'th-candidate',
        name: 'Candidate Portal',
        type: 'frontend',
        criticality: 'high',
        description: 'Public web interface for applicants to browse roles and submit applications.',
      },
      {
        _id: 'th-admin',
        name: 'Admin Dashboard',
        type: 'frontend',
        criticality: 'medium',
        description: 'Internal recruiting portal for reviewing candidates and managing openings.',
      },
      {
        _id: 'th-auth',
        name: 'Auth API',
        type: 'backend',
        criticality: 'critical',
        description: 'Authentication and session issuance service.',
      },
      {
        _id: 'th-hiring',
        name: 'Hiring API',
        type: 'backend',
        criticality: 'high',
        description:
          'Core job postings, application workflows, and notification orchestration API.',
      },
      {
        _id: 'th-db',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
        description: 'Primary store for user profiles, credentials, and roles.',
      },
      {
        _id: 'th-email',
        name: 'Email Service',
        type: 'external_service',
        criticality: 'medium',
        description:
          'External transactional email provider for candidate and recruiter notifications.',
      },
    ],
    dependencies: [
      { _id: 'th-d1', sourceServiceId: 'th-candidate', targetServiceId: 'th-auth', type: 'API' },
      { _id: 'th-d2', sourceServiceId: 'th-candidate', targetServiceId: 'th-hiring', type: 'API' },
      { _id: 'th-d3', sourceServiceId: 'th-admin', targetServiceId: 'th-auth', type: 'API' },
      { _id: 'th-d4', sourceServiceId: 'th-admin', targetServiceId: 'th-hiring', type: 'API' },
      { _id: 'th-d5', sourceServiceId: 'th-auth', targetServiceId: 'th-db', type: 'data' },
      { _id: 'th-d6', sourceServiceId: 'th-hiring', targetServiceId: 'th-db', type: 'data' },
      {
        _id: 'th-d7',
        sourceServiceId: 'th-hiring',
        targetServiceId: 'th-email',
        type: 'integration',
      },
    ],
    impactEntries: [
      {
        serviceId: 'th-hiring',
        impactState: 'target',
        depth: 0,
        path: ['Hiring API'],
        explanation: 'Target service receiving the API payload modification.',
      },
      {
        serviceId: 'th-candidate',
        impactState: 'direct',
        depth: 1,
        path: ['Candidate Portal', 'Hiring API'],
        explanation: 'Submits candidate applications directly to Hiring API.',
      },
      {
        serviceId: 'th-admin',
        impactState: 'direct',
        depth: 1,
        path: ['Admin Dashboard', 'Hiring API'],
        explanation: 'Reads and updates applicant pipelines via Hiring API.',
      },
    ],
    sampleChecks: [
      {
        id: 'th-c1',
        serviceId: 'th-hiring',
        serviceName: 'Hiring API',
        serviceType: 'backend',
        title: 'Verify request schema validation and backward compatibility',
        expectedResult: 'Structured 400 validation errors returned; existing fields remain valid.',
        required: true,
        source: 'generated',
      },
      {
        id: 'th-c2',
        serviceId: 'th-candidate',
        serviceName: 'Candidate Portal',
        serviceType: 'frontend',
        title: 'Verify applicant submission form handles updated error payload',
        expectedResult: 'Inline field messages render cleanly without losing form state.',
        required: true,
        source: 'generated',
      },
      {
        id: 'th-c3',
        serviceId: 'th-admin',
        serviceName: 'Admin Dashboard',
        serviceType: 'frontend',
        title: 'Verify recruiter pipeline view displays referral metadata',
        expectedResult: 'Candidate detail drawer renders updated referral fields without error.',
        required: true,
        source: 'generated',
      },
    ],
  },
];

export function buildImpactMap(scenario) {
  const map = new Map();
  for (const entry of scenario.impactEntries) {
    map.set(entry.serviceId, {
      impactState: entry.impactState,
      depth: entry.depth,
      path: entry.path,
      explanation: entry.explanation,
    });
  }
  return map;
}
