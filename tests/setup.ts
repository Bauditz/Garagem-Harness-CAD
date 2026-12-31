/** O mínimo de navegador que o armazenamento dos projetos usa. */
class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const storage = new MemoryStorage();
Object.assign(globalThis, {
  localStorage: storage,
  window: { localStorage: storage, addEventListener: () => undefined },
  document: { addEventListener: () => undefined, visibilityState: 'visible' },
});
