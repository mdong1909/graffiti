/**
 * The ID of what someone sends, for a write that must happen once: the same while they send the
 * same thing again after it failed, and new once it worked or they send something else. A failure
 * can mean only the answer was lost, so the server finds the first one by its ID. Keep one with the
 * text it's for: `const [sending] = useState(() => new SendAttempt())`.
 **/
export class SendAttempt {
  #what: string | null = null;
  #id = "";
  readonly #newId: () => string;

  /** `newId` makes the kind of ID the server takes, a UUID unless it says otherwise. */
  constructor(newId: () => string = () => crypto.randomUUID()) {
    this.#newId = newId;
  }

  /** The ID for sending `what`. */
  id(what: string): string {
    if (what !== this.#what) {
      this.#what = what;
      this.#id = this.#newId();
    }

    return this.#id;
  }

  /** It worked, so sending the same thing again is something new. */
  done(): void {
    this.#what = null;
  }
}
