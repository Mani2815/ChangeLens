/**
 * Deterministic layered layout for React Flow dependency graphs.
 * Groups services by architectural layer (top -> bottom):
 *   Row 0: frontend
 *   Row 1: backend
 *   Row 2: database, external_service, infrastructure
 *
 * Node positions exist in client view state only and are not persisted to MongoDB.
 */
const LAYER_INDEX = {
  frontend: 0,
  backend: 1,
  database: 2,
  external_service: 2,
  infrastructure: 2,
};

const NODE_WIDTH = 228;
const HORIZONTAL_GAP = 64;
const VERTICAL_GAP = 148;

export function buildLayeredPositions(services = []) {
  const layers = [[], [], []];

  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));
  for (const service of sorted) {
    const row = LAYER_INDEX[service.type] ?? 1;
    layers[row].push(service);
  }

  const nonEmptyLayers = layers.filter((layer) => layer.length > 0);
  const maxCols = Math.max(1, ...nonEmptyLayers.map((layer) => layer.length));
  const totalWidth = maxCols * NODE_WIDTH + (maxCols - 1) * HORIZONTAL_GAP;

  const positions = new Map();

  nonEmptyLayers.forEach((layer, rowIdx) => {
    const rowWidth = layer.length * NODE_WIDTH + (layer.length - 1) * HORIZONTAL_GAP;
    const startX = Math.max(0, (totalWidth - rowWidth) / 2);
    const y = 32 + rowIdx * VERTICAL_GAP;

    layer.forEach((service, colIdx) => {
      positions.set(service._id, {
        x: startX + colIdx * (NODE_WIDTH + HORIZONTAL_GAP),
        y,
      });
    });
  });

  return positions;
}
