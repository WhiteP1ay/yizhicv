import { NextResponse } from "next/server";
import {
  isAiProviderId,
  parseByokApiKey,
  parseByokModel,
} from "@/lib/shared/ai-providers";
import { withApiAuth } from "@/server/api-auth";
import {
  ByokStoreError,
  clearByokSecret,
  readByokSecret,
  readByokStatus,
  writeByokSecret,
} from "@/server/byok-store";
import {
  listProviderModels,
  ProviderModelsError,
} from "@/server/provider-models";

function storeFailure(error: unknown) {
  if (error instanceof ByokStoreError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  return NextResponse.json({ message: "密钥存储未就绪" }, { status: 503 });
}

function modelsFailure(error: unknown) {
  if (error instanceof ProviderModelsError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return NextResponse.json({ message: "获取模型超时" }, { status: 504 });
  }
  return NextResponse.json({ message: "暂时拉不到模型列表" }, { status: 502 });
}

export const GET = withApiAuth(async (_request, user) => {
  try {
    const status = await readByokStatus(user.id);
    return NextResponse.json(status);
  } catch (error) {
    return storeFailure(error);
  }
});

export const PUT = withApiAuth(async (request, user) => {
  const body: {
    provider?: unknown;
    apiKey?: unknown;
    model?: unknown;
  } = await request.json().catch(() => ({}));
  if (!isAiProviderId(body.provider)) {
    return NextResponse.json({ message: "请选择服务商" }, { status: 400 });
  }
  const model = parseByokModel(body.model);
  if (!model) {
    return NextResponse.json({ message: "请选择模型" }, { status: 400 });
  }
  const submitted = parseByokApiKey(body.apiKey);
  if (submitted === null) {
    return NextResponse.json({ message: "请填写 API key" }, { status: 400 });
  }

  try {
    let apiKey = submitted;
    if (!apiKey) {
      const existing = await readByokSecret(user.id);
      if (!existing || existing.provider !== body.provider) {
        return NextResponse.json(
          { message: "请填写 API key" },
          { status: 400 },
        );
      }
      apiKey = existing.apiKey;
    }
    const models = await listProviderModels(body.provider, apiKey);
    if (!models.includes(model)) {
      return NextResponse.json(
        { message: "这个模型当前不可用，请重新获取" },
        { status: 400 },
      );
    }
    await writeByokSecret(user.id, body.provider, apiKey, model);
    return NextResponse.json({
      provider: body.provider,
      model,
      configured: true,
    });
  } catch (error) {
    if (error instanceof ProviderModelsError) {
      return modelsFailure(error);
    }
    return storeFailure(error);
  }
});

export const DELETE = withApiAuth(async (_request, user) => {
  try {
    await clearByokSecret(user.id);
    return NextResponse.json({ provider: null, configured: false });
  } catch (error) {
    return storeFailure(error);
  }
});