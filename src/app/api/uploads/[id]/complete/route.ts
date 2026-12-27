import { NextResponse } from "next/server";
import { withApiAuth } from "@/server/api-auth";
import { completeUserImage } from "@/server/user-images";

const imageIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type IdParams = { params: Promise<{ id: string }> };

export const POST = withApiAuth<IdParams>(
  async (_request, user, { params }) => {
    const { id } = await params;
    if (!imageIdPattern.test(id)) {
      return NextResponse.json({ message: "上传记录不存在" }, { status: 404 });
    }

    const completed = await completeUserImage(user.id, id);
    if (!completed.ok) {
      return NextResponse.json(
        { message: completed.message },
        { status: completed.status },
      );
    }
    return NextResponse.json({ publicUrl: completed.publicUrl });
  },
);
