import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  buildFolderTree,
  canMoveFolder,
  getDescendantFolderIds,
  getEffectiveSpaceType,
  getFolderDepth,
  getSubtreeFolderIds,
  MAX_FOLDER_DEPTH,
  normalizeSpaceType,
} from '../utils/folderTree';
import {
  applyFolderActiveRealtime,
  applyFolderTrashRealtime,
  sortByCreatedAsc,
  sortByDeletedDesc,
} from '../utils/realtimeSync';

export { buildFolderTree, getDescendantFolderIds, getFolderDepth };

const TRASH_RETENTION_DAYS = 30;

export function useFolders(user) {
  const userId = user?.id;
  const [folders, setFolders] = useState([]);
  const [trashedFolders, setTrashedFolders] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);
  const foldersRef = useRef([]);
  const trashedFoldersRef = useRef([]);

  const commitActive = useCallback((updater) => {
    setFolders((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      foldersRef.current = next;
      return next;
    });
  }, []);

  const commitTrash = useCallback((updater) => {
    setTrashedFolders((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      trashedFoldersRef.current = next;
      return next;
    });
  }, []);

  const fetchFolders = useCallback(
    async ({ silent = false } = {}) => {
      if (!userId) {
        commitActive([]);
        commitTrash([]);
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setError(null);
      }

      try {
        if (!silent) {
          const cutoffIso = new Date(
            Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000
          ).toISOString();

          try {
            await supabase
              .from('folders')
              .delete()
              .eq('user_id', userId)
              .lt('deleted_at', cutoffIso);
          } catch {
            // Ignorar errores puntuales de auto-limpieza
          }
        }

        const [activeRes, trashRes] = await Promise.all([
          supabase
            .from('folders')
            .select('*')
            .eq('user_id', userId)
            .is('deleted_at', null)
            .order('created_at', { ascending: true }),
          supabase
            .from('folders')
            .select('*')
            .eq('user_id', userId)
            .not('deleted_at', 'is', null)
            .order('deleted_at', { ascending: false }),
        ]);

        if (activeRes.error) throw activeRes.error;
        if (trashRes.error) throw trashRes.error;

        commitActive(activeRes.data || []);
        commitTrash(trashRes.data || []);
      } catch (err) {
        if (silent) {
          console.warn('Error en sincronización silenciosa de carpetas:', err);
        } else {
          console.error('Error al cargar carpetas:', err);
          setError(err);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [userId, commitActive, commitTrash]
  );

  useEffect(() => {
    void Promise.resolve().then(() => fetchFolders({ silent: false }));
  }, [fetchFolders]);

  // Suscripción en tiempo real para mantener carpetas activas y papelera sincronizadas
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel('folders-realtime-' + userId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'folders',
          filter: 'user_id=eq.' + userId,
        },
        (payload) => {
          commitActive((prev) => applyFolderActiveRealtime(prev, payload));
          commitTrash((prev) => applyFolderTrashRealtime(prev, payload));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, commitActive, commitTrash]);

  const folderTree = useMemo(() => buildFolderTree(folders), [folders]);

  /**
   * Crea una carpeta o subcarpeta. Acepta objeto `{ name, icon, parentId, spaceType }`
   * o argumentos posicionales `(name, icon, parentId, spaceType)`.
   * Impide crear subcarpetas si el padre ya está en profundidad máxima (`depth === 2`).
   */
  const createFolder = async (
    nameOrOptions,
    iconArg = '📁',
    parentIdArg = null,
    spaceTypeArg = 'study'
  ) => {
    const opts =
      nameOrOptions && typeof nameOrOptions === 'object'
        ? nameOrOptions
        : {
            name: nameOrOptions,
            icon: iconArg,
            parentId: parentIdArg,
            spaceType: spaceTypeArg,
          };

    const trimmed = (opts.name || '').trim();
    const resolvedIcon = opts.icon ?? '📁';
    const resolvedParentId = opts.parentId || null;

    if (!trimmed || !userId) return null;

    if (resolvedParentId) {
      const parentDepth = getFolderDepth(resolvedParentId, foldersRef.current);
      if (parentDepth < 0 || parentDepth >= MAX_FOLDER_DEPTH) {
        const err = new Error('MAX_FOLDER_DEPTH');
        err.code = 'MAX_FOLDER_DEPTH';
        throw err;
      }
    }

    const resolvedSpaceType = resolvedParentId
      ? getEffectiveSpaceType(resolvedParentId, foldersRef.current)
      : normalizeSpaceType(opts.spaceType ?? opts.space_type ?? spaceTypeArg);

    const { data, error: insertError } = await supabase
      .from('folders')
      .insert({
        user_id: userId,
        name: trimmed,
        icon: resolvedIcon,
        parent_id: resolvedParentId,
        space_type: resolvedSpaceType,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    commitActive((prev) => (prev.some((f) => f.id === data.id) ? prev : [...prev, data]));
    return data;
  };

  /**
   * Crea varias carpetas de una vez conservando el orden recibido ([{ name, icon, parentId, spaceType }]).
   */
  const createFolders = async (items, defaultParentId = null) => {
    if (!userId) return [];
    const payload = items
      .map((item) => {
        const parentId = item.parentId ?? defaultParentId ?? null;
        return {
          user_id: userId,
          name: (item.name || '').trim(),
          icon: item.icon ?? '📁',
          parent_id: parentId,
          space_type: parentId
            ? getEffectiveSpaceType(parentId, foldersRef.current)
            : normalizeSpaceType(item.spaceType ?? item.space_type ?? 'study'),
        };
      })
      .filter((item) => item.name);
    if (payload.length === 0) return [];

    for (const item of payload) {
      if (item.parent_id) {
        const parentDepth = getFolderDepth(item.parent_id, foldersRef.current);
        if (parentDepth < 0 || parentDepth >= MAX_FOLDER_DEPTH) {
          const err = new Error('MAX_FOLDER_DEPTH');
          err.code = 'MAX_FOLDER_DEPTH';
          throw err;
        }
      }
    }

    const { data, error: insertError } = await supabase
      .from('folders')
      .insert(payload)
      .select();

    if (insertError) throw insertError;

    const order = new Map(
      payload.map((item, idx) => [`${item.parent_id || ''}\u0000${item.name}`, idx])
    );
    const sorted = [...(data || [])].sort((a, b) => {
      const ka = order.get(`${a.parent_id || ''}\u0000${a.name}`) ?? 999;
      const kb = order.get(`${b.parent_id || ''}\u0000${b.name}`) ?? 999;
      return ka - kb;
    });
    commitActive((prev) => [...prev, ...sorted.filter((f) => !prev.some((p) => p.id === f.id))]);
    return sorted;
  };

  /**
   * Crea UD 1..UD N (o Unit 1..Unit N según idioma) dentro de una carpeta si no existen ya.
   */
  const createUnitsBatch = async (parentFolderId, count = 4, lang = 'es') => {
    if (!parentFolderId || !userId) return [];
    const parentDepth = getFolderDepth(parentFolderId, foldersRef.current);
    if (parentDepth < 0 || parentDepth >= MAX_FOLDER_DEPTH) {
      const err = new Error('MAX_FOLDER_DEPTH');
      err.code = 'MAX_FOLDER_DEPTH';
      throw err;
    }

    const prefix = lang === 'en' ? 'Unit' : 'UD';
    const existingNames = new Set(
      foldersRef.current
        .filter((f) => f.parent_id === parentFolderId)
        .map((f) => f.name.trim().toLowerCase())
    );

    const toCreate = [];
    for (let i = 1; i <= count; i += 1) {
      const unitName = `${prefix} ${i}`;
      if (!existingNames.has(unitName.toLowerCase())) {
        toCreate.push({ name: unitName, icon: '', parentId: parentFolderId });
      }
    }

    if (toCreate.length === 0) return [];
    return createFolders(toCreate, parentFolderId);
  };

  const renameFolder = async (folderId, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return null;

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ name: trimmed })
      .eq('id', folderId)
      .select()
      .single();

    if (updateError) throw updateError;

    commitActive((prev) => prev.map((f) => (f.id === folderId ? data : f)));
    return data;
  };

  /**
   * Cambia el tipo de espacio (`'study' | 'general'`) de una carpeta raíz en Supabase.
   */
  const updateFolderSpaceType = async (folderId, nextSpaceType) => {
    if (!folderId) return null;
    const resolvedSpaceType = normalizeSpaceType(nextSpaceType);

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ space_type: resolvedSpaceType })
      .eq('id', folderId)
      .select()
      .single();

    if (updateError) throw updateError;

    commitActive((prev) => prev.map((f) => (f.id === folderId ? data : f)));
    return data;
  };

  /**
   * Mueve una carpeta a otro padre (o `null` para raíz), validando ciclos y tope de 3 niveles.
   */
  const moveFolder = async (folderId, newParentId = null) => {
    const targetParentId = newParentId || null;
    const validation = canMoveFolder(folderId, targetParentId, foldersRef.current);
    if (!validation.valid) {
      const err = new Error(validation.reason || 'INVALID_MOVE');
      err.code = validation.reason || 'INVALID_MOVE';
      throw err;
    }

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ parent_id: targetParentId })
      .eq('id', folderId)
      .select()
      .single();

    if (updateError) throw updateError;

    commitActive((prev) => prev.map((f) => (f.id === folderId ? data : f)));
    return data;
  };

  /**
   * Mueve múltiples carpetas raíz a un destino común (`targetParentId` o `null`).
   */
  const moveFolders = async (folderIds = [], targetParentId = null) => {
    const uniqueIds = Array.from(new Set(folderIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const normalizedTarget = targetParentId || null;
    for (const id of uniqueIds) {
      const validation = canMoveFolder(id, normalizedTarget, foldersRef.current);
      if (!validation.valid) {
        const err = new Error(validation.reason || 'INVALID_MOVE');
        err.code = validation.reason || 'INVALID_MOVE';
        throw err;
      }
    }

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ parent_id: normalizedTarget })
      .in('id', uniqueIds)
      .is('deleted_at', null)
      .select();

    if (updateError) throw updateError;

    const updatedById = new Map((data || []).map((f) => [f.id, f]));
    commitActive((prev) => prev.map((f) => updatedById.get(f.id) || f));
    return data || [];
  };

  /**
   * Restaura los `parent_id` previos de un conjunto de carpetas (para Deshacer movimientos en lote).
   */
  const restoreFolderParents = async (entries = []) => {
    if (!Array.isArray(entries) || entries.length === 0) return;

    const byParent = new Map();
    for (const { id, parentId } of entries) {
      const key = parentId || '__ROOT__';
      if (!byParent.has(key)) byParent.set(key, { parentId: parentId || null, ids: [] });
      byParent.get(key).ids.push(id);
    }

    const updatedMap = new Map();
    await Promise.all(
      Array.from(byParent.values()).map(async ({ parentId, ids }) => {
        const { data, error: updateError } = await supabase
          .from('folders')
          .update({ parent_id: parentId })
          .in('id', ids)
          .select();
        if (updateError) throw updateError;
        for (const f of data || []) {
          updatedMap.set(f.id, f);
        }
      })
    );

    commitActive((prev) => prev.map((f) => updatedMap.get(f.id) || f));
  };

  /**
   * Envía una o varias carpetas (y todos sus descendientes) a la papelera marcando `deleted_at`.
   */
  const softDeleteFolders = async (
    folderIds = [],
    deletedAt = new Date().toISOString()
  ) => {
    const idList = Array.isArray(folderIds) ? folderIds : [folderIds];
    const subtreeSet = new Set();
    for (const id of idList) {
      if (!id) continue;
      for (const subId of getSubtreeFolderIds(id, foldersRef.current)) {
        subtreeSet.add(subId);
      }
    }

    const targetIds = Array.from(subtreeSet);
    if (targetIds.length === 0) {
      return { affectedIds: [], deletedAt };
    }

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ deleted_at: deletedAt })
      .in('id', targetIds)
      .is('deleted_at', null)
      .select();

    if (updateError) throw updateError;

    const movedRows = data || [];
    const movedIds = new Set(movedRows.map((f) => f.id));
    commitActive((prev) => prev.filter((f) => !movedIds.has(f.id)));
    commitTrash((prev) => {
      const filtered = prev.filter((f) => !movedIds.has(f.id));
      return sortByDeletedDesc([...movedRows, ...filtered]);
    });

    return { affectedIds: Array.from(movedIds), deletedAt };
  };

  const deleteFolder = async (folderId) => {
    return softDeleteFolders([folderId]);
  };

  /**
   * Restaura carpetas desde la papelera limpiando `deleted_at`.
   */
  const restoreFolders = async (folderIds = []) => {
    const uniqueIds = Array.from(new Set(folderIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const { data, error: updateError } = await supabase
      .from('folders')
      .update({ deleted_at: null })
      .in('id', uniqueIds)
      .select();

    if (updateError) throw updateError;

    const restoredRows = data || [];
    const restoredSet = new Set(restoredRows.map((f) => f.id));
    commitTrash((prev) => prev.filter((f) => !restoredSet.has(f.id)));
    commitActive((prev) => {
      const filtered = prev.filter((f) => !restoredSet.has(f.id));
      return sortByCreatedAsc([...filtered, ...restoredRows]);
    });

    return restoredRows;
  };

  /**
   * Elimina definitivamente carpetas de la papelera (en Supabase cascades subcarpetas y notas).
   */
  const permanentlyDeleteFolders = async (folderIds = []) => {
    const uniqueIds = Array.from(new Set(folderIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const subtreeSet = new Set();
    for (const id of uniqueIds) {
      for (const subId of getSubtreeFolderIds(id, trashedFoldersRef.current)) {
        subtreeSet.add(subId);
      }
      subtreeSet.add(id);
    }

    const { error: deleteError } = await supabase
      .from('folders')
      .delete()
      .in('id', uniqueIds);

    if (deleteError) throw deleteError;

    commitTrash((prev) => prev.filter((f) => !subtreeSet.has(f.id)));
    return Array.from(subtreeSet);
  };

  const emptyTrashedFolders = async () => {
    if (!userId) return [];
    const existingIds = trashedFoldersRef.current.map((f) => f.id);
    if (existingIds.length === 0) return [];

    const { error: deleteError } = await supabase
      .from('folders')
      .delete()
      .eq('user_id', userId)
      .not('deleted_at', 'is', null);

    if (deleteError) throw deleteError;

    commitTrash([]);
    return existingIds;
  };

  return {
    folders,
    trashedFolders,
    folderTree,
    loading,
    error,
    fetchFolders,
    createFolder,
    createFolders,
    createUnitsBatch,
    renameFolder,
    updateFolderSpaceType,
    moveFolder,
    moveFolders,
    restoreFolderParents,
    deleteFolder,
    softDeleteFolders,
    restoreFolders,
    permanentlyDeleteFolders,
    emptyTrashedFolders,
  };
}
