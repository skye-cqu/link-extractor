/** 接口错误：code 为后端约定的业务码，见 docs/API.md */
export class ApiError extends Error {
  code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

/** 把任意异常转成给用户看的文字 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message) || "操作失败，请稍后重试";
  }
  return "操作失败，请稍后重试";
}
