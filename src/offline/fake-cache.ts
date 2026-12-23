/** Stands in for the browser's Cache Storage, which jsdom does not have. For tests only. */
export class FakeCache {
  readonly saved = new Map<string, Response>();

  put(url: string, response: Response): Promise<void> {
    this.saved.set(url, response);
    return Promise.resolve();
  }

  delete(url: string): Promise<boolean> {
    return Promise.resolve(this.saved.delete(url));
  }

  keys(): Promise<{ url: string }[]> {
    return Promise.resolve([...this.saved.keys()].map((url) => ({ url })));
  }
}
