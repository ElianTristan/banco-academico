import type { ImgHTMLAttributes } from "react";
import Image from "next/image";
import { unsplashLoader } from "@/lib/visual-assets";

type RemotePhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "sizes" | "priority"> & {
  src: string;
  sizes?: string;
  priority?: boolean;
};

export function RemotePhoto({ src, alt, priority, ...props }: RemotePhotoProps) {
  const { sizes, ...imageProps } = props;
  return <Image {...imageProps} loader={unsplashLoader} src={src} alt={alt ?? ""} sizes={sizes ?? "100vw"} fill priority={priority} loading={priority ? undefined : "lazy"} />;
}
