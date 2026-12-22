import { jsonLdString, registerStaticBlocks } from "@/lib/static-html";

import StaticBlock from "./StaticBlock";

/** 索引只需随 HTML 直出，客户端换页时无需再传一遍名句和篇目。 */
export default function CollectionJsonLd({ path, data }: { path: string; data: unknown }) {
  registerStaticBlocks(path, { ld: jsonLdString(data) });
  return <StaticBlock src={path} id="ld" as="script" type="application/ld+json" ssrOnly />;
}
