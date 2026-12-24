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

/**
 * Idempotently seeds the TalentHub sample project without deleting or duplicating records.
 * Creates zero fake impact analysis snapshots or completed validation results.
 */
export const seedTalentHub = transactional(async function seedTalentHub() {
  const projectKey = normalizeName(DEMO_PROJECT.name);
  let project = await Project.findOne({ nameNormalized: projectKey });
  let projectCreated = false;

  if (!project) {
    project = await Project.create(DEMO_PROJECT);
    projectCreated = true;
  }

  const serviceMap = new Map();
  let servicesCreated = 0;

  for (const svcDef of DEMO_SERVICES) {
    const key = normalizeName(svcDef.name);
    let service = await Service.findOne({ projectId: project._id, nameNormalized: key });
    if (!service) {
      service = await Service.create({ ...svcDef, projectId: project._id });
      servicesCreated += 1;
    }
    serviceMap.set(svcDef.name, service);
  }

  let dependenciesCreated = 0;

  for (const depDef of DEMO_DEPENDENCIES) {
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

  const targetService = serviceMap.get(DEMO_CHANGE_REQUEST.targetService);
  let changeRequestCreated = false;

  const existingChangeRequest = await ChangeRequest.findOne({
    projectId: project._id,
    title: DEMO_CHANGE_REQUEST.title,
  });

  if (!existingChangeRequest) {
    await ChangeRequest.create({
      projectId: project._id,
      targetServiceId: targetService._id,
      title: DEMO_CHANGE_REQUEST.title,
      description: DEMO_CHANGE_REQUEST.description,
      changeType: DEMO_CHANGE_REQUEST.changeType,
      priority: DEMO_CHANGE_REQUEST.priority,
      status: DEMO_CHANGE_REQUEST.status,
      impactSnapshot: null,
      validationChecks: [],
      activityHistory: [
        {
          action: 'change_request_created',
          description: 'Draft change request created by seed script.',
        },
      ],
    });
    changeRequestCreated = true;
  }

  return {
    projectId: project._id.toString(),
    projectCreated,
    servicesCreated,
    dependenciesCreated,
    changeRequestCreated,
  };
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
    const summary = await seedTalentHub();
    console.log('[Seed] TalentHub seed completed safely:', JSON.stringify(summary));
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
