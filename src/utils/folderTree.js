export const MAX_FOLDER_DEPTH = 2; // 3 niveles: 0 (Curso), 1 (Asignatura), 2 (Unidad)

/**
 * Normaliza el tipo de espacio de una carpeta (`'study' | 'general'`).
 */
export function normalizeSpaceType(value) {
  return value === 'general' ? 'general' : 'study';
}

/**
 * Formatea una carpeta para mostrar en rutas ("🎓 1º DAW").
 */
export function formatFolderLabel(folder) {
  if (!folder) return '';
  return folder.icon ? `${folder.icon} ${folder.name}` : folder.name;
}

/**
 * Construye mapas indexados para recorrer la jerarquía de carpetas de forma segura.
 */
export function indexFolders(folders = []) {
  const byId = new Map();
  for (const f of folders) {
    if (f?.id) byId.set(f.id, f);
  }

  const childrenMap = new Map();
  const addChild = (parentKey, folder) => {
    if (!childrenMap.has(parentKey)) childrenMap.set(parentKey, []);
    childrenMap.get(parentKey).push(folder);
  };

  for (const f of folders) {
    if (!f?.id) continue;
    const rawParent = f.parent_id || null;
    // Si parent_id apunta a una carpeta inexistente o a sí misma, tratar como raíz
    const safeParent =
      rawParent && rawParent !== f.id && byId.has(rawParent) ? rawParent : null;
    addChild(safeParent, f);
  }

  const depthMap = new Map();
  const pathMap = new Map();
  const queue = (childrenMap.get(null) || []).map((root) => ({
    folder: root,
    depth: 0,
    ancestors: [],
  }));
  const visited = new Set();

  while (queue.length > 0) {
    const { folder, depth, ancestors } = queue.shift();
    if (visited.has(folder.id)) continue;
    visited.add(folder.id);

    const path = [...ancestors, folder];
    depthMap.set(folder.id, depth);
    pathMap.set(folder.id, path);

    const children = childrenMap.get(folder.id) || [];
    for (const child of children) {
      queue.push({
        folder: child,
        depth: depth + 1,
        ancestors: path,
      });
    }
  }

  // Por si existiera algún ciclo huérfano en datos externos
  for (const f of folders) {
    if (f?.id && !visited.has(f.id)) {
      depthMap.set(f.id, 0);
      pathMap.set(f.id, [f]);
    }
  }

  return { byId, childrenMap, depthMap, pathMap };
}

/**
 * Devuelve la profundidad actual (0, 1 o 2) de una carpeta (-1 si no existe).
 */
export function getFolderDepth(folderId, folders = []) {
  if (!folderId) return -1;
  const { depthMap } = indexFolders(folders);
  return depthMap.has(folderId) ? depthMap.get(folderId) : -1;
}

/**
 * Devuelve la ruta completa desde la raíz hasta la carpeta `[root, ..., target]`.
 */
export function getFolderPath(folderId, folders = []) {
  if (!folderId) return [];
  const { pathMap } = indexFolders(folders);
  return pathMap.get(folderId) || [];
}

/**
 * Devuelve el texto legible de ruta de una carpeta (`1º DAW › 💻 Programación › UD 1`).
 */
export function getFolderPathLabel(folderId, folders = [], separator = ' › ') {
  const path = getFolderPath(folderId, folders);
  return path.map(formatFolderLabel).join(separator);
}

/**
 * Devuelve los IDs de todas las subcarpetas descendientes (hijos y nietos) de una carpeta.
 */
export function getDescendantFolderIds(folderId, folders = []) {
  if (!folderId) return [];
  const { childrenMap } = indexFolders(folders);
  const descendants = [];
  const visited = new Set([folderId]);
  const stack = [...(childrenMap.get(folderId) || [])];

  while (stack.length > 0) {
    const current = stack.shift();
    if (!current?.id || visited.has(current.id)) continue;
    visited.add(current.id);
    descendants.push(current.id);
    const children = childrenMap.get(current.id) || [];
    for (const child of children) {
      stack.push(child);
    }
  }

  return descendants;
}

/**
 * Devuelve `[folderId, ...descendantIds]` para recopilar apuntes propios + descendientes.
 */
export function getSubtreeFolderIds(folderId, folders = []) {
  if (!folderId) return [];
  return [folderId, ...getDescendantFolderIds(folderId, folders)];
}

/**
 * Calcula la altura del subárbol colgando de `folderId` (0 si hoja, 1 si tiene hijos, etc.).
 */
export function getSubtreeHeight(folderId, folders = []) {
  const { childrenMap } = indexFolders(folders);
  const visited = new Set([folderId]);

  const measure = (id) => {
    const children = childrenMap.get(id) || [];
    let maxChild = 0;
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      const h = 1 + measure(child.id);
      if (h > maxChild) maxChild = h;
    }
    return maxChild;
  };

  return measure(folderId);
}

/**
 * Valida si `folderId` puede moverse dentro de `newParentId` (o `null` para raíz)
 * sin ciclos ni superar `MAX_FOLDER_DEPTH` (3 niveles: 0..2).
 */
export function canMoveFolder(folderId, newParentId, folders = []) {
  const { byId, depthMap } = indexFolders(folders);
  const source = byId.get(folderId);
  if (!source) return { valid: false, reason: 'NOT_FOUND' };

  const targetId = newParentId || null;
  if (targetId === folderId) {
    return { valid: false, reason: 'SELF_TARGET' };
  }

  const descendants = new Set(getDescendantFolderIds(folderId, folders));
  if (targetId && descendants.has(targetId)) {
    return { valid: false, reason: 'DESCENDANT_TARGET' };
  }

  const targetDepth = targetId ? depthMap.get(targetId) : -1;
  if (targetId && (targetDepth === undefined || targetDepth < 0)) {
    return { valid: false, reason: 'PARENT_NOT_FOUND' };
  }

  const subtreeHeight = getSubtreeHeight(folderId, folders);
  const nextRootDepth = targetId ? targetDepth + 1 : 0;
  if (nextRootDepth + subtreeHeight > MAX_FOLDER_DEPTH) {
    return { valid: false, reason: 'MAX_DEPTH_EXCEEDED' };
  }

  return { valid: true, nextRootDepth };
}

/**
 * Construye el árbol completo de carpetas con `depth`, `path`, `pathLabel` y `children`.
 */
export function buildFolderTree(folders = []) {
  const { childrenMap, depthMap, pathMap } = indexFolders(folders);
  const visited = new Set();

  const buildNode = (folder) => {
    visited.add(folder.id);
    const depth = depthMap.get(folder.id) ?? 0;
    const path = pathMap.get(folder.id) || [folder];
    const children = (childrenMap.get(folder.id) || [])
      .filter((c) => !visited.has(c.id))
      .map(buildNode);

    return {
      ...folder,
      depth,
      path,
      pathLabel: path.map(formatFolderLabel).join(' › '),
      children,
    };
  };

  return (childrenMap.get(null) || [])
    .filter((root) => !visited.has(root.id))
    .map(buildNode);
}

/**
 * Aplana el árbol en orden jerárquico pre-order manteniendo `depth` y `pathLabel`.
 */
export function flattenFolderTree(folders = []) {
  const tree = buildFolderTree(folders);
  const flat = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      flat.push(node);
      if (node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(tree);
  return flat;
}

/**
 * Devuelve destinos válidos para "Mover carpeta a..." en orden de árbol.
 */
export function getValidMoveTargets(folderId, folders = []) {
  const flat = flattenFolderTree(folders);
  return flat.filter((candidate) => canMoveFolder(folderId, candidate.id, folders).valid);
}

/**
 * Filtra descendientes redundantes cuando una selección múltiple incluye a la vez
 * una carpeta padre y sus subcarpetas o apuntes contenidos.
 */
export function normalizeBulkSelection(
  selectedFolderIds,
  selectedNoteIds,
  folders = [],
  notes = []
) {
  const folderSet =
    selectedFolderIds instanceof Set
      ? selectedFolderIds
      : new Set(selectedFolderIds || []);
  const noteSet =
    selectedNoteIds instanceof Set ? selectedNoteIds : new Set(selectedNoteIds || []);

  const { byId } = indexFolders(folders);

  const rootFolderIds = [];
  for (const id of folderSet) {
    const folder = byId.get(id);
    if (!folder || folder.deleted_at) continue;

    let parentId = folder.parent_id || null;
    let coveredByAncestor = false;
    const visited = new Set([id]);

    while (parentId && !visited.has(parentId)) {
      visited.add(parentId);
      if (folderSet.has(parentId)) {
        coveredByAncestor = true;
        break;
      }
      parentId = byId.get(parentId)?.parent_id || null;
    }

    if (!coveredByAncestor) {
      rootFolderIds.push(id);
    }
  }

  const coveredFolderIds = new Set();
  for (const rootId of rootFolderIds) {
    for (const subId of getSubtreeFolderIds(rootId, folders)) {
      coveredFolderIds.add(subId);
    }
  }

  const standaloneNotes = notes.filter(
    (n) =>
      n?.id &&
      !n.deleted_at &&
      noteSet.has(n.id) &&
      !coveredFolderIds.has(n.folder_id)
  );

  return {
    rootFolderIds,
    standaloneNotes,
    coveredFolderIds,
    skippedSubfolderCount: Math.max(0, folderSet.size - rootFolderIds.length),
    skippedNoteCount: Math.max(0, noteSet.size - standaloneNotes.length),
  };
}

/**
 * Valida si un lote de carpetas raíz y/o apuntes independientes puede moverse a `targetParentId` (`null` = raíz).
 */
export function evaluateBulkMoveTarget({
  rootFolderIds = [],
  standaloneNotes = [],
  targetParentId = null,
  folders = [],
}) {
  const hasFolders = rootFolderIds.length > 0;
  const hasNotes = standaloneNotes.length > 0;

  if (!hasFolders && !hasNotes) {
    return { valid: false, reason: 'EMPTY_SELECTION' };
  }

  const { byId, depthMap } = indexFolders(folders);

  if (targetParentId === null) {
    if (hasNotes) {
      return { valid: false, reason: 'NOTES_REQUIRE_FOLDER' };
    }
    const allAlreadyRoot = rootFolderIds.every(
      (id) => (byId.get(id)?.parent_id || null) === null
    );
    if (allAlreadyRoot) {
      return { valid: false, reason: 'CURRENT_TARGET' };
    }
    return { valid: true, reason: null };
  }

  if (!byId.has(targetParentId)) {
    return { valid: false, reason: 'PARENT_NOT_FOUND' };
  }

  const targetDepth = depthMap.get(targetParentId) ?? 0;

  if (hasFolders) {
    const rootSet = new Set(rootFolderIds);
    if (rootSet.has(targetParentId)) {
      return { valid: false, reason: 'SELF_TARGET' };
    }

    let maxSubtreeHeight = 0;
    for (const folderId of rootFolderIds) {
      const descendants = new Set(getDescendantFolderIds(folderId, folders));
      if (descendants.has(targetParentId)) {
        return { valid: false, reason: 'DESCENDANT_TARGET' };
      }
      const height = getSubtreeHeight(folderId, folders);
      if (height > maxSubtreeHeight) maxSubtreeHeight = height;
    }

    if (targetDepth + 1 + maxSubtreeHeight > MAX_FOLDER_DEPTH) {
      return { valid: false, reason: 'MAX_DEPTH_EXCEEDED' };
    }
  }

  const foldersAlreadyThere = rootFolderIds.every(
    (id) => (byId.get(id)?.parent_id || null) === targetParentId
  );
  const notesAlreadyThere = standaloneNotes.every(
    (n) => n.folder_id === targetParentId
  );

  if (foldersAlreadyThere && notesAlreadyThere) {
    return { valid: false, reason: 'CURRENT_TARGET' };
  }

  return { valid: true, reason: null };
}

/**
 * Devuelve todos los IDs de carpetas en papelera desde `startFolderId` hacia la raíz
 * para restaurar la cadena completa de padres y evitar elementos huérfanos o invisibles.
 */
export function getTrashedAncestorIds(
  startFolderId,
  activeFolders = [],
  trashedFolders = []
) {
  if (!startFolderId) return [];
  const allById = new Map();
  for (const f of [...activeFolders, ...trashedFolders]) {
    if (f?.id) allById.set(f.id, f);
  }
  const trashedSet = new Set(trashedFolders.map((f) => f.id));
  const chainToRestore = [];
  const visited = new Set();

  let cursor = startFolderId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const folder = allById.get(cursor);
    if (!folder) break;
    if (trashedSet.has(cursor) || folder.deleted_at) {
      chainToRestore.push(cursor);
    }
    cursor = folder.parent_id || null;
  }

  return chainToRestore;
}

/**
 * Devuelve la carpeta raíz ancestra de `folderId` (o ella misma si ya es raíz).
 */
export function getRootFolder(folderId, folders = []) {
  if (!folderId) return null;
  const path = getFolderPath(folderId, folders);
  return path[0] || null;
}

/**
 * Devuelve el tipo de espacio efectivo (`'study' | 'general'`) heredado desde la
 * carpeta raíz ancestra (por defecto `'study'`).
 */
export function getEffectiveSpaceType(folderId, folders = []) {
  const root = getRootFolder(folderId, folders);
  return normalizeSpaceType(root?.space_type);
}

const QUICK_NOTES_NAMES = new Set([
  'notas rápidas',
  'notas rapidas',
  '📥 notas rápidas',
  '📥 notas rapidas',
  'quick notes',
  '📥 quick notes',
]);

/**
 * Indica si una carpeta raíz activa corresponde a la bandeja de Notas rápidas.
 */
export function isQuickNotesFolder(folder) {
  if (!folder || folder.deleted_at || folder.parent_id) return false;
  if (normalizeSpaceType(folder.space_type) !== 'general') return false;
  const normalized = String(folder.name || '').trim().toLowerCase();
  return QUICK_NOTES_NAMES.has(normalized);
}

/**
 * Busca entre las carpetas activas la carpeta raíz de Notas rápidas (ES o EN).
 */
export function findQuickNotesFolder(folders = []) {
  return (
    folders.find((f) => !f?.deleted_at && isQuickNotesFolder(f)) || null
  );
}
