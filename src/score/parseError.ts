/**
 * Thrown when a score file cannot be read. The message is written for the
 * person who chose the file: it says what is wrong, and the view shows it as
 * is.
 */
export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}
