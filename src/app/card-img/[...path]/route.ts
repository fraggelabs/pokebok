import { fetchTcgdexImage } from "@/lib/catalog/image-proxy";

/** A TCGdex card image or set logo through our domain (viaOurDomain); see image-proxy.ts. */
export async function GET(_request: Request, { params }: RouteContext<"/card-img/[...path]">) {
  const { path } = await params;
  return fetchTcgdexImage(path);
}
