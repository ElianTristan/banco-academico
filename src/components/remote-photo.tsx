import Image, { type ImageProps } from "next/image";
import { unsplashLoader } from "@/lib/visual-assets";

type RemotePhotoProps = Omit<ImageProps, "src" | "loader" | "sizes" | "priority" | "fill" | "loading"> & {
  src: string;
  sizes?: string;
  priority?: boolean;
};

export function RemotePhoto({ src, alt, priority, ...props }: RemotePhotoProps) {
  const { sizes, ...imageProps } = props;
  return <Image {...imageProps} loader={unsplashLoader} src={src} alt={alt ?? ""} sizes={sizes ?? "100vw"} fill priority={priority} loading={priority ? undefined : "lazy"} />;
}
