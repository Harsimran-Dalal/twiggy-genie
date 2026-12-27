export class ConfigurationError extends Error {
  constructor(public readonly fields: readonly string[]) {
    super(`Missing or invalid configuration: ${fields.join(", ")}`);
    this.name = "ConfigurationError";
  }
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    publicMessage: string,
    public readonly headers?: HeadersInit,
  ) {
    super(publicMessage);
    this.name = "ApiError";
  }
}
