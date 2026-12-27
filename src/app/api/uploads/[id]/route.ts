import { NextResponse } from "next/server";
import { withApiAuth } from "@/server/api-auth";
import { readJsonObject } from "@/server/request-json";
import { renameUserImage } from "@/server/user-images";

const imageIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type IdParams = { params: Promise<{ id: string }> };

export const PATCH = withApiAuth<IdParams>(
  async (request, user, { params }) => {
    const { id } = await params;
    if (!imageIdPattern.test(id)) {
      return NextResponse.json({ message: "找不到这张图片" }, { status: 404 });
    }

    const body = await readJsonObject(request);
    const name = typeof body.name === "string" ? body.name : "";
    const renamed = await renameUserImage(user.id, id, name);
    if (!renamed.ok) {
      return NextResponse.json(
        { message: renamed.message },
        { status: renamed.status },
      );
    }
    return NextResponse.json({ name: renamed.name });
  },
);
