import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  // Chống Path Traversal: chỉ lấy tên file cuối cùng và kiểm tra ký tự hợp lệ
  const safeName = path.basename(filename);
  if (!/^[a-zA-Z0-9._-]+\.(png|svg)$/i.test(safeName)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const filePath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "logos",
    safeName
  );

  try {
    const buffer = await readFile(filePath);
    const contentType = safeName.toLowerCase().endsWith(".svg")
      ? "image/svg+xml"
      : "image/png";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}

