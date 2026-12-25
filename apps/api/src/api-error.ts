// One wrong field, for example { field: "lines.0.quantity", message: "..." }
export type FieldError = { field: string; message: string };

// Our own error: it knows its status code, so any code can throw it and the error handler knows the answer
export class ApiError extends Error {
  constructor(
    // "public" keeps the value on the error, so the error handler can read it later
    public status: number,
    // One sentence for the caller, so never put a secret in here
    message: string,
    // The wrong fields. Optional, because only a 400 has them
    public errors?: FieldError[],
  ) {
    // Hand the sentence to the normal Error, so it behaves like any other error
    super(message);
  }
}
