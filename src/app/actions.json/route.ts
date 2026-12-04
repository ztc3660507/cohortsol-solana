import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    rules: [
      {
        pathPattern: "/api/actions/survival*",
        apiPath: "/api/actions/survival*",
      },
    ],
  });
}
