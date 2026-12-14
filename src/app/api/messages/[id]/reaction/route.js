import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";

export async function PATCH(request, context) {
  try {
    await connectDB();
    const params = await context.params;
    const id = params?.id;
    const { emoji } = await request.json();

    if (!id || !emoji) {
      return NextResponse.json(
        { error: "ID болон Emoji шаардлагатай." },
        { status: 400 }
      );
    }

    const msg = await Message.findById(id);
    if (!msg) {
      return NextResponse.json(
        { error: "Мессеж олдсонгүй." },
        { status: 404 }
      );
    }

    const exists = msg.reactions.includes(emoji);
    msg.reactions = exists
      ? msg.reactions.filter((r) => r !== emoji)
      : [...msg.reactions, emoji];

    await msg.save();

    return NextResponse.json({ message: msg });
  } catch (error) {
    console.error("PATCH reaction error:", error);
    return NextResponse.json(
      { error: "Reaction хадгалахад алдаа гарлаа." },
      { status: 500 }
    );
  }
}