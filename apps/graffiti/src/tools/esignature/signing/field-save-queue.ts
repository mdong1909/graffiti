/**
 * Runs field saves in the order they were made, one at a time for each key (a field, or the group it is saved with),
 * so a save that takes a while never hides or overwrites the one after it.
 */
export const createFieldSaveQueue = () => {
  const lastSaveByKey = new Map<string, Promise<unknown>>();
  const pendingSaves = new Set<Promise<unknown>>();
  let failedCount = 0;

  return {
    /**
     * `save` starts once the earlier saves of the same key are done, whether they worked or not.
     */
    run: async <T>(key: string, save: () => Promise<T>): Promise<T> => {
      const previousSave = lastSaveByKey.get(key) ?? Promise.resolve();
      const currentSave = previousSave.then(save, save);

      lastSaveByKey.set(key, currentSave);
      pendingSaves.add(currentSave);

      try {
        return await currentSave;
      } catch (error) {
        failedCount += 1;

        throw error;
      } finally {
        pendingSaves.delete(currentSave);

        if (lastSaveByKey.get(key) === currentSave) {
          lastSaveByKey.delete(key);
        }
      }
    },

    /**
     * Waits until nothing is being saved, and says whether every save it waited for worked.
     */
    waitForSaves: async () => {
      const failedBefore = failedCount;

      while (pendingSaves.size > 0) {
        await Promise.allSettled(pendingSaves);
      }

      return failedCount === failedBefore;
    },
  };
};
