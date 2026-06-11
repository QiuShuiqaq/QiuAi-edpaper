import { NextResponse } from "next/server";
import {
  listStoredDocuments,
  saveUploadedDocument,
} from "@/services/document-repository";

export const runtime = "nodejs";

export async function GET() {
  const documents = await listStoredDocuments();

  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "请先选择需要上传的 PDF 或 DOCX 文件。",
          },
        },
        { status: 400 },
      );
    }

    const document = await saveUploadedDocument(file);

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "上传失败，请稍后再试。";

    return NextResponse.json(
      {
        error: {
          code: "UPLOAD_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
