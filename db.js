// One store holds every record: {id, type, createdAt, updatedAt, ...fields}
const DB = (() => {
  let conn;
  const open = () => conn ||= new Promise((res, rej) => {
    const r = indexedDB.open('daybook', 1);
    r.onupgradeneeded = e => { // add future migrations as further "if" steps
      if (e.oldVersion < 1) r.result.createObjectStore('records', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
    r.onerror = () => rej(r.error);
  });
  async function tx(mode, work) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('records', mode);
      const q = work(t.objectStore('records'));
      t.oncomplete = () => res(q && q.result);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    all: () => tx('readonly', s => s.getAll()),
    // atomic: either every change is saved or none
    write: (puts = [], dels = [], clear = false) => tx('readwrite', s => {
      if (clear) s.clear();
      puts.forEach(x => s.put(x));
      dels.forEach(id => s.delete(id));
    })
  };
})();
