/**
 * Runs field saves in the order they were made, one at a time for each field, so a save that takes a while never hides or overwrites the one after it.
 */
export const createFieldSaveQueue = () => {
  const lastSaveByFieldId = new Map<string, Promise<unknown>>();
  const pendingSaves = new Set<Promise<unknown>>();
  let failedCount = 0;

  return {
    /**
     * `save` starts once the earlier saves of the same field are done, whether they worked or not.
     */
    run: async <T>(fieldId: string, save: () => Promise<T>): Promise<T> => {
      const previousSave = lastSaveByFieldId.get(fieldId) ?? Promise.resolve();
      const currentSave = previousSave.then(save, save);

      lastSaveByFieldId.set(fieldId, currentSave);
      pendingSaves.add(currentSave);

      try {
        return await currentSave;
      } catch (error) {
        failedCount += 1;

        throw error;
      } finally {
        pendingSaves.delete(currentSave);

        if (lastSaveByFieldId.get(fieldId) === currentSave) {
          lastSaveByFieldId.delete(fieldId);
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
