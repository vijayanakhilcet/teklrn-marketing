import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/social-public";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const src = `${SITE_URL}/embed/post/${params.id}`;
  const id = params.id.replace(/[^a-z0-9]/gi, "").slice(0, 64) || "post";

  const snippet = `<div id="teklrn-embed-${id}"></div>
<script>
(function () {
  var el = document.getElementById("teklrn-embed-${id}") || document.body;
  var frame = document.createElement("iframe");
  frame.src = ${JSON.stringify(src)};
  frame.title = "Teklrn Social post";
  frame.style.width = "100%";
  frame.style.border = "0";
  frame.style.borderRadius = "16px";
  frame.style.minHeight = "600px";
  frame.loading = "lazy";
  el.appendChild(frame);
})();
</script>`;

  return new NextResponse(snippet, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}