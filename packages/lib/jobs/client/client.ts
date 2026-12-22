import type { JobDefinition, TriggerJobOptions } from "./_internal/job";
import type { JobProvider } from "./base";

export class JobClient<T extends ReadonlyArray<JobDefinition> = []> {
  private _provider: JobProvider | null = null;

  private readonly _definitions: Map<string, JobDefinition>;

  public constructor(definitions: T) {
    this._definitions = new Map(
      definitions.map((definition) => [definition.trigger.name, definition]),
    );
  }

  /**
   * The app registers the Workflows provider once per isolate (`src/server/setup.ts`).
   */
  public setProvider(provider: JobProvider) {
    this._provider = provider;
  }

  public getDefinition(name: string) {
    return this._definitions.get(name);
  }

  public async triggerJob(options: TriggerJobOptions<T>) {
    if (!this._provider) {
      throw new Error("No job provider is registered. Call jobs.setProvider() at startup.");
    }

    return await this._provider.triggerJob(options);
  }
}
