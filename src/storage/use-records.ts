import { useCallback, useEffect, useState } from 'react';

/**
 * Hunts or surveys that are saved on the device, oldest first, or null while they are being read.
 * When they cannot be read or saved, the app goes on with the ones since it opened.
 *
 * @param list Reads them all. Must not change between renders, and neither must `record`.
 */
export function useRecords<T extends { id: string }>(
  list: () => Promise<T[]>,
  record: (entry: T) => Promise<void>,
): {
  records: readonly T[] | null;
  /** Adds or updates one at once, and rejects when it could not be saved on the device. */
  saveRecord: (entry: T) => Promise<void>;
} {
  const [records, setRecords] = useState<readonly T[] | null>(null);

  useEffect(() => {
    let current = true;
    list()
      .catch((error: unknown) => {
        console.error(error);
        return [];
      })
      .then((saved) => {
        if (current) setRecords(saved);
      })
      .catch(console.error);
    return () => {
      current = false;
    };
  }, [list]);

  const saveRecord = useCallback(
    (entry: T) => {
      setRecords((earlier) => [...(earlier ?? []).filter(({ id }) => id !== entry.id), entry]);
      return record(entry);
    },
    [record],
  );

  return { records, saveRecord };
}
