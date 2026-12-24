import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { ChangeRequest, Dependency, Project, Service } from '../src/models/index.js';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from './setup/testDb.js';

const api = request(createApp({ environment: 'test' }));
let project, target, consumer, path, edge, check, changeId;
const approve = () => api.post(path + '/approve');
const analyze = () => api.post(path + '/analyze').expect(200);
const read = () => ChangeRequest.findById(changeId).lean();
const checks = async () => (await api.get(path + '/checks').expect(200)).body.data;
const pass = (item) =>
  api
    .patch(path + '/checks/' + item._id)
    .send({ status: 'passed', actualResult: 'Verified manually' });
const addEdge = () => api.post('/api/projects/' + project.id + '/dependencies').send(edge);

beforeAll(async () => {
  await connectTestDatabase();
});
afterAll(disconnectTestDatabase);
afterEach(() => vi.restoreAllMocks());
beforeEach(async () => {
  await clearTestDatabase();
  project = await Project.create({ name: 'Review' });
  target = await Service.create({ projectId: project.id, name: 'Orders', type: 'backend' });
  consumer = await Service.create({ projectId: project.id, name: 'Portal', type: 'frontend' });
  edge = { sourceServiceId: consumer.id, targetServiceId: target.id, type: 'API' };
  const created = await api
    .post('/api/projects/' + project.id + '/changes')
    .send({
      targetServiceId: target.id,
      title: 'Orders response',
      description: 'Add a field',
      changeType: 'api_modification',
    })
    .expect(201);
  changeId = created.body.data._id;
  path = '/api/changes/' + changeId;
  await analyze();
  [check] = await checks();
  await pass(check).expect(200);
});

it.each([false, true])(
  'retires generated and manual evidence on type change (graph advanced = %s)',
  async (advance) => {
    const manual = (
      await api
        .post(path + '/checks')
        .send({ serviceId: target.id, title: 'Check logs', expectedResult: 'No errors' })
        .expect(201)
    ).body.data;
    await pass(manual).expect(200);
    const before = await checks();
    expect(before.every((c) => c.verifiedAt && c.status === 'passed')).toBe(true);
    await api.patch(path).send({ changeType: 'configuration_change' }).expect(200);
    expect(await read()).toMatchObject({ status: 'draft', impactSnapshot: null });
    const pending = { status: 'pending', actualResult: '', verifiedAt: null };
    expect(await checks()).toMatchObject([
      pending,
      { ...pending, title: 'Check logs', expectedResult: 'No errors' },
    ]);
    await approve().expect(409);
    if (advance)
      await api
        .patch('/api/services/' + target.id)
        .send({ name: 'New Orders' })
        .expect(200);
    // Draft results cannot carry forward even if recorded after the edit.
    await pass((await checks())[1]).expect(200);
    await analyze();
    const fresh = await checks();
    expect(fresh).toMatchObject([pending, pending]);
    if (advance) expect(fresh[0].title).toContain('New Orders');
    await pass(check).expect(404);
    await pass(manual).expect(404);
    await approve().expect(409);
    await pass(fresh[0]).expect(200);
    await approve().expect(409);
    await pass(fresh[1]).expect(200);
    const verified = await checks();
    await api
      .patch(path)
      .send({ changeType: 'configuration_change', priority: 'high' })
      .expect(200);
    await analyze();
    expect(await checks()).toEqual(verified);
    await approve().expect(200);
  }
);

it('clears evidence when the requested work changes', async () => {
  await api.patch(path).send({ description: 'Remove the field' }).expect(200);
  expect(await read()).toMatchObject({
    status: 'draft',
    impactSnapshot: null,
    validationChecks: [{ status: 'pending', verifiedAt: null, actualResult: '' }],
  });
  await analyze();
  await approve().expect(409);
});

it('requires fresh validation for legacy snapshots without the analyzed type', async () => {
  await ChangeRequest.updateOne({ _id: changeId }, { $unset: { 'impactSnapshot.changeType': 1 } });
  await approve().expect(409);
  await analyze();
  expect(await checks()).toMatchObject([{ status: 'pending', actualResult: '', verifiedAt: null }]);
  await approve().expect(409);
});

it('retires a manual outcome and the old check URL after redefining its expectation', async () => {
  const manual = (
    await api
      .post(path + '/checks')
      .send({ serviceId: target.id, title: 'Inspect logs' })
      .expect(201)
  ).body.data;
  await pass(manual).expect(200);
  const edited = await api
    .patch(path + '/checks/' + manual._id)
    .send({ expectedResult: 'No warnings' })
    .expect(200);
  expect(edited.body.data).toMatchObject({ status: 'pending', actualResult: '', verifiedAt: null });
  await pass(manual).expect(404);
  await approve().expect(409);
  await pass(edited.body.data).expect(200);
  await approve().expect(200);
});

// Pause just one DB operation after snapshot reads. The competing HTTP
// request commits independently before the paused transaction resumes.
async function interleave(object, method, delayed, winner) {
  const original = object[method];
  let pause, release;
  const paused = new Promise((resolve) => {
    pause = resolve;
  });
  const resume = new Promise((resolve) => {
    release = resolve;
  });
  vi.spyOn(object, method).mockImplementationOnce(async function (...args) {
    pause();
    await resume;
    return original.apply(this, args);
  });
  const response = delayed.then((res) => res);
  try {
    await Promise.race([
      paused,
      response.then((res) => {
        throw new Error('Did not pause: ' + res.status);
      }),
    ]);
    await winner();
  } finally {
    release();
  }
  const result = await response;
  expect(result.status).toBe(409);
  expect(result.body.error.code).toBe('WRITE_CONFLICT');
}

const edits = [
  [
    'check failure',
    () =>
      api
        .patch(path + '/checks/' + check._id)
        .send({ status: 'failed', actualResult: 'Observed failure' }),
  ],
  ['type edit', () => api.patch(path).send({ changeType: 'configuration_change' })],
];
it.each(edits)('rejects stale approval after %s commits', async (label, edit) => {
  await interleave(Project, 'updateOne', approve(), () => edit().expect(200));
  const stored = await read();
  expect(stored.approvedAt).toBeNull();
  expect(stored.validationChecks[0].status).toBe(label === 'type edit' ? 'pending' : 'failed');
  await approve().expect(409);
});
it.each(edits)('rejects delayed %s after approval commits', async (_label, edit) => {
  await interleave(ChangeRequest.prototype, 'save', edit(), () => approve().expect(200));
  expect(await read()).toMatchObject({
    status: 'approved',
    changeType: 'api_modification',
    validationChecks: [{ status: 'passed' }],
  });
});

it('rejects approval when an edge commits between readiness and the project guard', async () => {
  await interleave(Project, 'updateOne', approve(), () => addEdge().expect(201));
  expect(await Dependency.countDocuments()).toBe(1);
  expect((await Project.findById(project.id)).graphRevision).toBe(1);
  expect((await read()).approvedAt).toBeNull();
  await approve().expect(409);
});

it('aborts an overlapping edge write when approval wins, allowing a later revision', async () => {
  await interleave(Project, 'updateOne', addEdge(), () => approve().expect(200));
  expect(await Dependency.countDocuments()).toBe(0);
  expect((await Project.findById(project.id)).graphRevision).toBe(0);
  await addEdge().expect(201);
  expect((await Project.findById(project.id)).graphRevision).toBe(1);
  expect(await read()).toMatchObject({ status: 'approved', impactSnapshot: { graphRevision: 0 } });
});

it('rejects stale approval after a service template changes', async () => {
  await interleave(Project, 'updateOne', approve(), () =>
    api
      .patch('/api/services/' + target.id)
      .send({ type: 'database' })
      .expect(200)
  );
  expect((await read()).approvedAt).toBeNull();
  await approve().expect(409);
  await analyze();
  expect(await checks()).toMatchObject([
    { status: 'pending', generationKey: 'generated:' + target.id + ':database' },
  ]);
});

it('rolls back the inserted edge if the revision write fails', async () => {
  vi.spyOn(Project, 'updateOne').mockRejectedValueOnce(new Error('Injected revision failure'));
  await addEdge().expect(500);
  expect(await Dependency.countDocuments()).toBe(0);
  expect((await Project.findById(project.id)).graphRevision).toBe(0);
  await approve().expect(200);
});
