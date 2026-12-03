// Decide qué subir, qué bajar y qué borrar, comparando este dispositivo con la nube.
// Regla: gana la versión modificada más recientemente ("la última escritura gana").
// Es una función pura (no toca la base de datos), así se puede probar fácilmente.

export interface Versioned {
  id: string;
  updatedAt: string; // fecha ISO del último cambio
}

export interface SyncPlan {
  upload: string[]; // ids que existen solo aquí o son más nuevos aquí
  download: string[]; // ids que existen solo en la nube o son más nuevos allá
  deleteRemote: string[]; // ids borrados para siempre aquí que siguen en la nube
}

const time = (iso: string | undefined) => {
  const value = Date.parse(iso ?? "");
  return Number.isNaN(value) ? 0 : value;
};

export function planSync(local: Versioned[], remote: Versioned[], deletedHere: Set<string>): SyncPlan {
  const plan: SyncPlan = { upload: [], download: [], deleteRemote: [] };
  const remoteById = new Map(remote.map((entry) => [entry.id, entry]));
  const localIds = new Set(local.map((entry) => entry.id));

  for (const entry of local) {
    const other = remoteById.get(entry.id);
    if (!other || time(entry.updatedAt) > time(other.updatedAt)) plan.upload.push(entry.id);
    else if (time(other.updatedAt) > time(entry.updatedAt)) plan.download.push(entry.id);
    // misma fecha: ya están iguales, no se hace nada
  }

  for (const entry of remote) {
    if (localIds.has(entry.id)) continue;
    if (deletedHere.has(entry.id)) plan.deleteRemote.push(entry.id);
    else plan.download.push(entry.id);
  }

  return plan;
}
