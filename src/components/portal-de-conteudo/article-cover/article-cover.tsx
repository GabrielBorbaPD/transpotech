import Image from "next/image";
import { imageObjectPosition } from "@/sanity/image";
import { ParallaxFrame } from "@/components/layout/parallax-frame";
import type { Article } from "@/data/articles";

export function ArticleCover({ article }: { article: Article }) {
  return (
    <ParallaxFrame className="aspect-[16/9] w-full rounded-2xl bg-neutral-100">
      <Image
        src={article.image}
        alt={article.title}
        preload
        fetchPriority="high"
        fill
        quality={90}
          style={{ objectPosition: imageObjectPosition(article.imageFocus) }}
          sizes="(min-width: 1440px) 1483px, (min-width: 1024px) calc((100vw - 128px) * 1.13), (min-width: 640px) calc((100vw - 48px) * 1.13), calc((100vw - 40px) * 1.13)"
        className="object-cover"
      />
    </ParallaxFrame>
  );
}
