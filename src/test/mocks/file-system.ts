export const files = new Map<string, string>();

export const Paths = { document: 'file:///document', cache: 'file:///cache' };
export class File {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  }
  get exists() {
    return files.has(this.uri);
  }
  get size() {
    return files.get(this.uri)?.length ?? 0;
  }
  create() {
    files.set(this.uri, '');
  }
  write(text: string) {
    files.set(this.uri, text);
  }
  textSync() {
    return files.get(this.uri) ?? '';
  }
  async text() {
    return this.textSync();
  }
  delete() {
    files.delete(this.uri);
  }
}
