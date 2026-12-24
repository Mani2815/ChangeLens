import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ChangeRequest, Dependency, Project, Service } from '../src/models/index.js';
import { seedDemoProjects, seedTalentHub } from '../scripts/seed.js';
import {
  assertSafeTestDatabase,
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  getTestDbMode,
} from './setup/testDb.js';

describe('MongoDB models, indexes, validation, and seed integrity', () => {
  beforeAll(async () => {
    await connectTestDatabase();
    expect(['mongodb-memory-server', 'external-test-uri']).toContain(getTestDbMode());
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  describe('Test database safety guard', () => {
    it('rejects destructive test database names that do not indicate a test database', () => {
      expect(() => assertSafeTestDatabase('changelens_prod')).toThrow(/non-test database/);
      expect(() => assertSafeTestDatabase('contest')).toThrow(/non-test database/);
      expect(() => assertSafeTestDatabase('development')).toThrow(/non-test database/);
      expect(() => assertSafeTestDatabase('')).toThrow(/non-test database/);
      expect(() => assertSafeTestDatabase('changelens_test')).not.toThrow();
    });
  });

  describe('Project model', () => {
    it('creates a project with trimmed fields and expected defaults', async () => {
      const project = await Project.create({
        name: '  Payments Platform  ',
        description: '  Core billing topology  ',
      });

      expect(project.name).toBe('Payments Platform');
      expect(project.description).toBe('Core billing topology');
      expect(project.status).toBe('active');
      expect(project.graphRevision).toBe(0);
      expect(project.createdAt).toBeInstanceOf(Date);
      expect(project.updatedAt).toBeInstanceOf(Date);
    });

    it('rejects missing name, invalid status, and negative or non-integer graphRevision', async () => {
      await expect(Project.create({ description: 'Missing name' })).rejects.toThrow(/required/);
      await expect(Project.create({ name: 'Alpha', status: 'deleted' })).rejects.toThrow(
        /Project status/
      );
      await expect(Project.create({ name: 'Beta', graphRevision: -1 })).rejects.toThrow(
        /cannot be negative/
      );
      await expect(Project.create({ name: 'Gamma', graphRevision: 1.5 })).rejects.toThrow(
        /integer/
      );
    });

    it('enforces case-insensitive unique project names and updates nameNormalized on findOneAndUpdate', async () => {
      const first = await Project.create({ name: 'Payments Platform' });

      await expect(Project.create({ name: '  payments platform ' })).rejects.toMatchObject({
        code: 11000,
      });

      const second = await Project.create({ name: 'Analytics' });
      await expect(
        Project.findOneAndUpdate(
          { _id: second._id },
          { name: 'PAYMENTS PLATFORM' },
          { new: true, runValidators: true }
        )
      ).rejects.toMatchObject({ code: 11000 });

      const updated = await Project.findOneAndUpdate(
        { _id: first._id },
        { name: 'Billing Platform', status: 'archived' },
        { new: true, runValidators: true }
      ).select('+nameNormalized');

      expect(updated.name).toBe('Billing Platform');
      expect(updated.nameNormalized).toBe('billing platform');
      expect(updated.status).toBe('archived');
    });

    it('validates enum constraints during update with runValidators', async () => {
      const project = await Project.create({ name: 'Core' });

      await expect(
        Project.findByIdAndUpdate(
          project._id,
          { status: 'invalid_status' },
          { new: true, runValidators: true }
        )
      ).rejects.toThrow(/Project status/);
    });
  });

  describe('Service model', () => {
    it('creates a valid service linked to a project', async () => {
      const project = await Project.create({ name: 'Commerce' });
      const service = await Service.create({
        projectId: project._id,
        name: '  Orders API  ',
        type: 'backend',
        criticality: 'critical',
        description: 'Handles order lifecycle.',
      });

      expect(service.name).toBe('Orders API');
      expect(service.type).toBe('backend');
      expect(service.criticality).toBe('critical');
      expect(service.projectId.toString()).toBe(project._id.toString());
    });

    it('rejects missing required fields, invalid service type, and invalid criticality', async () => {
      const project = await Project.create({ name: 'Commerce' });

      await expect(Service.create({ name: 'No Project', type: 'backend' })).rejects.toThrow(
        /projectId/
      );
      await expect(Service.create({ projectId: project._id, type: 'backend' })).rejects.toThrow(
        /Service name/
      );
      await expect(
        Service.create({ projectId: project._id, name: 'API', type: 'microservice' })
      ).rejects.toThrow(/Service type/);
      await expect(
        Service.create({
          projectId: project._id,
          name: 'API',
          type: 'backend',
          criticality: 'urgent',
        })
      ).rejects.toThrow(/Criticality/);
    });

    it('enforces case-insensitive uniqueness within a project but allows the same name across projects', async () => {
      const projectA = await Project.create({ name: 'Project Alpha' });
      const projectB = await Project.create({ name: 'Project Beta' });

      await Service.create({ projectId: projectA._id, name: 'Auth API', type: 'backend' });

      await expect(
        Service.create({ projectId: projectA._id, name: '  auth api  ', type: 'backend' })
      ).rejects.toMatchObject({ code: 11000 });

      const crossProject = await Service.create({
        projectId: projectB._id,
        name: 'auth api',
        type: 'backend',
      });
      expect(crossProject._id).toBeDefined();
    });

    it('re-validates nameNormalized uniqueness when renaming a service', async () => {
      const project = await Project.create({ name: 'Project Rename' });
      await Service.create({ projectId: project._id, name: 'Users API', type: 'backend' });
      const billing = await Service.create({
        projectId: project._id,
        name: 'Billing API',
        type: 'backend',
      });

      await expect(
        Service.findOneAndUpdate(
          { _id: billing._id },
          { name: 'users api' },
          { new: true, runValidators: true }
        )
      ).rejects.toMatchObject({ code: 11000 });
    });
  });

  describe('Dependency model', () => {
    it('persists directed dependencies and allows modeling circular relationships', async () => {
      const project = await Project.create({ name: 'Topology' });
      const serviceA = await Service.create({
        projectId: project._id,
        name: 'Service A',
        type: 'backend',
      });
      const serviceB = await Service.create({
        projectId: project._id,
        name: 'Service B',
        type: 'backend',
      });

      const edgeAB = await Dependency.create({
        projectId: project._id,
        sourceServiceId: serviceA._id,
        targetServiceId: serviceB._id,
        type: 'API',
        description: 'A depends on B',
      });

      // Reverse edge B -> A is permitted (circular architectures are handled safely during traversal).
      const edgeBA = await Dependency.create({
        projectId: project._id,
        sourceServiceId: serviceB._id,
        targetServiceId: serviceA._id,
        type: 'integration',
      });

      const fetched = await Dependency.findById(edgeAB._id);
      expect(fetched.sourceServiceId.toString()).toBe(serviceA._id.toString());
      expect(fetched.targetServiceId.toString()).toBe(serviceB._id.toString());
      expect(fetched.type).toBe('API');
      expect(edgeBA._id).toBeDefined();
    });

    it('rejects self-dependencies, duplicates, missing fields, and invalid dependency type', async () => {
      const project = await Project.create({ name: 'Integrity' });
      const serviceA = await Service.create({
        projectId: project._id,
        name: 'Gateway',
        type: 'backend',
      });
      const serviceB = await Service.create({
        projectId: project._id,
        name: 'Users DB',
        type: 'database',
      });

      await expect(
        Dependency.create({
          projectId: project._id,
          sourceServiceId: serviceA._id,
          targetServiceId: serviceA._id,
          type: 'API',
        })
      ).rejects.toThrow(/cannot depend on itself/);

      await Dependency.create({
        projectId: project._id,
        sourceServiceId: serviceA._id,
        targetServiceId: serviceB._id,
        type: 'data',
      });

      await expect(
        Dependency.create({
          projectId: project._id,
          sourceServiceId: serviceA._id,
          targetServiceId: serviceB._id,
          type: 'API',
        })
      ).rejects.toMatchObject({ code: 11000 });

      await expect(
        Dependency.create({ projectId: project._id, sourceServiceId: serviceA._id })
      ).rejects.toThrow(/targetServiceId/);

      await expect(
        Dependency.create({
          projectId: project._id,
          sourceServiceId: serviceB._id,
          targetServiceId: serviceA._id,
          type: 'grpc',
        })
      ).rejects.toThrow(/Dependency type/);

      const created = await Dependency.findOne({ sourceServiceId: serviceA._id });
      await expect(
        Dependency.findOneAndUpdate(
          { _id: created._id },
          { sourceServiceId: serviceA._id, targetServiceId: serviceA._id },
          { new: true, runValidators: true }
        )
      ).rejects.toThrow(/cannot depend on itself/);
    });
  });

  describe('ChangeRequest model and embedded schemas', () => {
    it('creates a valid change request defaulting to draft status and null impactSnapshot', async () => {
      const project = await Project.create({ name: 'Release Flow' });
      const service = await Service.create({
        projectId: project._id,
        name: 'Orders DB',
        type: 'database',
      });

      const cr = await ChangeRequest.create({
        projectId: project._id,
        targetServiceId: service._id,
        title: 'Add index on orderStatus',
        description: 'Speeds up pending order queries.',
        changeType: 'database_schema_change',
      });

      expect(cr.status).toBe('draft');
      expect(cr.priority).toBe('medium');
      expect(cr.impactSnapshot).toBeNull();
      expect(cr.validationChecks).toEqual([]);
      expect(cr.activityHistory).toEqual([]);
      expect(cr.approvedAt).toBeNull();
    });

    it('rejects invalid changeType, priority, and status', async () => {
      const project = await Project.create({ name: 'Enums' });
      const service = await Service.create({
        projectId: project._id,
        name: 'API',
        type: 'backend',
      });

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Bad type',
          description: 'Invalid enum test.',
          changeType: 'rewrite',
        })
      ).rejects.toThrow(/Change type/);

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Bad priority',
          description: 'Invalid priority test.',
          changeType: 'bug_fix',
          priority: 'blocker',
        })
      ).rejects.toThrow(/Priority/);

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Bad status',
          description: 'Invalid status test.',
          changeType: 'bug_fix',
          status: 'deployed',
        })
      ).rejects.toThrow(/Status/);
    });

    it('persists and validates embedded validation checks, impact snapshots, and activity history', async () => {
      const project = await Project.create({ name: 'Embedded Docs', graphRevision: 3 });
      const dbService = await Service.create({
        projectId: project._id,
        name: 'User DB',
        type: 'database',
      });
      const apiService = await Service.create({
        projectId: project._id,
        name: 'Auth API',
        type: 'backend',
      });

      const cr = await ChangeRequest.create({
        projectId: project._id,
        targetServiceId: dbService._id,
        title: 'Update user email constraint',
        description: 'Ensure case-insensitive uniqueness.',
        changeType: 'database_schema_change',
        priority: 'high',
        impactSnapshot: {
          analyzedAt: new Date('2026-12-22T12:00:00.000Z'),
          graphRevision: 3,
          impactedServices: [
            {
              serviceId: apiService._id,
              impactLevel: 'direct',
              depth: 1,
              dependencyPath: [apiService._id, dbService._id],
            },
          ],
        },
        validationChecks: [
          {
            serviceId: dbService._id,
            title: 'Verify migration rollback',
            expectedResult: 'Rollback completes without data loss.',
          },
          {
            serviceId: apiService._id,
            title: 'Verify duplicate signup handling',
            expectedResult: 'Returns HTTP 409.',
            actualResult: 'Manually tested via Postman; returned 409.',
            status: 'passed',
          },
        ],
        activityHistory: [
          {
            action: 'change_request_created',
            description: 'Change request created.',
          },
        ],
      });

      const fetched = await ChangeRequest.findById(cr._id);
      expect(fetched.impactSnapshot.graphRevision).toBe(3);
      expect(fetched.impactSnapshot.impactedServices).toHaveLength(1);
      expect(fetched.impactSnapshot.impactedServices[0].impactLevel).toBe('direct');
      expect(fetched.impactSnapshot.impactedServices[0].dependencyPath).toHaveLength(2);

      expect(fetched.validationChecks).toHaveLength(2);
      expect(fetched.validationChecks[0]._id).toBeInstanceOf(mongoose.Types.ObjectId);
      expect(fetched.validationChecks[0].status).toBe('pending');
      expect(fetched.validationChecks[0].required).toBe(true);
      expect(fetched.validationChecks[0].verifiedAt).toBeNull();

      expect(fetched.validationChecks[1].status).toBe('passed');
      expect(fetched.validationChecks[1].verifiedAt).toBeInstanceOf(Date);
      expect(fetched.activityHistory[0].action).toBe('change_request_created');
      expect(fetched.activityHistory[0].timestamp).toBeInstanceOf(Date);
    });

    it('rejects invalid validation check status, missing actualResult when passed/failed, invalid snapshot depth/path, and invalid activity action', async () => {
      const project = await Project.create({ name: 'Validation Rules' });
      const service = await Service.create({
        projectId: project._id,
        name: 'Payments API',
        type: 'backend',
      });

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Invalid check status',
          description: 'Test invalid embedded status.',
          changeType: 'api_modification',
          validationChecks: [{ serviceId: service._id, title: 'Check 1', status: 'skipped' }],
        })
      ).rejects.toThrow(/Validation check status/);

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Missing actual result',
          description: 'Passed check must include actualResult.',
          changeType: 'api_modification',
          validationChecks: [{ serviceId: service._id, title: 'Check 2', status: 'passed' }],
        })
      ).rejects.toThrow(/actualResult/);

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Bad snapshot path',
          description: 'Single-node dependencyPath should fail.',
          changeType: 'api_modification',
          impactSnapshot: {
            analyzedAt: new Date(),
            graphRevision: 0,
            impactedServices: [
              {
                serviceId: service._id,
                impactLevel: 'direct',
                depth: 0,
                dependencyPath: [service._id],
              },
            ],
          },
        })
      ).rejects.toThrow(/depth|dependencyPath/);

      await expect(
        ChangeRequest.create({
          projectId: project._id,
          targetServiceId: service._id,
          title: 'Bad activity',
          description: 'Invalid activity enum test.',
          changeType: 'api_modification',
          activityHistory: [{ action: 'magic_deploy', description: 'Invalid event.' }],
        })
      ).rejects.toThrow(/Activity action/);
    });
  });

  describe('Indexes and idempotent seed script', () => {
    it('creates expected non-redundant indexes across collections', async () => {
      const [projectIdx, serviceIdx, depIdx, crIdx] = await Promise.all([
        Project.collection.indexes(),
        Service.collection.indexes(),
        Dependency.collection.indexes(),
        ChangeRequest.collection.indexes(),
      ]);

      const keys = (indexes) => indexes.map((i) => JSON.stringify(i.key));

      expect(keys(projectIdx)).toContain(JSON.stringify({ nameNormalized: 1 }));
      expect(keys(projectIdx)).toContain(JSON.stringify({ status: 1, updatedAt: -1 }));

      expect(keys(serviceIdx)).toContain(JSON.stringify({ projectId: 1, nameNormalized: 1 }));
      expect(keys(serviceIdx)).toContain(JSON.stringify({ projectId: 1, type: 1 }));

      expect(keys(depIdx)).toContain(
        JSON.stringify({ projectId: 1, sourceServiceId: 1, targetServiceId: 1 })
      );
      expect(keys(depIdx)).toContain(JSON.stringify({ projectId: 1, targetServiceId: 1 }));
      // Left-prefix of the unique index covers { projectId, sourceServiceId }; avoid redundancy.
      expect(keys(depIdx)).not.toContain(JSON.stringify({ projectId: 1, sourceServiceId: 1 }));

      expect(keys(crIdx)).toContain(JSON.stringify({ projectId: 1, status: 1 }));
      expect(keys(crIdx)).toContain(JSON.stringify({ projectId: 1, createdAt: -1 }));
      expect(keys(crIdx)).toContain(JSON.stringify({ targetServiceId: 1 }));
    });

    it('seeds TalentHub idempotently without fake analysis or validation results', async () => {
      const firstRun = await seedTalentHub();
      expect(firstRun).toMatchObject({
        projectCreated: true,
        servicesCreated: 6,
        dependenciesCreated: 7,
        changeRequestCreated: true,
      });

      const secondRun = await seedTalentHub();
      expect(secondRun).toMatchObject({
        projectCreated: false,
        servicesCreated: 0,
        dependenciesCreated: 0,
        changeRequestCreated: false,
      });

      const [projects, services, deps, changeRequests] = await Promise.all([
        Project.find(),
        Service.find(),
        Dependency.find(),
        ChangeRequest.find(),
      ]);

      expect(projects).toHaveLength(1);
      expect(projects[0].graphRevision).toBe(1);
      expect(services).toHaveLength(6);
      expect(deps).toHaveLength(7);
      expect(changeRequests).toHaveLength(1);
      expect(changeRequests[0].status).toBe('draft');
      expect(changeRequests[0].impactSnapshot).toBeNull();
      expect(changeRequests[0].validationChecks).toHaveLength(0);
      expect(changeRequests[0].activityHistory).toHaveLength(1);
      expect(changeRequests[0].activityHistory[0].action).toBe('change_request_created');
    });

    it('seeds both TalentHub and ShopFlow demo projects idempotently without fake evidence', async () => {
      const firstRun = await seedDemoProjects();
      expect(firstRun.talentHub).toMatchObject({
        projectName: 'TalentHub',
        projectCreated: true,
        servicesCreated: 6,
        dependenciesCreated: 7,
        changeRequestsCreated: 2,
      });
      expect(firstRun.shopFlow).toMatchObject({
        projectName: 'ShopFlow',
        projectCreated: true,
        servicesCreated: 6,
        dependenciesCreated: 6,
        changeRequestsCreated: 1,
      });

      const secondRun = await seedDemoProjects();
      expect(secondRun.talentHub).toMatchObject({
        projectCreated: false,
        servicesCreated: 0,
        dependenciesCreated: 0,
        changeRequestsCreated: 0,
      });
      expect(secondRun.shopFlow).toMatchObject({
        projectCreated: false,
        servicesCreated: 0,
        dependenciesCreated: 0,
        changeRequestsCreated: 0,
      });

      const [projects, services, deps, changeRequests] = await Promise.all([
        Project.find(),
        Service.find(),
        Dependency.find(),
        ChangeRequest.find(),
      ]);

      expect(projects).toHaveLength(2);
      expect(services).toHaveLength(12);
      expect(deps).toHaveLength(13);
      expect(changeRequests).toHaveLength(3);
      for (const cr of changeRequests) {
        expect(cr.status).toBe('draft');
        expect(cr.impactSnapshot).toBeNull();
        expect(cr.validationChecks).toHaveLength(0);
      }
    });
  });
});
