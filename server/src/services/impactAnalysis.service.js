import { AppError } from '../utils/AppError.js';

export const POTENTIAL_IMPACT_DISCLAIMER =
  'Impact analysis identifies potentially affected services based on registered dependencies, not confirmed failures.';

function toIdString(value) {
  return value && typeof value === 'object' && value._id ? value._id.toString() : String(value);
}

/**
 * Detects whether a directed graph contains at least one cycle using iterative-safe 3-color DFS.
 * Colors: 0 = unvisited, 1 = visiting (on active recursion stack), 2 = fully explored.
 * Distinguishes harmless diamond DAG paths from true circular dependencies.
 */
function detectCycle(nodeIds, adjacencyMap) {
  const color = new Map();

  for (const startId of nodeIds) {
    if ((color.get(startId) || 0) !== 0) {
      continue;
    }

    const stack = [{ id: startId, neighborIndex: 0 }];
    color.set(startId, 1);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const neighbors = adjacencyMap.get(frame.id) || [];

      if (frame.neighborIndex < neighbors.length) {
        const nextId = neighbors[frame.neighborIndex++];
        const nextColor = color.get(nextId) || 0;

        if (nextColor === 1) {
          return true;
        }
        if (nextColor === 0) {
          color.set(nextId, 1);
          stack.push({ id: nextId, neighborIndex: 0 });
        }
      } else {
        color.set(frame.id, 2);
        stack.pop();
      }
    }
  }

  return false;
}

function reconstructPath(serviceId, parentMap, targetId) {
  const path = [serviceId];
  let current = serviceId;

  while (current !== targetId) {
    const parent = parentMap.get(current);
    if (!parent) {
      break;
    }
    path.push(parent);
    current = parent;
  }

  return path;
}

/**
 * Pure reverse-dependency BFS impact analysis engine.
 *
 * Edge convention: A -> B means service A (sourceServiceId) depends on service B (targetServiceId).
 * When B changes, we traverse the reverse adjacency map (B -> [A, ...]) to locate dependents.
 *
 * Time complexity:
 * - Graph construction, 3-color DFS cycle detection, and BFS traversal: O(V + E).
 * - Materializing full dependencyPath arrays for every reachable dependent: O(sum of depths),
 *   which is O(V) for shallow graphs and O(V^2) worst-case for a single linear chain.
 *
 * Uses an index-pointer queue (no Array.prototype.shift()) for true O(1) dequeues.
 */
export function analyzeDependencyImpact({ services = [], dependencies = [], targetServiceId }) {
  const targetId = toIdString(targetServiceId);
  const serviceMap = new Map();
  const reverseAdj = new Map();

  for (const service of services) {
    const id = toIdString(service._id ?? service.id);
    serviceMap.set(id, {
      _id: id,
      name: service.name,
      type: service.type,
      criticality: service.criticality,
    });
    reverseAdj.set(id, []);
  }

  if (!serviceMap.has(targetId)) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Target service not found in project graph.');
  }

  // Deduplicate edges defensively so duplicate inputs never distort traversal.
  const seenEdges = new Set();
  for (const dep of dependencies) {
    const sourceId = toIdString(dep.sourceServiceId);
    const depTargetId = toIdString(dep.targetServiceId);

    if (!serviceMap.has(sourceId) || !serviceMap.has(depTargetId)) {
      continue;
    }

    const edgeKey = `${sourceId}->${depTargetId}`;
    if (seenEdges.has(edgeKey)) {
      continue;
    }
    seenEdges.add(edgeKey);

    reverseAdj.get(depTargetId).push(sourceId);
  }

  // Deterministic neighbor ordering guarantees reproducible shortest paths across runs.
  const compareByNameThenId = (aId, bId) => {
    const nameA = serviceMap.get(aId)?.name.toLowerCase() ?? '';
    const nameB = serviceMap.get(bId)?.name.toLowerCase() ?? '';
    if (nameA !== nameB) return nameA.localeCompare(nameB);
    return aId.localeCompare(bId);
  };

  for (const neighbors of reverseAdj.values()) {
    neighbors.sort(compareByNameThenId);
  }

  const hasCycle = detectCycle(serviceMap.keys(), reverseAdj);

  const visited = new Set([targetId]);
  const parentMap = new Map();
  const queue = [{ id: targetId, distance: 0 }];
  let head = 0;

  const affected = [];

  while (head < queue.length) {
    const { id: currentId, distance } = queue[head++];
    const dependents = reverseAdj.get(currentId) || [];

    for (const dependentId of dependents) {
      if (visited.has(dependentId)) {
        continue;
      }

      visited.add(dependentId);
      parentMap.set(dependentId, currentId);

      const nextDistance = distance + 1;
      queue.push({ id: dependentId, distance: nextDistance });

      const svc = serviceMap.get(dependentId);
      const dependencyPathIds = reconstructPath(dependentId, parentMap, targetId);

      affected.push({
        serviceId: dependentId,
        service: svc,
        impactLevel: nextDistance === 1 ? 'direct' : 'indirect',
        depth: nextDistance,
        dependencyPath: dependencyPathIds,
        dependencyPathNames: dependencyPathIds.map((id) => serviceMap.get(id)?.name ?? id),
      });
    }
  }

  affected.sort((a, b) => {
    if (a.depth !== b.depth) return a.depth - b.depth;
    const nameCompare = a.service.name.toLowerCase().localeCompare(b.service.name.toLowerCase());
    if (nameCompare !== 0) return nameCompare;
    return a.serviceId.localeCompare(b.serviceId);
  });

  const directImpacts = affected.filter((item) => item.impactLevel === 'direct');
  const indirectImpacts = affected.filter((item) => item.impactLevel === 'indirect');

  return {
    targetService: serviceMap.get(targetId),
    hasCycle,
    directCount: directImpacts.length,
    indirectCount: indirectImpacts.length,
    totalAffectedCount: affected.length,
    directImpacts,
    indirectImpacts,
    affectedServices: affected,
    disclaimer: POTENTIAL_IMPACT_DISCLAIMER,
  };
}
