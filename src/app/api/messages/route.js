import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";

export async function GET(request) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId") || "conv-1";

    const messages = await Message.find({ conversationId }).sort({
      createdAt: 1,
    });

    return NextResponse.json({ messages });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json(
      { error: "Мессежүүдийг уншихад алдаа гарлаа." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await connectDB();
    const body = await request.json();
    const {
      conversationId = "conv-1",
      sender = "me",
      senderName = "You",
      text = "",
      mediaUrl = "",
      mediaType = "",
      mediaName = "",
    } = body;

    if (!text.trim() && !mediaUrl) {
      return NextResponse.json(
        { error: "Мессежийн текст эсвэл зураг/бичлэг оруулна уу." },
        { status: 400 }
      );
    }

    const created = await Message.create({
      conversationId,
      sender,
      senderName,
      text: text.trim(),
      mediaUrl,
      mediaType,
      mediaName,
      reactions: [],
    });

    return NextResponse.json({ message: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json(
      { error: "Мессеж хадгалахад алдаа гарлаа." },
      { status: 500 }
    );
  }
}