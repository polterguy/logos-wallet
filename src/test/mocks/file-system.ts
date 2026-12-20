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
  /** Like the real one, the file is only there once the promise settles. */
  async write(text: string) {
    await Promise.resolve();
    files.set(this.uri, text);
  }
  writeSync(text: string) {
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

/** The folder the next pickDirectoryAsync returns; undefined means the person closed the picker. */
export const picker: { folder?: string } = {};
export class Directory {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  }
  static async pickDirectoryAsync() {
    if (!picker.folder) throw new Error('The picker was closed');
    return new Directory(picker.folder);
  }
  createFile(name: string) {
    const f = new File(this, name);
    f.create();
    return f;
  }
}
