import { transactional } from '../src/services/transaction.js';
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { parseEnv } from '../src/config/env.js';
import { ChangeRequest, Dependency, Project, Service } from '../src/models/index.js';
import { normalizeName } from '../src/utils/constants.js';

const DEMO_PROJECT = {
  name: 'TalentHub',
  description: 'Hiring Management Platform — fictional sample topology for ChangeLens development.',
  status: 'active',
};

const DEMO_SERVICES = [
  {
    name: 'Candidate Portal',
    description: 'Public web interface for applicants to browse roles and submit applications.',
    type: 'frontend',
    criticality: 'high',
  },
  {
    name: 'Admin Dashboard',
    description: 'Internal recruiting portal for reviewing candidates and managing openings.',
    type: 'frontend',
    criticality: 'medium',
  },
  {
    name: 'Auth API',
    description: 'Authentication and session issuance service.',
    type: 'backend',
    criticality: 'critical',
  },
  {
    name: 'Hiring API',
    description: 'Core job postings, application workflows, and notification orchestration API.',
    type: 'backend',
    criticality: 'high',
  },
  {
    name: 'User Database',
    description: 'Primary MongoDB/SQL-style store for user profiles, credentials, and roles.',
    type: 'database',
    criticality: 'critical',
  },
  {
    name: 'Email Service',
    description: 'External transactional email provider for candidate and recruiter notifications.',
    type: 'external_service',
    criticality: 'medium',
  },
];

// A -> B means A depends on B.
const DEMO_DEPENDENCIES = [
  {
    source: 'Candidate Portal',
    target: 'Auth API',
    type: 'API',
    description: 'Authenticates candidate sessions.',
  },
  {
    source: 'Candidate Portal',
    target: 'Hiring API',
    type: 'API',
    description: 'Fetches job listings and submits applications.',
  },
  {
    source: 'Admin Dashboard',
    target: 'Auth API',
    type: 'API',
    description: 'Verifies recruiter login and session tokens.',
  },
  {
    source: 'Admin Dashboard',
    target: 'Hiring API',
    type: 'API',
    description: 'Reads and updates applicant pipelines.',
  },
  {
    source: 'Auth API',
    target: 'User Database',
    type: 'data',
    description: 'Stores and validates user account records.',
  },
  {
    source: 'Hiring API',
    target: 'User Database',
    type: 'data',
    description: 'References candidate and recruiter profile records.',
  },
  {
    source: 'Hiring API',
    target: 'Email Service',
    type: 'integration',
    description: 'Sends application confirmation and interview emails.',
  },
];

const DEMO_CHANGE_REQUEST = {
  title: 'Add MFA recovery fields to User Database schema',
  description:
    'Draft change request modeling the addition of optional recovery metadata columns on user records.',
  targetService: 'User Database',
  changeType: 'database_schema_change',
  priority: 'high',
  status: 'draft',
};

const TALENTHUB_API_CHANGE_REQUEST = {
  title: 'Update candidate application payload contract on Hiring API',
  description:
    'Simulated demo scenario (draft): API contract change renaming optional referral fields and returning structured validation errors on application submission.',
  targetService: 'Hiring API',
  changeType: 'api_modification',
  priority: 'high',
  status: 'draft',
};

const SHOPFLOW_PROJECT = {
  name: 'ShopFlow',
  description:
    'E-commerce Platform — fictional simulated topology for ChangeLens demo. No external systems connected.',
  status: 'active',
};

const SHOPFLOW_SERVICES = [
  {
    name: 'Storefront',
    description: 'Customer-facing web app for browsing products, cart management, and checkout.',
    type: 'frontend',
    criticality: 'critical',
  },
  {
    name: 'Product Catalog API',
    description: 'Serves product listings, pricing, search, and stock availability metadata.',
    type: 'backend',
    criticality: 'high',
  },
  {
    name: 'Order Service',
    description: 'Coordinates checkout, order lifecycle, payment capture, and fulfillment events.',
    type: 'backend',
    criticality: 'critical',
  },
  {
    name: 'Payment Service',
    description:
      'Simulated external payment gateway adapter handling authorizations, captures, and refunds.',
    type: 'external_service',
    criticality: 'critical',
  },
  {
    name: 'Inventory Database',
    description:
      'Primary stock and reservation ledger for SKU quantities and warehouse allocations.',
    type: 'database',
    criticality: 'high',
  },
  {
    name: 'Notification Service',
    description:
      'Simulated external service for order confirmations, shipping updates, and payment alerts.',
    type: 'external_service',
    criticality: 'medium',
  },
];

// A -> B means A depends on B.
const SHOPFLOW_DEPENDENCIES = [
  {
    source: 'Storefront',
    target: 'Product Catalog API',
    type: 'API',
    description: 'Loads product listings and availability.',
  },
  {
    source: 'Storefront',
    target: 'Order Service',
    type: 'API',
    description: 'Submits checkouts and reads order status.',
  },
  {
    source: 'Product Catalog API',
    target: 'Inventory Database',
    type: 'data',
    description: 'Queries SKU availability counts.',
  },
  {
    source: 'Order Service',
    target: 'Inventory Database',
    type: 'data',
    description: 'Reserves and decrements SKU stock during checkout.',
  },
  {
    source: 'Order Service',
    target: 'Payment Service',
    type: 'integration',
    description: 'Authorizes and captures customer payments.',
  },
  {
    source: 'Order Service',
    target: 'Notification Service',
    type: 'integration',
    description: 'Dispatches order confirmation and status notifications.',
  },
];

const SHOPFLOW_CHANGE_REQUEST = {
  title: 'Add warehouse reservation lock columns to Inventory Database',
  description:
    'Simulated demo scenario (draft): database schema change adding atomic reservation-lock columns so concurrent checkouts do not oversell limited stock.',
  targetService: 'Inventory Database',
  changeType: 'database_schema_change',
  priority: 'high',
  status: 'draft',
};

/**
 * Helper to idempotently seed a fictional project, services, dependencies, and draft change requests.
 * Never deletes existing data and never seeds fake impact snapshots or completed test results.
 */
async function seedProjectTopology({ projectDef, servicesDef, dependenciesDef, changeRequests }) {
  const projectKey = normalizeName(projectDef.name);
  let project = await Project.findOne({ nameNormalized: projectKey });
  let projectCreated = false;

  if (!project) {
    project = await Project.create(projectDef);
    projectCreated = true;
  }

  const serviceMap = new Map();
  let servicesCreated = 0;

  for (const svcDef of servicesDef) {
    const key = normalizeName(svcDef.name);
    let service = await Service.findOne({ projectId: project._id, nameNormalized: key });
    if (!service) {
      service = await Service.create({ ...svcDef, projectId: project._id });
      servicesCreated += 1;
    }
    serviceMap.set(svcDef.name, service);
  }

  let dependenciesCreated = 0;

  for (const depDef of dependenciesDef) {
    const sourceService = serviceMap.get(depDef.source);
    const targetService = serviceMap.get(depDef.target);

    const existing = await Dependency.findOne({
      projectId: project._id,
      sourceServiceId: sourceService._id,
      targetServiceId: targetService._id,
    });

    if (!existing) {
      await Dependency.create({
        projectId: project._id,
        sourceServiceId: sourceService._id,
        targetServiceId: targetService._id,
        type: depDef.type,
        description: depDef.description,
      });
      dependenciesCreated += 1;
    }
  }

  if (servicesCreated || dependenciesCreated) {
    await Project.updateOne({ _id: project._id }, { $inc: { graphRevision: 1 } });
  }

  let changeRequestsCreated = 0;

  for (const crDef of changeRequests) {
    const targetService = serviceMap.get(crDef.targetService);
    const existingChangeRequest = await ChangeRequest.findOne({
      projectId: project._id,
      title: crDef.title,
    });

    if (!existingChangeRequest) {
      await ChangeRequest.create({
        projectId: project._id,
        targetServiceId: targetService._id,
        title: crDef.title,
        description: crDef.description,
        changeType: crDef.changeType,
        priority: crDef.priority,
        status: crDef.status,
        impactSnapshot: null,
        validationChecks: [],
        activityHistory: [
          {
            action: 'change_request_created',
            description: 'Draft simulated scenario created by seed script.',
          },
        ],
      });
      changeRequestsCreated += 1;
    }
  }

  return {
    projectId: project._id.toString(),
    projectName: project.name,
    projectCreated,
    servicesCreated,
    dependenciesCreated,
    changeRequestsCreated,
  };
}

/**
 * Idempotently seeds the TalentHub sample project without deleting or duplicating records.
 * Creates zero fake impact analysis snapshots or completed validation results.
 */
export const seedTalentHub = transactional(async function seedTalentHub() {
  const result = await seedProjectTopology({
    projectDef: DEMO_PROJECT,
    servicesDef: DEMO_SERVICES,
    dependenciesDef: DEMO_DEPENDENCIES,
    changeRequests: [DEMO_CHANGE_REQUEST],
  });

  return {
    projectId: result.projectId,
    projectCreated: result.projectCreated,
    servicesCreated: result.servicesCreated,
    dependenciesCreated: result.dependenciesCreated,
    changeRequestCreated: result.changeRequestsCreated > 0,
  };
});

/**
 * Idempotently seeds the ShopFlow e-commerce sample project with direct and indirect dependencies.
 * Creates zero fake impact snapshots or completed validation results.
 */
export const seedShopFlow = transactional(async function seedShopFlow() {
  return seedProjectTopology({
    projectDef: SHOPFLOW_PROJECT,
    servicesDef: SHOPFLOW_SERVICES,
    dependenciesDef: SHOPFLOW_DEPENDENCIES,
    changeRequests: [SHOPFLOW_CHANGE_REQUEST],
  });
});

/**
 * Idempotently seeds all demo projects:
 * - TalentHub (original schema change draft + API contract change draft)
 * - ShopFlow (e-commerce topology + Inventory Database schema change draft)
 * Preserves existing records and never seeds fabricated test outcomes.
 */
export const seedDemoProjects = transactional(async function seedDemoProjects() {
  const talentHub = await seedProjectTopology({
    projectDef: DEMO_PROJECT,
    servicesDef: DEMO_SERVICES,
    dependenciesDef: DEMO_DEPENDENCIES,
    changeRequests: [DEMO_CHANGE_REQUEST, TALENTHUB_API_CHANGE_REQUEST],
  });
  const shopFlow = await seedProjectTopology({
    projectDef: SHOPFLOW_PROJECT,
    servicesDef: SHOPFLOW_SERVICES,
    dependenciesDef: SHOPFLOW_DEPENDENCIES,
    changeRequests: [SHOPFLOW_CHANGE_REQUEST],
  });

  return { talentHub, shopFlow };
});

async function runCli() {
  const config = parseEnv(process.env);

  if (config.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
    console.error(
      '[Seed] Refusing to run in production. Set ALLOW_PRODUCTION_SEED=true only if explicitly authorized.'
    );
    process.exit(1);
  }

  if (!config.MONGODB_URI) {
    console.error(
      '[Seed] MONGODB_URI is not configured in server/.env. Configure a development database URI before running npm run seed.'
    );
    process.exit(1);
  }

  const dbResult = await connectDatabase(config.MONGODB_URI);
  if (!dbResult.connected) {
    console.error(`[Seed] ${dbResult.message}`);
    process.exit(1);
  }

  try {
    const summary = await seedDemoProjects();
    console.log('[Seed] Demo projects seed completed safely:', JSON.stringify(summary));
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCli().catch((error) => {
    console.error('[SeedError]', error.name);
    process.exit(1);
  });
}
