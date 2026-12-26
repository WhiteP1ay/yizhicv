import "server-only";

/**
 * 安全读取 JSON 请求体对象：遇到非法 JSON、null、数组或原始值时返回空对象，
 * 避免路由后续属性访问触发未捕获 TypeError 500。
 */
export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  const value: unknown = await request.json().catch(() => null);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}
