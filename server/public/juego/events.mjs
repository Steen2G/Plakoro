// El servidor ordena por fecha UTC con microsegundos e id decimal.
// Confirmar el cursor únicamente después de publicar la página.
export function stream(read, append, onError) {
  const controller = new AbortController();
  let cursor,
    loading,
    dirty = false,
    failed = false,
    caughtUp = false;
  const { signal } = controller;
  async function drain() {
    try {
      do {
        dirty = false;
        const query = cursor
          ? '&fecha=' + encodeURIComponent(cursor.fecha) + '&evento=' + cursor.id
          : '';
        const rows = await read(query, signal);
        if (signal.aborted) return;
        let last = cursor;
        const fresh = [];
        for (const row of rows) {
          if (
            !last ||
            row.fecha > last.fecha ||
            (row.fecha === last.fecha && BigInt(row.id) > BigInt(last.id))
          ) {
            fresh.push(row);
            last = row;
          }
        }
        if (fresh.length) {
          // Las páginas de reconstrucción pertenecen al pasado, incluso
          // cuando se retoma la descarga tras un error de transporte.
          append(fresh, caughtUp);
          cursor = last;
        }
        if (rows.length < 100) caughtUp = true;
        if (rows.length >= 100) {
          if (!fresh.length) throw Error('El registro no avanzó.');
          dirty = true;
        }
      } while (dirty && !signal.aborted);
    } catch (e) {
      if (!signal.aborted) {
        failed = true;
        onError(e);
      }
    } finally {
      loading = null;
    }
  }
  function update() {
    if (signal.aborted) return;
    failed = false;
    if (loading) dirty = true;
    else loading = drain();
    return loading;
  }
  return {
    update,
    retry() {
      if (failed) return update();
    },
    destroy() {
      controller.abort();
    },
  };
}
