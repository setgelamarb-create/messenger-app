import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";

export async function PATCH(request, context) {
  try {
    await connectDB();
    const params = await context.params;
    const id = params?.id;
    const { text } = await request.json();

    if (!id) {
      return NextResponse.json({ error: "ID олдсонгүй." }, { status: 400 });
    }

    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: "Засах мессежийн текст хоосон байж болохгүй." },
        { status: 400 }
      );
    }

    const updated = await Message.findByIdAndUpdate(
      id,
      { text: text.trim() },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Мессеж олдсонгүй." },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: updated });
  } catch (error) {
    console.error("PATCH /api/messages/[id] error:", error);
    return NextResponse.json(
      { error: "Мессеж засахад алдаа гарлаа." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  try {
    await connectDB();
    const params = await context.params;
    const id = params?.id;

    if (!id) {
      return NextResponse.json({ error: "ID олдсонгүй." }, { status: 400 });
    }

    const deleted = await Message.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Мессеж олдсонгүй." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("DELETE /api/messages/[id] error:", error);
    return NextResponse.json(
      { error: "Мессеж устгахад алдаа гарлаа." },
      { status: 500 }
    );
  }
}